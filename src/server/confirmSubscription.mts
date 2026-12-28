import dayjs from "dayjs"
import { ValidationError } from "yup"

import { env } from "../env.mts"
import { parseSearchParams } from "../lib/http.mts"
import * as db from "../mongodb/index.mts"
import { schemaToConfirmSubscription } from "../schemas.mts"

export const confirmSubscription = async (request: Bun.BunRequest) => {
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
    await db.channel.confirmSubscription({
      _id: channelId,
      nextAttemptAt: dayjs().add(env.DAYS_TO_RESUBSCRIBE, "d").toDate(),
      lastConfirmedAt: new Date(),
    })
  }

  return new Response(challenge, { headers: { "Content-Type": "text/plain" } })
}
