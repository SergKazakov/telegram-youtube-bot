import { type youtube_v3 as youtubeV3 } from "@googleapis/youtube"
import { youtube } from "@googleapis/youtube"
import axios from "axios"

import { env } from "../env.mts"
import type * as db from "../mongodb/index.mts"
import { type FeedEntry } from "../schemas.mts"

import { getOAuth2Client } from "./oauth.mts"

const getClient = (refreshToken: string) => {
  const auth = getOAuth2Client()

  auth.setCredentials({ refresh_token: refreshToken })

  return youtube({ version: "v3", auth })
}

type ListParams = Partial<youtubeV3.Params$Resource$Subscriptions$List>

const fetchSubscriptions = async (
  client: ReturnType<typeof getClient>,
  params?: ListParams,
) => {
  const { data } = await client.subscriptions.list({
    maxResults: 50,
    mine: true,
    order: "alphabetical",
    part: ["snippet"],
    ...params,
  })

  return {
    items: data.items
      ? data.items.reduce<{ channelId: db.channel.Id; title: string }[]>(
          (acc, it) => {
            const channelId = it.snippet?.resourceId?.channelId

            const title = it.snippet?.title

            if (channelId && title) {
              acc.push({ channelId, title })
            }

            return acc
          },
          [],
        )
      : [],
    nextPageToken: data.nextPageToken,
  }
}

export const getSubscriptionPage = async (
  refreshToken: string,
  params?: ListParams,
) => fetchSubscriptions(getClient(refreshToken), params)

export const iterateOverSubscriptions = async function* (refreshToken: string) {
  const client = getClient(refreshToken)

  let pageToken: youtubeV3.Schema$SubscriptionListResponse["nextPageToken"]

  do {
    const { items, nextPageToken } = await fetchSubscriptions(client, {
      ...(pageToken && { pageToken }),
    })

    yield* items

    pageToken = nextPageToken
  } while (pageToken)
}

export const deleteSubscription = async (
  refreshToken: string,
  channelId: db.channel.Id,
) => {
  const client = getClient(refreshToken)

  const {
    data: { items },
  } = await client.subscriptions.list({
    forChannelId: channelId,
    mine: true,
    part: ["id"],
  })

  const id = items?.[0]?.id

  if (id) {
    await client.subscriptions.delete({ id })
  }
}

export const isRefreshTokenValid = async (refreshToken: string) => {
  try {
    await getClient(refreshToken).channels.list({
      mine: true,
      maxResults: 1,
      part: ["id"],
    })

    return true
  } catch (error) {
    if (Error.isError(error) && error.message === "invalid_grant") {
      return false
    }

    throw error
  }
}

export const getEntries = async (channelId: db.channel.Id) => {
  const { data } = await axios<string>(buildFeedUrlToPoll(channelId), {
    timeout: env.FEED_TIMEOUT,
  })

  const {
    feed: { entry },
  } = Bun.XML.parse(data.trim()) as unknown as {
    feed: { entry?: FeedEntry | FeedEntry[] }
  }

  return entry ? (Array.isArray(entry) ? entry : [entry]) : []
}

export const baseUrl = "https://www.youtube.com"

export const buildChannelUrl = (channelId: db.channel.Id) =>
  `${baseUrl}/channel/${channelId}`

export const buildFeedUrlToPoll = (channelId: db.channel.Id) =>
  `${baseUrl}/feeds/videos.xml?channel_id=${channelId}`

export const buildFeedUrlToSubscribe = (channelId: db.channel.Id) =>
  `${baseUrl}/xml/feeds/videos.xml?channel_id=${channelId}`

export const buildVideoUrl = (videoId: db.video.Id) =>
  `${baseUrl}/watch?v=${videoId}`

export const buildThumbnailUrl = (
  videoId: db.video.Id,
  quality: "maxresdefault" | "hqdefault",
) => `https://img.youtube.com/vi/${videoId}/${quality}.jpg`

export const getVideoThumbnail = async (videoId: db.video.Id) => {
  for (const quality of ["maxresdefault", "hqdefault"] as const) {
    const url = buildThumbnailUrl(videoId, quality)

    try {
      await axios.head(url, { timeout: env.THUMBNAIL_TIMEOUT })

      return url
    } catch {}
  }

  return null
}
