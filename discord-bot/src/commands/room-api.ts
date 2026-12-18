import { SlashCommandBuilder } from "discord.js";
import {
  addRoomMember,
  createRoom,
  ensureMember,
  getGameByName,
  getRoomRecruitmentState,
  setRoomMessageId,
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

function parseDate(value: string, label: string): string {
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
    .setDescription("게임 모집방을 생성합니다.")
    .addStringOption((option) =>
      option.setName("game").setDescription("게임 이름").setRequired(true),
    )
    .addStringOption((option) =>
      option.setName("title").setDescription("모집 제목").setRequired(true),
    )
    .addIntegerOption((option) =>
      option
        .setName("max-members")
        .setDescription("필요한 모집 인원")
        .setMinValue(1)
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName("starts-at")
        .setDescription("게임 시작 (예: 21:00 또는 12/19 21:00)")
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName("deadline")
        .setDescription("모집 마감 (예: 20:30 또는 12/19 20:30)")
        .setRequired(true),
    )
    .addBooleanOption((option) =>
      option
        .setName("create-thread")
        .setDescription("모집 성공 시 스레드를 생성할지 여부")
        .setRequired(true),
    ) as SlashCommandBuilder,

  async execute(interaction) {
    const gameName = interaction.options.getString("game", true);
    const game = getGameByName(gameName);

    if (!game) {
      await interaction.reply({
        content: `등록된 게임을 찾을 수 없습니다: **${gameName}**`,
        ephemeral: true,
      });
      return;
    }

    const gameStartAt = parseDate(
      interaction.options.getString("starts-at", true),
      "게임 시작 시간",
    );
    const recruitmentDeadlineAt = parseDate(
      interaction.options.getString("deadline", true),
      "모집 마감 시간",
    );

    if (recruitmentDeadlineAt >= gameStartAt) {
      throw new Error("모집 마감 시간은 게임 시작 시간보다 빨라야 합니다.");
    }

    const owner = ensureMember(interaction.user.id, interaction.user.displayName);
    const roomId = createRoom({
      gameId: game.id,
      ownerId: owner.id,
      title: interaction.options.getString("title", true),
      maxMembers: interaction.options.getInteger("max-members", true),
      createThread: interaction.options.getBoolean("create-thread", true),
      discordChannelId: interaction.channelId,
      scheduledAt: gameStartAt,
      recruitmentDeadlineAt,
    });
    addRoomMember(roomId, owner.id);

    const reply = await interaction.reply({
      content: [
        `모집방 #${roomId}을 생성했습니다: **${game.name}**`,
        `게임 시작: <t:${Math.floor(new Date(gameStartAt).getTime() / 1000)}:F>`,
        `모집 마감: <t:${Math.floor(new Date(recruitmentDeadlineAt).getTime() / 1000)}:F>`,
      ].join("\n"),
      fetchReply: true,
    });

    setRoomMessageId(roomId, reply.id);
  },
};

export const roomJoinCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("room-join")
    .setDescription("모집방에 참가합니다.")
    .addIntegerOption((option) =>
      option.setName("room-id").setDescription("모집방 ID").setRequired(true),
    ) as SlashCommandBuilder,

  async execute(interaction) {
    const roomId = interaction.options.getInteger("room-id", true);
    const state = getRoomRecruitmentState(roomId);

    if (!state || state.status !== "OPEN") {
      await interaction.reply({
        content: "참가할 수 있는 모집방이 아닙니다.",
        ephemeral: true,
      });
      return;
    }

    const member = ensureMember(interaction.user.id, interaction.user.displayName);
    const result = addRoomMember(roomId, member.id);

    const message = {
      ADDED: `모집방 #${roomId}에 참가했습니다.`,
      ALREADY_JOINED: "이미 참가한 모집방입니다.",
      FULL: "모집 인원이 이미 모두 찼습니다.",
      CLOSED: "더 이상 참가할 수 없는 모집방입니다.",
    }[result];

    await interaction.reply({
      content: message,
      ephemeral: true,
    });
  },
};

export const roomStatusCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("room-status")
    .setDescription("모집방 상태를 확인합니다.")
    .addIntegerOption((option) =>
      option.setName("room-id").setDescription("모집방 ID").setRequired(true),
    ) as SlashCommandBuilder,

  async execute(interaction) {
    const roomId = interaction.options.getInteger("room-id", true);
    const state = getRoomRecruitmentState(roomId);

    if (!state) {
      await interaction.reply({ content: "모집방을 찾을 수 없습니다.", ephemeral: true });
      return;
    }

    await interaction.reply({
      content: [
        `모집방 #${roomId}`,
        `상태: **${state.status}**`,
        `인원: **${state.memberCount}/${state.maxMembers}**`,
        `게임 시작: <t:${Math.floor(new Date(state.gameStartAt).getTime() / 1000)}:F>`,
        `모집 마감: <t:${Math.floor(new Date(state.recruitmentDeadlineAt).getTime() / 1000)}:F>`,
      ].join("\n"),
      ephemeral: true,
    });
  },
};

