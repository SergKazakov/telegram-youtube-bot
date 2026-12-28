import { MongoServerError } from "mongodb"

import { getCollection } from "./connection.mts"

export type Schema = {
  _id: string
  publishedAt: Date
  authorName: string
  title: string
  thumbnail: string | null
}

export type Id = Schema["_id"]

export const collection = getCollection<Schema>("videos")

export const create = async (attrs: Schema) => {
  try {
    await collection.insertOne(attrs)
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11_000)) {
      throw error
    }
  }
}

export const getById = (_id: Id) => collection.findOne({ _id })
