import { type AnyBulkWriteOperation } from "mongodb"

import { type Id as ChannelId } from "./channel.mts"
import { type Id as ChatId } from "./chat.mts"
import { claimLocked } from "./claimLocked.mts"
import { getCollection } from "./connection.mts"
import { collection as subscriptionCollection } from "./subscription.mts"
import { type Id as VideoId } from "./video.mts"

export type Schema = {
  _id: { chatId: ChatId; videoId: VideoId }
  createdAt: Date
  nextAttemptAt: Date
  lockedAt: Date | null
  channelId: ChannelId
  status: "pending" | "delivered" | "failed"
  attempts: number
}

export type Id = Schema["_id"]

export const collection = getCollection<Schema>("deliveries")

export const claimPending = (now: Date) =>
  claimLocked({
    collection,
    lockField: "lockedAt",
    filter: { nextAttemptAt: { $lte: now }, status: "pending" },
    sort: { nextAttemptAt: 1 },
    now,
  })

export const createForVideos = async ({
  _id,
  videoIds,
  now,
}: {
  _id: ChannelId
  videoIds: VideoId[]
  now: Date
}) => {
  const cursor = subscriptionCollection.find({ "_id.channelId": _id })

  const operations: AnyBulkWriteOperation<Schema>[] = []

  for await (const it of cursor) {
    for (const videoId of videoIds) {
      const document: Schema = {
        _id: { chatId: it._id.chatId, videoId },
        createdAt: now,
        nextAttemptAt: now,
        lockedAt: null,
        channelId: _id,
        status: "pending",
        attempts: 0,
      }

      operations.push({
        updateOne: {
          filter: { _id: document._id },
          update: { $setOnInsert: document },
          upsert: true,
        },
      })
    }
  }

  if (operations.length === 0) {
    return
  }

  await collection.bulkWrite(operations, { ordered: false })
}

export const retryLater = ({
  now,
  nextAttemptAt,
}: {
  now: Date
  nextAttemptAt: Date
}) =>
  collection.updateMany(
    { lockedAt: { $in: [null, now] }, status: "pending" },
    { $set: { nextAttemptAt, lockedAt: null } },
  )

export const updateById = (_id: Id, attrs: Partial<Omit<Schema, "_id">>) =>
  collection.updateOne({ _id }, { $set: { ...attrs, lockedAt: null } })
