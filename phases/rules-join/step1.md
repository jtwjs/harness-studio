# Step 1: system-docs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/system-docs.md: sysdoc-always-true · sysdoc-point-not-copy · sysdoc-seven-parts · sysdoc-same-pr · sysdoc-basis-two
- docs/system/devices.md · docs/system/glossary.md · docs/system/works.md

## 의도

- 맡은 수용 조건은 없다. 코드가 바뀌어 틀려진 시스템 문서를 같은 PR에서 맞춘다

## 작업

- `devices.md`: 규칙의 셈(기간과 프로젝트로 세기 · 어긋난 작업 · 한 부름의 자리 여럿 · 묶음 넷)과 종류 고르기를 적는다. 규칙을 볼 수 없다는 줄을 지운다
- `glossary.md`: 「걸린 적 없음」과 「판정 없음」을 더한다
- `.claude/design/brief.md`의 [장치] 상태 표에서 규칙의 묶음과 상세의 줄을 정한 대로 맞춘다
- 규칙 파일은 고치지 않는다. 사용자가 허락한 글은 계획 때 이미 고쳤다. 장부의 짝 테스트 칸은 새 테스트 파일을 더했을 때만 맞춘다
- tdd가 아닌 까닭: 글만 고친다
- 멈춤: 없음

## Acceptance Criteria

- `bun run format:check` 통과
- 검증 세션이 문장마다 코드와 견준다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-join/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
