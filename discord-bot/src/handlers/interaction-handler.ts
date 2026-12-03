import type { Client } from "discord.js";
import { commands } from "../commands/index.js";

const commandMap = new Map(
  commands.map((command) => [command.data.name, command]),
);

export function registerInteractionHandler(client: Client): void {
  client.on("interactionCreate", async (interaction) => {
    if (!interaction.isChatInputCommand()) {
      return;
    }

    const command = commandMap.get(interaction.commandName);

    if (!command) {
      return;
    }

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(error);

      const message = "명령어 실행 중 오류가 발생했습니다.";

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: message,
          ephemeral: true,
        });
      } else {
        await interaction.reply({
          content: message,
          ephemeral: true,
        });
      }
    }
  });
}