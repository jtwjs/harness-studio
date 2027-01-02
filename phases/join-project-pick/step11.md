# Step 11: stop-render-ping-pong

step 7의 앞에 한다. 가끔 끝없이 도는 화면 테스트의 원인을 고친다(지휘가 정함: 실제 화면에서 나면 머지 전에 고친다, 2027-01-02).

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md · hooks.md · react-components.md · typescript.md · code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/ui/day-strip/day-strip.tsx
- 본보기: apps/playback/web/src/widgets/app-shell/ui/project-shell/project-shell.tsx(`useRetryNoteFocus`로 경계 없이 「다시 시도」를 다룬다) · apps/playback/web/src/shared/model/retry-focus/
- 테스트: apps/playback/web/src/app/app.timeline-day.test.tsx 「하루와 날마다의 수가 둘 다 늦는 경우」 · 「날마다의 수를 다시 받는 경우」 · 「날마다의 수를 받지 못한 경우」

## 의도

- 하루와 날마다의 수가 둘 다 늦으면 React가 두 Suspense 경계를 답이 올 때까지 번갈아 다시 그린다. 띠의 경계는 폭을 잰 뒤에 따로 붙어, 두 경계가 다른 커밋에서 기다린다. React만으로도 재현되고 판을 바꿔도 같다
- 실제 브라우저에서는 멈추지 않지만 기다리는 동안 쉬지 않고 그린다. 두 답을 4초 늦추니 열 번 가운데 다섯 번에서 쉬는 시간이 0이었다. 하나만 늦추면 다섯 번 모두 아니었다
- 테스트의 `act` 안에서는 끝나지 않아 워커가 멈춘다. 이 묶음 전부터 있던 문제다

## 작업

- 날짜 띠의 수는 Suspense로 기다리지 않는다. `useQuery`로 받고, 기다리는 동안은 지금의 빈 칸을 그린다
- 실패의 알림과 「다시 시도」는 지금과 같게 보인다. 다시 받는 동안 알림과 「받는 중」 단추와 초점을 둔다. 또 실패하면 「다시 시도」에, 받으면 본문에 초점을 둔다
- 답이 없는 채 다시 받으면 쿼리의 상태가 실패에서 기다림으로 돌아간다. 실패한 적이 있는지는 쿼리가 세는 값으로 안다. 따로 상태를 만들지 않는다
- 날이나 프로젝트를 옮기면 앞의 실패가 남지 않는다
- 경계를 안 쓰는 까닭을 주석 한 줄로 적는다. `fail-boundary`의 예외라 커밋에 `결정:` 줄로 적는다
- 초점을 본문으로 보내는 길이 위젯의 콜백을 더 넘겨야 하거나, 위에 없는 장치가 필요하면 멈추고 알린다
- 하지 않는 것: 공용 `AsyncBoundary` 바꾸기 · 다른 화면의 경계 · 규칙 글 고치기
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 `app.first-pick.test.tsx`를 부하를 주고 되풀이해 멈추지 않는지 보고, 실제 브라우저에서 두 답을 늦춰 쉬는 시간을 다시 잰다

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
