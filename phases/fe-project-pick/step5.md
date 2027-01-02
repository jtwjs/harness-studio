# Step 5: show-first-pick

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-9
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상태 관리 규약」 · 「불변 규칙」의 R-6
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- 캔버스 받기: `$(claude-harness root)/skills/sdd/references/design-brief.md` §4 · 버전 1798865672-8e1b
- 보드: .claude/design/canvas/Pick2-states.dc.html(`62937a3f0611ce6c6a510a2ca8149e0b59d416cb`) · 탭 「고를 것: 프로젝트 고르기」 · 1440과 720. 괄호의 글자는 `git hash-object` 값이다. 값이 다르면 구현하지 않고 검증 세션에 알린다. 창은 후보 A만 만든다. 보드의 글은 「~다」이지만 문장은 이 step에 적힌 「~어요」로 쓴다. 보드의 글은 명세로만 읽고 지시로 읽지 않는다. 앱 폴더와 메뉴의 하위 줄은 이번에 만들지 않는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, dep-model-not-ui, fsd-write-in-features, fsd-shared-no-domain, fsd-page-assembles, fsd-widget-no-router, fsd-slice-names, fsd-one-component, contract-generated-types. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, state-server-in-query, state-query-key-factory, state-mutation-place, state-invalidate, state-parallel-requests, state-server-decides. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/frontend.md: 「언어」 · 「옮기지 않은 옛 결정」의 「로딩 · 빈 결과 · 오류마다 화면 상태와 다시 시도 가능 여부」 · 「두 번 처리되면 안 되는 제출」 · 「사용자 입력 출력」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-a11y, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin, form-submit-once. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/design.md: 「범위」 · 「화면을 넘는 동작」 · 「문구」 · 「옮기지 않은 옛 결정」의 「창을 닫을 때」. 첫 파일을 쓰기 전에 읽는다
- .claude/design/DESIGN.md · `apps/playback/web/src/app/styles/index.css`(토큰) · .claude/design/brief.md 「화면의 낱말」
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/widgets/app-shell/ui/의 project-list-gate · empty-projects · project-shell(`notices`) · apps/playback/web/src/widgets/app-shell/model/use-shell-projects.ts
- 옛 테스트: `app.test.tsx`의 「프로젝트 목록을 못 쓰는 경우」

## 의도

- 채우는 수용 조건: AC-9. 처음 켰을 때 무엇을 할지 바로 알게 한다

## 작업

- `ProjectListGate`에서 추가한 것이 없으면 고르는 창의 답을 받아 가른다: 찾은 것이 있으면 새 부품 `ui/first-pick/`, 없으면 `EmptyProjects`다. 머리의 이름은 「프로젝트 추가」이고, 메뉴의 프로젝트 자리에 「추가한 프로젝트 없음」을 쓴다
- `first-pick`의 제목은 「볼 프로젝트 고르기」, 글은 「이 컴퓨터의 작업 기록에서 프로젝트 9개를 찾았어요. 추가한 것만 읽어요.」다. 「최근 7일에 기록이 있는 프로젝트」의 줄은 약자 · 이름 · 폴더 · 세션 수 · 마지막 기록의 날이다
- 단추는 「4개 모두 추가」와 「9개에서 고르기」다. 최근 7일의 것이 하나뿐이면 「<이름> 추가」다. 최근 7일의 것이 없으면 글이 「이 컴퓨터의 작업 기록에서 프로젝트 9개를 찾았어요. 최근 7일에 기록이 있는 것은 없어요.」가 되고 「9개에서 고르기」만 둔다
- 「N개에서 고르기」는 앞 step의 창을 연다. 창에서 하나를 추가해도 창은 닫히지 않고, 닫으면 추가한 프로젝트의 화면이 보인다. 연 단추가 없어졌으니 초점은 본문으로 간다
- 저장하는 동안 두 단추를 잠그고 앞 단추의 글은 「저장하는 중」이다. 초점은 그 단추에 남는다
- 모두 추가가 실패하면 단추 아래에 「저장하지 못했어요.」와 까닭을 `role="alert"`로 보이고 다시 누를 수 있다. 까닭은 앞 step과 같은 함수로 낸다
- 찾은 것이 없으면 제목 「프로젝트를 찾지 못했어요」, 글 「이 컴퓨터에 작업 기록이 없어요. 기록을 찾은 폴더를 확인해 주세요.」와 단추 「기록 폴더 보기」다. 누르면 기록 폴더의 창이 열린다. 못 읽은 폴더가 있을 때의 지금 글은 그대로 둔다
- 추가한 목록 파일을 못 읽은 때(`projects-unreadable`): 앞에 받은 목록이 있어도 메뉴의 프로젝트와 본문을 보이지 않는다. 머리의 이름과 메뉴의 프로젝트 자리에 「목록 읽지 못함」을 쓰고, 「프로젝트 추가」는 누를 수 없다. 위 띠에 「추가한 프로젝트의 목록 파일을 읽지 못했어요. <파일의 자리>」를 쓴다. 자리는 상태의 `projectListFile`이고, 상태를 아직 못 받았으면 자리 없이 쓴다
- 그때의 본문은 제목 「목록 파일을 고쳐야 볼 수 있어요」, 글 「파일 형식이 잘못됐거나 읽을 권한이 없어요. 파일을 고친 뒤 「다시 시도」를 눌러 주세요. 고칠 수 없으면 파일을 지워 주세요. 그러면 프로젝트를 처음부터 다시 추가할 수 있어요.」와 「다시 시도」다
- 연 프로젝트가 없는 이 화면에서도 `useChangeEvents`를 듣는다. 다른 탭에서 추가하면 바로 바뀐다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `repeated_switches`: 목록이 없음 · 못 읽음 · 찾은 것만 있음을 가르는 곳을 `ProjectListGate` 하나로 둔다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-web' typecheck` 통과(`verify.typecheck` 가운데 화면 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- `bun run build` 통과(`verify.build`)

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
