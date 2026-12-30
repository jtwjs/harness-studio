# Step 2: day-entity

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-11 · AC-179
- apps/playback/server/src/contract.ts의 하루 타입 · apps/playback/web/src/shared/api/ · apps/playback/web/src/entities/rule/api/ · apps/playback/web/src/entities/rule/config/status-words.ts
- .claude/design/brief.md: 「화면의 낱말」의 단계 · 도구 줄 · 「전이표: 타임라인」
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md · .claude/rules/frontend.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-11의 낱말. 받은 값의 꼴을 한 곳에서 검사하고 열쇠를 화면의 낱말로 옮긴다

## 작업

- `apps/playback/web/src/shared/api/schemas.ts`에 `projectsSchema` · `daySchema`를 더한다. 있던 스키마처럼 계약 타입과 맞는지를 타입으로 묶는다
- `apps/playback/web/src/entities/day/api/day-queries.ts`: `dayQueries.projects()` · `dayQueries.day(project, day)`. 열쇠를 만드는 법은 `ruleQueries`와 같다. `day.msw.ts`에 만든 값의 응답을 둔다. 만든 값은 작업 셋 · 행동 서른 개쯤이고 또 막힘 하나 · 맡긴 에이전트 하나 · 6분 틈 하나가 든다
- `apps/playback/web/src/entities/day/config/day-words.ts`: 단계와 단계의 출처와 도구의 낱말 표. 표에 없는 도구는 도구의 이름 그대로다
- `apps/playback/web/src/entities/day/model/tool-kind.ts`: `toolKindOf(tool: string)`: 고치기 · 명령 · 읽기 · 에이전트 · 그 밖
- `apps/playback/web/src/entities/day/model/format-time.ts`: 때(`09:36`)와 길이(`6분` · `12초` · `1시간 5분`)의 글자
- `apps/playback/web/src/entities/day/index.ts`로만 내보낸다
- 멈춤: .claude/rules/frontend.md: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다. .claude/rules/design.md: 없음
- 예상 냄새: `duplicated_source_of_truth`: 낱말은 `day-words.ts` 밖에 쓰지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-fe/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
