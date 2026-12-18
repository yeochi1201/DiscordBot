import { db } from "./database.js";

const schemaVersion = 1;

function createSchema(): void {
  const migrate = db.transaction(() => {
    db.exec(`
    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      discord_user_id TEXT NOT NULL UNIQUE,
      nickname TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('SUPER_ADMIN', 'ADMIN', 'MEMBER', 'GUEST')),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      joined_at TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      discord_channel_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      discord_role_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS game_entries (
      game_id INTEGER NOT NULL,
      member_id INTEGER NOT NULL,
      notification_enabled INTEGER NOT NULL DEFAULT 1 CHECK (notification_enabled IN (0, 1)),
      registered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (game_id, member_id),
      FOREIGN KEY (game_id) REFERENCES games (id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS member_tags (
      member_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (member_id, tag_id),
      FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      owner_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      max_members INTEGER NOT NULL CHECK (max_members > 0),
      status TEXT NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN', 'CLOSED', 'EXPIRED', 'CANCELLED', 'FAILED')),
      create_thread INTEGER NOT NULL DEFAULT 0 CHECK (create_thread IN (0, 1)),
      discord_channel_id TEXT NOT NULL,
      discord_message_id TEXT UNIQUE,
      discord_thread_id TEXT UNIQUE,
      scheduled_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      closed_at TEXT,
      CHECK (expires_at > created_at),
      CHECK (expires_at < scheduled_at),
      CHECK (closed_at IS NULL OR closed_at >= created_at),
      CHECK (create_thread = 1 OR discord_thread_id IS NULL),
      FOREIGN KEY (game_id) REFERENCES games (id) ON DELETE RESTRICT,
      FOREIGN KEY (owner_id) REFERENCES members (id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS room_members (
      room_id INTEGER NOT NULL,
      member_id INTEGER NOT NULL,
      joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (room_id, member_id),
      FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS room_target_members (
      room_id INTEGER NOT NULL,
      member_id INTEGER NOT NULL,
      PRIMARY KEY (room_id, member_id),
      FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS room_target_tags (
      room_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (room_id, tag_id),
      FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bot_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_game_entries_member_id ON game_entries (member_id);
    CREATE INDEX IF NOT EXISTS idx_member_tags_tag_id ON member_tags (tag_id);
    CREATE INDEX IF NOT EXISTS idx_rooms_game_id ON rooms (game_id);
    CREATE INDEX IF NOT EXISTS idx_rooms_owner_id ON rooms (owner_id);
    CREATE INDEX IF NOT EXISTS idx_rooms_status_expires_at ON rooms (status, expires_at);
    CREATE INDEX IF NOT EXISTS idx_room_members_member_id ON room_members (member_id);
    CREATE INDEX IF NOT EXISTS idx_room_target_members_member_id ON room_target_members (member_id);
    CREATE INDEX IF NOT EXISTS idx_room_target_tags_tag_id ON room_target_tags (tag_id);
    `);
  });

  migrate();
}

export function runMigrations(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const applied = db.prepare(
    "SELECT 1 FROM schema_migrations WHERE version = ?",
  ).get(schemaVersion);

  if (applied) {
    return;
  }

  createSchema();
  db.prepare("INSERT INTO schema_migrations (version) VALUES (?)").run(schemaVersion);
  console.log(`Database migration ${schemaVersion} completed.`);
}
