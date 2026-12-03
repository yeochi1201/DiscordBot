import { gameAddCommand, gameListCommand } from "./game-api.ts";
import { pingCommand } from "./ping.js";
import type { BotCommand } from "./types.js";

export const commands: BotCommand[] = [
  pingCommand,
  gameAddCommand,
  gameListCommand,
];