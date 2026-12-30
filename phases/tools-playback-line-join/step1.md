# Step 1: system-doc

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/system-docs.md. 첫 파일을 쓰기 전에 읽는다
- docs/system/glossary.md
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」 · 「세는 법」 · 「도구가 쓰는 것」
- apps/playback/server/src/sources/session-index.ts · apps/playback/server/src/model/ · apps/playback/web/src/pages/timeline/model/

## 의도

- 수용 조건은 맡지 않는다. 설계 세트를 지운 뒤에도 남아야 할 까닭과 불변량을 적는다

## 작업

- `docs/system/timeline.md`: 규칙이 정한 일곱 칸을 이 차례로 쓴다. 다룰 것: 기록 넷과 색인에서 하루의 답까지의 흐름, 행동 · 작업 · 단계를 정하는 법의 자리, 커밋과 PR을 명령에서 알아내는 한계, 색인을 버려도 되는 까닭, 지켜야 할 시간의 수
- 값과 줄 번호를 옮겨 적지 않고 파일과 이름을 가리킨다. 앞으로 할 일은 쓰지 않는다. 용어집에 없는 말은 `glossary.md`에 더한다
- 멈춤: 없음. 서버와 문서의 장부가 없다
- 예상 냄새: 없음: 코드를 쓰지 않는다
- `tdd: false`: 글만 쓴다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-join/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
