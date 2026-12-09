import { expect, it, vi } from "vitest"

import { getOAuth2Client, signState } from "../lib/__mocks__/oauth.mts"
import { chatCollection } from "../mongodb.mts"
import { setupServer } from "../testUtils/index.mts"

const client = setupServer()

const send = (params: Record<string, string>) =>
  client("/oauth2callback", { params })

it("should return 400", async () => {
  {
    const { status } = await send({ state: "state" })

    expect(status).toBe(400)
  }

  {
    const { status } = await send({ code: "code" })

    expect(status).toBe(400)
  }

  {
    const { status } = await send({ code: "code", state: "state" })

    expect(status).toBe(400)
  }
})

it("should save the refresh token and redirect to the bot", async () => {
  const chatId = "chatId"

  getOAuth2Client.mockReturnValue({
    getToken: vi
      .fn()
      .mockResolvedValue({ tokens: { refresh_token: "refreshToken" } }),
  })

  const { status, headers } = await send({
    code: "code",
    state: signState(chatId),
  })

  expect(status).toBe(302)

  expect(headers.location).toBe("https://t.me/username")

  await expect(chatCollection.findOne({ _id: chatId })).resolves.toMatchObject({
    refreshToken: "refreshToken",
  })
})
