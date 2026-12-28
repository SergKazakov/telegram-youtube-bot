import { type Context, type MiddlewareFn } from "telegraf"

import * as youtube from "../lib/youtube.mts"
import * as db from "../mongodb/index.mts"

import { getChat } from "./requireAuth.mts"

export const subscribe: MiddlewareFn<Context> = async ctx => {
  const chat = getChat(ctx)

  const channelIds: db.channel.Id[] = []

  for await (const it of youtube.iterateOverSubscriptions(chat.refreshToken)) {
    channelIds.push(it.channelId)
  }

  await db.subscription.sync({ chatId: chat._id, channelIds })

  return ctx.reply(`Queued ${channelIds.length} channels for subscription`)
}
