import * as db from "../mongodb/index.mts"

export const healthCheck = async () => {
  let status = 204

  try {
    await db.ping()
  } catch {
    status = 503
  }

  return new Response(null, { status })
}
