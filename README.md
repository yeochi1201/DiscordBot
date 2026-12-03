# DiscordBot

Stone Group에서 게임 일정을 모으고 게임 방을 만들어 주는 Discord 봇입니다.

## 1. 목표 기능

```text
Feature
├── 1.1 Game Listup
│   ├── 1.1.1 Due Date
│   └── 1.1.2 Game List (중복 방지)
└── 1.2 Game Room Open
    ├── 1.2.1 방 개설
    ├── 1.2.2 Thread Open
    └── 1.2.3 Reminder
```

### 1.1 Game Listup

- 게임 등록·조회·삭제
- 이름의 앞뒤 공백과 대소문자를 정규화해 중복 등록 방지
- 선택적으로 마감일을 지정하고, 지난 게임을 구분해 표시
- 날짜 형식이 잘못되면 사용자가 수정할 수 있는 안내 메시지 제공

### 1.2 Game Room Open

- 등록된 게임, 최대 인원, 시작 시간을 선택해 방 개설
- 참가·취소 버튼과 정원 마감 처리
- 방 개설 시 전용 Discord Thread를 만들고 참가자를 안내
- 시작 전 알림을 보내며, 봇 재시작 후에도 예약된 알림을 복구
- 종료된 Thread는 보관하거나 종료 상태로 표시

## 2. 확정 개발 환경

| 항목 | 기준 |
| --- | --- |
| Runtime | Node.js 22 LTS 이상 |
| 언어 | TypeScript 5.x, strict 모드 |
| Discord API | discord.js 14.x |
| 모듈 시스템 | ESM (`package.json`의 `type: module`) |
| 데이터베이스 | SQLite (`better-sqlite3`) |
| 날짜 처리 | `dayjs` |
| 환경 변수 | `dotenv` |
| 개발 도구 | VS Code, npm, Git |

Node.js 버전은 `.nvmrc` 또는 Volta 등으로 고정하는 것을 권장합니다. 의존성 설치 후 `npm run typecheck`와 `npm run build`가 통과하는 상태를 기본 검증 기준으로 삼습니다.

## 3. 프로젝트 구조

```text
discord-bot/
├── src/
│   ├── commands/       # 슬래시 커맨드와 인터랙션 정의
│   ├── events/         # Discord 이벤트 핸들러
│   ├── handlers/       # 커맨드·이벤트 로더
│   ├── utils/          # 공통 유틸리티
│   ├── index.ts        # Client 초기화 및 로그인
│   └── ...
├── data/               # SQLite 파일 (Git 제외)
├── dist/               # TypeScript 빌드 결과물 (Git 제외)
├── .env.example        # 필요한 환경 변수 이름만 기록
├── package.json
└── tsconfig.json
```

기능별 코드는 Discord 이벤트 처리, 도메인 로직, 데이터 접근을 분리합니다. 슬래시 커맨드 안에서 직접 SQL을 실행하지 않고, 이후 `repositories`와 `services` 계층을 두어 테스트 가능하게 구성합니다.

## 4. 초기 설정

### 사전 요구 사항

- Node.js 22 LTS 이상
- npm
- Discord Developer Portal 애플리케이션과 개발용 Discord 서버

```bash
cd discord-bot
npm install
cp .env.example .env
```

`.env`에 다음 값을 입력합니다.

| 변수 | 용도 |
| --- | --- |
| `DISCORD_TOKEN` | Discord Developer Portal의 봇 토큰 |
| `DISCORD_CLIENT_ID` | 애플리케이션 ID |
| `DISCORD_GUILD_ID` | 개발용 서버 ID |
| `DATABASE_PATH` | SQLite 파일 경로 |

Discord Developer Portal에서 봇을 만들고 개발 서버에 초대할 때 `bot`과 `applications.commands` 권한을 사용합니다. 현재 기본 Client에는 서버 기반 슬래시 커맨드에 필요한 `Guilds` intent만 활성화합니다. 추가 이벤트가 필요할 때만 intent와 Portal 설정을 함께 확장합니다.

## 5. 실행 명령

```bash
npm run typecheck  # 타입 검사
npm run build      # dist/ 생성
npm start          # 빌드 결과 실행
npm run dev        # 소스 변경 감지 후 빌드·재시작
npm test           # Node 테스트 러너
```

토큰은 코드, README, Git에 절대 기록하지 않습니다. `.env`, `data/`, `dist/`, `node_modules/`는 Git에서 제외합니다. 토큰이 노출되면 Discord Developer Portal에서 즉시 재발급합니다.

## 6. 데이터 설계 초안

초기 SQLite 테이블은 다음 세 가지로 시작합니다.

| 테이블 | 핵심 컬럼 | 목적 |
| --- | --- | --- |
| `games` | `id`, `name`, `normalized_name`, `due_at` | 게임 목록과 마감일 저장 |
| `rooms` | `id`, `game_id`, `channel_id`, `thread_id`, `starts_at`, `capacity`, `status` | 게임 방 상태와 Discord 리소스 연결 |
| `room_members` | `room_id`, `user_id`, `joined_at` | 참가자와 중복 참가 방지 |

`games.normalized_name`에는 UNIQUE 제약을 두고, `rooms.status`는 `open`, `full`, `started`, `closed`처럼 명시적인 상태값으로 관리합니다. 모든 시간은 UTC로 저장하고 화면에 표시할 때만 서버의 표시 시간대로 변환합니다.

## 7. 구현 순서와 완료 기준

1. **환경·봇 기초**: `/hello` 또는 `/ping` 슬래시 커맨드가 개발 서버에서 응답하고, 토큰 없이 실행하면 명확한 오류를 표시한다.
2. **DB 기반 구축**: 시작 시 테이블을 생성하고 봇 재시작 후에도 데이터가 유지된다.
3. **Game Listup**: 등록·조회·삭제, 중복 방지, 마감일 파싱과 지난 항목 표시가 동작한다.
4. **Game Room Open**: 방 생성, 참가·취소, 정원 마감이 동작한다.
5. **Thread·Reminder**: 방별 Thread 생성, 참가자 안내, 시작 전 알림, 재시작 후 예약 복구가 동작한다.
6. **검증·배포**: 정상·중복·잘못된 날짜·정원 초과·재시작 시나리오를 테스트하고 24시간 실행 환경에 배포한다.

## 8. 일정 원칙

기능 구현은 위 순서를 지키며, 각 단계의 완료 기준을 통과한 뒤 다음 단계로 진행합니다. 특히 DB 스키마와 방 상태 전이를 먼저 확정해야 Thread와 Reminder가 안정적으로 구현됩니다. 세부 일정은 실제 개발 속도와 테스트 결과에 맞춰 이 문서에서 갱신합니다.
