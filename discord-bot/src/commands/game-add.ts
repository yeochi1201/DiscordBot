import { SlashCommandBuilder } from "discord.js";
import {
  createGame,
  getGameByName,
} from "../repositories/game-repository.js";
import type { BotCommand } from "./types.js";

export const gameAddCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("game-add")
    .setDescription("게임을 목록에 등록합니다.")
    .addStringOption((option) =>
      option
        .setName("name")
        .setDescription("등록할 게임 이름")
        .setRequired(true),
    ) as SlashCommandBuilder,

  async execute(interaction) {
    const name = interaction.options.getString("name", true);

    const existingGame = getGameByName(name);

    if (existingGame) {
      await interaction.reply({
        content: `이미 등록된 게임입니다: **${existingGame.name}**`,
        ephemeral: true,
      });

      return;
    }

    const game = createGame(name, null);

    await interaction.reply(
      `게임을 등록했습니다: **${game.name}**`,
    );
  },
};