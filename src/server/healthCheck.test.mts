import { expect, it } from "vitest"

import { setupServer } from "../testUtils/index.mts"

const client = setupServer()

it("should return 204", async () => {
  const { status } = await client.head("/healthcheck")

  expect(status).toBe(204)
})
