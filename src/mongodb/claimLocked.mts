import dayjs from "dayjs"
import {
  type Collection,
  type Document,
  type Filter,
  type Sort,
  type UpdateFilter,
} from "mongodb"

import { env } from "../env.mts"

export async function* claimLocked<T extends Document>({
  collection,
  lockField,
  filter,
  sort,
  now,
}: {
  collection: Collection<T>
  lockField: string
  filter?: Filter<T>
  sort?: Sort
  now: Date
}) {
  const lockThreshold = dayjs(now)
    .subtract(env.MINUTES_TO_STALE_LOCK, "m")
    .toDate()

  let claimed = 0

  for (;;) {
    if (claimed >= 500) {
      break
    }

    const document = await collection.findOneAndUpdate(
      {
        ...filter,
        $or: [{ [lockField]: null }, { [lockField]: { $lte: lockThreshold } }],
      } as Filter<T>,
      { $set: { [lockField]: now } } as UpdateFilter<T>,
      { sort, returnDocument: "after" },
    )

    if (!document) {
      break
    }

    ++claimed

    yield document
  }
}
