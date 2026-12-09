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

    await axios.head(`http://localhost:${env.PORT}/healthcheck`, {
      timeout: env.HEALTHCHECK_TIMEOUT,
    })
  } catch {
    process.exitCode = 1
  }
} else {
  const { startBot } = await import("./bot/index.mts")

  const { setupCron } = await import("./cron/index.mts")

  const { closeDatabase, setupDatabase } = await import("./mongodb.mts")

  const { createServer } = await import("./server/createServer.mts")

  await setupDatabase()

  const stopCron = setupCron()

  await startBot()

  const server = createServer()

  console.log(`Listening on ${server.url.port}`)

  let shutdownPromise: Promise<void> | undefined

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, async () => {
      shutdownPromise ??= (async () => {
        try {
          await Promise.all([server.stop(), stopCron()])
        } finally {
          await closeDatabase()
        }
      })()

      await shutdownPromise
    })
  }
}
