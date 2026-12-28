import { getCollection } from "./connection.mts"
import { collection as subscriptionCollection } from "./subscription.mts"

export type Schema = { _id: string; refreshToken: string | null }

export type AuthSchema = Schema & {
  refreshToken: NonNullable<Schema["refreshToken"]>
}

export type Id = Schema["_id"]

export const collection = getCollection<Schema>("chats")

export const deleteBlocked = (ids: Id[]) =>
  Promise.all([
    collection.deleteMany({ _id: { $in: ids } }),
    subscriptionCollection.deleteMany({ "_id.chatId": { $in: ids } }),
  ])

export const getById = (_id: Id) => collection.findOne({ _id })

export const invalidateRefreshToken = (_id: Id) =>
  collection.updateOne({ _id }, { $set: { refreshToken: null } })

export const saveRefreshToken = (
  _id: Id,
  refreshToken: NonNullable<Schema["refreshToken"]>,
) => collection.updateOne({ _id }, { $set: { refreshToken } }, { upsert: true })
