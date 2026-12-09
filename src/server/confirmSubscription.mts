import dayjs from "dayjs"
import { ValidationError } from "yup"

import { env } from "../env.mts"
import { parseSearchParams } from "../lib/http.mts"
import { channelCollection } from "../mongodb.mts"
import { schemaToConfirmSubscription } from "../schemas.mts"

import { type RequestHandler } from "./types.mts"

export const confirmSubscription: RequestHandler = async request => {
  const {
    "hub.challenge": challenge,
    "hub.mode": mode,
    "hub.topic": topic,
    "hub.verify_token": verificationToken,
  } = await parseSearchParams(schemaToConfirmSubscription, request)

  if (verificationToken !== env.HUB_VERIFICATION_TOKEN) {
    return new Response(null, { status: 403 })
  }

  const channelId = new URL(topic).searchParams.get("channel_id")

  if (!channelId) {
    throw new ValidationError("Invalid topic")
  }

  if (mode === "subscribe") {
    await channelCollection.updateOne(
      { _id: channelId, lastRequestedAt: { $type: "date" } },
      {
        $set: {
          nextAttemptAt: dayjs().add(env.DAYS_TO_RESUBSCRIBE, "d").toDate(),
          lastConfirmedAt: new Date(),
        },
      },
    )
  } else {
    await channelCollection.deleteOne({ _id: channelId })
  }

  return new Response(challenge, { headers: { "Content-Type": "text/plain" } })
}
