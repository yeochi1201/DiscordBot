import "dotenv/config";
import {
  Client, 
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder 
} from "discord.js";
import "./db/database.js";

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;

if (!token || !clientId || !guildId) {
  throw new Error("Missing required environment variables.");
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const commands = [new SlashCommandBuilder().setName("ping").setDescription("Replies with Pong!")].map((command) => command.toJSON());

const rest = new REST({ version: "10" } ).setToken(token);

await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}!`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "ping") {
    await interaction.reply("Pong!");
  }
});

await client.login(token);
