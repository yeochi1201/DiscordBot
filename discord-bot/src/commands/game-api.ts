import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} from "discord.js";
import {
  getAllGames,
} from "../repositories/game-repository.ts";
import type { BotCommand } from "./types.ts";

export const gameAddCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("game-add")
    .setDescription("게임 등록 화면을 엽니다.") as SlashCommandBuilder,

  async execute(interaction) {
    await interaction.reply({
      content: "아래 버튼을 눌러 게임 이름을 입력하세요.",
      components: [gameCreateButtons()],
    });
  },
};

export function gameCreateButtons(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("game:create")
      .setLabel("게임 등록")
      .setStyle(ButtonStyle.Primary),
  );
}

export function gameListEmbed(): EmbedBuilder {
  const games = getAllGames();
  return new EmbedBuilder()
    .setTitle("등록된 게임")
    .setDescription(games.length > 0 ? games.map((game) => `• ${game.name}`).join("\n") : "등록된 게임이 없습니다.")
    .setColor(0x5865f2);
}

export function gameListButtons(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("game:create")
      .setLabel("게임 등록")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("game:refresh")
      .setLabel("새로고침")
      .setStyle(ButtonStyle.Secondary),
  );
}

export const gameListCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("game-list")
    .setDescription("등록된 게임 목록을 확인합니다.") as SlashCommandBuilder,

  async execute(interaction) {
    await interaction.reply({
      embeds: [gameListEmbed()],
      components: [gameListButtons()],
    });
  },
};
