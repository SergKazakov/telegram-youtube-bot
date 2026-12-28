import { type Update } from "telegraf/types"

import { bot } from "../bot/index.mts"
import { env } from "../env.mts"
import { safeEqual } from "../lib/crypto.mts"

export const onTelegramWebhook = async (request: Bun.BunRequest) => {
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
