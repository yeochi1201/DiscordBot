import "dotenv/config";
import {
  Client,
  Events,
  GatewayIntentBits,
} from "discord.js";
import "./db/database.js";
import { runMigrations } from "./db/migrations.js";
import { registerCommands } from "./handlers/command-registration.js";
import { registerInteractionHandler } from "./handlers/interaction-handler.js";
import { registerRoomScheduler } from "./handlers/room-scheduler.js";

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;

if (!token || !clientId || !guildId) {
  throw new Error(
    "DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID must be set.",
  );
}

runMigrations();

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

registerInteractionHandler(client);

client.once(Events.ClientReady, async (readyClient) => {
  await registerCommands(token, clientId, guildId);
  registerRoomScheduler(client);

  console.log(`Logged in as ${readyClient.user.tag}!`);
});

await client.login(token);
