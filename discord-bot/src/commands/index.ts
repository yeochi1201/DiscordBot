import { gameAddCommand, gameListCommand } from "./game-api.ts";
import { pingCommand } from "./ping.js";
import {
  roomCreateCommand,
  roomJoinCommand,
  roomStatusCommand,
} from "./room-api.js";
import { roomPanelCommand } from "./room-ui.js";
import { memberPanelCommand } from "./member-ui.js";
import type { BotCommand } from "./types.js";

export const commands: BotCommand[] = [
  pingCommand,
  gameAddCommand,
  gameListCommand,
  roomCreateCommand,
  roomJoinCommand,
  roomStatusCommand,
  roomPanelCommand,
  memberPanelCommand,
];
