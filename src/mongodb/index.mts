import { callbackUrl } from "../lib/hub.mts"

import { collection as channelCollection } from "./channel.mts"
import { collection as deliveryCollection } from "./delivery.mts"
import { collection as subscriptionCollection } from "./subscription.mts"

export * as channel from "./channel.mts"

export * as chat from "./chat.mts"

export * from "./connection.mts"

export * as delivery from "./delivery.mts"

export * as subscription from "./subscription.mts"

export * as video from "./video.mts"

export const setup = async () => {
  await channelCollection.createIndexes([
    { key: { nextAttemptAt: 1, lockedAt: 1 } },
    { key: { lastPolledAt: 1, pollLockedAt: 1 } },
  ])

  await deliveryCollection.createIndexes([
    { key: { status: 1, nextAttemptAt: 1, lockedAt: 1 } },
    { key: { channelId: 1, status: 1 } },
  ])

  await subscriptionCollection.createIndexes([
    { key: { "_id.channelId": 1 } },
    { key: { "_id.chatId": 1 } },
  ])

  await channelCollection.updateMany(
    { callbackUrl: { $ne: callbackUrl } },
    { $set: { callbackUrl, nextAttemptAt: new Date(0) } },
  )
}
