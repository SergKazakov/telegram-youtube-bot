import { tmpdir } from "node:os"
import { join } from "node:path"

import axios from "axios"
import { type Collection, type Document, type Filter, ObjectId } from "mongodb"
import { beforeAll, expect } from "vitest"

import * as db from "../mongodb/index.mts"

export const setupServer = () => {
  const socketPath = join(tmpdir(), `${new ObjectId()}.sock`)

  beforeAll(async () => {
    const { createServer } = await import("../server/createServer.mts")

    const server = createServer(socketPath)

    return () => server.stop(true)
  })

  return axios.create({
    maxRedirects: 0,
    socketPath,
    validateStatus: () => true,
  })
}

export const createChat = (attrs?: Partial<db.chat.Schema>) =>
  db.chat.collection.insertOne({
    _id: "chatId",
    refreshToken: "refreshToken",
    ...attrs,
  })

export const createChannel = (attrs?: Partial<db.channel.Schema>) =>
  db.channel.collection.insertOne({
    ...db.channel.DEFAULT_CHANNEL,
    _id: "channelId",
    ...attrs,
  })

export const createSubscription = (attrs?: Partial<db.subscription.Schema>) =>
  db.subscription.collection.insertOne({
    _id: { channelId: "channelId", chatId: "chatId" },
    ...attrs,
  })

export const createVideo = (attrs?: Partial<db.video.Schema>) =>
  db.video.collection.insertOne({
    _id: "videoId",
    publishedAt: new Date(),
    authorName: `A & <Author> "quoted" 'name'`,
    title: `A & <Title> "quoted" 'title'`,
    thumbnail: null,
    ...attrs,
  })

export const createDelivery = (attrs?: Partial<db.delivery.Schema>) =>
  db.delivery.collection.insertOne({
    _id: { chatId: "chatId", videoId: "videoId" },
    createdAt: new Date(),
    nextAttemptAt: new Date(),
    lockedAt: null,
    channelId: "channelId",
    status: "pending",
    attempts: 0,
    ...attrs,
  })

export const expectCounts = async (videos: number, deliveries: number) => {
  await expect(db.video.collection.countDocuments()).resolves.toBe(videos)

  await expect(db.delivery.collection.countDocuments()).resolves.toBe(
    deliveries,
  )
}

const createDocumentAssertion =
  <T extends Document>(collection: Collection<T>, defaultFilter: Filter<T>) =>
  async ({
    filter = defaultFilter,
    expected = {},
  }: { filter?: Filter<T>; expected?: Partial<T> | null } = {}) => {
    const document = await collection.findOne(filter)

    if (expected === null) {
      expect(document).toBeNull()

      return
    }

    expect(document).not.toBeNull()

    expect(document).toMatchObject(expected)
  }

export const expectChat = createDocumentAssertion(db.chat.collection, {
  _id: "chatId",
})

export const expectChannel = createDocumentAssertion(db.channel.collection, {
  _id: "channelId",
})

export const expectSubscription = createDocumentAssertion(
  db.subscription.collection,
  { _id: { channelId: "channelId", chatId: "chatId" } },
)

export const expectVideo = createDocumentAssertion(db.video.collection, {
  _id: "videoId",
})

export const expectDelivery = createDocumentAssertion(db.delivery.collection, {
  _id: { chatId: "chatId", videoId: "videoId" },
})
