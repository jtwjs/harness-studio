# Step 2: day-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「화면이 부르는 경로」의 `GET /api/projects` · `GET /api/projects/<프로젝트>/days/<YYYY-MM-DD>` 줄 · 「불변 규칙」의 R-3 · R-4 · R-19
- apps/playback/server/src/contract.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 수용 조건을 맡지 않는다. 화면과 서버가 나란히 만들 수 있게 하루의 답과 프로젝트 목록의 꼴을 굳힌다

## 작업

- `apps/playback/server/src/contract.ts` 끝에 아래 타입을 더한다. 이름과 칸은 이대로다. 있던 타입은 바꾸지 않는다

```ts
export type StageKey =
  "design" | "plan" | "implement" | "review" | "retro" | "wrap-up";
export type StageSource = "delegated" | "record" | "carried" | "none";
export type ProjectRow = {
  key: string;
  name: string;
  short: string;
  colorIndex: number;
  lastDay: string | null;
};
export type ProjectsResponse = { projects: ProjectRow[]; measured: Measured };
export type DayWork = {
  key: string;
  name: string;
  nameFrom: "title" | "track" | "branch" | "session";
  kind: "work" | "session";
  continuesBefore: boolean;
  continuesAfter: boolean;
  drifted: boolean;
  unreadAgentFiles: number;
};
export type HookBlock = { hook: string; again: boolean };
export type DayAction = {
  call: string;
  work: string;
  agent: string;
  message: string;
  startedAt: string;
  endedAt: string | null;
  failed: boolean;
  tool: string;
  targetName: string | null;
  stage: StageKey | "unknown" | "outside";
  stageSource: StageSource;
  blocks: HookBlock[];
  nextCall: string | null;
};
export type DayResponse = {
  project: string;
  day: string;
  hasStageRecord: boolean;
  works: DayWork[];
  actions: DayAction[];
  instructions: { work: string; at: string }[];
  unreadAgentFiles: number;
  measured: Measured;
};
```

- 이름과 타입에 안 보이는 것만 주석으로 적는다: `key`는 주소에 쓰는 값이다 · `colorIndex`는 이름의 차례로 정해 기간이 바뀌어도 그대로다 · `agent`는 행동의 주인이고 본 에이전트면 세션 번호다 · `actions`는 부른 때의 차례다 · `nextCall`은 막힌 행동에만 있고 막힌 결과를 받은 뒤 새 메시지의 첫 행동이다 · `endedAt`이 `null`이면 결과가 아직 오지 않았다
- `lastDay` · `day`는 `YYYY-MM-DD`이고 이 컴퓨터의 시간대다. `startedAt` · `endedAt` · `at`은 시간대가 붙은 ISO 글자다
- 에러는 있던 `ApiError`를 쓴다: 날의 꼴이 틀리면 `bad-request`(400), 모르는 프로젝트면 `not-found`(404), 세션 기록 폴더를 읽지 못하면 `unreadable`(500). 작업이 없는 날은 에러가 아니라 빈 `actions`다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: 없음: 타입 선언만 더한다
- `tdd: false`: 타입 선언뿐이고 스펙 phase는 수용 조건을 맡지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-spec/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
