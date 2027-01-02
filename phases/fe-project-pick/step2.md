# Step 2: read-found-projects

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-9
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상태 관리 규약」 · 「API (둘째 PR)」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, dep-model-not-ui, fsd-write-in-features, fsd-shared-no-domain, fsd-page-assembles, fsd-widget-no-router, fsd-slice-names, fsd-one-component, contract-generated-types. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, state-server-in-query, state-query-key-factory, state-mutation-place, state-invalidate, state-parallel-requests, state-server-decides. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/frontend.md: 「언어」 · 「옮기지 않은 옛 결정」의 「로딩 · 빈 결과 · 오류마다 화면 상태와 다시 시도 가능 여부」 · 「두 번 처리되면 안 되는 제출」 · 「사용자 입력 출력」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/entities/day/api/day-queries.ts와 짝 테스트 · apps/playback/web/src/entities/day/model/calendar-day.ts · format-time.ts · use-change-events.ts · apps/playback/web/src/entities/day/index.ts

## 의도

- 채우는 수용 조건: AC-9의 계산 몫. 최근 7일에 기록이 있는 것을 가른다

## 작업

- `dayQueries.found()`: 키는 `["projects", "found"]`다. `dayQueries.projects()`의 키 `["projects"]`를 무효화하면 같이 무효화된다
- 새 파일 `entities/day/model/recent-projects.ts`: `recentProjects(found: FoundProjectsResponse): ProjectPick[]`. `measured.readAt`의 날을 넣어 이레 안에 `lastDay`가 든 것이다. 차례는 마지막 날이 늦은 것부터, 같으면 받은 차례다
- 「1월 2일」 꼴의 날은 `format-time.ts`에 `formatMonthDay(day: string)`로 더한다. 같은 일을 하는 함수가 이미 있으면 그것을 쓴다
- `use-change-events.ts`: `listChanged`가 `true`면 `dayQueries.projects()`의 키를 무효화하고, 인자로 받은 `onListChanged`를 부른다. 상태(`ruleQueries.status()`)는 형제 슬라이스의 것이라 여기서 알지 않는다. 부르는 화면 쪽이 `onListChanged`에서 무효화한다. 목록을 못 읽게 된 것도 이렇게 안다. 듣는 연결은 탭마다 하나를 넘지 않게 한다. 지금 연 프로젝트가 없는 화면도 들을 수 있게 `project`에 `null`을 받는다
- 끊기거나 탭이 가려져 알림을 놓쳤으면, 다시 이어질 때 기록과 함께 프로젝트 목록도 무효화하고 `onListChanged`도 부른다. 안 그러면 가려 둔 탭이 옛 목록에 머문다
- `onListChanged`는 필수 인자다. 타임라인 · 작업 · 장치 세 화면이 상태의 무효화를 잇는다
- 목록을 무효화해도 초점과 열어 둔 도움말이 사라지지 않아야 한다(`app.early-shell.test.tsx`가 본다)
- 검증 세션이 넘기기 전에 커밋하는 것: `day.msw.ts`의 `sampleFound`와 `dayHandlers.found`, `prepareApp`의 기본 응답
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `mysterious_name`: 「최근」이 며칠인지 상수 이름에 드러낸다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-web' typecheck` 통과(`verify.typecheck` 가운데 화면 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/project-add-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
