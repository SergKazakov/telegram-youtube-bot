import dayjs from "dayjs"
import {
  type Collection,
  type Document,
  type Filter,
  MongoClient,
  type Sort,
  type UpdateFilter,
} from "mongodb"

import { env } from "./env.mts"
import { callbackUrl } from "./lib/hub.mts"

const mongoClient = await MongoClient.connect(env.MONGODB_URL)

export const closeDatabase = () => mongoClient.close()

export const db = mongoClient.db()

export type ChatSchema = { _id: string; refreshToken: string | null }

export type AuthenticatedChatSchema = ChatSchema & { refreshToken: string }

export const chatCollection = db.collection<ChatSchema>("chats")

export type ChannelSchema = {
  _id: string
  callbackUrl: string
  nextAttemptAt: Date
  lastRequestedAt: Date | null
  lastConfirmedAt: Date | null
  lockedAt: Date | null
  lastPolledVideoId: string | null
  lastPolledAt: Date | null
  pollLockedAt: Date | null
}

export const DEFAULT_CHANNEL: Omit<ChannelSchema, "_id"> = {
  callbackUrl,
  nextAttemptAt: new Date(0),
  lastRequestedAt: null,
  lastConfirmedAt: null,
  lockedAt: null,
  lastPolledVideoId: null,
  lastPolledAt: null,
  pollLockedAt: null,
}

export const channelCollection = db.collection<ChannelSchema>("channels")

export type SubscriptionSchema = { _id: { channelId: string; chatId: string } }

export const subscriptionCollection =
  db.collection<SubscriptionSchema>("subscriptions")

export type VideoSchema = {
  _id: string
  publishedAt: Date
  authorName: string
  title: string
  thumbnail: string | null
}

export const videoCollection = db.collection<VideoSchema>("videos")

export type DeliverySchema = {
  _id: { chatId: string; videoId: string }
  createdAt: Date
  nextAttemptAt: Date
  lockedAt: Date | null
  channelId: string
  status: "pending" | "delivered" | "failed"
  attempts: number
}

export const deliveryCollection = db.collection<DeliverySchema>("deliveries")

export const setupDatabase = async () => {
  await channelCollection.createIndexes([
    { key: { nextAttemptAt: 1, lockedAt: 1 } },
    { key: { lastPolledAt: 1, pollLockedAt: 1 } },
  ])

  await deliveryCollection.createIndexes([
    { key: { status: 1, nextAttemptAt: 1, lockedAt: 1 } },
  ])

  await subscriptionCollection.createIndexes([{ key: { "_id.channelId": 1 } }])

  await channelCollection.updateMany(
    { callbackUrl: { $ne: callbackUrl } },
    { $set: { callbackUrl, nextAttemptAt: new Date(0) } },
  )
}

export const cleanup = async () => {
  await Promise.all([
    channelCollection.deleteMany(),
    chatCollection.deleteMany(),
    deliveryCollection.deleteMany(),
    subscriptionCollection.deleteMany(),
    videoCollection.deleteMany(),
  ])
}

export async function* claimLocked<T extends Document>({
  collection,
  lockField,
  filter,
  sort,
  limit = 500,
  now = new Date(),
}: {
  collection: Collection<T>
  lockField: string
  filter?: Filter<T>
  sort?: Sort
  limit?: number
  now?: Date
}) {
  const lockThreshold = dayjs(now)
    .subtract(env.MINUTES_TO_STALE_LOCK, "m")
    .toDate()

  let claimed = 0

  for (;;) {
    if (claimed >= limit) {
      break
    }

    const document = await collection.findOneAndUpdate(
      {
        ...filter,
        $or: [{ [lockField]: null }, { [lockField]: { $lte: lockThreshold } }],
      } as Filter<T>,
      { $set: { [lockField]: now } } as UpdateFilter<T>,
      { sort, returnDocument: "after" },
    )

    if (!document) {
      break
    }

    ++claimed

    yield document
  }
}
