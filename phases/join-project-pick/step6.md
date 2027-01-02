# Step 6: update-rules-and-docs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「키워드」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「코드 지도」의 문서 줄
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/rule-writing.md 「쓰는 것」 · .claude/rules/system-docs.md: sysdoc-always-true, sysdoc-point-not-copy, sysdoc-why-only, sysdoc-same-pr, sysdoc-as-is, sysdoc-basis-two. 첫 파일을 쓰기 전에 읽는다
- docs/plans/project-add-2027-01-02/DESIGN-DOC.md의 「규칙 글은 둘째 PR에서 넷만 고친다」 아래 네 줄(승인된 글자의 정본이다)
- docs/system/의 devices.md · timeline.md · works.md · glossary.md · .claude/design/design-system-map.md

## 의도

- 맡는 수용 조건은 없다. 코드가 바뀌어 틀려진 글을 같은 PR에서 고친다
- `tdd: false`인 까닭: 글만 바뀐다

## 작업

- 규칙 글: `frontend.md` 셋과 `design.md` 하나의 결정 칸을 승인된 글자 그대로 바꾼다. 한 글자도 다듬지 않는다. `frontend.md` 세 줄의 나머지 칸은 아래 글자로 고친다. 주체는 셋 다 「AI 추천 수용」이다. `design.md`의 나머지 칸은 그대로 둔다
  - 「두 번 처리되면 안 되는 제출」: 이유 「답이 오기 전에 또 누르면 요청이 두 번 나간다」 · 짝 테스트 `apps/playback/web/src/app/app.project-pick.test.tsx`
  - 「풀 E2E를 CI가 어디에 붙여 돌리나」: 이유 「실제 기록에는 개인 기록이 섞여 있고 돌릴 때마다 수가 달라진다」 · 짝 테스트 `apps/playback/web/e2e/specs/project-pick.spec.ts`
  - 「핵심 사용자 흐름마다 E2E 하나」: 이유 「파일에 쓰는 흐름은 깨지면 손해가 크다. 버린 안: 읽기만 하는 화면에도 둔다(CI 시간이 는다)」 · 짝 테스트는 위와 같다
- `testing-fe.md` 「화면의 흐름」 줄은 두 칸만 아래 글자 그대로 바꾼다. 사용자가 검증 세션의 질문에 직접 「바꾼다」로 답했다(2027-01-02). 그 밖의 글자는 고치지 않는다
  - 「이 레포 지금」: 「E2E 없음. 앱 전체를 띄우는 통합 테스트가 본다.」 → 「파일에 쓰는 흐름은 E2E가 `apps/playback/web/e2e/specs`에서 본다. 나머지는 앱 전체를 띄우는 통합 테스트가 본다.」
  - 「새 코드는」: 「E2E를 들이려면 `frontend.md` 「테스트와 확인」의 결정을 먼저 바꾼다」 → 「E2E를 더할지는 `frontend.md` 「테스트와 확인」의 결정을 따른다」
- `glossary.md`: 「찾은 프로젝트」 · 「추가한 프로젝트」를 PRD 「키워드」의 뜻으로 더한다. 「자료 폴더」의 뜻에 추가한 목록을 더한다
- `glossary.md` 「시험 줄」의 뜻에서 「기본 수에서 빼고 따로 보인다」를 「수에 넣지 않는다」로 고친다. step 3이 따로 세던 수를 지웠다
- `devices.md`: 「모든 프로젝트」가 추가한 프로젝트 모두라는 것, 「까닭의 답은 프로젝트로 거르지 않는다」 문장, 목록에 넣지 않은 훅을 「모든 기록에서 센다」는 문장을 지금 코드에 맞춘다
- `timeline.md`: 세션마다 프로젝트를 정하는 1번에 거르는 일을 잇고, 색인이 담는 범위와 지우는 때, 바뀐 파일을 보는 대상, 「계약」 표에 추가한 목록 파일(쓰는 쪽 · 읽는 쪽), 「불변량」에 목록을 못 읽은 것을 빈 목록으로 보지 않는 것과 까닭, 「코드 자리」에 새 파일 셋을 더한다
- `works.md`: 「기록과 색인」에서 틀려진 문장이 있으면 고친다. 없으면 두고 `summary`에 적는다
- `design-system-map.md`: 새 부품 `ProjectPicker` · `FirstPick` · `NotAdded`를 「부품 이름」 표에 더한다. 보드는 `Pick2-window` · `Pick2-states`다
- `.claude/design/DESIGN.md`에서 옆 메뉴의 차례와 단추 이름만 지금 화면에 맞춘다: 맨 아래의 「읽은 폴더와 도움말만」 · 아이콘 줄의 「읽은 폴더」 · 「어두운 판으로 바꾸기」 · 「밝은 판으로 바꾸기」. `design-system-map.md` `Dialog` 줄의 「읽은 폴더」도 같다. 낱말 「밝은 판 · 어두운 판」은 이 글 안의 말이라 그대로 둔다. 브리프의 지난 기록은 고치지 않는다
- `.claude/design/brief.md`의 [장치] 전이표 「정상」 줄에서 「프로젝트를 모르는 막음 N번은 빠져 있다」(규칙은 위반)만 뺀다. step 3이 그 글을 지웠고, `frontend.md`가 이 전이표를 지금의 화면 상태로 가리킨다. 지난 기록이 아니다
- `docs/product.md`는 화면의 목표가 그대로라 고치지 않는다
- 멈춤: 없음
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run format:check` 통과(`verify.format`)
- `git diff --stat origin/main -- .claude/rules CLAUDE.md`에 허락받은 파일만 있다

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
