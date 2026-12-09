import { expect, it } from "vitest"

import { env } from "../env.mts"
import { setupServer } from "../testUtils/index.mts"

const client = setupServer()

it("should validate Telegram's secret", async () => {
  for (const [secret, expectedStatus] of [
    [undefined, 403],
    ["invalid", 403],
    [env.TELEGRAM_WEBHOOK_SECRET, 200],
  ] as const) {
    const { status } = await client.post(
      "/telegram/webhook",
      {},
      { headers: { "X-Telegram-Bot-Api-Secret-Token": secret } },
    )

    expect(status).toBe(expectedStatus)
  }
})
