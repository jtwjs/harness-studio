# Step 4: readers-on-index

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「비기능」의 색인 줄
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-7 · R-21 · 「요청 하나 따라가기」
- apps/playback/server/src/day-routes.ts · apps/playback/server/src/routes.ts · apps/playback/server/src/main.ts
- apps/playback/server/src/day-routes.test.ts · apps/playback/server/src/routes.test.ts · apps/playback/server/src/sources/file-memory.test.ts(검증 세션이 같이 고친다)
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-20 · AC-23의 답 쪽. 하루와 [장치]가 같은 색인에서 읽어 같은 행동을 두 벌로 들지 않는다

## 작업

- `day-routes.ts`의 `dayMemories` · `startFolders` · `newestCalls` · `unknownCalls`와 `routes.ts`의 `memory`를 색인으로 바꾼다. 요청은 자기가 쓸 파일만 `refresh`로 맞춘 뒤 읽고, 답한 뒤에는 행동을 들고 있지 않는다. 전체 색인이 끝나기를 기다리지 않는다
- 시작 폴더는 모든 세션 파일의 것이 있어야 한다. 색인에 있으면 `factsOf`를 쓰고, 아직 없는 파일만 `readFirstFacts`로 앞부분을 읽는다. 이것 때문에 파일을 끝까지 맞추지 않는다
- 색인은 `createPlayback`마다 하나이고 한 번만 연다. 세션 기록을 읽기 전에 열 수 있어야 하니, 자료 폴더가 레포 안인지는 자료 폴더에서 위로 `.git`을 찾아 안다(워크트리 안도 레포 안이다). 상태의 `data` 폴더의 답과 `index.problem`이 서로 다른 말을 하지 않는다
- 하루는 고른 날 0시 뒤에 고친 세션 파일과 그 맡긴 에이전트의 파일을 읽는다. 앞날에서 이어진 것을 알려고 그 파일은 처음부터 읽는다. 지금과 같다
- `readAhead`: 켠 뒤 모든 세션 파일과 맡긴 에이전트의 파일을 뒤에서 `refreshAll`로 맞춘다. 요청이 온 파일이 먼저다. 상태의 `index`는 색인의 `state()`다. `reading`은 미리 읽기가 도는 동안만 `true`다. 미리 읽기가 실패하면 예외의 이름만 적고 `reading`은 `false`, `index.state`는 `building`에 남는다
- `file-memory.ts`의 `createFileMemory`는 쓰는 곳이 없어지면 지운다(짝 테스트의 그 부분은 검증 세션이 지웠다). `mapInBatches` · `firstFound`는 남긴다. 하던 확인: 도는 읽기를 함께 기다리기 → `session-index.ts`의 `refresh`. 하던 확인: 바뀐 파일만 다시 읽기 → 같은 곳
- 답의 값은 지금과 같아야 한다. 같은 기록으로 낸 하루 · 프로젝트 목록 · 모르는 세션의 수가 바뀌면 멈추고 알린다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `leftover_code`: 옛 메모리를 남기지 않는다. `global_data`: 색인은 `createPlayback`이 열어 넘긴다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
