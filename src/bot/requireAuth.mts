import { LRUCache } from "lru-cache"
import { type Context, Markup, type MiddlewareFn } from "telegraf"

import { env } from "../env.mts"
import { buildAuthUrl, getOAuth2Client, signState } from "../lib/oauth.mts"
import { getYoutubeClient, isRefreshTokenValid } from "../lib/youtube.mts"
import { type AuthenticatedChatSchema, chatCollection } from "../mongodb.mts"

export const getChat = (ctx: Context): AuthenticatedChatSchema => ctx.state.chat

const cache = new LRUCache<string, true>({ max: 100, ttl: env.TOKEN_CACHE_TTL })

const replyWithAuth = (ctx: Context, chatId: string) =>
  ctx.reply(
    "Sign up",
    Markup.inlineKeyboard([
      Markup.button.url(
        "Google",
        buildAuthUrl(getOAuth2Client(), signState(chatId)),
      ),
    ]),
  )

const isTokenValid = async (refreshToken: string) => {
  if (cache.has(refreshToken)) {
    return true
  }

  const valid = await isRefreshTokenValid(getYoutubeClient(refreshToken))

  if (valid) {
    cache.set(refreshToken, true)
  }

  return valid
}

export const requireAuth: MiddlewareFn<Context> = async (ctx, next) => {
  if (!ctx.chat) {
    return
  }

  const chatId = String(ctx.chat.id)

  const chat = await chatCollection.findOne({ _id: chatId })

  if (!chat?.refreshToken) {
    return replyWithAuth(ctx, chatId)
  }

  if (!(await isTokenValid(chat.refreshToken))) {
    await chatCollection.updateOne(
      { _id: chat._id },
      { $set: { refreshToken: null } },
    )

    return replyWithAuth(ctx, chatId)
  }

  ctx.state.chat = chat

  return next()
}
