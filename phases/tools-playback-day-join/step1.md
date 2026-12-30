# Step 1: made-records

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-9 · AC-25 · AC-166 · AC-169 · AC-175 · AC-179
- .claude/rules/browser-check.md
- .claude/design/canvas/Line-screen.dc.html
- apps/playback/server/fixtures/day-records.ts

## 의도

- 채우는 수용 조건: AC-9 · AC-25 · AC-166 · AC-169 · AC-175 · AC-179. 서버와 화면을 붙여 만든 기록으로 본다

## 작업

- 검증 세션이 만든 기록을 임시 폴더에 쓰고, 서버와 화면을 다른 포트에 띄워 Aside로 연다. 자기가 띄운 것만 끈다. 임시 폴더를 시험으로 가르는 설정은 이때만 비운다
- 1440과 720, 밝은 판과 어두운 판으로 수용 조건을 하나씩 본다. 승인된 그림과 나란히 놓고 다른 곳을 적는다
- 자료 폴더 밖의 파일이 바뀌지 않았는지를 앞뒤의 크기와 고친 때로 견준다
- 실패하면 고치는 step을 이 phase에 더하고, 고친 뒤 이 step을 다시 돈다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: 없음: 코드를 쓰지 않는다
- `tdd: false`: 바꿀 파일이 없는 확인이다

## Acceptance Criteria

- 「작업」의 명령과 본 결과를 `index.json`의 `summary`에 적는다. 바꿀 파일이 없다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-join/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
