import { it } from "vitest"

import {
  createChannel,
  createDelivery,
  createSubscription,
  expectChannel,
  expectDelivery,
} from "../testUtils/index.mts"

import { cleanupOrphanChannels } from "./cleanupOrphanChannels.mts"

it("should delete orphan channels and keep subscribed ones", async () => {
  await createChannel({ _id: "orphan" })

  await createChannel({ _id: "alive" })

  await createSubscription({ _id: { channelId: "alive", chatId: "chatId" } })

  await createDelivery({ channelId: "orphan" })

  await createDelivery({
    _id: { chatId: "chatId", videoId: "foo" },
    channelId: "orphan",
    status: "delivered",
  })

  await cleanupOrphanChannels()

  await expectChannel({ filter: { _id: "orphan" }, expected: null })

  await expectChannel({ filter: { _id: "alive" } })

  await expectDelivery({ expected: null })

  await expectDelivery({
    filter: { _id: { chatId: "chatId", videoId: "foo" } },
  })
})
