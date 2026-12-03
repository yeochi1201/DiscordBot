import { REST, Routes } from "discord.js";
import { commands } from "../commands/index.ts";

export async function registerCommands(
  token: string,
  clientId: string,
  guildId: string,
): Promise<void> {
  const rest = new REST({ version: "10" }).setToken(token);

  await rest.put(
    Routes.applicationGuildCommands(clientId, guildId),
    {
      body: commands.map((command) => command.data.toJSON()),
    },
  );

  console.log("Slash commands registered.");
}