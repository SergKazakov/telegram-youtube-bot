import { parseArgs } from "node:util"

const {
  values: { healthcheck },
} = parseArgs({
  args: Bun.argv,
  options: { healthcheck: { type: "boolean" } },
  strict: true,
  allowPositionals: true,
})

if (healthcheck) {
  try {
    const { default: axios } = await import("axios")

    const { env } = await import("./env.mts")

    await axios.head(`http://localhost:${env.PORT}/healthcheck`)
  } catch {
    process.exitCode = 1
  }
} else {
  const { startBot } = await import("./bot/index.mts")

  const { setupCron } = await import("./cron/index.mts")

  const { setupDatabase } = await import("./mongodb.mts")

  const { createServer } = await import("./server/createServer.mts")

  await setupDatabase()

  setupCron()

  const server = createServer()

  console.log(`Listening on ${server.url.port}`)

  await startBot()
}
