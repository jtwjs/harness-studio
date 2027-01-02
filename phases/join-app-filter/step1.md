# Step 1: update-docs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 앱이 든 줄
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-9 ~ R-11
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/system-docs.md: sysdoc-when, sysdoc-always-true, sysdoc-point-not-copy, sysdoc-why-only, sysdoc-valid-nots, sysdoc-no-todo, sysdoc-seven-parts, sysdoc-same-pr, sysdoc-as-is, sysdoc-basis-two. 첫 파일을 쓰기 전에 읽는다

## 의도

- 맡는 수용 조건은 없다. 거르기로 틀려진 문장을 고친다
- `tdd: false`인 까닭: 글만 고친다

## 작업

고칠 파일: `docs/system/timeline.md` · `docs/system/works.md` · `docs/system/devices.md` · `docs/system/dashboard.md` · `docs/system/glossary.md` · `.claude/rules/frontend.md`

- 옮기거나 이름을 바꾸는 파일은 없다. 시작할 때 이 묶음이 고친 파일의 이름을 `docs/system/`에서 다시 찾아 틀린 줄을 고친다
- `timeline.md`: 「구조와 흐름」에 작업의 앱을 정하는 단계와 git을 읽는 곳. 「계약」의 프로젝트 목록 · 앱 목록 · 주소. 「불변량」에 셋: 수는 모두 작업의 앱을 따른다 · 「전체」의 수를 답할 때는 git을 읽지 않는다 · 프로젝트 목록의 답은 git을 기다리지 않는다. 「코드 자리」에 새 파일 `sources/app-folders.ts` · `model/project-apps.ts` · `model/app-scope.ts`
- `works.md`: 주소의 앱과 표식. `devices.md`: 앱을 골랐을 때 숨기는 세 칸과 이유. `dashboard.md`: 앱으로 거르지 않는다는 줄 하나(「하지 않는 것과 이유」). 그 파일이 main에 없으면 건너뛴다
- `glossary.md`: 「앱」 · 「공통」 · 「커밋 전」을 더한다
- `.claude/rules/frontend.md` 「주소에 담을 상태(필터 · 화면 이동)」 결정 칸의 첫 문장만 바꾼다
  - 지금: 「프로젝트 · 화면 · 날이나 기간 · 고른 작업 · 행동 · 장치.」
  - 새 글자: 「프로젝트 · 화면 · 고른 앱 · 날이나 기간 · 고른 작업 · 행동 · 장치.」
- 위 한 문장 말고는 규칙 글을 고치지 않는다. 더 고쳐야 하면 멈추고 검증 세션에 알린다
- 「불변량」과 「하지 않는 것과 이유」에 더하는 줄은 끝에 근거의 종류 하나를 괄호로 적는다
- 날짜 · PR 번호 · 「이제」 · 「새로」를 쓰지 않는다. 잰 수를 적지 않는다
- 멈춤: 없음
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run format:check` 통과(`verify.format`)
- `git diff --name-only`가 위 여섯 파일 안이다
- `.claude/rules/system-docs.md`의 규칙을 검증 세션이 대조한다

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
