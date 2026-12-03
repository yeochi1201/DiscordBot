import { db } from "./database.js";

export function runMigrations(): void {
  const currentVersion = db.pragma("user_version", {
    simple: true,
  }) as number;

  if (currentVersion < 1) {
    const migrateToVersion1 = db.transaction(() => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_entries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_id INTEGER NOT NULL,
          due_at TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'open'
            CHECK (status IN ('open', 'closed', 'expired')),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (game_id)
            REFERENCES games (id)
            ON DELETE CASCADE
        );

        CREATE UNIQUE INDEX IF NOT EXISTS
          idx_game_entries_game_due
        ON game_entries (game_id, due_at);

        INSERT INTO game_entries (game_id, due_at)
        SELECT
          id,
          due_at
        FROM games
        WHERE due_at IS NOT NULL
          AND NOT EXISTS (
            SELECT 1
            FROM game_entries
            WHERE game_entries.game_id = games.id
              AND game_entries.due_at = games.due_at
          );
      `);
    });

    migrateToVersion1();

    db.pragma("user_version = 1");
    console.log("Migration 1 completed.");
  }
}