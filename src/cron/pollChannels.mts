import dayjs from "dayjs"

import { env } from "../env.mts"
import * as youtube from "../lib/youtube.mts"
import * as db from "../mongodb/index.mts"
import { type FeedEntry, normalizeLinks } from "../schemas.mts"

const shouldProcessEntry = async (entry: FeedEntry) => {
  if (
    !entry.published
    || dayjs().diff(entry.published, "d", true) > env.DAYS_TO_IGNORE_VIDEO
    || normalizeLinks(entry.link).some(it => it["@href"].includes("/shorts/"))
  ) {
    return false
  }

  await db.video.create({
    _id: entry["yt:videoId"],
    publishedAt: new Date(entry.published),
    authorName: entry.author.name,
    title: entry.title,
    thumbnail: await youtube.getVideoThumbnail(entry["yt:videoId"]),
  })

  return true
}

export const processChannel = async ({
  channel,
  entries,
  now = new Date(),
  markPolled = true,
}: {
  channel: db.channel.Schema
  entries: FeedEntry[]
  now?: Date
  markPolled?: boolean
}) => {
  const videoIds: db.video.Id[] = []

  for (const it of entries) {
    if (it["yt:videoId"] === channel.lastPolledVideoId) {
      break
    }

    if (await shouldProcessEntry(it)) {
      videoIds.push(it["yt:videoId"])
    }
  }

  if (videoIds.length > 0) {
    await db.delivery.createForVideos({ _id: channel._id, videoIds, now })
  }

  if (markPolled) {
    await db.channel.updateAfterPoll({
      _id: channel._id,
      lastPolledVideoId:
        entries[0]?.["yt:videoId"] ?? channel.lastPolledVideoId,
      lastPolledAt: now,
    })
  }
}

export const pollChannels = async (
  fetchEntries: typeof youtube.getEntries = youtube.getEntries,
) => {
  const now = new Date()

  for await (const it of db.channel.claimToPoll(now)) {
    try {
      await processChannel({
        channel: it,
        entries: await fetchEntries(it._id),
        now,
      })
    } catch (error) {
      console.error(
        `Failed to poll channel ${it._id}:`,
        Error.isError(error) ? error.message : error,
      )
    }
  }
}
