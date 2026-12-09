import { beforeAll, beforeEach, vi } from "vitest"

Bun.env.MONGODB_URL = `${Bun.env.MONGODB_CONNECTION_STRING}/${Bun.env.VITEST_POOL_ID}`

vi.mock("../bot/index.mts")

vi.mock("../lib/oauth.mts")

vi.mock("../lib/youtube.mts")

let cleanup: () => Promise<void>

beforeAll(async () => {
  const {
    cleanup: _,
    closeDatabase,
    setupDatabase,
  } = await import("../mongodb.mts")

  cleanup = _

  await setupDatabase()

  return () => closeDatabase()
})

beforeEach(() => cleanup())
