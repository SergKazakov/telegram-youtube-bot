import dayjs from "dayjs"

import { env } from "../env.mts"
import { callbackUrl, subscribeToChannel } from "../lib/hub.mts"
import * as db from "../mongodb/index.mts"

export const subscribeToChannels = async (
  subscribe: typeof subscribeToChannel = subscribeToChannel,
) => {
  const now = new Date()

  for await (const { _id } of db.channel.claimToSubscribe(now)) {
    let lastRequestedAt: Date | undefined

    let minutesToNextAttempt = env.MINUTES_TO_CONFIRM_SUBSCRIPTION

    try {
      await subscribe(_id)

      lastRequestedAt = new Date()
    } catch (error) {
      console.error(
        `Failed to subscribe to ${_id}:`,
        Error.isError(error) ? error.message : error,
      )

      minutesToNextAttempt = env.MINUTES_TO_RETRY_SUBSCRIPTION
    }

    await db.channel.updateAfterSubscriptionRequest({
      _id,
      callbackUrl,
      lastRequestedAt,
      nextAttemptAt: dayjs().add(minutesToNextAttempt, "m").toDate(),
    })
  }
}
