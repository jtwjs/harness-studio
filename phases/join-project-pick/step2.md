# Step 2: change-row-on-save

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「상황별 동작」 · 「비기능」 · 「수용 조건」의 AC-10 ~ AC-12
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상태 관리 규약」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, dep-model-not-ui, fsd-write-in-features, fsd-shared-no-domain, fsd-page-assembles, fsd-widget-no-router, fsd-slice-names, fsd-one-component, contract-generated-types. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, state-server-in-query, state-query-key-factory, state-mutation-place, state-invalidate, state-parallel-requests, state-server-decides. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/frontend.md: 「언어」 · 「옮기지 않은 옛 결정」의 「로딩 · 빈 결과 · 오류마다 화면 상태와 다시 시도 가능 여부」 · 「두 번 처리되면 안 되는 제출」 · 「사용자 입력 출력」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-a11y, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin, form-submit-once. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/features/project-pick/model/use-change-added.ts · widgets/app-shell/ui/pick-row · project-picker · add-or-choose · widgets/app-shell/model/use-pick-view.ts · use-shell-projects.ts · use-parent-folders.ts · widgets/app-shell/ui/project-list-gate · project-shell · entities/day/api의 `dayQueries`
- 옛 테스트: app.project-pick.test.tsx · app.first-pick.test.tsx · app.not-added.test.tsx · app.reading-projects.test.tsx

## 의도

- AC-10 ~ AC-12를 지키면서, 누르고 줄과 메뉴가 바뀌기까지를 줄인다. 지금은 둘 다 저장의 답 뒤에 목록까지 다시 받아야 바뀐다

## 작업

- 고르는 창의 줄과 옆 메뉴는 저장의 답이 오면 바로 바뀐다. 목록과 상태는 뒤에서 다시 받는다
- 저장의 답이 오기 전에는 줄도 메뉴도 바꾸지 않는다. 그래서 저장이 실패하면 되돌릴 것이 없다. 줄은 누르기 전 그대로이고, 까닭이 보이고, 다시 누를 수 있다
- 줄이 쓰는 「추가했나」는 저장의 답에 든 `added`로 찾은 목록의 캐시를 고쳐 얻는다. 고치기 전에, 그보다 먼저 보낸 찾은 목록의 요청을 거둔다. 안 그러면 늦게 온 옛 답이 줄을 되돌린다
- 뒤에서 받은 목록이 바꾼 줄과 다르면 뒤에서 받은 목록이 이긴다. 정본은 서버의 파일이다. 다른 탭이 그사이에 바꿨을 수 있다
- 저장된 줄의 꼴도 찾은 목록의 `isAdded`를 따른다. 지금 `pickLook`은 저장된 뒤에는 누르기 전의 꼴만 보고 정해, 다른 탭이 바꿔도 옛 꼴로 남는다. 목록에서 빠진 프로젝트(기록이 없는 것을 뺐다)는 추가하지 않은 것으로 본다. 서버의 목록이 누른 결과와 다르면 「메뉴에 추가했어요」 같은 글도 지운다
- 뒤에서 받다 실패하면 바꾼 줄은 그대로 둔다. 저장은 됐기 때문이다
- 메뉴는 두 목록 가운데 늦게 받은 것을 따른다. 찾은 목록의 캐시를 목록보다 뒤에 고쳤으면 메뉴의 프로젝트는 찾은 목록에서 `isAdded`인 것이고, 차례도 찾은 목록의 차례다. 두 목록의 차례는 서버가 같은 이름의 차례로 낸다. 목록을 다시 받으면 목록을 따른다. 추가한 것이 하나도 없던 화면의 메뉴도 같다
- 메뉴가 쓰는 것은 `key` · `name` · `short` · 기록이 있는지뿐이다. 목록에 이미 있는 프로젝트는 목록의 값을 쓰고, 새로 추가한 것만 찾은 목록의 값을 쓴다. `colorIndex`는 화면에서 쓰지 않으니 지어내지 않고, 메뉴가 받는 타입에서 뺀다
- 목록의 캐시(`dayQueries.projects()`)는 손으로 고치지 않는다. 본문이 그 목록의 마지막 날로 처음 열 날을 정하고, 한 번 정하면 안 바꾼다. 찾은 목록의 마지막 날은 파일을 고친 날이라 다를 수 있다
- 찾은 목록에서는 추가했는데 목록에는 아직 없는 프로젝트의 주소면, 본문은 「추가하지 않은 프로젝트」가 아니라 받는 중의 본문이다. 방금 추가한 메뉴를 바로 누르면 이 자리에 온다. 머리도 받는 중의 꼴이고 메뉴는 그대로 보인다. 목록을 다시 받다 실패하면 지금처럼 위 띠에서 다시 시도한다
- 처음 고르는 화면의 단추는 목록을 받을 때까지 「저장하는 중」이다. 목록이 와야 화면이 열린다. 추가하지 않은 프로젝트의 안내는 저장의 답이 오면 위 줄대로 받는 중의 본문으로 바뀐다
- 같은 줄은 저장의 답이 오면 바로 다시 누를 수 있다. 답이 오기 전에 또 눌러도 요청은 한 번이다
- 계약은 바꾸지 않는다
- 검증 세션이 쓸 테스트: 목록의 답을 붙잡아 두어도 줄과 메뉴가 바뀐다(추가 · 빼기) · 붙잡아 둔 동안 그 메뉴를 누르면 받는 중의 본문이고 「추가하지 않은 프로젝트」가 안 보인다 · 저장이 실패하면 줄이 그대로이고 까닭이 보인다 · 늦게 온 옛 목록이 줄을 되돌리지 않는다 · 뒤에서 받은 목록이 다르면 그것을 따른다 · 붙잡아 둔 동안 처음 고르는 화면의 단추는 잠겨 있다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `duplicated_source_of_truth`: 추가했는지를 캐시 밖의 상태에 따로 두지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` 통과(`verify.typecheck`)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 누르고 줄과 메뉴가 바뀌기까지를 실제 기록으로 재는 일은 step 7이 한다. 1초를 넘으면 지휘에 알린다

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
