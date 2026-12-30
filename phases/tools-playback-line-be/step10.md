# Step 10: memory-after

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「비기능」의 색인 줄

## 의도

- 수용 조건은 맡지 않는다. 색인이 메모리와 시간을 얼마나 바꿨는지와, 날을 더 열 때 메모리가 계속 오르는지를 확인한다

## 작업

- `memory-before`의 스크립트와 차례를 그대로 다시 돌려 나란히 적는다. 색인이 없는 첫 켜기, 있는 켜기, 색인을 만드는 시간(60초 안), 하루가 뜨는 시간(5초 안), 색인 파일의 크기도 잰다
- 날을 더 연다: 같은 프로젝트의 날 서른과 다른 프로젝트 다섯을 두 바퀴 돈다. 둘째 바퀴에도 오르면 쌓이는 것이다. 힙 스냅숏으로 무엇이 들고 있는지 찾고, 강제로 비운 뒤(`Bun.gc(true)`)의 값도 적는다
- 까닭이 색인 앞의 두 벌 들기였는지는 `memory-before`에서 `readAhead`를 끄고 잰 값과 견줘 말한다. 까닭을 찾지 못하면 못 찾았다고 적는다
- 메모리가 줄지 않았거나 날을 열수록 계속 오르면 고치지 않고 멈춘다. 수와 까닭을 먼저 지휘에 알린다. 화면 phase는 멈추지 않는다. 위의 두 시간을 넘으면 고치는 step을 이 phase에 더하고 이 step을 다시 돈다
- 색인 파일을 지우고 다시 켜서, 다시 만든 색인의 하루 답이 지우기 전과 같은지 견준다
- 색인에 글이 없는지를 진짜 색인에서 칸 이름과 가장 긴 값의 길이로만 본다. 값은 열지 않는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: 없음: 코드를 쓰지 않는다
- `tdd: false`: 재기만 한다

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
