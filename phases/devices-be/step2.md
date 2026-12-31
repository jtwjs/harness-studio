# Step 2: join-block-records

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-31 · AC-65 · AC-73 · AC-96 · AC-98 · AC-115 · AC-120 · AC-122 · AC-211 · AC-212 · AC-217
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」에서 「플러그인의 것이 아닌 훅의 막음은」 · 「훅에 막힌 행동은」 · 「막은 횟수와 장면은」으로 시작하는 줄
- docs/plans/playback-first-2026-12-29/PRD.md: 「상황별 동작」에서 「거절 줄이 어느 훅의 것인지」 · 「훅 이름이 어느 기록에도 없는」 · 「플러그인의 것이 아닌 훅이 막았다」로 시작하는 줄
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told · .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type · .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 고칠 것: `apps/playback/server/src/sources/blocked-by.ts` · `apps/playback/server/src/rule-records.ts` · `apps/playback/server/src/sources/session-index.ts` · `apps/playback/server/src/sources/session-index-store.ts` · `apps/playback/server/src/model/hook-rows.ts` · `apps/playback/server/src/model/rows.ts` · `apps/playback/server/src/model/scenes.ts`의 `ruleKeyOf` · `apps/playback/server/src/model/range-records.ts`의 `createBlockersOf`
- 지금 동작을 단언하는 테스트: `apps/playback/server/src/model/hook-rows.test.ts` · `apps/playback/server/src/model/rows.test.ts` · `apps/playback/server/src/model/scenes.test.ts` · `apps/playback/server/src/model/range-records.test.ts` · `apps/playback/server/src/rule-records.test.ts`

## 의도

- 채우는 수용 조건: AC-31 · AC-65 · AC-73 · AC-96 · AC-98 · AC-115 · AC-120 · AC-122 · AC-211 · AC-212 · AC-217 — 거절 줄 · 훅 기록 · 막힌 결과를 막힘 하나로 잇고, 훅마다 한 번씩 센다

## 작업

- 새 `apps/playback/server/src/model/blocks.ts`: `gatherBlocks({ denies, hookLines, results }): HookBlockRecord[]`. `results`는 세션 · 부른 번호 · 때 · `blockedBy`가 있는 막힌 결과다
  - `HookBlockRecord = { kind: "hook" | "hook-outside" | "hook-unknown"; hook: string; call: string | null; session: string | null; atMs: number; deny: Deny | null; guessed: boolean }`. 행동 하나를 훅 둘이 막았으면 둘이다. `hook-outside`는 행동 하나에 많아야 하나다
  - 부른 번호가 없는 거절 줄은 세션이 같고 때의 차이가 3초 이하인 막힌 결과와 잇는다. 이미 거절 줄이 있는 부른 번호의 결과는 짝에서 뺀다. 차이가 작은 쌍부터, 같으면 결과가 거절 줄보다 늦은 쌍, 그것도 같으면 이른 거절 줄부터 잇는다. 한 줄은 한 번만 쓴다. 이은 거절 줄은 그 결과의 부른 번호를 갖는다
  - 거절 줄의 훅은 지금의 `createHookOf`로 가른다. 그래도 모르면 그 부른 번호의 훅 기록에서 결과가 막음인 줄이 하나일 때 그 훅이다. 그래도 모르면 `blockedBy`로 가른다. `origin`이 `project`면 `hook-outside`다
  - 거절 줄이 없는 부른 번호는 훅 기록의 막음(출처 칸이 빈 줄)과 `blockedBy`로 만든다. 하네스 훅이 거절 줄이나 훅 기록에 이미 있어도 `blockedBy`가 `outside`나 `own`이면 `hook-outside`를 하나 더 둔다
  - 지운 훅의 거절이 있던 부른 번호(`removedCalls`)의 결과는 넘기지 않는다. 지운 훅의 막힘이 「훅 모름」으로 되살아나지 않게 하려는 것이다
  - `blockedBy`에서 훅으로 가는 법: `file`이고 `harness`면 그 이름, `own`과 `outside`는 `hook-outside`, `other-plugin`은 세지 않는다. `name`은 그 이름이 훅 기록이나 거절 줄에 있을 때만 그 훅이고 아니면 `hook-unknown`이다. `text`는 그 훅이고 `guessed`가 `true`다
- `apps/playback/server/src/sources/blocked-by.ts`의 안내 글 표를 넓힌다. 실제 기록에서 하네스 훅의 막힘 절반 가까이가 「훅 모름」이 되어서다. 표를 글 머리의 `[이름]`보다 먼저 본다. 막는 패턴의 id가 `[이름]` 자리에 오는 글이 있기 때문이다
  - `block-dangerous-bash`: `[<패턴 id>] 차단됨:` 꼴에서 id가 `protected-force-push` · `reset-hard` · `reset-hard-remote` · `protected-branch-delete` · `commit-no-verify` · `push-no-verify` · `rm-rf-root-home` · `secret-file-read`인 글. `차단됨: ` 뒤가 `rm -rf` · `main/develop force push` · `main/master/develop force push` · `보호 브랜치 강제 삭제` · `git commit --no-verify` · `비밀 파일 내용 출력` · `리뷰 체크는 리뷰가 끝날 때` · `[review-status-direct]` · `머지 명령 꼴이 다르다` · `머지 명령이 아닌 글에` · `자동 머지 조건 미충족` · `지휘 자리에서는` · `다른 세션 검사`로 시작하는 글
  - `identifier-check`: `차단됨: ` 뒤가 `본문 파일 경로에` · `identifier-check 오류` · `한 명령 안에서 커밋을 만든 뒤` · `gh 글쓰기를`로 시작하는 글
  - `worktree-guard`: `차단됨: 워크트리 밖에 쓰려 한다`로 시작하는 글
- `buildHookRows`는 `results`로 막힌 결과의 목록이나 `{ none: "no-record" | "counting" }`를 받는다. 쓰지 않는 `now`는 뺀다. 거절 줄이 없는 세션의 시작 폴더와 메시지도 읽어야 시험과 같이 막힌 것이 갈린다
- 타임라인과 [작업]에는 하네스 훅과 「훅 모름」의 막힘만 넣는다. 「하네스 밖의 훅」은 지금처럼 넣지 않는다. 날짜 띠의 막은 수에는 거절 줄도 훅 기록의 막음도 없는 막힘을 넣지 않는다
- 「같은 훅」의 열쇠는 한 함수가 만든다. 훅은 이름, `hook-outside`는 줄 전체가 하나, `hook-unknown`은 규칙 값이고 규칙 값이 없으면 저마다 다르다
- `buildHookRows` · `createBlockersOf`가 이 결과를 쓴다. 타임라인과 [작업]이 [장치]와 다른 막힘을 보지 않게 하려는 것이다. 막음 기록의 시작은 `firstBlockMsOf` 하나로 정한다
- 「하네스 밖의 훅」 줄은 늘 있다. 막힘이 없으면 0, 세션 기록의 폴더를 읽지 못했으면 `no-record`, 색인을 만드는 중이면 `counting`이다. 「훅 모름」 줄은 막힘이 있을 때만 있다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」 · 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: `duplicated_source_of_truth`: 막힘을 잇는 코드는 `blocks.ts` 한 곳에만 둔다. `long_function`: 짝짓기 · 훅 가르기 · 줄 만들기를 나눈다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: 바뀐 부분만 도는 `.claude/harness.json`의 `$step.test`. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 「경계 · 의존 방향」, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/devices-be/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다. 실제 기록의 꼴이 더 필요하면 멈추고 검증 세션에 가린 샘플을 달라고 한다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
- git에 없는 `.claude/reports/`와 `.claude/design/`의 그림 · 캔버스 사본을 지우거나 옮기거나 커밋하지 않는다.
