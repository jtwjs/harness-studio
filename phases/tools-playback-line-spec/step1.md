# Step 1: line-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「화면이 부르는 경로」의 표
- apps/playback/server/src/contract.ts · apps/playback/web/src/shared/api/schemas.ts · apps/playback/server/src/model/day.ts · apps/playback/server/src/routes.ts의 `answerStatus`
- apps/playback/web/src/entities/day/api/day.msw.ts와 `StatusResponse`를 만드는 화면의 시험 자료
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md · .claude/rules/frontend.md · .claude/rules/bundle.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 굳히는 계약: 날마다의 수 · 고른 작업의 단계 · 막히지 않은 행동의 원문 · 「바뀌었다」 알림의 답과, 하루와 상태의 답에 더하는 칸. 수용 조건은 맡지 않는다

## 작업

- `apps/playback/server/src/contract.ts`에 아래를 더한다. 이름과 칸은 이대로다. 에러의 꼴은 있던 `ApiError`를 쓴다

```ts
/** 한 행동으로 만든 것이다. 명령에서 알아낸 값이라 추정이다. */
export type MadeKey = "commit" | "pr" | "merge";
// DayAction에 더한다
made: MadeKey[];
// DayWork에 더한다. 마지막 행동 뒤 문턱 시간이 지나지 않았고 머지한 행동이 없다
running: boolean;
// DayResponse에 더한다. 어느 작업인지 모르면 work가 null이다
violations: { work: string | null; stage: "plan" | "implement"; at: string; rule: string }[];

/** 색인을 만드는 동안의 수는 counting, 기록이 시작되기 전의 날은 no-record다. */
export type ActivityResponse = {
  project: string;
  /** 행동을 셀 수 있는 가장 이른 날이다. */
  firstDay: string | null;
  /** 이른 날부터 30개다. */
  days: { day: string; actions: Count; blocks: Count }[];
  measured: Measured;
};
export type WorkStagesResponse = {
  project: string;
  work: string;
  /** 그 작업의 행동이 있는 날마다 하나이고 이른 것부터다. */
  days: { day: string; startedAt: string; endedAt: string }[];
  /** 단계를 적은 줄마다 하나이고 때의 차례다. */
  starts: { stage: StageKey; at: string; todo: string; why: string }[];
  measured: Measured;
};
export type ActionSourceResponse = { call: string; action: ActionSource };
export type ChangeEvent = { projects: string[] };
// StatusResponse에 더한다. problem이 null이 아니면 파일에 두지 못해 메모리에 둔 것이다
index: { state: "building" | "ready"; readFiles: number; totalFiles: number; problem: "inside-repo" | "inside-records" | "denied" | null };
```

- `Measured`의 때는 다른 답과 같은 꼴로 넣는다. 날짜와 때의 꼴은 `DayResponse`와 같다
- `apps/playback/web/src/shared/api/`의 스키마와 다시 내보내기를 계약에 맞춘다. 새 답 넷의 스키마도 `matching`으로 만든다
- 서버는 새 칸을 빈 값으로 채워 타입만 맞춘다: `made: []` · `running: false` · `violations: []` · `index`는 `{ state: "ready", readFiles: 0, totalFiles: 0, problem: null }`. 새 경로는 아직 달지 않는다. 진짜 값은 `tools-playback-line-be`가 채운다
- 타입 오류가 나는 화면의 시험 자료(`*.test.*`가 아닌 파일)에 새 칸을 더한다. 테스트 파일에서 나는 타입 오류는 고치지 않고 검증 세션에 알린다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: 없음: 타입과 빈 값만 더한다
- `tdd: false`: 스펙 phase라 수용 조건을 맡지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-spec/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
