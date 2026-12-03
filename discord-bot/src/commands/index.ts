import { gameAddCommand } from "./game-add.js";
import { pingCommand } from "./ping.js";
import type { BotCommand } from "./types.js";

export const commands: BotCommand[] = [
  pingCommand,
  gameAddCommand,
];