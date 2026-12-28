import dayjs from "dayjs"
import { TelegramError } from "telegraf"

import { bot } from "../bot/index.mts"
import { env } from "../env.mts"
import * as youtube from "../lib/youtube.mts"
import * as db from "../mongodb/index.mts"

export const deliver = async () => {
  const now = new Date()

  const videoMap = new Map<db.video.Id, db.video.Schema | null>()

  const blockedChatIds = new Set<db.chat.Id>()

  for await (const it of db.delivery.claimPending(now)) {
    const videoId = it._id.videoId

    let video = videoMap.get(videoId)

    if (video === undefined) {
      video = await db.video.getById(videoId)

      videoMap.set(videoId, video)
    }

    if (!video) {
      await db.delivery.updateById(it._id, { status: "failed" })

      continue
    }

    try {
      const text = `<a href="${youtube.buildVideoUrl(videoId)}">${Bun.escapeHTML(`${video.authorName} – ${video.title}`)}</a>`

      if (video.thumbnail) {
        await bot.telegram.sendPhoto(it._id.chatId, video.thumbnail, {
          caption: text,
          parse_mode: "HTML",
        })
      } else {
        await bot.telegram.sendMessage(it._id.chatId, text, {
          parse_mode: "HTML",
        })
      }

      await db.delivery.updateById(it._id, { status: "delivered" })
    } catch (error) {
      console.error(error)

      if (
        error instanceof TelegramError
        && error.description === "Forbidden: bot was blocked by the user"
      ) {
        await db.delivery.updateById(it._id, { status: "failed" })

        blockedChatIds.add(it._id.chatId)

        continue
      }

      if (error instanceof TelegramError && error.code === 429) {
        await db.delivery.retryLater({
          now,
          nextAttemptAt: dayjs()
            .add(error.parameters?.retry_after ?? 60, "s")
            .toDate(),
        })

        break
      }

      const attempts = it.attempts + 1

      await db.delivery.updateById(it._id, {
        ...(attempts >= env.MAX_ATTEMPTS_TO_DELIVER
          ? { status: "failed" }
          : {
              nextAttemptAt: dayjs()
                .add(60 * 2 ** (attempts - 1), "s")
                .toDate(),
            }),
        attempts,
      })
    }
  }

  if (blockedChatIds.size === 0) {
    return
  }

  await db.chat.deleteBlocked([...blockedChatIds])
}
