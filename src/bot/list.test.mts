import { it, vi } from "vitest"

import * as youtube from "../lib/__mocks__/youtube.mts"
import type * as db from "../mongodb/index.mts"
import { createSubscription, expectSubscription } from "../testUtils/index.mts"

import { unsubscribeFromChannel } from "./list.mts"

it("should unsubscribe", async () => {
  await createSubscription()

  youtube.getSubscriptionPage.mockResolvedValue({
    items: [],
    nextPageToken: undefined,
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
        } satisfies db.chat.Schema,
      },
    } as never,
    vi.fn(),
  )

  await expectSubscription({ expected: null })
})
