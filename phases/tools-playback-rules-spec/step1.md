# Step 1: contract-types

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-3, R-4, R-5, R-6, R-8, R-15 · 「코드 지도」의 `apps/playback/server/src/contract.ts` 줄 · 「화면이 부르는 경로」의 「들어오는 PR」이 「첫째」인 줄 · 「세는 법」
- .claude/rules/typescript.md: contract-no-explicit-any, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/main.ts · packages/core/src/start-server.ts

## 의도

- 채우는 수용 조건: 없음. 이 phase는 계약을 굳힌다. 서버 phase와 화면 phase가 이 파일 하나를 보고 나란히 돈다
- 굳히는 계약: 첫 PR의 경로 여섯의 응답 꼴과 오류 꼴. 경로는 `GET /api/status` · `GET /api/rules` · `GET /api/rules/rule/<규칙 id>` · `GET /api/rules/hook/<훅 이름>` · `GET /api/rules/hook-unknown` · `GET /api/scenes/<부른 번호>/source`다. 요청에는 몸이 없다

## 작업

- tdd: false. 까닭: 수용 조건을 맡지 않는다. 타입 선언만 있다
- `apps/playback/server/src/contract.ts` 한 파일만 만든다. `export type`만 둔다. 값 · 함수 · import가 없다. 화면이 이 파일에서 타입만 가져온다
- 원칙 셋을 타입으로 지킨다
  - 서버는 까닭의 열쇠와 수만 낸다. 화면에 보일 문장과 낱말은 화면이 짓는다. 응답에 한국어 문장을 싣지 않는다
  - 셀 기록이 없는 수는 `0`으로 내지 않는다. 수의 자리는 「센 값」이거나 「못 센 까닭의 열쇠」다(R-4)
  - 비율은 분자와 분모를 같이 낸다. 잰 구간과 잰 때를 응답마다 싣는다(R-5)
- 아래 이름과 꼴로 쓴다. 열쇠의 글자는 바꾸지 않는다. 뒤의 PR이 넘길 줄과 주소에 이 글자를 쓴다

```ts
type Count = { value: number } | { none: NoCountKey };
type NoCountKey = "no-record" | "counting" | "unreadable";
type Ratio = { part: number; whole: number } | { none: NoCountKey };
type Measured = { from: string | null; to: string | null; readAt: string };

type StatusKey =
  | "harm-heavy"
  | "again-in-session"
  | "again-across-sessions"
  | "measuring-after-fix"
  | "awaiting-judgment"
  | "never-hit"
  | "nothing-to-see"
  | "no-record"
  | "watching";
type ReasonKey =
  | Exclude<StatusKey, "watching">
  | "watching-errors-only"
  | "watching-loaded-only"
  | "watching-unknown-only"
  | "watching-other";
type StatusReason = { key: ReasonKey; n: number | null };

type RowKind = "rule" | "hook" | "hook-unknown";
type Strength = "must" | "recommended";
type DayCount = { day: string; blocked: number };
type JudgmentCounts = {
  violated: number;
  kept: number;
  notApplicable: number;
  unknown: number;
};
type Judgments = JudgmentCounts | { none: NoCountKey };

type RuleRow = {
  kind: RowKind;
  id: string;
  strength: Strength | null;
  status: StatusKey | null;
  reason: StatusReason | null;
  blocked: Count;
  againInSession: Count;
  sessions: Count;
  ran: Count | null;
  skipped: Count | null;
  unseen: Count | null;
  blockedRate: Ratio | null;
  noSession: number;
  daily: DayCount[];
  test: { blocked: number; judged: number };
};
type RulesResponse = {
  rows: RuleRow[];
  judgments: { must: Judgments; recommended: Judgments };
  measured: Measured;
};

type NextKey =
  | "blocked-again"
  | "blocked-other"
  | "success"
  | "failure"
  | "user-interrupted"
  | "none"
  | "running"
  | "no-record";
type AfterKey = "fixed" | "detour" | "still-blocked" | "unknown";
type Scene = {
  call: string | null;
  at: string;
  repo: string;
  branch: string | null;
  session: string | null;
  tool: string | null;
  ruleValue: string;
  pattern: string;
  together: number;
  next: NextKey;
  nextPattern: string | null;
  after: AfterKey;
  test: boolean;
};
type RepoCounts = { repo: string; blocked: Count; judgments: Judgments | null };
type RuleDetailResponse = {
  row: RuleRow;
  scenes: Scene[];
  byRepo: RepoCounts[];
  judgments: Judgments | null;
  rates: { byJudgment: Ratio; byWork: Ratio } | null;
  pairs: { id: string; together: number }[];
  patterns: { pattern: string; blocked: number }[] | null;
  fixedAt: "unknown";
  measured: Measured;
};
type SceneSourceResponse = { call: string; text: string };

type FolderKey = "rule-log" | "hook-log" | "session-log" | "data";
type FolderState =
  | "ok"
  | "unset"
  | "missing"
  | "denied"
  | "no-known-lines"
  | "inside-repo"
  | "inside-records";
type StatusResponse = {
  folders: {
    key: FolderKey;
    setting: string;
    path: string | null;
    state: FolderState;
  }[];
  brokenLines: number;
  unreadKinds: { kind: string; lines: number }[];
  widerHookLines: number;
  undividedLines: number;
  unreadableRepos: string[];
  reading: boolean;
  readAt: string;
};

type ApiErrorKey =
  "not-found" | "bad-request" | "forbidden-origin" | "unreadable";
type ApiError = { error: ApiErrorKey };
```

- 칸의 뜻(이름과 타입에 안 보이는 것만 적는다. 파일에는 주석으로 옮기지 않아도 되고, 옮기면 반환값의 꼴만 적는다)
  - `RuleRow.id`: 글 규칙은 규칙 id, 훅은 훅 이름이다. `hook-unknown` 줄은 빈 글자다. 규칙 id와 훅 이름이 같아도 `kind`로 갈린다
  - `RuleRow.strength`: 글 규칙만 값이 있다(꼭 지킬 규칙 · 권함)
  - `status` · `reason`: `hook-unknown` 줄은 둘 다 `null`이다. 그 줄은 `blocked`만 센 값이고, `againInSession` · `sessions`는 `{ none: "no-record" }`, `ran`은 `{ none: "no-record" }`, `daily`는 빈 배열이다
  - `ran` · `skipped` · `unseen` · `blockedRate`: 훅만 값이 있고 글 규칙은 `null`이다. `blockedRate`는 거절 기록과 훅 기록이 다 있는 구간에서만 값이 있다
  - `noSession`: 세션 칸이 없어 다시 막힌 횟수와 막힌 세션 수에 못 넣은 거절 줄의 수다
  - `daily`: 거절 기록의 첫 줄의 날부터 잰 날까지, 최근 30일 안의 날마다 한 칸이다. 막음이 없는 날은 `blocked: 0`으로 넣는다. 첫 줄보다 앞의 날은 넣지 않는다. `day`는 `YYYY-MM-DD`다
  - `test`: 시험으로 가른 줄의 수다. 위의 수에는 들지 않는다
  - `Scene.pattern`: 훅의 장면에서 막은 패턴이다. 규칙 값이 `훅/상세` 꼴이면 `/` 뒤의 글자, 막는 패턴의 id이면 그 id, 훅 이름뿐이면 빈 글자다
  - `Scene.together`: 한 메시지에서 같이 막힌 호출의 수다. 혼자 막혔으면 1이다
  - `Scene.nextPattern`: `next`가 `blocked-again`일 때만 값이 있다
  - `Scene.after`: 첫 PR은 늘 `unknown`이다. 다른 값은 관측 줄을 읽는 PR에서 낸다
  - `Judgments`: 셀 판정이 한 줄도 없으면 `{ none: "no-record" }`다. 넷이 다 0인 `JudgmentCounts`로 내지 않는다(R-4). 판정이 하나라도 있으면 네 칸은 센 수이고 그때의 0은 센 0이다. `null`은 훅의 줄이라 판정이 없는 자리다
  - `RuleDetailResponse.judgments` · `rates`: 글 규칙만 값이 있다. `byJudgment`는 판정 기준, `byWork`는 일 기준이다. 분모는 어김과 지킴만이다
  - `patterns`: 훅만 값이 있다. 상세마다의 막은 수다. 한 메시지에서 다른 상세가 같이 막히면 상세마다 한 번씩 세어, 더한 값이 `row.blocked`보다 클 수 있다
  - `fixedAt`: 첫 PR은 늘 `unknown`이다. 고친 때는 뒤의 PR에서 낸다
  - `Measured.from` · `to`: 센 기록의 첫 줄과 마지막 줄의 시각이다. 기록이 없으면 `null`이다
  - `StatusResponse.folders[].setting`: 그 폴더를 정하는 설정의 이름이다. `path`는 설정이 비었으면 `null`이다
  - `undividedLines`: 세션 기록이 없어 시험인지 가리지 못한 줄의 수다. `unreadableRepos`: 규칙 파일을 못 읽은 레포의 폴더 이름이다
- 상태 아홉 가운데 `harm-heavy`와 `measuring-after-fix`는 첫 PR의 서버가 내지 않는다. 열쇠는 지금 정해 둔다. 열쇠를 나중에 더하면 화면의 낱말 파일과 주소가 같이 바뀐다
- 오류 응답의 HTTP 상태: `not-found` 404 · `bad-request` 400 · `forbidden-origin` 403 · `unreadable` 500. 응답의 몸은 `ApiError`다
- 예상 냄새: `primitive_obsession`: 상태 · 다음 행동 · 까닭은 `string`이 아니라 위의 열쇠 타입으로 쓴다
- 예상 냄새: `temporary_field`: 글 규칙에만 있거나 훅에만 있는 칸은 빼지 않고 `null`로 둔다. 화면이 「칸이 없다」와 「값이 없다」를 가르지 않게 한다
- 예상 냄새: `duplicated_source_of_truth`: 같은 수를 두 칸에 싣지 않는다. 비율의 백분율 값을 따로 싣지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `grep -cE '^(import|export (const|function|class|default|\*))' apps/playback/server/src/contract.ts` 출력이 `0`(타입만 있다)

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-spec/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 코드 · 주석 · 시험 자료 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL).
- 실제 기록(규칙 기록 · 훅 기록 · 세션 기록)을 레포에 넣지 않는다. 시험 자료에는 만든 값만 쓴다(R-13).
- 서버 로그(`console.*`)에 명령 원문 · 도구 결과 · 지시 글 · 답 글 · 자유 글(`note`)을 쓰지 않는다. 종류 이름과 수만 쓴다(R-8 · R-15).
- 도구의 자료 폴더 밖에는 어떤 파일도 쓰지 않는다. 기록 폴더와 레포는 읽기만 하고, 깃을 읽을 때 잠금을 잡지 않는다(R-1 · R-9).
