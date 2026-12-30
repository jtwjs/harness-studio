# Step 8: action-source

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「상황별 동작」의 「펼친 장면의 막힌 행동이나」로 시작하는 줄
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「공통 관심사」의 개인정보 · 「불변 규칙」의 R-8
- apps/playback/server/src/scene-source.ts · apps/playback/server/src/sources/session-log.ts의 `readSessionTexts` · apps/playback/server/src/scene-source.test.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-11의 막히지 않은 행동 쪽. 무엇을 했는지는 이름만으로 안 읽힌다

## 작업

- 경로 `GET /api/actions/<부른 번호>/source`: `ActionSourceResponse`. 행동의 꼴 다섯과 8,000자에서 자르는 법은 `scene-source.ts`의 것을 꺼내 같이 쓴다. 도구의 결과는 싣지 않는다
- `apps/playback/server/src/action-source.ts`: `actionSourceOf(action)`(`scene-source.ts`에서 옮긴다)와 `readActionSource(file, call): Promise<ActionSourceResponse | "unreadable">`. 부른 행동 하나의 글만 든다. 그 뒤 행동들의 글까지 모으는 `readSessionTexts`를 그대로 쓰지 않는다
- 막힌 행동의 번호로 불러도 그 행동의 원문을 낸다. 막힌 행동인지 가리지 않는다
- 어느 파일인지는 색인의 `fileOf`로 찾는다. 그 파일만 읽는다. 색인에 없으면 `not-found`, 파일이 지워졌거나 못 읽으면 `unreadable`이다. `Cache-Control: no-store`를 붙인다. 글을 담아 두지 않는다. 막힌 장면의 원문과 같은 보호다: 허락하지 않은 출처와 호스트의 요청은 거절하고, 답은 `no-store`이고, 부른 뒤 색인과 서버 로그와 메모리와 주소에 원문이 없다. 테스트로 확인한다. 비밀값은 가리지 않는다. 하루의 답에도 원문을 싣지 않는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `duplicated_code`: 원문을 꼴로 바꾸는 법은 하나다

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
