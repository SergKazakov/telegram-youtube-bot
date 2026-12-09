import { vi } from "vitest"

export const bot = {
  botInfo: { username: "username" },
  handleUpdate: vi.fn(),
  telegram: { sendMessage: vi.fn(), sendPhoto: vi.fn() },
}
