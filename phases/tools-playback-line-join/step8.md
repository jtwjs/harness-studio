# Step 8: work-log-kind

## 읽어야 할 파일

- CLAUDE.md
- apps/playback/server/src/sources/work-log.ts · rule-log.ts · hook-log.ts
- apps/playback/server/src/routes.ts의 `answerStatus`
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 새 수용 조건은 맡지 않는다. AC-185의 할 일과 이유가 실제 기록에서 하나도 안 보이는 결함을 고친다

## 작업

- 작업 기록은 줄의 종류를 `kind` 칸에 적는다. 지금은 규칙 기록처럼 `at` 칸을 읽어 모든 줄을 깨진 줄로 뺀다. `kind`를 읽는다. `at`으로 적힌 줄은 있던 적이 없어 같이 읽지 않는다
- 단계의 줄에서 트랙이 「모름」이면 빈 값이다. 훅 기록과 같은 뜻이고, 그때는 브랜치로 작업을 찾는다
- 상태의 깨진 줄 수에 작업 기록의 것도 더한다. 이 수에 없어서 위의 결함이 드러나지 않았다
- 규칙 기록의 판정에서 언제 판정했는지(`at`)가 `null`이면 깨진 줄이 아니라 읽지 않는 종류 「때를 모르는 판정」으로 센다. `at` 칸이 아예 없는 줄은 지금처럼 깨진 줄이다
- 예상 냄새: `duplicated_code`(「모름」을 두 파일이 따로 적는다)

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
