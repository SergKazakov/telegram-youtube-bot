import { type AnyBulkWriteOperation } from "mongodb"

import {
  type Id as ChannelId,
  type Schema as ChannelSchema,
  DEFAULT_CHANNEL,
  collection as channelCollection,
} from "./channel.mts"
import { type Id as ChatId } from "./chat.mts"
import { getCollection } from "./connection.mts"

export type Schema = { _id: { channelId: ChannelId; chatId: ChatId } }

export type Id = Schema["_id"]

export const collection = getCollection<Schema>("subscriptions")

export const deleteById = (_id: Id) => collection.deleteOne({ _id })

export const sync = async ({
  chatId,
  channelIds,
}: {
  chatId: ChatId
  channelIds: ChannelId[]
}) => {
  if (channelIds.length === 0) {
    await collection.deleteMany({ "_id.chatId": chatId })

    return
  }

  const { channelOperations, subscriptionOperations } = channelIds.reduce(
    (
      acc: {
        channelOperations: AnyBulkWriteOperation<ChannelSchema>[]
        subscriptionOperations: AnyBulkWriteOperation<Schema>[]
      },
      _id,
    ) => {
      acc.channelOperations.push({
        updateOne: {
          filter: { _id },
          update: { $setOnInsert: { ...DEFAULT_CHANNEL, _id } },
          upsert: true,
        },
      })

      acc.subscriptionOperations.push({
        updateOne: {
          filter: { _id: { channelId: _id, chatId } },
          update: { $setOnInsert: { _id: { channelId: _id, chatId } } },
          upsert: true,
        },
      })

      return acc
    },
    { channelOperations: [], subscriptionOperations: [] },
  )

  await channelCollection.bulkWrite(channelOperations, { ordered: false })

  await collection.bulkWrite(subscriptionOperations, { ordered: false })

  await collection.deleteMany({
    "_id.channelId": { $nin: channelIds },
    "_id.chatId": chatId,
  })
}
