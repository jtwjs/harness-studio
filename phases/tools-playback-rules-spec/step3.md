# Step 3: off-list-hooks

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「상황별 동작」의 행 「규칙을 검사하지 않는 훅의 줄이 훅 기록에 있다」 · 「수용 조건」의 AC-126, AC-127, AC-128, AC-129
- .claude/rules/typescript.md: contract-no-explicit-any, contract-type-or-interface, contract-null-in-type
- .claude/rules/every-change.md: comment-hidden-only
- apps/playback/server/src/contract.ts · apps/playback/server/fixtures/records.ts

## 의도

- 채우는 수용 조건: 없음. AC-126 · AC-127 · AC-128이 쓸 응답의 칸과 만든 기록을 굳힌다
- 사용자가 정했다: 규칙을 검사하지 않고 기록만 남기는 훅은 규칙 목록과 돈 횟수에서 빼고, 뺀 훅의 수를 화면에 보인다. 무엇을 뺐는지는 눌러서 본다. 그 수와 이름이 상태 응답에 실려야 화면이 보일 수 있다

## 작업

- tdd: false. 까닭: 타입 한 칸과 시험 자료다
- `apps/playback/server/src/contract.ts`의 `StatusResponse`에 칸 하나를 더한다. `unreadableRepos` 다음 줄에 둔다

```ts
type StatusResponse = {
  // 앞의 칸은 그대로
  offListHooks: { name: string; lines: number; inTable: boolean }[];
  // 뒤의 칸은 그대로
};
```

- 칸의 뜻
  - 규칙 목록에 넣지 않은 훅마다 이름과 훅 기록의 줄 수다
  - `inTable`은 그 이름이 서버의 이름 표에 있으면 `true`, 표에 없고 이름이 `rule-log-`로 시작해서 뺀 것이면 `false`다. 주석을 달면 이 `inTable`의 뜻만 적는다
  - 수를 따로 싣지 않는다. 화면이 배열의 길이로 센다
- `apps/playback/server/fixtures/records.ts`의 `sampleRecords`에 장면 하나를 더한다(다른 장면의 훅 이름 · 세션 번호와 겹치지 않게 한다)
  - 훅 기록의 줄 여섯: `rule-log-observe`의 `pass` 줄 둘 · `rule-log-judge`의 `error` 줄 하나 · `auto-format`의 `formatted` 줄 둘 · `rule-log-sample`(이름 표에 없는 이름)의 `error` 줄 하나
  - 이 훅들의 거절 줄은 넣지 않는다
- 이 step은 세는 코드를 쓰지 않는다. 이름 표와 빼는 일은 서버 phase의 훅 줄 step이 한다
- 예상 냄새: `duplicated_source_of_truth`: 뺀 훅의 수를 칸으로 따로 두지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `grep -c 'offListHooks' apps/playback/server/src/contract.ts` 출력이 `1`
- `grep -cE '^(import|export (const|function|class|default|\*))' apps/playback/server/src/contract.ts` 출력이 `0`(타입만 있다)
- step 2의 AC 명령(만든 기록을 임시 폴더에 쓰는 한 줄)이 종료 0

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
