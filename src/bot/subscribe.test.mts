import { Context, Telegram } from "telegraf"
import { expect, it, vi } from "vitest"

import { getYoutubeClient } from "../lib/__mocks__/youtube.mts"
import {
  DEFAULT_CHANNEL,
  channelCollection,
  subscriptionCollection,
} from "../mongodb.mts"
import { createSubscription, expectSubscription } from "../testUtils/index.mts"

import { subscribe } from "./subscribe.mts"

const setYoutubeSubscriptions = (channelIds: string[]) =>
  getYoutubeClient.mockReturnValue({
    subscriptions: {
      list: vi
        .fn()
        .mockResolvedValue({
          data: {
            items: channelIds.map(channelId => ({
              snippet: { resourceId: { channelId }, title: "foo" },
            })),
          },
        }),
    },
  })

const createContext = () => {
  const ctx = new Context<Context["update"]>(
    {
      update_id: 0,
      message: {
        message_id: 0,
        date: 0,
        chat: { id: 0, type: "private", first_name: "" },
        from: { id: 0, is_bot: false, first_name: "" },
        text: "/subscribe",
        entities: [{ offset: 0, length: 0, type: "bot_command" }],
      },
    },
    new Telegram(""),
    {
      id: 0,
      is_bot: true,
      first_name: "",
      username: "",
      can_join_groups: true,
      can_read_all_group_messages: false,
      supports_inline_queries: false,
    },
  )

  ctx.reply = vi.fn()

  ctx.state.chat = { _id: "0", refreshToken: "refreshToken" }

  return ctx
}

it("should delete stale subscriptions when youtube subscriptions are empty", async () => {
  await createSubscription({ _id: { channelId: "0", chatId: "0" } })

  setYoutubeSubscriptions([])

  const ctx = createContext()

  await subscribe(ctx, vi.fn())

  expect(ctx.reply).toHaveBeenCalledWith("Queued 0 channels for subscription")

  await expectSubscription({
    filter: { _id: { channelId: "0", chatId: "0" } },
    expected: null,
  })
})

it("should subscribe to channels and delete stale subscriptions", async () => {
  await createSubscription({ _id: { channelId: "0", chatId: "0" } })

  await createSubscription({ _id: { channelId: "1", chatId: "0" } })

  await createSubscription({ _id: { channelId: "0", chatId: "1" } })

  setYoutubeSubscriptions(["1", "2"])

  const ctx = createContext()

  await subscribe(ctx, vi.fn())

  expect(ctx.reply).toHaveBeenCalledWith("Queued 2 channels for subscription")

  const expected = { ...DEFAULT_CHANNEL, nextAttemptAt: expect.any(Date) }

  await expect(
    channelCollection.find().sort({ _id: 1 }).toArray(),
  ).resolves.toEqual([
    { ...expected, _id: "1" },
    { ...expected, _id: "2" },
  ])

  await expect(
    subscriptionCollection
      .find()
      .sort({ "_id.chatId": 1, "_id.channelId": 1 })
      .toArray(),
  ).resolves.toEqual([
    { _id: { channelId: "1", chatId: "0" } },
    { _id: { channelId: "2", chatId: "0" } },
    { _id: { channelId: "0", chatId: "1" } },
  ])
})
