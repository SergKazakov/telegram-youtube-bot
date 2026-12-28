import { type Collection, type Document, MongoClient } from "mongodb"

import { env } from "../env.mts"

const mongoClient = await MongoClient.connect(env.MONGODB_URL)

const db = mongoClient.db()

const collections = new Set<Pick<Collection, "deleteMany">>()

export const cleanup = async () => {
  await Promise.all(collections.values().map(it => it.deleteMany()))
}

export const close = () => mongoClient.close()

export const getCollection = <T extends Document>(name: string) => {
  const collection = db.collection<T>(name)

  collections.add(collection)

  return collection
}

export const ping = () => db.command({ ping: 1 })
