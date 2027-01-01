# Step 1: read-only-table-values

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-null-in-type
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/model/range-records.ts: `readLinkedRange` · `readRange`
- apps/playback/server/src/day-routes.ts: `findProjects` · `readAgents` · `readDayAgents` · `readProjectRecords` · `readRangesWith`
- apps/playback/server/src/rule-records.ts: `refreshBlocks` · `readHooks`
- 이 동작을 단언하는 테스트. 검증 세션이 고쳐 커밋한다
  - apps/playback/server/src/day-routes.test.ts: 「프로젝트마다의 기간 기록」
  - apps/playback/server/src/model/range-records.test.ts · rule-drift.test.ts · hook-drift.test.ts · block-runs.test.ts: `readRange`의 답

## 의도

- 채우는 수용 조건: AC-6. 표가 쓰지 않는 값을 세지 않고, 방금 맞춘 파일을 또 맞추지 않는다
- `tdd: false` 사유: 밖에서 보이는 동작이 안 바뀐다. 있는 테스트가 답이 같은지 지킨다

## 작업

- `model/range-records.ts`: `readLinkedRange`를 나눈다. 플래그 인자로 가르지 않는다
  - `readLinkedRange`는 `calls` · `ownLines` · `blockLinks` · `actions` · `works` · `judged`만 낸다. `actions`의 줄은 부른 번호 · 작업 · 막힘의 값만 갖는다
  - `readRange`가 그 위에 나머지(`recordedValues`의 값 · `instructions` · `unread` · `violations` · `driftedKeys` · `mergedKeys` · `runningKeys`)를 더한다. `resultsByCall`도 여기서만 부른다
  - 타임라인과 [작업]이 쓰는 `readRange`의 답은 전과 같다. 두 함수가 같은 계산을 되풀이하지 않게 나눈다
- `rule-records.ts`의 `refreshBlocks`는 맞춘 파일의 모음을 돌려준다
- `day-routes.ts`
  - `findProjects`를 밖에 낸다. `readHooks`가 한 번 부르고 그 결과를 넘긴다. `null`이면 지금처럼 `unreadable`이다
  - `readRangesWith(logs, { projects, project, range, blocks, matched })` 꼴로 바꾼다. `projects`는 `findProjects`의 결과이고 `null`이 아니다. `project`는 고른 프로젝트의 열쇠나 `null`이다. `matched`는 이미 맞춘 파일의 `ReadonlySet<string>`이다. 돌려주는 값은 지금과 같고 `unreadable`만 빠진다
  - `readAgents`는 `matched`에 없는 파일만 `index.refresh`에 넘긴다. 타임라인과 [작업]은 지금처럼 모두 맞춘다
  - 맞춘 파일의 모음은 그 요청 안에서만 쓴다. 닫힌 변수나 모듈에 두지 않는다
- `day-routes.test.ts`의 `readRangesWith`를 부르는 자리는 검증 세션이 넘기기 전에 새 꼴로 커밋한다
- 예상 냄새
  - flag_driven_generality: 나눠 쓰는 함수 둘로 둔다
  - global_data · mutable_data: 맞춘 파일의 모음을 인자로 넘긴다
  - leftover_code: 쓰지 않게 된 타입과 import를 지운다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- `phases/devices-speed/PLAN.md` 「정한 것」의 「하지 않는 것」을 만들지 않는다. 그것이 필요해 보이면 멈추고 알린다
