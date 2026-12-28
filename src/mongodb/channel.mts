import { callbackUrl } from "../lib/hub.mts"

import { claimLocked } from "./claimLocked.mts"
import { getCollection } from "./connection.mts"
import { collection as deliveryCollection } from "./delivery.mts"
import { type Id as VideoId } from "./video.mts"

export type Schema = {
  _id: string
  callbackUrl: string
  nextAttemptAt: Date
  lastRequestedAt: Date | null
  lastConfirmedAt: Date | null
  lockedAt: Date | null
  lastPolledVideoId: VideoId | null
  lastPolledAt: Date | null
  pollLockedAt: Date | null
}

export type Id = Schema["_id"]

export const DEFAULT_CHANNEL: Omit<Schema, "_id"> = {
  callbackUrl,
  nextAttemptAt: new Date(0),
  lastRequestedAt: null,
  lastConfirmedAt: null,
  lockedAt: null,
  lastPolledVideoId: null,
  lastPolledAt: null,
  pollLockedAt: null,
}

export const collection = getCollection<Schema>("channels")

export const claimToPoll = (now: Date) =>
  claimLocked({
    collection,
    lockField: "pollLockedAt",
    sort: { lastPolledAt: 1, _id: 1 },
    now,
  })

export const claimToSubscribe = (now: Date) =>
  claimLocked({
    collection,
    lockField: "lockedAt",
    filter: { nextAttemptAt: { $lte: now } },
    sort: { nextAttemptAt: 1 },
    now,
  })

export const cleanupOrphans = async () => {
  const orphans = await collection
    .aggregate<{ _id: Id }>([
      {
        $lookup: {
          from: "subscriptions",
          localField: "_id",
          foreignField: "_id.channelId",
          as: "subs",
        },
      },
      { $match: { subs: { $size: 0 } } },
      { $limit: 500 },
      { $project: { _id: 1 } },
    ])
    .map(it => it._id)
    .toArray()

  if (orphans.length === 0) {
    return
  }

  await Promise.all([
    collection.deleteMany({ _id: { $in: orphans } }),
    deliveryCollection.deleteMany({
      channelId: { $in: orphans },
      status: "pending",
    }),
  ])
}

export const confirmSubscription = ({
  _id,
  nextAttemptAt,
  lastConfirmedAt,
}: {
  _id: Id
  nextAttemptAt: Date
  lastConfirmedAt: Date
}) =>
  collection.updateOne(
    { _id, lastRequestedAt: { $type: "date" } },
    { $set: { nextAttemptAt, lastConfirmedAt } },
  )

export const getById = (_id: Id) => collection.findOne({ _id })

export const updateAfterPoll = ({
  _id,
  lastPolledVideoId,
  lastPolledAt,
}: {
  _id: Id
  lastPolledVideoId: Schema["lastPolledVideoId"]
  lastPolledAt: Date
}) =>
  collection.updateOne({ _id }, { $set: { lastPolledVideoId, lastPolledAt } })

export const updateAfterSubscriptionRequest = ({
  _id,
  callbackUrl,
  lastRequestedAt,
  nextAttemptAt,
}: {
  _id: Id
  callbackUrl: Schema["callbackUrl"]
  lastRequestedAt?: Date
  nextAttemptAt: Date
}) =>
  collection.updateOne(
    { _id },
    {
      $set: {
        ...(lastRequestedAt && { lastRequestedAt }),
        callbackUrl,
        lockedAt: null,
      },
      $max: { nextAttemptAt },
    },
  )
