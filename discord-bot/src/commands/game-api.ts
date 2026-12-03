import { SlashCommandBuilder } from "discord.js";
import {
  createGame,
  getGameByName,
  getAllGames,
} from "../repositories/game-repository.ts";
import type { BotCommand } from "./types.ts";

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

export const gameListCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("game-list")
    .setDescription("등록된 게임 목록을 확인합니다.") as SlashCommandBuilder,

  async execute(interaction) {
    const games = getAllGames();

    if (games.length === 0) {
      await interaction.reply({
        content: "등록된 게임이 없습니다.",
        ephemeral: true,
      });
      return;
    }
    
    const gameList = games.map((game) => `- ${game.name}`).join("\n");
    await interaction.reply({
      content: `등록된 게임 목록:\n${gameList}`,
      ephemeral: true,
    });
  },
};