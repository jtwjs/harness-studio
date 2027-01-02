# Step 3: read-through-one-entry

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「입구 (첫째 PR)」 · 「불변 규칙」의 R-1 · R-3 · R-4 · 「코드 지도」의 첫째 PR · 「결정」의 「거르는 자리」
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-condition-in-context · test-beside-target · test-fix-outside. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/logs.ts
- apps/playback/server/src/logs.test.ts
- apps/playback/server/src/day-routes.ts
- apps/playback/server/src/day-routes.test.ts
- apps/playback/server/src/routes.ts
- apps/playback/server/src/rule-records.ts(읽기만)
- apps/playback/server/src/session-places.ts

## 의도

- 채우는 수용 조건: 없음. 둘째 PR은 이 입구 한 곳에서 추가한 프로젝트만 남긴다

## 작업

- `Logs`에 `findPlaces`를 더한다. 처음 부를 때 `findSessionPlaces`를 부르고, 같은 `Logs`에서는 그 답을 다시 쓴다
- `createRecordReader`를 밖에 내고 `readLogs`는 밖에 내지 않는다
- `routes.ts`의 `Context`에 `readRecords`를 둔다. `readLogs`를 부르는 네 자리가 모두 이것을 부른다
- `day-routes.ts`는 `logs.findPlaces()`를 쓴다. 스스로 `findSessionPlaces`를 부르지 않는다
- 까닭과 막힌 장면의 원문은 `findPlaces`를 부르지 않는다. 첫째 PR에서 시간이 늘지 않게 한다
- `measuredOf`와 `rule-records.ts`는 고치지 않는다. 세션 기록의 폴더를 못 읽을 때 훅의 줄은 지금처럼 나온다
- 추가한 목록이나 거르기를 미리 넣지 않는다. 둘째 PR의 일이다
- 테스트(검증 세션이 쓴다): 한 번 찾은 뒤 세션 폴더를 지우고 다시 물어도 처음 답이 나온다. `logs.test.ts`와 `day-routes.test.ts`에서 `readLogs`를 부르는 두 곳도 새 입구로 고친다. 구현 세션은 테스트 파일을 고치지 않는다
- 예상 냄새:
  - duplicated_source_of_truth: 찾은 자리는 `Logs` 하나에만 둔다
  - speculative_generality: 둘째 PR에 쓸 인자나 칸을 미리 만들지 않는다
  - leftover_code: `readLogs`를 부르는 옛 길을 남기지 않는다

## Acceptance Criteria

- `bun run format:check` · `bun run lint` · `bun run typecheck` 통과. 린트가 git이 무시하는 `.claude/reports/`의 오류만 내면 그 사실을 적고 `bunx eslint . --ignore-pattern ".claude/reports/**"`로 본다
- `bun run test` 통과 — 검증 세션이 판정한다
- `grep -rn "readLogs" apps/playback/server/src --include=*.ts`의 결과가 `logs.ts`에만 있다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. docs/plans/project-add-2027-01-02/ARCHITECTURE.md 「불변 규칙」 · 「경계 · 의존 방향」과 위 규칙에 견준다
3. 결과는 검증 세션이 `index.json`에 적는다: 성공 `completed` + `summary` · 판정 상한을 넘으면 `error` + `error_message` · 못 정하면 `blocked` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 실제 기록 · 실제 프로젝트 이름 · 로컬 경로를 파일과 커밋에 넣지 않는다
- 바꿀 파일은 ARCHITECTURE 「코드 지도」의 첫째 PR 표에 있는 일곱뿐이다. 다른 파일을 고쳐야 하면 고치지 않고 멈추고 검증 세션에 알린다
