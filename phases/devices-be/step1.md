# Step 1: blocked-by-in-index

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-199 · AC-213
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「읽는 기록」의 세션 기록 · 따로 둔 훅의 안내 글 줄 · 「불변 규칙」에서 「훅에 막힌 행동은」으로 시작하는 줄 · 「공통 관심사」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told · .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type · .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 고칠 것: `apps/playback/server/src/sources/session-log.ts` · `apps/playback/server/src/sources/session-index.ts` · `apps/playback/server/src/sources/session-index-store.ts` · `apps/playback/server/src/config.ts` · `apps/playback/server/src/sources/removed-hooks.ts`(지운 훅의 이름을 가르는 함수를 내보낸다)
- 따라야 할 꼴: `apps/playback/server/src/sources/removed-hooks.ts` · `apps/playback/server/src/sources/made-by-command.ts`(글에서 값만 추리는 순수 함수)

## 의도

- 채우는 수용 조건: AC-199 · AC-213 — 막힌 결과의 글에서 막은 훅을 추려 색인에 넣는다. 글은 넣지 않는다

## 작업

- 새 `apps/playback/server/src/sources/blocked-by.ts`: `readBlockedBy(text: string, outsidePhrases: string[]): BlockedBy | null`. 훅이 막은 결과가 아니면 `null`이다
  - `BlockedBy = { via: "file"; hook: string; from: "harness" | "other-plugin" | "own" } | { via: "name"; hook: string } | { via: "text"; hook: string } | { via: "outside" } | { via: "unknown" }`
  - 막힌 결과의 꼴은 `PreToolUse:<도구> hook error: [<어디서 왔나>]: <안내 글>`이다. 꼴은 앞 300자 안에서만 찾고, 토막은 안내 글 전체에서 찾는다. 이 꼴이 아니면 `null`이다
  - 차례: ① 「어디서 왔나」에 `/hooks/<이름>.sh`나 `.py`가 있으면 `file`이다. 경로에 `claude-harness` 폴더가 있으면 `harness`, 그 밖의 `/plugins/` 아래면 `other-plugin`, 나머지는 `own`이다 ② 안내 글이 `outsidePhrases`의 토막을 품으면 `outside`다 ③ 안내 글 머리의 `[이름]`이면 `name`이다 ④ 도구 안의 안내 글 표에 있으면 `text`다 ⑤ 아니면 `unknown`이다
  - 지워진 훅의 글(`isRemovedBlock`)과 지워진 훅의 파일 이름이면 `null`이다. 어디에도 세지 않는다
  - 안내 글 표: `차단됨: 내보낼 글에 개인 식별자가 있다` → `identifier-check`, `차단됨: git push --no-verify` · `차단됨: git reset --hard` → `block-dangerous-bash`. 글의 앞부분이 같은지로 본다
  - 가린 샘플: `PreToolUse:Bash hook error: [bash "/home/user/.claude/plugins/cache/sample/claude-harness/1.0.0/hooks/sample-guard.sh"]: 🚫 차단됨: 예시` · `PreToolUse:Bash hook error: [command hook 3]: 🚫 [sample-guard] 차단됨: 예시` · `PreToolUse:Read hook error: [command hook 5]: 예시로 둔 안내 글이다`
- `SessionEvent`의 결과에 `blockedBy: BlockedBy | null`을 더한다. `failed`가 아닌 결과는 늘 `null`이다. 색인의 표에 담고 읽는 칸을 더한다. 안내 글은 색인 · 서버 기록 · 답 어디에도 두지 않는다
- `config.ts`에 `outsideHooksFile`: `PLAYBACK_OUTSIDE_HOOKS`, 없으면 설정 폴더의 `harness-studio/playback/outside-hooks.txt`. 한 줄에 토막 하나이고 빈 줄은 버린다. 파일이 없거나 읽지 못하면 빈 목록이다. 색인을 열 때 읽는다
- 색인이 다시 읽을 때를 아는 수를 `READER_VERSION`과 토막 목록에서 함께 만든다. `READER_VERSION`을 2로 올린다. 토막을 고치고 서버를 다시 켜면 색인이 다시 만들어져 새 토막으로 갈린다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」 · 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: `leaky_boundary`: 훅 오류 글의 꼴은 `blocked-by.ts` 밖으로 나가지 않는다. `referential_opacity`: 토막 목록은 인자로 받는다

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
