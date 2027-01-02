# Step 3: count-calls-in-index

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-6, AC-22, AC-40, AC-48
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「요약의 답」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/session-index-store.ts(`SCHEMA` · `callTimesOf` · `branchesOf`) · apps/playback/server/src/sources/session-index.ts · 두 파일의 짝 테스트

## 의도

- 채우는 수용 조건: AC-6 · AC-22 · AC-40 · AC-48의 색인 몫. 원문을 다시 읽지 않고 30일을 2초 안에 세게 한다

## 작업

`SessionIndex`에 더한다.

```ts
export type CallCount = {
  file: string;
  branch: string | null;
  /** 15분 묶음이 시작하는 때다. */
  atMs: number;
  lastMs: number;
  calls: number;
};
/** 그 파일들의 행동을 파일 · 브랜치 · 15분으로 묶어 센다. 겹친 부른 번호는 가장 이른 때의 것 하나만 센다. */
callCountsOf: (files: string[], range: { fromMs: number; toMs: number }) => CallCount[];
/** 파일마다 마지막 행동의 때다. 행동이 없는 파일은 없다. */
lastCallsOf: (files: string[]) => { file: string; atMs: number }[];
```

- 15분으로 묶는 까닭: 시간대의 차이는 모두 15분의 배수라, 서버가 이 컴퓨터의 시간대로 시간과 날을 다시 가를 수 있다
- 이어 연 세션은 앞 세션의 행동을 베껴 갖고 있다. 거르는 법은 `callTimesOf`와 같다. 기간 밖에서 처음 부른 것의 사본이 기간 안의 것으로 세이지 않게 한다
- 표의 꼴(`SCHEMA`)은 바꾸지 않는다. 꼴을 바꾸면 모든 사용자의 색인을 다시 만든다. 느리면 이 phase 끝의 측정에서 정한다
- 범위는 `fromMs`부터 `toMs` 앞까지다. 다른 범위와 같다
- 세션과 프로젝트는 여기서 모른다. 부르는 쪽이 파일로 안다
- 멈춤: 없음
- 예상 냄새: `long_function`: 질의는 이름을 붙여 따로 둔다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다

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
