import { TelegramError } from "telegraf"
import { beforeEach, expect, it, vi } from "vitest"

import { bot } from "../bot/__mocks__/index.mts"
import { env } from "../env.mts"
import { deliveryCollection } from "../mongodb.mts"
import {
  createChat,
  createDelivery,
  createSubscription,
  createVideo,
  expectChat,
  expectDelivery,
  expectSubscription,
} from "../testUtils/index.mts"

import { deliver } from "./deliver.mts"

beforeEach(() => {
  vi.useFakeTimers().setSystemTime(new Date("2026-01-01T00:00:00.000Z"))

  return () => vi.useRealTimers()
})

it("should fail when the video is not found", async () => {
  await createDelivery()

  await deliver()

  await expectDelivery({ expected: { lockedAt: null, status: "failed" } })
})

it("should keep a delivery pending after a failed attempt", async () => {
  await createVideo()

  await createDelivery()

  bot.telegram.sendMessage.mockRejectedValueOnce(new Error("foo"))

  await deliver()

  await expectDelivery({
    expected: {
      nextAttemptAt: new Date("2026-01-01T00:01:00.000Z"),
      lockedAt: null,
      status: "pending",
      attempts: 1,
    },
  })

  bot.telegram.sendMessage.mockRejectedValueOnce(new Error("foo"))

  await deliveryCollection.updateOne(
    { _id: { chatId: "chatId", videoId: "videoId" } },
    {
      $set: {
        nextAttemptAt: new Date(),
        attempts: env.MAX_ATTEMPTS_TO_DELIVER - 1,
      },
    },
  )

  await deliver()

  await expectDelivery({
    expected: {
      lockedAt: null,
      status: "failed",
      attempts: env.MAX_ATTEMPTS_TO_DELIVER,
    },
  })
})

it("should not send the rest after a 429", async () => {
  await createVideo()

  await createDelivery()

  await createDelivery({ _id: { chatId: "chatId2", videoId: "videoId" } })

  bot.telegram.sendMessage.mockRejectedValueOnce(
    new TelegramError({
      error_code: 429,
      description: "Too Many Requests: retry later",
      parameters: { retry_after: 90 },
    }),
  )

  await deliver()

  expect(bot.telegram.sendMessage).toHaveBeenCalledTimes(1)

  await expect(deliveryCollection.find().toArray()).resolves.toEqual(
    Array.from({ length: 2 }, () => ({
      _id: expect.any(Object),
      createdAt: expect.any(Date),
      nextAttemptAt: new Date("2026-01-01T00:01:30.000Z"),
      lockedAt: null,
      channelId: "channelId",
      status: "pending",
      attempts: 0,
    })),
  )
})

it("should fail and delete subscriptions when the bot is blocked", async () => {
  await createChat()

  await createSubscription()

  await createVideo()

  await createDelivery()

  bot.telegram.sendMessage.mockRejectedValueOnce(
    new TelegramError({
      description: "Forbidden: bot was blocked by the user",
      error_code: 403,
    }),
  )

  await deliver()

  await expectChat({ expected: null })

  await expectSubscription({ expected: null })

  await expectDelivery({ expected: { lockedAt: null, status: "failed" } })
})

const message = `<a href="https://www.youtube.com/watch?v=videoId">A &amp; &lt;Author&gt; &quot;quoted&quot; &#x27;name&#x27; – A &amp; &lt;Title&gt; &quot;quoted&quot; &#x27;title&#x27;</a>`

it("should send a photo when the video has a thumbnail", async () => {
  await createVideo({ thumbnail: "foo" })

  await createDelivery()

  await deliver()

  await expectDelivery({ expected: { lockedAt: null, status: "delivered" } })

  expect(bot.telegram.sendPhoto).toHaveBeenCalledWith("chatId", "foo", {
    caption: message,
    parse_mode: "HTML",
  })

  expect(bot.telegram.sendMessage).not.toHaveBeenCalled()
})

it("should send a message when the video has no thumbnail", async () => {
  await createVideo()

  await createDelivery()

  await deliver()

  await expectDelivery({ expected: { lockedAt: null, status: "delivered" } })

  expect(bot.telegram.sendPhoto).not.toHaveBeenCalled()

  expect(bot.telegram.sendMessage).toHaveBeenCalledWith("chatId", message, {
    parse_mode: "HTML",
  })
})
