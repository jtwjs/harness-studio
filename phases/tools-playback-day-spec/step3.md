# Step 3: day-records

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「읽는 기록」의 훅 기록 · 작업 기록 · 세션 기록 줄
- apps/playback/server/fixtures/records.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 수용 조건을 맡지 않는다. 서버의 테스트와 붙여 보는 일이 같은 만든 기록을 쓰게 한다

## 작업

- `apps/playback/server/fixtures/records.ts`를 고친다. 있던 함수의 부르는 법과 내는 글자는 그대로 둔다(있던 테스트가 쓴다)
  - `hookLine`의 `HookLine`에 없어도 되는 칸 `call` · `origin` · `branch` · `stage` · `stageBy` · `mainRepo` · `track`을 더한다. 하나라도 주면 열네 칸을 다 쓰고 안 준 칸은 빈 글자다. 하나도 없으면 지금처럼 일곱 칸이다
  - `toolUse`에 요청 사본을 만드는 함수 `copiedToolUse`를 더한다: 같은 호출이 시각 없는 `type: "api-request-blob"`인 줄에 한 번 더 실린 꼴이다. 가린 샘플은 아래에 있다
  - `Records["sessions"][number]["subagents"]`에 없어도 되는 `toolUseId`를 더한다. 있으면 `writeRecords`가 `agent-<이름>.jsonl` 옆에 `agent-<이름>.meta.json`을 쓴다
  - `Records`에 없어도 되는 `workLog: string[]`을, `RecordDirs`에 `workLog`(파일 경로)를 더한다. 줄을 내는 `trackLine` · `stageLine`을 더한다
- `apps/playback/server/fixtures/day-records.ts`에 `dayRecords(now: Date, reposDir: string): Records`를 만든다. 프로젝트 둘, 고른 프로젝트의 하루에 작업 넷(이름 있는 트랙 · 트랙 없는 브랜치 · `<브랜치>--<phase>` · 기준 브랜치의 세션), 맡긴 에이전트 둘, 같은 훅에 이어서 두 번 막히고 통과한 곳 하나, 6분 넘게 빈 틈 하나, 단계 여섯과 모름 · 단계 밖 · `conflict`, 앞날에서 자정을 넘긴 작업 하나가 든다. 앞날의 훅 기록은 일곱 칸이다. 행동은 60개에서 120개 사이다
- 가린 샘플. 값은 모두 지어낸 것이다
  - 훅 기록 열네 칸(탭으로 나뉜다): `2026-12-01T10:00:00 · sample-repo--a · sample-guard · blocked · 12 · 상세 · sess-0001 · toolu_sample_0001 · (빈 칸) · feature/a · 구현 · script · sample-repo · sample-track`. 단계는 설계 · 계획 · 구현 · 리뷰 · 회고 · 마무리 · 모름 · 단계 밖이고, 단계를 안 법은 `script` · `command` · `moved` · `conflict`이거나 빈 칸이다
  - 요청 사본: `{"type":"api-request-blob","hash":"sample-hash","sessionId":"sess-0001","message":{"role":"assistant","content":[{"type":"tool_use","id":"toolu_sample_0001","name":"Read","input":{}}]}}`. 맡긴 에이전트의 것이면 `agentId`가 더 있다
  - 정보 파일: `{"agentType":"sample","description":"sample","toolUseId":"toolu_sample_0002"}`
  - 작업 기록: `{"t":"2026-12-01T10:00:00+09:00","at":"트랙","repo":"sample-repo","track":"sample-track","title":"만든 이름"}` · `{"t":"2026-12-01T10:00:00+09:00","at":"단계","repo":"sample-repo","track":"sample-track","branch":"feature/a","stage":"구현","stage_by":"script","do":"만든 할 일","why":"만든 이유"}`
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `duplicated_source_of_truth`: 줄의 꼴은 `records.ts` 한 곳에만 둔다
- `tdd: false`: 시험에 쓰는 만든 기록이다. 목과 픽스처 자체는 테스트하지 않는다(testing.md §0)

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-spec/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
