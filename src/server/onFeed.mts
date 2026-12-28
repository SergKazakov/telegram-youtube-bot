import { processChannel } from "../cron/pollChannels.mts"
import { safeEqual } from "../lib/crypto.mts"
import { signHub } from "../lib/hub.mts"
import * as db from "../mongodb/index.mts"
import { schemaToHandleNotification } from "../schemas.mts"

const getEntry = async (input: string) => {
  try {
    const { feed } = await schemaToHandleNotification.validate(
      Bun.XML.parse(input.trim()),
    )

    return feed.entry
  } catch {
    return null
  }
}

export const onFeed = async (request: Bun.BunRequest) => {
  const rawBody = await request.text()

  const signature = request.headers.get("x-hub-signature")

  if (!(signature && safeEqual(signHub(rawBody), signature))) {
    return new Response(null, { status: 403 })
  }

  console.log(rawBody)

  const entry = await getEntry(rawBody)

  const channel = entry ? await db.channel.getById(entry["yt:channelId"]) : null

  if (channel) {
    await processChannel({ channel, entries: [entry!], markPolled: false })
  }

  return new Response(null, { status: 204 })
}
