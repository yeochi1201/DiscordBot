import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type ModalSubmitInteraction,
  type UserSelectMenuInteraction,
} from "discord.js";
import { commands } from "../commands/index.js";
import { gameListButtons, gameListEmbed } from "../commands/game-api.js";
import {
  memberActionButtons,
  memberListEmbed,
  memberPanelComponents,
} from "../commands/member-ui.js";
import { parseDate } from "../commands/room-api.js";
import { roomPanelButtons, roomPanelEmbed } from "../commands/room-ui.js";
import {
  addRoomMember,
  createRoom,
  ensureMember,
  createGame,
  createMember,
  deactivateMember,
  getGameByName,
  getMemberByDiscordUserId,
  getMemberById,
  getRoomRecruitmentState,
  setRoomMessageId,
  updateMember,
} from "../repositories/game-repository.js";
import type { MemberRole } from "../repositories/game-repository.js";

const commandMap = new Map(
  commands.map((command) => [command.data.name, command]),
);

const memberRoles = ["SUPER_ADMIN", "ADMIN", "MEMBER", "GUEST"] as const;

function parseMemberRole(value: string): MemberRole {
  const role = value.trim().toUpperCase();

  if (!memberRoles.includes(role as MemberRole)) {
    throw new Error("역할은 SUPER_ADMIN, ADMIN, MEMBER, GUEST 중 하나여야 합니다.");
  }

  return role as MemberRole;
}

function memberModal(
  customId: string,
  member?: { discordUserId: string; nickname: string; role: MemberRole },
): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId(customId)
    .setTitle(member ? "멤버 수정" : "멤버 추가");
  const discordUserId = new TextInputBuilder()
    .setCustomId("discord-user-id")
    .setLabel("Discord 사용자 ID")
    .setPlaceholder("예: 123456789012345678")
    .setStyle(TextInputStyle.Short)
    .setRequired(true);
  const nickname = new TextInputBuilder()
    .setCustomId("nickname")
    .setLabel("닉네임")
    .setStyle(TextInputStyle.Short)
    .setRequired(true);
  const role = new TextInputBuilder()
    .setCustomId("role")
    .setLabel("역할")
    .setPlaceholder("SUPER_ADMIN / ADMIN / MEMBER / GUEST")
    .setStyle(TextInputStyle.Short)
    .setRequired(true);

  if (member) {
    discordUserId.setValue(member.discordUserId).setRequired(false).setPlaceholder("");
    nickname.setValue(member.nickname);
    role.setValue(member.role);
  }

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(discordUserId),
    new ActionRowBuilder<TextInputBuilder>().addComponents(nickname),
    new ActionRowBuilder<TextInputBuilder>().addComponents(role),
  );
  return modal;
}

function getRoomId(customId: string): number {
  const roomId = Number(customId.split(":").at(-1));

  if (!Number.isInteger(roomId)) {
    throw new Error("잘못된 모집방 ID입니다.");
  }

  return roomId;
}

async function handleButton(interaction: ButtonInteraction): Promise<void> {
  if (interaction.customId === "room:create") {
    const modal = new ModalBuilder()
      .setCustomId("room:create-modal")
      .setTitle("모집방 만들기");

    const fields = [
      ["game", "게임 이름", "등록된 게임 이름", TextInputStyle.Short],
      ["title", "모집 제목", "예: 금요일 레이드", TextInputStyle.Short],
      ["max-members", "필요 인원", "숫자만 입력", TextInputStyle.Short],
      ["starts-at", "게임 시작", "21:00 또는 12/19 21:00", TextInputStyle.Short],
      ["deadline", "모집 마감", "20:30 또는 12/19 20:30", TextInputStyle.Short],
    ] as const;

    modal.addComponents(
      ...fields.map(([id, label, placeholder, style]) =>
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId(id)
            .setLabel(label)
            .setPlaceholder(placeholder)
            .setStyle(style)
            .setRequired(true),
        ),
      ),
    );

    await interaction.showModal(modal);
    return;
  }

  if (interaction.customId === "game:refresh") {
    await interaction.update({
      embeds: [gameListEmbed()],
      components: [gameListButtons()],
    });
    return;
  }

  if (interaction.customId === "game:create") {
    const modal = new ModalBuilder()
      .setCustomId("game:create-modal")
      .setTitle("게임 등록")
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId("name")
            .setLabel("게임 이름")
            .setPlaceholder("예: 몬스터헌터")
            .setStyle(TextInputStyle.Short)
            .setRequired(true),
        ),
      );
    await interaction.showModal(modal);
    return;
  }

  if (interaction.customId === "member:add") {
    await interaction.showModal(memberModal("member:add-modal"));
    return;
  }

  if (interaction.customId === "member:list") {
    await interaction.update({
      embeds: [memberListEmbed()],
      components: memberPanelComponents(),
    });
    return;
  }

  if (interaction.customId === "room:join-form" || interaction.customId === "room:status-form") {
    const isJoin = interaction.customId === "room:join-form";
    const modal = new ModalBuilder()
      .setCustomId(isJoin ? "room:join-modal" : "room:status-modal")
      .setTitle(isJoin ? "모집방 참가" : "모집방 상태 확인")
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId("room-id")
            .setLabel("모집방 ID")
            .setPlaceholder("예: 1")
            .setStyle(TextInputStyle.Short)
            .setRequired(true),
        ),
      );
    await interaction.showModal(modal);
    return;
  }

  if (interaction.customId.startsWith("member:edit:")) {
    const memberId = getRoomId(interaction.customId);
    const member = getMemberById(memberId);

    if (!member) {
      throw new Error("멤버를 찾을 수 없습니다.");
    }

    await interaction.showModal(memberModal(`member:edit-modal:${memberId}`, member));
    return;
  }

  if (interaction.customId.startsWith("member:delete:")) {
    const memberId = getRoomId(interaction.customId);
    await interaction.reply({
      content: `멤버 #${memberId}를 비활성화할까요? 기존 모집 이력은 유지됩니다.`,
      components: [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`member:delete-confirm:${memberId}`)
            .setLabel("삭제 확인")
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId("member:delete-cancel")
            .setLabel("취소")
            .setStyle(ButtonStyle.Secondary),
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId === "member:delete-cancel") {
    await interaction.update({ content: "삭제를 취소했습니다.", components: [] });
    return;
  }

  if (interaction.customId.startsWith("member:delete-confirm:")) {
    const memberId = getRoomId(interaction.customId);
    const deleted = deactivateMember(memberId);
    await interaction.update({
      content: deleted ? "멤버를 비활성화했습니다." : "멤버를 찾을 수 없습니다.",
      components: [],
    });
    return;
  }

  const roomId = getRoomId(interaction.customId);

  if (interaction.customId.startsWith("room:join:")) {
    const state = getRoomRecruitmentState(roomId);

    if (!state || state.status !== "OPEN") {
      await interaction.reply({ content: "참가할 수 없는 모집방입니다.", ephemeral: true });
      return;
    }

    const member = ensureMember(interaction.user.id, interaction.user.displayName);
    const result = addRoomMember(roomId, member.id);
    const messages = {
      ADDED: "모집방에 참가했습니다.",
      ALREADY_JOINED: "이미 참가한 모집방입니다.",
      FULL: "모집 인원이 모두 찼습니다.",
      CLOSED: "더 이상 참가할 수 없는 모집방입니다.",
    } as const;

    await interaction.reply({ content: messages[result], ephemeral: true });
    return;
  }

  if (interaction.customId.startsWith("room:status:")) {
    await interaction.reply({
      embeds: [roomPanelEmbed(roomId)],
      components: [roomPanelButtons(roomId)],
      ephemeral: true,
    });
  }
}

async function handleUserSelect(interaction: UserSelectMenuInteraction): Promise<void> {
  if (interaction.customId !== "member:select") {
    return;
  }

  const member = getMemberByDiscordUserId(interaction.values[0]);

  if (!member) {
    await interaction.reply({ content: "등록된 멤버를 찾을 수 없습니다.", ephemeral: true });
    return;
  }

  await interaction.reply({
    content: `멤버 #${member.id} **${member.nickname}** (${member.role})`,
    components: [memberActionButtons(member.id)],
    ephemeral: true,
  });
}

async function handleRoomCreateModal(
  interaction: ModalSubmitInteraction,
): Promise<void> {
  const gameName = interaction.fields.getTextInputValue("game");
  const game = getGameByName(gameName);

  if (!game) {
    throw new Error(`등록된 게임을 찾을 수 없습니다: ${gameName}`);
  }

  const maxMembers = Number(interaction.fields.getTextInputValue("max-members"));

  if (!Number.isInteger(maxMembers) || maxMembers < 1) {
    throw new Error("필요 인원은 1 이상의 숫자여야 합니다.");
  }

  const gameStartAt = parseDate(
    interaction.fields.getTextInputValue("starts-at"),
    "게임 시작 시간",
  );
  const recruitmentDeadlineAt = parseDate(
    interaction.fields.getTextInputValue("deadline"),
    "모집 마감 시간",
  );

  if (recruitmentDeadlineAt >= gameStartAt) {
    throw new Error("모집 마감 시간은 게임 시작 시간보다 빨라야 합니다.");
  }

  const owner = ensureMember(interaction.user.id, interaction.user.displayName);

  if (!interaction.channelId) {
    throw new Error("모집방은 서버 채널에서만 만들 수 있습니다.");
  }

  const roomId = createRoom({
    gameId: game.id,
    ownerId: owner.id,
    title: interaction.fields.getTextInputValue("title"),
    maxMembers,
    createThread: true,
    discordChannelId: interaction.channelId,
    scheduledAt: gameStartAt,
    recruitmentDeadlineAt,
  });
  addRoomMember(roomId, owner.id);

  const reply = await interaction.reply({
    content: `모집방 #${roomId}을 생성했습니다. 아래 패널에서 참가할 수 있습니다.`,
    embeds: [roomPanelEmbed(roomId)],
    components: [roomPanelButtons(roomId)],
    fetchReply: true,
  });

  setRoomMessageId(roomId, reply.id);
}

async function handleModal(interaction: ModalSubmitInteraction): Promise<void> {
  if (interaction.customId === "room:join-modal") {
    const roomId = Number(interaction.fields.getTextInputValue("room-id"));

    if (!Number.isInteger(roomId)) {
      throw new Error("모집방 ID는 숫자여야 합니다.");
    }

    const state = getRoomRecruitmentState(roomId);

    if (!state || state.status !== "OPEN") {
      throw new Error("참가할 수 없는 모집방입니다.");
    }

    const member = ensureMember(interaction.user.id, interaction.user.displayName);
    const result = addRoomMember(roomId, member.id);
    const messages = {
      ADDED: "모집방에 참가했습니다.",
      ALREADY_JOINED: "이미 참가한 모집방입니다.",
      FULL: "모집 인원이 모두 찼습니다.",
      CLOSED: "더 이상 참가할 수 없는 모집방입니다.",
    } as const;
    await interaction.reply({ content: messages[result], ephemeral: true });
    return;
  }

  if (interaction.customId === "room:status-modal") {
    const roomId = Number(interaction.fields.getTextInputValue("room-id"));

    if (!Number.isInteger(roomId)) {
      throw new Error("모집방 ID는 숫자여야 합니다.");
    }

    await interaction.reply({
      embeds: [roomPanelEmbed(roomId)],
      components: [roomPanelButtons(roomId)],
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId === "game:create-modal") {
    const name = interaction.fields.getTextInputValue("name").trim();

    if (!name) {
      throw new Error("게임 이름을 입력해주세요.");
    }
    if (getGameByName(name)) {
      throw new Error(`이미 등록된 게임입니다: ${name}`);
    }

    createGame(name);
    await interaction.reply({
      content: `게임을 등록했습니다: **${name}**`,
      embeds: [gameListEmbed()],
      components: [gameListButtons()],
    });
    return;
  }

  if (interaction.customId === "member:add-modal") {
    const discordUserId = interaction.fields.getTextInputValue("discord-user-id").trim();
    const nickname = interaction.fields.getTextInputValue("nickname").trim();
    const role = parseMemberRole(interaction.fields.getTextInputValue("role"));
    createMember(discordUserId, nickname, role);
    await interaction.reply({
      content: `멤버 **${nickname}**를 등록했습니다.`,
      embeds: [memberListEmbed()],
      components: memberPanelComponents(),
    });
    return;
  }

  if (interaction.customId.startsWith("member:edit-modal:")) {
    const memberId = getRoomId(interaction.customId);
    const nickname = interaction.fields.getTextInputValue("nickname").trim();
    const role = parseMemberRole(interaction.fields.getTextInputValue("role"));

    if (!updateMember(memberId, nickname, role)) {
      throw new Error("멤버를 찾을 수 없습니다.");
    }

    await interaction.reply({
      content: `멤버 #${memberId}를 수정했습니다.`,
      embeds: [memberListEmbed()],
      components: memberPanelComponents(),
    });
  }
}

export function registerInteractionHandler(client: Client): void {
  client.on("interactionCreate", async (interaction) => {
    try {
      if (interaction.isButton()) {
        await handleButton(interaction);
        return;
      }

      if (interaction.isUserSelectMenu()) {
        await handleUserSelect(interaction);
        return;
      }

      if (interaction.isModalSubmit()) {
        if (interaction.customId === "room:create-modal") {
          await handleRoomCreateModal(interaction);
        } else {
          await handleModal(interaction);
        }
        return;
      }

      if (interaction.isChatInputCommand()) {
        const command = commandMap.get(interaction.commandName);

        if (command) {
          await command.execute(interaction);
        }
      }
    } catch (error) {
      console.error(error);

      const message = error instanceof Error
        ? error.message
        : "요청 처리 중 오류가 발생했습니다.";

      const replyInteraction = interaction as
        | ButtonInteraction
        | ChatInputCommandInteraction
        | ModalSubmitInteraction;

      if (replyInteraction.replied || replyInteraction.deferred) {
        await replyInteraction.followUp({
          content: message,
          ephemeral: true,
        });
      } else {
        await replyInteraction.reply({
          content: message,
          ephemeral: true,
        });
      }
    }
  });
}
