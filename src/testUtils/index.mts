import { tmpdir } from "node:os"
import { join } from "node:path"

import axios from "axios"
import { type Filter, ObjectId } from "mongodb"
import { beforeAll, expect } from "vitest"

import {
  type ChannelSchema,
  type ChatSchema,
  DEFAULT_CHANNEL,
  type DeliverySchema,
  type SubscriptionSchema,
  type VideoSchema,
  channelCollection,
  chatCollection,
  deliveryCollection,
  subscriptionCollection,
  videoCollection,
} from "../mongodb.mts"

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

export const createChat = (attrs?: Partial<ChatSchema>) =>
  chatCollection.insertOne({
    _id: "chatId",
    refreshToken: "refreshToken",
    ...attrs,
  })

export const createChannel = (attrs?: Partial<ChannelSchema>) =>
  channelCollection.insertOne({
    ...DEFAULT_CHANNEL,
    _id: "channelId",
    ...attrs,
  })

export const createSubscriptions = (
  rows: Array<{ channelId: string; chatId: string }>,
) => subscriptionCollection.insertMany(rows.map(_id => ({ _id })))

export const createChatSubscription = (
  chatAttrs?: Partial<ChatSchema>,
  subscriptionAttrs?: Partial<SubscriptionSchema["_id"]>,
) =>
  Promise.all([
    createChat(chatAttrs),
    subscriptionCollection.insertOne({
      _id: { channelId: "channelId", chatId: "chatId", ...subscriptionAttrs },
    }),
  ])

export const createVideo = (attrs?: Partial<VideoSchema>) =>
  videoCollection.insertOne({
    _id: "videoId",
    publishedAt: new Date(),
    authorName: `A & <Author> "quoted" 'name'`,
    title: `A & <Title> "quoted" 'title'`,
    thumbnail: null,
    ...attrs,
  })

export const createDelivery = (attrs?: Partial<DeliverySchema>) =>
  deliveryCollection.insertOne({
    _id: { chatId: "chatId", videoId: "videoId" },
    createdAt: new Date(),
    nextAttemptAt: new Date(),
    lockedAt: null,
    status: "pending",
    attempts: 0,
    ...attrs,
  })

export const expectCounts = async (videos: number, deliveries: number) => {
  await expect(videoCollection.countDocuments()).resolves.toBe(videos)

  await expect(deliveryCollection.countDocuments()).resolves.toBe(deliveries)
}

export const expectChannel = async (
  attrs: Partial<ChannelSchema> | null,
  filter?: Filter<ChannelSchema>,
) => {
  const channel = await channelCollection.findOne({
    _id: "channelId",
    ...filter,
  })

  if (attrs === null) {
    expect(channel).toBeNull()

    return
  }

  expect(channel).toMatchObject(attrs)
}

export const expectDelivery = async (attrs: Partial<DeliverySchema>) => {
  await expect(
    deliveryCollection.findOne({
      _id: { chatId: "chatId", videoId: "videoId" },
    }),
  ).resolves.toMatchObject(attrs)
}
