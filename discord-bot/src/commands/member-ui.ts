import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
  UserSelectMenuBuilder,
} from "discord.js";
import { getMembers } from "../repositories/game-repository.js";
import type { BotCommand } from "./types.js";

export function memberListEmbed(): EmbedBuilder {
  const members = getMembers();
  const description = members.length === 0
    ? "등록된 멤버가 없습니다."
    : members.map((member) =>
      `${member.isActive ? "🟢" : "⚪"} **#${member.id} ${member.nickname}** · ${member.role} · <@${member.discordUserId}>`,
    ).join("\n");

  return new EmbedBuilder()
    .setTitle("멤버 관리")
    .setDescription(description)
    .setColor(0x5865f2);
}

export function memberPanelComponents(): Array<
  ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<UserSelectMenuBuilder>
> {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("member:add")
      .setLabel("멤버 추가")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("member:list")
      .setLabel("목록 새로고침")
      .setStyle(ButtonStyle.Secondary),
    ),
    new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId("member:select")
        .setPlaceholder("수정 또는 삭제할 멤버 선택")
        .setMinValues(1)
        .setMaxValues(1),
    ),
  ];
}

export function memberActionButtons(memberId: number): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`member:edit:${memberId}`)
      .setLabel("수정")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`member:delete:${memberId}`)
      .setLabel("삭제")
      .setStyle(ButtonStyle.Danger),
  );
}

export const memberPanelCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("member-panel")
    .setDescription("멤버와 역할을 관리하는 화면을 엽니다.") as SlashCommandBuilder,

  async execute(interaction) {
    await interaction.reply({
      embeds: [memberListEmbed()],
      components: memberPanelComponents(),
    });
  },
};
