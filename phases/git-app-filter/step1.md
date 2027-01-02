# Step 1: measure-before

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「비기능」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」

## 의도

- 맡는 수용 조건은 없다. 앱으로 거르기 앞의 시간을 남긴다. 뒤의 step이 이 수와 견준다
- `tdd: false`인 까닭: 재기만 한다

## 작업

- 시작 조건: 대시보드의 첫 PR이 머지됐다고 지휘가 알렸다. 알림 앞에는 이 묶음의 어느 step도 시작하지 않는다
- 규칙 판정: 이 묶음을 구현하기 전에, PR을 나누며 새로 쓰거나 크게 고친 step만 `claude-harness:rule-judge`에 한 번 더 준다(지휘, 2027-01-02). `git-app-filter` 6 · `spec-app-filter` 1 · `be-app-filter` 1 · `fe-app-filter` 1, 2, 4 · `spec-app-folders` 1 · `be-app-folders` 2 · `join-app-folders` 1, 3
- 먼저 할 일: 머지된 main을 받고, 이 묶음의 step이 적은 파일과 함수가 그대로 있는지 grep으로 본다. 달라졌으면 step을 고쳐 지휘에 알린 뒤 시작한다
- 머지된 main의 서버를 4360에, 따로 만든 자료 폴더로 띄운다. 색인이 끝난 뒤 이 레포의 프로젝트로 아래를 처음 한 번, 이어서 세 번 부르고 처음 값과 세 번의 가운뎃값을 적는다(지휘, 2027-01-03). 뚜렷하게 느린 것만 알리고 까닭은 파지 않는다: 프로젝트 목록 · 하루 · 30일의 활동 · 기간 30일 · [장치] 30일
- `summary`에 적는 것: 부른 명령, 경로마다의 처음 값과 세 번의 가운뎃값, 작업 수, 워크트리 수, 잴 때의 부하(`uptime`)
- 기록은 읽기만 한다. 프로젝트 이름과 경로는 `summary`에 적지 않는다. 끝나면 띄운 서버를 끈다
- 멈춤: 없음
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- 바뀐 파일이 없다(`git status --short`)
- `summary`에 명령과 다섯 수가 있다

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
