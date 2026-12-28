import { vi } from "vitest"

import type * as Youtube from "../youtube.mts"

export const {
  buildChannelUrl,
  buildFeedUrlToPoll,
  buildFeedUrlToSubscribe,
  buildThumbnailUrl,
  buildVideoUrl,
  baseUrl,
} = await vi.importActual<typeof Youtube>("../youtube.mts")

export const getSubscriptionPage = vi.fn<typeof Youtube.getSubscriptionPage>()

export const iterateOverSubscriptions =
  vi.fn<typeof Youtube.iterateOverSubscriptions>()

export const deleteSubscription = vi.fn<typeof Youtube.deleteSubscription>()

export const isRefreshTokenValid = vi.fn<typeof Youtube.isRefreshTokenValid>()

export const getVideoThumbnail = vi
  .fn<typeof Youtube.getVideoThumbnail>()
  .mockResolvedValue(null)
