import axios from "axios"

import { env } from "../env.mts"
import type * as db from "../mongodb/index.mts"

import { createHmac } from "./crypto.mts"
import * as youtube from "./youtube.mts"

export const callbackUrl = `${env.PUBLIC_URL}/pubsubhubbub`

export const signHub = (body: string) =>
  `sha1=${createHmac(body, env.HUB_SECRET, "sha1")}`

export const subscribeToChannel = (id: db.channel.Id) =>
  axios.post(
    "https://pubsubhubbub.appspot.com",
    new URLSearchParams([
      ["hub.callback", callbackUrl],
      ["hub.mode", "subscribe"],
      ["hub.secret", env.HUB_SECRET],
      ["hub.topic", youtube.buildFeedUrlToSubscribe(id)],
      ["hub.verify_token", env.HUB_VERIFICATION_TOKEN],
      ["hub.verify", "async"],
    ]),
    { timeout: env.HUB_TIMEOUT },
  )
