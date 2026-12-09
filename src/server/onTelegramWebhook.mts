import { type Update } from "telegraf/types"

import { bot } from "../bot/index.mts"
import { env } from "../env.mts"
import { safeEqual } from "../lib/crypto.mts"

import { type RequestHandler } from "./types.mts"

export const onTelegramWebhook: RequestHandler = async request => {
  if (
    !safeEqual(
      request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "",
      env.TELEGRAM_WEBHOOK_SECRET,
    )
  ) {
    return new Response(null, { status: 403 })
  }

  const update = await request.json()

  await bot.handleUpdate(update as Update)

  return new Response()
}
