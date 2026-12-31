# Step 1: period-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「상세 설계」의 `periods` 줄 · R-3 · R-4 · R-6
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge · .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 따라야 할 꼴: `apps/playback/server/src/contract.ts`의 `DayResponse` · `apps/playback/server/src/routes.ts`의 `answerDay`와 `ROUTES` · `apps/playback/web/src/shared/api/schemas.ts`의 `daySchema`

## 의도

- 굳히는 계약: `GET /api/projects/<프로젝트>/periods/<1·7·30>/<YYYY-MM-DD>`의 답 `PeriodResponse`. 날의 꼴이나 날수가 틀리면 `bad-request`, 모르는 프로젝트면 `not-found`, 기록 폴더를 못 읽으면 `unreadable`이다. 수용 조건은 맡지 않는다

## 작업

- `apps/playback/server/src/contract.ts`에 아래 꼴을 더한다. 필드의 뜻 설명은 그대로 옮긴다

```ts
export type PeriodDays = 1 | 7 | 30;
export type BlockRun = {
  hook: string;
  /** 처음 막힌 행동의 도구다. */
  tool: string;
  /** 고른 기간 안의 것이고 때의 차례다. */
  blocks: { call: string; at: string; again: boolean }[];
  /** 마지막 막힘의 다음 행동이다. */
  end: Exclude<NextKey, "blocked-again" | "no-record">;
};
export type PeriodViolation = Omit<DayResponse["violations"][number], "work">;
export type PeriodWork = Omit<DayWork, "kind" | "running"> & {
  /** 이름을 작업 기록에서 찾았을 때의 트랙이다. 이름이 트랙이나 브랜치면 `null`이다. */
  track: string | null;
  /** `ended`는 마지막 행동 뒤 문턱 시간이 지난 것이라 추정이다. */
  state: "running" | "merged" | "ended";
  startedAt: string;
  endedAt: string;
  actions: number;
  instructions: number;
  commits: number;
  runs: BlockRun[];
  violations: PeriodViolation[];
};
export type PeriodResponse = {
  project: string;
  days: PeriodDays;
  /** `YYYY-MM-DD`이고 이 날도 든다. */
  lastDay: string;
  /** 기록의 첫 줄의 때다. 이 앞의 수는 0이 아니라 「기록 없음」이다. */
  recordedFrom: { blocks: string | null; violations: string | null };
  /** 기간 안의 첫 행동의 차례다. 기준 브랜치의 세션은 없다. */
  works: PeriodWork[];
  /** 기준 브랜치에서 일한 세션을 모은 것이다. */
  base: Pick<PeriodWork, "actions" | "runs" | "violations"> & {
    sessions: number;
  };
  /** 작업을 모르는 위반이다. */
  unknownViolations: PeriodViolation[];
  measured: Measured;
};
```

- `apps/playback/server/src/routes.ts`의 `ROUTES`에 경로를 더하고, 날과 날수의 꼴을 본 뒤 동작 없는 껍데기를 단다. 껍데기는 `unreadable`로 답한다. 동작은 `works-be`가 넣는다
- `apps/playback/web/src/shared/api/`: `periodSchema`를 `matching<PeriodResponse>()`로 쓰고 타입과 같이 다시 내보낸다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: 없음
- 예상 냄새: duplicated_source_of_truth: 있는 타입(`DayWork` · `NextKey` · `DayResponse`)에서 뽑고 같은 필드를 다시 적지 않는다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- TDD 아님: 수용 조건을 맡지 않는다. 계약의 꼴만 굳힌다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-spec/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
