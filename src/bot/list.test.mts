import { it, vi } from "vitest"

import { getYoutubeClient } from "../lib/__mocks__/youtube.mts"
import { type ChatSchema } from "../mongodb.mts"
import { createSubscription, expectSubscription } from "../testUtils/index.mts"

import { unsubscribeFromChannel } from "./list.mts"

it("should unsubscribe", async () => {
  await createSubscription()

  getYoutubeClient.mockReturnValue({
    subscriptions: { list: vi.fn().mockResolvedValue({ data: { items: [] } }) },
  })

  await unsubscribeFromChannel(
    {
      answerCbQuery: vi.fn(),
      editMessageText: vi.fn(),
      match: ["", "channelId"],
      state: {
        chat: {
          _id: "chatId",
          refreshToken: "refreshToken",
        } satisfies ChatSchema,
      },
    } as never,
    vi.fn(),
  )

  await expectSubscription({ expected: null })
})
