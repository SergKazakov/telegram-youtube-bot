import dayjs from "dayjs"
import { expect, it, vi } from "vitest"

import { callbackUrl } from "../lib/hub.mts"
import { createChannel, expectChannel } from "../testUtils/index.mts"

import { subscribeToChannels } from "./subscribeToChannels.mts"

const subscribeToChannel = vi.fn()

const subscribe = () => subscribeToChannels(subscribeToChannel)

it("should not resubscribe to recent channels", async () => {
  await createChannel({ nextAttemptAt: dayjs().add(2, "h").toDate() })

  await subscribe()

  expect(subscribeToChannel).not.toHaveBeenCalled()
})

it("should skip channels with a fresh lock", async () => {
  await createChannel({ _id: "locked", lockedAt: new Date() })

  await createChannel({ _id: "free" })

  await subscribe()

  expect(subscribeToChannel).toHaveBeenCalledTimes(1)

  expect(subscribeToChannel).toHaveBeenCalledWith("free")
})

it("should retry channels with a stale lock", async () => {
  await createChannel({ lockedAt: dayjs().subtract(1, "d").toDate() })

  await subscribe()

  expect(subscribeToChannel).toHaveBeenCalledWith("channelId")
})

const filter = { _id: "channelId", $expr: { $gt: ["$nextAttemptAt", "$$NOW"] } }

it("should release the lock and retry on failure", async () => {
  await createChannel()

  subscribeToChannel.mockRejectedValueOnce(new Error("foo"))

  await subscribe()

  await expectChannel({
    filter,
    expected: { lastRequestedAt: null, lockedAt: null },
  })
})

it("should subscribe to new channels", async () => {
  await createChannel()

  await subscribe()

  expect(subscribeToChannel).toHaveBeenCalledWith("channelId")

  await expectChannel({
    filter,
    expected: {
      callbackUrl,
      lastRequestedAt: expect.any(Date),
      lockedAt: null,
    },
  })
})
