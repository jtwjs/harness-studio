# Step 12: subagent-records

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「서브에이전트가 부른 호출이 막혔다」 · 「수용 조건」의 AC-132
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-1, R-8 · 「코드 지도」의 `sources/session-log.ts` 줄과 `model/scenes.ts` 줄 · 「요청 하나 따라가기」
- apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/model/scenes.ts · apps/playback/server/src/model/rows.ts · apps/playback/server/src/routes.ts
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-132. 실제 기록에서 거절의 다섯에 하나쯤이 서브에이전트의 파일에만 있다. 읽지 않으면 그 장면의 「직후 결과」가 모두 「기록 없음」이 되고, 한 메시지에서 같이 막힌 호출이 저마다 한 번으로 세어진다

## 작업

- `apps/playback/server/src/sources/session-log.ts`에 함수 하나를 더한다
  - `findSubagentFiles(sessionFile: string): Promise<string[]>`. 세션 파일의 경로에서 `.jsonl`을 뺀 폴더 아래 `subagents/`에 바로 든 `.jsonl` 파일의 경로를 이름 차례로 낸다. 하위 폴더는 보지 않는다. 폴더가 없으면 빈 배열이다. 이름의 끝(`.jsonl`)만 보고 파일의 종류는 보지 않는다
  - `findSessionFiles`는 지금 그대로다. 서브에이전트의 파일은 세션으로 세지 않는다
- `apps/playback/server/src/model/scenes.ts`의 `buildScenes`를 고친다
  - `sessions`의 타입이 `Map<string, SessionEvents[]>`가 된다. 값은 그 세션의 파일마다 하나이고(부모의 것과 서브에이전트마다의 것), 읽지 못한 파일은 빠진다. 읽지 못한 세션은 없거나 빈 배열이다
  - 거절 줄의 부른 번호가 든 파일 하나를 찾아, 다음 행동 · 같이 낸 호출의 수 · 「도는 중」을 가르는 마지막 시각을 모두 그 파일 안에서만 본다. 파일들의 행동을 한 줄로 합치지 않는다. 합치면 다른 에이전트의 행동이 다음 행동으로 이어진다
  - 어느 파일에도 없으면 지금처럼 `no-record`이고 `alongside`는 `null`이다
- `apps/playback/server/src/routes.ts`를 고친다
  - 막힌 세션이면 세션 파일과 그 서브에이전트의 파일을 모두 읽는다. 시험인지와 레포는 지금처럼 세션 파일의 작업 폴더로 본다
  - `SessionFacts`의 `messageOf`에 서브에이전트의 호출도 든다. 그래야 서브에이전트가 한 메시지에서 낸 호출 둘이 막힌 것을 한 번으로 센다
  - 원문 경로는 세션 파일에 그 부른 번호가 없으면 서브에이전트의 파일에서 찾는다
  - 한꺼번에 여는 파일의 수는 서브에이전트의 파일까지 더해 지금의 한도를 넘지 않는다. 세션 하나에 서브에이전트의 파일이 백 개를 넘을 수 있다
- 세션 번호로 세는 것(다시 막힌 횟수 · 막힌 세션 수)은 고치지 않는다. 거절 줄의 세션 번호는 서브에이전트에서 막혀도 부모의 것이다
- 예상 냄새: `duplicated_code`: 부른 번호가 든 파일을 찾는 일을 장면의 칸마다 되풀이하지 않는다. 한 번 찾아 그 파일을 넘긴다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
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
- (선택) 이 step만의 멈춤 조건: `apps/playback/server/src/contract.ts`의 꼴을 바꿔야 하면 고치지 않고 멈춘다. 화면 phase가 같은 파일을 보고 나란히 돈다. 검증 세션에 바꿀 칸과 까닭을 알린다
