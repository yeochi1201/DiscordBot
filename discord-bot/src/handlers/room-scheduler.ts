import type { Client } from "discord.js";
import {
  closeRoom,
  getRoomMemberMentionIds,
  getRoomsDueForRecruitment,
  getRoomsReadyToStart,
  markRoomRecruitmentFailed,
  setRoomThreadId,
} from "../repositories/game-repository.js";

const POLL_INTERVAL_MS = 30_000;

async function createRecruitmentThread(
  client: Client,
  room: ReturnType<typeof getRoomsDueForRecruitment>[number],
): Promise<void> {
  if (!room.createThread || room.discordThreadId || !room.discordMessageId) {
    return;
  }

  const channel = await client.channels.fetch(room.discordChannelId);

  if (!channel?.isTextBased() || !("messages" in channel)) {
    return;
  }

  const message = await channel.messages.fetch(room.discordMessageId);
  const thread = await message.startThread({
    name: room.title,
    autoArchiveDuration: 1440,
  });

  setRoomThreadId(room.roomId, thread.id);
}

async function sendGameStartMention(
  client: Client,
  room: ReturnType<typeof getRoomsReadyToStart>[number],
): Promise<void> {
  const channel = await client.channels.fetch(room.discordThreadId ?? room.discordChannelId);

  if (!channel?.isTextBased() || !("send" in channel)) {
    return;
  }

  const mentions = getRoomMemberMentionIds(room.roomId).map((id) => `<@${id}>`);
  const content = mentions.length > 0
    ? `게임 시작 시간입니다. ${mentions.join(" ")}`
    : "게임 시작 시간입니다.";

  await channel.send(content);
  closeRoom(room.roomId, new Date().toISOString());
}

async function processRooms(client: Client): Promise<void> {
  const now = new Date().toISOString();

  for (const room of getRoomsDueForRecruitment(now)) {
    if (room.memberCount < room.maxMembers) {
      markRoomRecruitmentFailed(room.roomId, now);
      continue;
    }

    try {
      await createRecruitmentThread(client, room);
    } catch (error) {
      console.error(`Failed to create thread for room #${room.roomId}.`, error);
    }
  }

  for (const room of getRoomsReadyToStart(now)) {
    try {
      await sendGameStartMention(client, room);
    } catch (error) {
      console.error(`Failed to notify room #${room.roomId}.`, error);
    }
  }
}

export function registerRoomScheduler(client: Client): void {
  const run = (): void => {
    void processRooms(client);
  };

  run();
  setInterval(run, POLL_INTERVAL_MS);
}
