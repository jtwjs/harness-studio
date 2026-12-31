# Step 4: inner-comments

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: 없음. 코드가 이미 말하는 것을 되풀이하는 주석을 뺀다. 옆 파일의 주석을 새 화면이 베끼지 않게 한다
- `tdd: false`의 까닭: 주석과 이름만 바뀐다. 동작이 없다

## 작업

- 주석 여섯을 지운다(줄 번호는 커밋 327af4a의 것): `apps/playback/web/src/pages/timeline/ui/mini-map/mini-map.tsx:16` · `ui/day-rows/day-rows.tsx:14` · `lib/time-scale.ts:18` · `config/timeline.ts:7` · `model/action-words.ts:46` · `apps/playback/server/src/model/day.ts:51`
- 지우면 뜻을 알 수 없게 되는 자리는 주석 대신 이름으로 말한다. 이름을 바꾸면 쓰는 곳을 레포 전체에서 찾아 같이 바꾼다. `model/day.ts:51`의 `firstBy`는 이름만으로 뜻이 통하니 주석만 지운다
- 이 여섯 말고 다른 주석은 고치지 않는다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: mysterious_name: 주석을 지운 뒤 이름만 보고 단위(폭 · 때)를 알 수 있는지 본다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/playback-fixes/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋되는 파일과 커밋 메시지에 넣지 않는다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
