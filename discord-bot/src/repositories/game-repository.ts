import {db} from "../db/database.js";

export type Game = {
    id: number;
    name: string;
    description: string | null;
    discordChannelId: string | null;
    isActive: boolean;
    createdAt: string;
}

export type Member = {
    id: number;
    discordUserId: string;
    nickname: string;
    role: "SUPER_ADMIN" | "ADMIN" | "MEMBER" | "GUEST";
}

export type MemberRole = Member["role"];

const findByName = db.prepare(`
    SELECT id, name, description, discord_channel_id, is_active, created_at
    FROM games
    WHERE name = ?
`);

const insertGame = db.prepare(`
    INSERT INTO games (name)
    VALUES (?)
`);

const insertMember = db.prepare(`
    INSERT OR IGNORE INTO members (discord_user_id, nickname, role, joined_at)
    VALUES (?, ?, 'GUEST', ?)
`);

const findMemberByDiscordId = db.prepare(`
    SELECT id, discord_user_id AS discordUserId, nickname, role
    FROM members
    WHERE discord_user_id = ?
`);

const findMemberByDiscordUserId = db.prepare(`
    SELECT
        id,
        discord_user_id AS discordUserId,
        nickname,
        role,
        is_active AS isActive
    FROM members
    WHERE discord_user_id = ?
`);

export function getGameByName(name: string): Game | undefined {
    return findByName.get(name) as Game | undefined;
}

export function createGame(name: string): Game {
    const result = insertGame.run(name);
    return {
        id: result.lastInsertRowid as number,
        name,
        description: null,
        discordChannelId: null,
        isActive: true,
        createdAt: new Date().toISOString(),
    };
}

export function getAllGames(): Game[] {
    const rows = db.prepare(`
        SELECT id, name, description, discord_channel_id, is_active, created_at
        FROM games
        ORDER BY name ASC
    `).all() as Game[];
    
    return rows;
}

export function ensureMember(discordUserId: string, nickname: string): Member {
    insertMember.run(discordUserId, nickname, new Date().toISOString());
    return findMemberByDiscordId.get(discordUserId) as Member;
}

export function getMembers(): Array<Member & { isActive: boolean }> {
    return db.prepare(`
        SELECT
            id,
            discord_user_id AS discordUserId,
            nickname,
            role,
            is_active AS isActive
        FROM members
        ORDER BY is_active DESC, nickname ASC
    `).all() as Array<Member & { isActive: boolean }>;
}

export function getMemberById(memberId: number): (Member & { isActive: boolean }) | undefined {
    return db.prepare(`
        SELECT
            id,
            discord_user_id AS discordUserId,
            nickname,
            role,
            is_active AS isActive
        FROM members
        WHERE id = ?
    `).get(memberId) as (Member & { isActive: boolean }) | undefined;
}

export function getMemberByDiscordUserId(
    discordUserId: string,
): (Member & { isActive: boolean }) | undefined {
    return findMemberByDiscordUserId.get(discordUserId) as
        | (Member & { isActive: boolean })
        | undefined;
}

export function createMember(
    discordUserId: string,
    nickname: string,
    role: MemberRole,
): Member {
    const result = db.prepare(`
        INSERT INTO members (discord_user_id, nickname, role, joined_at)
        VALUES (?, ?, ?, ?)
    `).run(discordUserId, nickname, role, new Date().toISOString());

    return getMemberById(result.lastInsertRowid as number) as Member;
}

export function updateMember(
    memberId: number,
    nickname: string,
    role: MemberRole,
): boolean {
    const result = db.prepare(`
        UPDATE members
        SET nickname = ?, role = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `).run(nickname, role, memberId);

    return result.changes > 0;
}

export function deactivateMember(memberId: number): boolean {
    const result = db.prepare(`
        UPDATE members
        SET is_active = 0, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `).run(memberId);

    return result.changes > 0;
}

export type RoomStatus =
    | "OPEN"
    | "CLOSED"
    | "EXPIRED"
    | "CANCELLED"
    | "FAILED";

export type CreateRoomInput = {
    gameId: number;
    ownerId: number;
    title: string;
    description?: string | null;
    maxMembers: number;
    createThread?: boolean;
    discordChannelId: string;
    discordMessageId?: string | null;
    scheduledAt: string;
    recruitmentDeadlineAt: string;
};

export type RoomRecruitmentState = {
    roomId: number;
    status: RoomStatus;
    maxMembers: number;
    memberCount: number;
    gameStartAt: string;
    recruitmentDeadlineAt: string;
};

const insertRoom = db.prepare(`
    INSERT INTO rooms (
        game_id,
        owner_id,
        title,
        description,
        max_members,
        create_thread,
        discord_channel_id,
        discord_message_id,
        scheduled_at,
        expires_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const findRoomRecruitmentState = db.prepare(`
    SELECT
        rooms.id AS roomId,
        rooms.status AS status,
        rooms.max_members AS maxMembers,
        COUNT(room_members.member_id) AS memberCount,
        rooms.scheduled_at AS gameStartAt,
        rooms.expires_at AS recruitmentDeadlineAt
    FROM rooms
    LEFT JOIN room_members ON room_members.room_id = rooms.id
    WHERE rooms.id = ?
    GROUP BY rooms.id
`);

export function createRoom(input: CreateRoomInput): number {
    const result = insertRoom.run(
        input.gameId,
        input.ownerId,
        input.title,
        input.description ?? null,
        input.maxMembers,
        input.createThread === true ? 1 : 0,
        input.discordChannelId,
        input.discordMessageId ?? null,
        input.scheduledAt,
        input.recruitmentDeadlineAt,
    );

    return result.lastInsertRowid as number;
}

export type AddRoomMemberResult =
    | "ADDED"
    | "ALREADY_JOINED"
    | "FULL"
    | "CLOSED";

export function addRoomMember(
    roomId: number,
    memberId: number,
    now: string = new Date().toISOString(),
): AddRoomMemberResult {
    const addMember = db.transaction(() => {
        const result = db.prepare(`
            INSERT INTO room_members (room_id, member_id)
            SELECT ?, ?
            WHERE EXISTS (
                SELECT 1
                FROM rooms
                WHERE id = ?
                  AND status = 'OPEN'
                  AND expires_at > ?
                  AND (
                      SELECT COUNT(*)
                      FROM room_members
                      WHERE room_id = rooms.id
                  ) < max_members
            )
              AND NOT EXISTS (
                  SELECT 1
                  FROM room_members
                  WHERE room_id = ? AND member_id = ?
              )
        `).run(roomId, memberId, roomId, now, roomId, memberId);

        if (result.changes > 0) {
            return "ADDED" as const;
        }

        const existing = db.prepare(`
            SELECT 1
            FROM room_members
            WHERE room_id = ? AND member_id = ?
        `).get(roomId, memberId);

        if (existing) {
            return "ALREADY_JOINED" as const;
        }

        const room = db.prepare(`
            SELECT status, max_members,
                (SELECT COUNT(*) FROM room_members WHERE room_id = rooms.id) AS member_count
            FROM rooms
            WHERE id = ?
        `).get(roomId) as {
            status: RoomStatus;
            max_members: number;
            member_count: number;
        } | undefined;

        if (room?.status === "OPEN" && room.member_count >= room.max_members) {
            return "FULL" as const;
        }

        return "CLOSED" as const;
    });

    return addMember();
}

export function setRoomMessageId(roomId: number, messageId: string): void {
    db.prepare(`
        UPDATE rooms
        SET discord_message_id = ?
        WHERE id = ?
    `).run(messageId, roomId);
}

export type ScheduledRoom = RoomRecruitmentState & {
    discordChannelId: string;
    discordMessageId: string | null;
    discordThreadId: string | null;
    title: string;
    createThread: boolean;
};

const scheduledRoomColumns = `
    rooms.id AS roomId,
    rooms.status AS status,
    rooms.max_members AS maxMembers,
    COUNT(room_members.member_id) AS memberCount,
    rooms.scheduled_at AS gameStartAt,
    rooms.expires_at AS recruitmentDeadlineAt,
    rooms.discord_channel_id AS discordChannelId,
    rooms.discord_message_id AS discordMessageId,
    rooms.discord_thread_id AS discordThreadId,
    rooms.title AS title,
    rooms.create_thread AS createThread
`;

const findRoomsDueForRecruitment = db.prepare(`
    SELECT ${scheduledRoomColumns}
    FROM rooms
    LEFT JOIN room_members ON room_members.room_id = rooms.id
    WHERE rooms.status = 'OPEN' AND rooms.expires_at <= ?
    GROUP BY rooms.id
`);

const findRoomsReadyToStart = db.prepare(`
    SELECT ${scheduledRoomColumns}
    FROM rooms
    LEFT JOIN room_members ON room_members.room_id = rooms.id
    WHERE rooms.status = 'OPEN' AND rooms.scheduled_at <= ?
    GROUP BY rooms.id
    HAVING COUNT(room_members.member_id) >= rooms.max_members
`);

export function getRoomsDueForRecruitment(now: string): ScheduledRoom[] {
    return findRoomsDueForRecruitment.all(now) as ScheduledRoom[];
}

export function getRoomsReadyToStart(now: string): ScheduledRoom[] {
    return findRoomsReadyToStart.all(now) as ScheduledRoom[];
}

export function setRoomThreadId(roomId: number, threadId: string): void {
    db.prepare(`
        UPDATE rooms
        SET discord_thread_id = ?
        WHERE id = ?
    `).run(threadId, roomId);
}

export function getRoomMemberMentionIds(roomId: number): string[] {
    const rows = db.prepare(`
        SELECT DISTINCT members.discord_user_id AS discordUserId
        FROM members
        INNER JOIN room_members
            ON room_members.member_id = members.id
        WHERE room_members.room_id = ?
    `).all(roomId) as Array<{ discordUserId: string }>;

    return rows.map((row) => row.discordUserId);
}

export function getRoomRecruitmentState(
    roomId: number,
): RoomRecruitmentState | undefined {
    return findRoomRecruitmentState.get(roomId) as RoomRecruitmentState | undefined;
}

export function markRoomRecruitmentFailed(
    roomId: number,
    now: string = new Date().toISOString(),
): boolean {
    const markFailed = db.transaction(() => {
        const result = db.prepare(`
            UPDATE rooms
            SET status = 'FAILED', closed_at = ?
            WHERE id = ?
              AND status = 'OPEN'
              AND expires_at <= ?
              AND (
                  SELECT COUNT(*)
                  FROM room_members
                  WHERE room_members.room_id = rooms.id
              ) < max_members
        `).run(now, roomId, now);

        return result.changes > 0;
    });

    return markFailed();
}

export function closeRoom(roomId: number, now: string): boolean {
    const result = db.prepare(`
        UPDATE rooms
        SET status = 'CLOSED', closed_at = ?
        WHERE id = ? AND status = 'OPEN'
    `).run(now, roomId);

    return result.changes > 0;
}
