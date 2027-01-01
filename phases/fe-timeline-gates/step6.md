# Step 6: move-hook-names

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「코드 지도」의 화면 표에서 `block-chain` 줄
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · contract-generated-types · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/ui/block-chain/block-chain.tsx
- apps/playback/web/src/pages/timeline/model/block-chain.ts
- apps/playback/web/src/pages/timeline/model/block-chain.test.ts

## 의도

- 채우는 수용 조건: 없음 — 훅의 이름을 잇는 글을 규칙대로 `model/`에 둔다

## 작업

- `tdd: false`: 자리만 옮기고 동작이 안 바뀐다. 이미 있는 화면 테스트가 그 글을 본다
- `hookNames`를 `model/block-chain.ts`로 옮겨 내보내고 `ui/block-chain`이 가져다 쓴다. 쓰이는 곳은 그 부품 하나다(찾은 글자 `hookNames`, 범위 `web/src`)
- 글자와 동작은 바꾸지 않는다. 표시를 더하는 변경과 커밋을 나눈다
- 예상 냄새:
  - leftover_code: 부품에 옛 함수를 남기지 않는다

## Acceptance Criteria

- `bun run format:check` · `bun run lint` · `bun run typecheck` 통과. 린트가 git이 무시하는 `.claude/reports/`의 오류만 내면 그 사실을 적고 `bunx eslint . --ignore-pattern ".claude/reports/**"`로 본다
- `bun run test` 통과 — 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md 「불변 규칙」 · 「경계 · 의존 방향」과 위 규칙에 견준다
3. 결과는 검증 세션이 `index.json`에 적는다: 성공 `completed` + `summary` · 판정 상한을 넘으면 `error` + `error_message` · 못 정하면 `blocked` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 실제 기록 · 로컬 경로를 파일과 커밋에 넣지 않는다
