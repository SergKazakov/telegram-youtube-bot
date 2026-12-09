import { ValidationError } from "yup"

import { env } from "../env.mts"

import { confirmSubscription } from "./confirmSubscription.mts"
import { healthCheck } from "./healthCheck.mts"
import { oAuth2Callback } from "./oAuth2Callback.mts"
import { onFeed } from "./onFeed.mts"
import { onTelegramWebhook } from "./onTelegramWebhook.mts"

export const createServer = (unix?: string) =>
  Bun.serve({
    ...(unix ? { unix } : { port: env.PORT }),
    routes: {
      "/healthcheck": { HEAD: healthCheck },
      "/oauth2callback": { GET: oAuth2Callback },
      "/pubsubhubbub": { GET: confirmSubscription, POST: onFeed },
      "/telegram/webhook": { POST: onTelegramWebhook },
    },
    error(error) {
      console.error(error)

      return new Response(null, {
        status: error instanceof ValidationError ? 400 : 500,
      })
    },
  })
