# Step 2: split-session-places

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「입구 (첫째 PR)」 · 「불변 규칙」의 R-2 · 「코드 지도」의 첫째 PR · 「경계 · 의존 방향」
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-condition-in-context · test-beside-target · test-fix-outside. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/day-routes.ts
- apps/playback/server/src/model/projects.ts
- apps/playback/server/src/sources/session-index.ts
- apps/playback/server/src/day-routes.test.ts

## 의도

- 채우는 수용 조건: 없음. 둘째 PR이 거를 자리를 만드는 준비다. 세션의 프로젝트를 찾는 일을 답을 만드는 코드에서 떼어 낸다

## 작업

- `session-places.ts`를 새로 만든다. `day-routes.ts`의 `placeFiles` · `canReadFolder` · `folderRemains`를 옮겨 `findSessionPlaces` 하나로 밖에 낸다. 시그니처는 ARCHITECTURE에 있다
- 세션 기록의 폴더를 못 읽으면 `null`을 낸다. 지금 `day-routes.ts`의 `findPlaces`가 하는 일이다
- `day-routes.ts`는 옮긴 함수를 부른다. 옛 함수를 남기지 않는다
- `session-places.ts`는 `logs.ts`와 `day-routes.ts`를 가져오지 않는다
- 이름을 정하는 법(`nameProjects` · `placeSessions`)은 고치지 않는다
- 테스트(검증 세션이 쓴다): 폴더를 못 읽는 경우 · 지워진 폴더에서 한 세션을 이름으로 짐작하는 경우. `placeSessions`의 갈래는 `model/projects.test.ts`가 맡으니 다시 쓰지 않는다
- 예상 냄새:
  - leftover_code: 옮긴 함수의 옛 자리를 같은 커밋에서 지운다
  - cyclic_dependency: 기록의 타입은 `sources`에서 받는다

## Acceptance Criteria

- `bun run format:check` · `bun run lint` · `bun run typecheck` 통과. 린트가 git이 무시하는 `.claude/reports/`의 오류만 내면 그 사실을 적고 `bunx eslint . --ignore-pattern ".claude/reports/**"`로 본다
- `bun run test` 통과 — 검증 세션이 판정한다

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
