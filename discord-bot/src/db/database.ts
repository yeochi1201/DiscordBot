import "dotenv/config";
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { runMigrations } from "./migrations.js";

const databasePath = process.env.DATABASE_PATH || "./data/discord-bot.sqlite";

mkdirSync(dirname(resolve(databasePath)), { recursive: true });

export const db = new Database(databasePath);

db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");

runMigrations();

console.log(`Database connected: ${databasePath}`);
