import { expect, it } from "vitest"

import { env } from "../env.mts"
import { buildFeedUrlToSubscribe } from "../lib/__mocks__/youtube.mts"
import {
  createChannel,
  expectChannel,
  setupServer,
} from "../testUtils/index.mts"

const client = setupServer()

const send = async (params: Record<string, string>) => {
  const response = await client("/pubsubhubbub", { params })

  if (response.status !== 200) {
    return response
  }

  expect(response.status).toBe(200)

  expect(response.headers["content-type"]).toBe("text/plain")

  expect(response.data).toBe("challenge")

  return response
}

const buildParams = (value?: Record<string, string>) => ({
  "hub.challenge": "challenge",
  "hub.mode": "subscribe",
  "hub.topic": buildFeedUrlToSubscribe("channelId"),
  "hub.verify_token": env.HUB_VERIFICATION_TOKEN,
  ...value,
})

it("should return 403", async () => {
  {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { "hub.verify_token": _, ...rest } = buildParams()

    const { status } = await send(rest)

    expect(status).toBe(403)
  }

  {
    const { status } = await send(buildParams({ "hub.verify_token": "" }))

    expect(status).toBe(403)
  }
})

it("should return 400", async () => {
  {
    const { status } = await send({})

    expect(status).toBe(400)
  }

  {
    const { status } = await send(
      buildParams({ "hub.topic": "https://foo.com" }),
    )

    expect(status).toBe(400)
  }
})

it("should ignore the stale verification", async () => {
  await createChannel()

  await send(buildParams())

  await expectChannel({ lastConfirmedAt: null })
})

it("should unsubscribe", async () => {
  await createChannel({ lastRequestedAt: new Date() })

  await send(buildParams({ "hub.mode": "unsubscribe" }))

  await expectChannel(null)
})

it("should subscribe", async () => {
  await createChannel({ lastRequestedAt: new Date() })

  await send(buildParams())

  await expectChannel({ lastConfirmedAt: expect.any(Date) })
})
