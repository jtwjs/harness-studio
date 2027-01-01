# Step 1: update-system-docs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「불변 규칙」 · 「부른 행동 찾기」 · 「코드 지도」의 문서 줄
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/system-docs.md: sysdoc-always-true · sysdoc-point-not-copy · sysdoc-why-only · sysdoc-valid-nots · sysdoc-no-todo · sysdoc-same-pr · sysdoc-as-is · sysdoc-basis-two. 첫 파일을 쓰기 전에 읽는다
- docs/system/timeline.md
- docs/system/glossary.md
- docs/system/works.md · docs/system/devices.md(틀려진 문장이 없는지만 본다)
- .claude/design/DESIGN.md: 「막힘 표시」 · 「바닥과 단계 칸」
- .claude/design/design-system-map.md: 타임라인 부품의 표

## 의도

- 채우는 수용 조건: 없음 — 코드가 바뀌어 틀려진 문장을 같은 PR에서 고친다

## 작업

- `tdd: false`: 글만 고친다
- `timeline.md` 2 · 3절: 게이트 줄을 읽어 확인으로 싣는 것, 때로 잇는 둘째 예외와 그 차례, 백그라운드의 끝을 아는 법을 적는다
- `timeline.md` 4절: 하루의 답의 확인과 읽는 쪽을 적는다
- `timeline.md` 5절: ARCHITECTURE의 R-1 ~ R-7 가운데 계속 지킬 것을 근거의 종류와 같이 적는다
- `timeline.md` 6절: 게이트의 막음을 어긋난 작업으로 안 세는 까닭을 「[작업]의 답에는 게이트의 기록이 없어, 타임라인만 세면 같은 작업이 두 화면에서 다르게 보인다」로 고친다. 결과를 못 남기고 죽은 셸 행동에 뒤의 게이트가 이어질 수 있는 한계를 적는다
- `timeline.md` 7절: 새 파일의 자리를 더한다
- `glossary.md`: 게이트 · 확인 · 부른 행동을 더한다. 「어긋난 작업」의 뜻은 바꾸지 않는다
- `DESIGN.md`: 통과와 건너뜀의 모양, 오류가 건너뜀의 모양을 쓰는 것과 게이트 막힘을 아래로 내리는 것을 적는다
- `.claude/design/design-system-map.md`: `CheckMark` · `CheckSign` · `ActionChecks`의 줄을 더한다. 그 표의 지금 꼴을 따른다
- 핀치 PR이 고친 줄은 그대로 두고 그 위에 더한다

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
