import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from "discord.js";
import {
  addRoomMember,
  ensureMember,
  getRoomRecruitmentState,
} from "../repositories/game-repository.ts";
import type { BotCommand } from "./types.ts";

function getSeoulDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.year}-${values.month}-${values.day}`;
}

export function parseDate(value: string, label: string): string {
  const trimmed = value.trim();
  let dateValue = trimmed;

  const shortTime = /^(\d{1,2}):(\d{2})$/u.exec(trimmed);
  const shortDateTime = /^(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})$/u.exec(trimmed);

  if (shortTime) {
    dateValue = `${getSeoulDate()}T${shortTime[1].padStart(2, "0")}:${shortTime[2]}:00+09:00`;
  } else if (shortDateTime) {
    const year = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Seoul",
      year: "numeric",
    }).format(new Date());
    dateValue = `${year}-${shortDateTime[1].padStart(2, "0")}-${shortDateTime[2].padStart(2, "0")}T${shortDateTime[3].padStart(2, "0")}:${shortDateTime[4]}:00+09:00`;
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`${label}은 21:00, 12/19 21:00 또는 ISO 형식으로 입력해주세요.`);
  }

  return date.toISOString();
}

export const roomCreateCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("room-create")
    .setDescription("모집방 생성 화면을 엽니다.") as SlashCommandBuilder,

  async execute(interaction) {
    await interaction.reply({
      content: "아래 버튼을 눌러 모집방 정보를 입력하세요.",
      components: [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId("room:create")
            .setLabel("모집방 만들기")
            .setStyle(ButtonStyle.Primary),
        ),
      ],
    });
  },
};

export const roomJoinCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("room-join")
    .setDescription("모집방 참가 화면을 엽니다.") as SlashCommandBuilder,

  async execute(interaction) {
    await interaction.reply({
      content: "아래 버튼을 눌러 참가할 모집방 ID를 입력하세요.",
      components: [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId("room:join-form")
            .setLabel("모집방 참가")
            .setStyle(ButtonStyle.Success),
        ),
      ],
    });
  },
};

export const roomStatusCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("room-status")
    .setDescription("모집방 상태 화면을 엽니다.") as SlashCommandBuilder,

  async execute(interaction) {
    await interaction.reply({
      content: "아래 버튼을 눌러 확인할 모집방 ID를 입력하세요.",
      components: [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId("room:status-form")
            .setLabel("상태 확인")
            .setStyle(ButtonStyle.Secondary),
        ),
      ],
    });
  },
};

