# Step 12: first-pick-skeleton

화면 대조에서 나온 것을 고친다. 처음 켠 화면이 프로젝트를 찾는 동안 제목은 「프로젝트 추가」인데 본문에 타임라인의 뼈대가 보인다.

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md · react-components.md · code-smells.md · design.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/widgets/app-shell/ui/project-list-gate/project-list-gate.tsx
- 본보기: apps/playback/web/src/widgets/app-shell/ui/project-picker/project-picker.tsx의 `PendingTable`
- apps/playback/web/src/widgets/app-shell/ui/first-pick/first-pick.tsx · ../body-guide/body-guide.tsx
- 테스트: apps/playback/web/src/app/app.first-pick.test.tsx 「찾은 프로젝트의 답이 아직 안 온 경우」

## 의도

- 지휘가 고른 안: 고르는 카드의 뼈대를 보인다(2027-01-02). 디자인 장부의 「처음 받는 동안은 그 칸의 뼈대」와 맞는다
- 추가한 프로젝트가 있는 사람은 지금처럼 타임라인의 뼈대를 본다

## 작업

- 추가한 목록의 답이 왔고, 추가한 것이 하나도 없고, 주소에 프로젝트가 없고, 찾은 목록의 답이 아직일 때만 카드의 뼈대를 보인다. 나머지는 지금의 본문 그대로다
- 추가한 목록의 답이 오기 전에는 어느 쪽인지 모른다. 이때는 타임라인의 뼈대를 둔다
- 카드의 꼴은 `FirstPick`과 같은 자리 · 폭 · 안쪽 여백이다. 줄은 창이 받는 중에 쓰는 뼈대를 같이 쓰고, 표의 이름도 「프로젝트를 찾는 중」으로 같다
- 답이 와도 카드의 위치가 바뀌지 않는다. 높이는 줄 넷과 단추 한 줄의 카드에 맞춘다
- 하지 않는 것: 새 색이나 토큰 · 창의 모양 바꾸기 · 규칙 글 고치기
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 두 크기와 두 모드에서 뼈대와 답이 온 카드의 자리와 높이를 견준다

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
