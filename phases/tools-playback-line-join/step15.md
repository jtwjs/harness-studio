# Step 15: rule-records

## 읽어야 할 파일

- CLAUDE.md
- `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 파일 표에서 `routes.ts` 줄
- .claude/rules/typescript.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/`의 `routes.ts` · `day-routes.ts`(이미 떼어 낸 꼴의 본보기)
- 테스트: `rule-records.test.ts`(이 step 앞에 `routes.test.ts`의 「목록 경로」와 「상세 경로」를 그대로 옮겼다) · `routes.test.ts`

## 의도

새 세션 리뷰의 4ef4c7a-4를 고친다. `routes.ts`는 경로를 잇는 파일인데 규칙 기록을 읽어 모델을 만드는 일까지 한다. 기록을 읽는 법이 바뀌어도, 경로가 늘어도 이 파일을 고친다. 둘째 PR이 이 자리에 기간별 셈을 더한다.

동작은 바뀌지 않는다. 테스트는 옮기기만 했고 지금도 통과한다.

## 작업

- 규칙 기록과 훅 기록을 읽어 목록과 상세의 모델을 만드는 부분을 `apps/playback/server/src/rule-records.ts`로 옮긴다. `routes.ts`는 그것을 불러 답으로 바꾸기만 한다
- 세 경로 파일이 같이 쓰는 것(기록 읽기 · 센 범위의 때)은 서로를 물지 않게 둔다. `rule-records.ts`는 `routes.ts`를 부르지 않는다. 자리를 어떻게 정했는지 커밋의 `결정:` 줄에 적는다
- 응답 · 서버 로그의 글 · 읽는 파일의 수는 그대로다. 상태는 지금처럼 행동을 다 읽기 전에 답한다
- step 14에서 남은 것 하나: 마지막으로 일한 날을 찾을 때 멈추는 조건을 찾은 날의 시작이 아니라 끝으로 바꾼다. 찾은 날이 끝나기 전에 마지막으로 고친 세션에는 더 늦은 날의 행동이 없다. 답은 같고 읽는 파일이 준다
- 예상 냄새: `cyclic_dependency` · `insider_trading`(옮긴 파일이 `Context` 전체를 받음) · `middle_man`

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
