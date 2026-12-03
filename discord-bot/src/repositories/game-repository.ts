import {db} from "../db/database.js";

export type Game = {
    id: number;
    name: string;
    normalizeName: string;
    dueAt: string | null;
    createdAt: string;
}

function normalizeName(name: string): string {
  return name.trim().normalize("NFKC").replace(/\s+/gu, " ").toLocaleLowerCase("ko-KR");
}

const findByNormalizeName = db.prepare(`
    SELECT id, name, normalized_name, due_at, created_at
    FROM games
    WHERE normalized_name = ?
`);

const insertGame = db.prepare(`
    INSERT INTO games (name, normalized_name, due_at)
    VALUES (?, ?, ?)
`);

export function getGameByName(name: string): Game | undefined {
    const normalized = normalizeName(name);
    return findByNormalizeName.get(normalized) as Game | undefined;
}

export function createGame(name: string, dueAt: string | null): Game {
    const normalized = normalizeName(name);
    const result = insertGame.run(name, normalized, dueAt);
    return {
        id: result.lastInsertRowid as number,
        name,
        normalizeName: normalized,
        dueAt,
        createdAt: new Date().toISOString(),
    };
}

export function getAllGames(): Game[] {
    const rows = db.prepare(`
        SELECT id, name, normalized_name, due_at, created_at
        FROM games
        ORDER BY name ASC
    `).all() as Game[];
    
    return rows;
}