import { type Context, Markup, type MiddlewareFn } from "telegraf"

import * as youtube from "../lib/youtube.mts"
import * as db from "../mongodb/index.mts"

import { getChat } from "./requireAuth.mts"

const buildChannelList = async ({
  chat,
  pageToken,
  fn,
}: {
  chat: db.chat.AuthSchema
  pageToken?: string
  fn: Context["reply"] | Context["editMessageText"]
}) => {
  const { items, nextPageToken } = await youtube.getSubscriptionPage(
    chat.refreshToken,
    { pageToken },
  )

  if (items.length === 0) {
    await fn("No subscriptions")

    return
  }

  const buttons = items.map(it => [
    Markup.button.callback(it.title, `openChannel:${it.channelId}`),
  ])

  if (nextPageToken) {
    buttons.push([
      Markup.button.callback("▶️", `updateChannelList:${nextPageToken}`),
    ])
  }

  await fn("Choose a channel", Markup.inlineKeyboard(buttons))
}

export const getChannelList: MiddlewareFn<Context> = async ctx => {
  await buildChannelList({ chat: getChat(ctx), fn: ctx.reply.bind(ctx) })
}

type ActionHandler = MiddlewareFn<Context & { match: RegExpExecArray }>

export const updateChannelList: ActionHandler = async ctx => {
  await ctx.answerCbQuery()

  await buildChannelList({
    chat: getChat(ctx),
    pageToken: ctx.match[1],
    fn: ctx.editMessageText.bind(ctx),
  })
}

export const unsubscribeFromChannel: ActionHandler = async ctx => {
  await ctx.answerCbQuery()

  const chat = getChat(ctx)

  const id = ctx.match[1]

  await youtube.deleteSubscription(chat.refreshToken, id)

  await db.subscription.deleteById({ channelId: id, chatId: chat._id })

  await buildChannelList({ chat, fn: ctx.editMessageText.bind(ctx) })
}

export const openChannel: ActionHandler = async ctx => {
  await ctx.answerCbQuery()

  const id = ctx.match[1]

  await ctx.editMessageText(
    `<a href="${youtube.buildChannelUrl(id)}">Open channel</a>`,
    {
      ...Markup.inlineKeyboard([
        [
          Markup.button.callback(
            "❌ Unsubscribe",
            `unsubscribeFromChannel:${id}`,
          ),
        ],
        [Markup.button.callback("⬅️ Back", "updateChannelList:")],
      ]),
      parse_mode: "HTML",
    },
  )
}
