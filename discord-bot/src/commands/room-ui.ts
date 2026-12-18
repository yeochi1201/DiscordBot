import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} from "discord.js";
import { getRoomRecruitmentState } from "../repositories/game-repository.js";
import type { BotCommand } from "./types.js";

export function roomPanelEmbed(roomId: number): EmbedBuilder {
  const state = getRoomRecruitmentState(roomId);

  if (!state) {
    return new EmbedBuilder()
      .setColor(0xed4245)
      .setTitle("모집방을 찾을 수 없습니다.");
  }

  return new EmbedBuilder()
    .setColor(state.status === "OPEN" ? 0x57f287 : 0x747f8d)
    .setTitle(`모집방 #${roomId}`)
    .addFields(
      { name: "상태", value: state.status, inline: true },
      { name: "인원", value: `${state.memberCount}/${state.maxMembers}`, inline: true },
      {
        name: "게임 시작",
        value: `<t:${Math.floor(new Date(state.gameStartAt).getTime() / 1000)}:F>`,
      },
      {
        name: "모집 마감",
        value: `<t:${Math.floor(new Date(state.recruitmentDeadlineAt).getTime() / 1000)}:F>`,
      },
    );
}

export function roomPanelButtons(roomId: number): ActionRowBuilder<ButtonBuilder> {
  const state = getRoomRecruitmentState(roomId);
  const disabled = state?.status !== "OPEN";

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`room:join:${roomId}`)
      .setLabel("참가하기")
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`room:status:${roomId}`)
      .setLabel("상태 새로고침")
      .setStyle(ButtonStyle.Secondary),
  );
}

export const roomPanelCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("room-panel")
    .setDescription("모집방을 버튼으로 관리할 패널을 표시합니다.")
    .addIntegerOption((option) =>
      option.setName("room-id").setDescription("모집방 ID").setRequired(true),
    ) as SlashCommandBuilder,

  async execute(interaction) {
    const roomId = interaction.options.getInteger("room-id", true);

    await interaction.reply({
      embeds: [roomPanelEmbed(roomId)],
      components: [roomPanelButtons(roomId)],
    });
  },
};

