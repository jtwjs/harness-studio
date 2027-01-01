# Step 1: word-and-count-checks

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-10 · AC-11 · AC-12 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「글」 · 「수」 · 「불변 규칙」의 R-1
- .claude/rules/frontend.md: 「언어」 · .claude/rules/design.md: 「범위」 · 「화면을 넘는 동작」 · 「문구」 — 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-validate-at-edge · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · contract-generated-types · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-beside-target. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/config/check-words.ts(새 파일)
- apps/playback/web/src/pages/timeline/model/check-words.ts · model/check-words.test.ts(새 파일)
- apps/playback/web/src/pages/timeline/model/count-checks.ts · model/count-checks.test.ts(새 파일)
- apps/playback/web/src/pages/timeline/model/count-day.ts(수를 세는 본)
- apps/playback/web/src/pages/timeline/model/action-words.ts(글을 만드는 본)
- apps/playback/web/src/entities/day/config/day-words.ts

## 의도

- 채우는 수용 조건: AC-10 · AC-11 · AC-12 — 기록의 낱말을 쉬운 글로 바꾸고 수를 센다

## 작업

- 낱말 표는 `config/check-words.ts`에 둔다. 글자는 ARCHITECTURE 「글」의 표 그대로다. 이 화면만 쓰는 낱말이라 `entities`에 올리지 않는다
- `model/check-words.ts`: 확인 하나의 이름 · 결과 · 까닭 줄과, 묶음의 이름을 낸다. 모르는 낱말은 그대로 낸다. `+`로 이어진 까닭은 갈라 바꾼다
- `model/count-checks.ts`: `countChecks({ checks, actions }, workKey)`는 `{ ran, blocked }`를, `countUnlinked(checks)`는 `{ ran, blocked }`를 낸다
- 멈춤: `frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다. 까닭과 이름은 기록의 글이라 글자로만 그린다
- 예상 냄새:
  - mysterious_name: 기록의 낱말과 보이는 글을 이름으로 가른다
  - repeated_switches: 이름과 까닭마다 갈래를 만들지 않고 표로 찾는다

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
