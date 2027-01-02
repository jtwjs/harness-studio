# Step 1: fix-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-3, AC-21, AC-26, AC-28
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「요약의 답」 · 「불변 규칙」의 R-1, R-2, R-4, R-6
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/contract.ts · apps/playback/server/src/routes.ts(`periodOf` · `ROUTES` · `refuse`) · apps/playback/web/src/shared/api의 답 검사(`schemas.ts`)와 `index.ts`

## 의도

- 맡는 수용 조건은 없다. 나란히 도는 두 phase가 같이 쓸 계약을 굳힌다: `GET /api/dashboard`
- `tdd: false`인 까닭: 수용 조건을 맡지 않는다

## 작업

시작 조건: `project-add-2027-01-02`의 둘째 PR이 main에 머지됐고 트랙 브랜치가 그 main을 받았다.

`contract.ts`에 더한다.

```ts
/** 세션 기록으로 세는 수가 없는 까닭이다. */
export type NoActionKey = "no-record" | "counting" | "unreadable";
/** 규칙 기록으로 세는 수가 없는 까닭이다. `no-harness`는 프로젝트 하나에만 쓴다. */
export type NoVerdictKey = "no-record" | "unreadable" | "no-harness";
/** 기준 브랜치와 브랜치가 없는 행동의 작업에는 이름이 없다. */
export type DashboardWork =
  { kind: "branch"; name: string } | { kind: "base" } | { kind: "no-branch" };
export type DashboardProject = Pick<
  ProjectRow,
  "key" | "name" | "colorIndex"
> & {
  /** 고른 기간과 상관없는 마지막 행동의 때다. */
  lastActionAt: { value: string } | { none: NoActionKey };
  /** 고른 기간의 것이다. */
  actions:
    | {
        /** `DashboardResponse`의 `slotStarts`와 차례와 수가 같다. */
        slots: number[];
        activeDays: number;
        works: number;
        lastWork: DashboardWork;
        /** 고른 기간에 마지막으로 행동한 날이다. */
        lastDay: string;
      }
    | { none: Exclude<NoActionKey, "unreadable"> }
    /** `files`는 못 읽은 세션 기록의 수다. */
    | { none: "unreadable"; files: number };
  verdicts:
    | {
        kept: number;
        violated: number;
        /** 위반이 없으면 `null`이다. */
        mostViolated: { rule: string; violated: number } | null;
      }
    | { none: NoVerdictKey };
};
export type DashboardResponse = {
  days: PeriodDays;
  firstDay: string;
  lastDay: string;
  /** 추가한 프로젝트 모두에서 가장 이른 행동의 때다. 행동이 없거나 집계 중이면 `null`이다. */
  firstActionAt: string | null;
  /** 모든 판정 가운데 가장 이른 것의 때다. 판정이 없으면 `null`이다. */
  firstVerdictAt: string | null;
  /** 칸이 시작하는 때다. 하루는 24칸, 7일은 168칸, 30일은 30칸이다. */
  slotStarts: string[];
  /** 활동의 막대 하나에 든 칸의 수다. 7일은 24, 나머지는 1이다. */
  slotsPerBar: 1 | 24;
  projects: DashboardProject[];
  totals: {
    /** `unread`는 세션 기록을 못 읽어 뺀 프로젝트의 수다. */
    worked:
      { value: number; added: number; unread: number } | { none: "counting" };
    /** 활동의 막대마다의 합계다. 못 읽은 프로젝트는 뺀다. */
    bars: number[] | { none: "counting" };
    /** `listed`는 지금 있는 규칙의 수다. */
    judged:
      { value: number; listed: number } | { none: "no-record" | "unreadable" };
    verdicts:
      | { kept: number; violated: number; projects: number }
      | { none: "no-record" | "unreadable" };
  };
  measured: Measured;
};
```

- `ProjectRow["colorIndex"]`를 `number | null`로 바꾸고 설명을 「0 ~ 5이고, 여섯 색이 모두 쓰인 뒤에 추가했으면 `null`이다」로 고친다. 이 값을 쓰는 화면은 아직 없다. 부르기 전에 `colorIndex`를 apps 전체에서 한 번 더 찾는다
- `ROUTES`에 `GET /api/dashboard`를 더한다. 아직 `refuse("not-found")`만 답한다. 받는 값은 `days`와 `lastDay`다. 규칙 답이 기간을 읽는 이름과 같다(`scopeOf`). 둘 다 없으면 서버가 오늘까지의 7일로 정한다
- 화면의 답 검사(`dashboardSchema`)를 더하고 `colorIndex`의 검사에 `null`을 받는다. 타입과 검사가 어긋나면 타입 검사가 실패하게 지금 있는 꼴을 따른다
- 멈춤: 없음
- 예상 냄새: `speculative_generality`: 일의 종류 · 질문함 · 끝낸 일의 칸을 미리 넣지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` 통과
- `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 옛 테스트만 돈다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/dashboard-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
