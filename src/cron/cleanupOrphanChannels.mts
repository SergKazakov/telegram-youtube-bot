import * as db from "../mongodb/index.mts"

export const cleanupOrphanChannels = () => db.channel.cleanupOrphans()
