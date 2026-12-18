# 돌멩이봇

Discord 서버에서 게임 모집방을 만들고, 정원이 찬 모집방을 게임 시작 시간에 호출하는 봇입니다.

## 실행

`.env`에 아래 값을 설정합니다.

```env
DISCORD_TOKEN=...
DISCORD_CLIENT_ID=...
DISCORD_GUILD_ID=...
DATABASE_PATH=./data/discord-bot.sqlite
```

```bash
npm install
npm run build
npm start
```

DB는 [src/db/database.ts](./src/db/database.ts)가 시작할 때 생성합니다. 모든 시간은 ISO 8601 문자열로 입력하며, Discord에는 한국 시간 등 사용자의 지역 시간으로 표시됩니다.

## 명령어

| 명령어 | 설명 |
|---|---|
| `/ping` | 봇 연결 확인 |
| `/game-add name:<이름>` | 게임 등록 |
| `/game-list` | 등록된 게임 목록 확인 |
| `/room-create` | 게임 모집방 생성 |
| `/room-join room-id:<ID>` | 생성 후 모집방에 멤버 추가 |
| `/room-status room-id:<ID>` | 모집방 상태와 인원 확인 |

`/room-create`에는 게임 이름, 모집 제목, 필요 인원, 게임 시작 시간, 모집 마감 시간, 모집 성공 시 스레드 생성 여부를 입력합니다. 시간은 한국 시간 기준으로 짧게 입력할 수 있습니다.

방을 만든 뒤에도 모집 마감 전까지 `/room-join`을 여러 번 실행해 멤버를 추가할 수 있습니다. 방장이 먼저 참가하며, 정원이 찼거나 모집 마감 시간이 지나면 추가 등록이 거부됩니다.

예시 시간:

```text
게임 시작: 21:00
모집 마감: 20:30

# 날짜까지 지정할 때
게임 시작: 12/19 21:00
모집 마감: 12/19 20:30

# 기존 ISO 8601 형식도 사용 가능
게임 시작: 2026-12-19T21:00:00+09:00
```

## 모집방 흐름

```text
/room-create
      |
      v
OPEN -- 모집 마감 시 정원 미달 --> FAILED
  |
  +-- 정원 충족 --> (선택) 모집 스레드 생성
                              |
                              v
                    게임 시작 시간에 대상 멘션
                              |
                              v
                           CLOSED
```

봇은 `ClientReady` 이후 30초마다 방을 확인합니다.

- 모집 마감 시간까지 `room_members` 인원이 `max_members`보다 적으면 `FAILED`로 변경합니다.
- 정원이 충족된 경우에만 `create-thread` 설정에 따라 모집 스레드를 생성합니다.
- 게임 시작 시간이 되면 해당 `room_members`에 등록된 모든 멤버를 멘션합니다.
- 모집 인원이 부족한 방은 `FAILED` 처리 후 스레드와 게임 시작 안내 메시지를 만들지 않습니다.

## 주요 테이블

- `members`: Discord 멤버와 봇 역할
- `games`: 모집 가능한 게임
- `rooms`: 모집방, 게임 시작 시간(`scheduled_at`), 모집 마감 시간(`expires_at`), 상태
- `room_members`: 실제 모집방 참가자
- `room_target_members`: 게임 시작 시 직접 멘션할 멤버
- `tags`, `member_tags`, `room_target_tags`: 태그 기반 호출 대상
- `bot_settings`: 런타임 설정 저장 공간

모집 상태는 `OPEN`, `CLOSED`, `EXPIRED`, `CANCELLED`, `FAILED`를 사용합니다. 정원 초과 방지와 모집 생성자 자동 참가 여부 같은 정책은 서비스 계층에서 별도로 결정합니다.
