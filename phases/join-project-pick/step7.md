# Step 7: try-real-records

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「비기능」 · 「수용 조건」의 AC-9 ~ AC-14
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상황별 동작」은 PRD에서 본다 · 「불변 규칙」의 R-5
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- `$(claude-harness root)/docs/worktrees.md` 「서버」
- .claude/rules/browser-check.md: browser-drive-self, browser-no-prod, browser-read-only, browser-no-history, browser-sizes

## 의도

- 채우는 수용 조건: AC-14를 실제 화면으로 한 번 더 본다. 지어낸 답으로 만든 화면이 진짜 서버와 맞는지 리뷰 전에 안다

## 작업

- 검증 세션이 트랙 작업 폴더에서 돈다. 서버는 4360, 화면은 5360에 띄운다. 자료 폴더는 임시 폴더다. 끝나면 자기가 띄운 것만 끈다
- 지어낸 기록으로: E2E를 돌리고, Aside로 1440과 720에서 처음 화면 · 창 · 안내 · 깨진 목록 파일의 띠 · 저장 실패를 연다. 가로로 넘치거나 잘린 곳을 본다. 탭 둘에서 한쪽이 추가하면 다른 쪽이 바뀌는지 본다
- 실제 기록으로: 읽기만 한다. 쓰는 것은 임시 자료 폴더의 목록 파일뿐이다. 잴 것은 다음과 같다
  - 찾은 수와 추가한 뒤 메뉴의 수
  - 「추가」를 누른 때부터 줄이 바뀔 때까지와 메뉴가 바뀔 때까지를 따로 세 번. 목표는 둘 다 1초 안이다. 넘으면 지휘에 알린다. 그때의 부하를 같이 적는다
  - 고치기 전의 코드(`0888e89`)와 고친 코드를 `.claude/reports/project-pick/measure/pick-time.ts`로 같은 때에 번갈아 잰다. 판정 · 빌드와 같이 돌리지 않는다. 앞의 코드는 `저장+목록`이, 뒤의 코드는 `저장`이 줄과 메뉴가 바뀌기까지다
  - 가장 큰 프로젝트를 빼고 다시 추가해 다 읽는 시간 세 번. 목표는 13.4초를 넘기지 않는 것이다
  - 까닭과 막힌 장면을 펼치는 시간 세 번. 설계 때 잰 0.1 ~ 0.9초와 견준다
  - 하나만 추가했을 때 모든 프로젝트의 막음 수와 그 프로젝트를 고른 막음 수가 같은지
  - 기록 폴더의 파일 수와 고친 때가 앞뒤로 같은지
- `summary`에는 명령과 수, 통과했는지만 적는다. 프로젝트의 이름과 경로를 적지 않는다
- 실패하면 이 phase에 수정 step을 더하고, 고친 뒤 이 step을 다시 돈다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- 위에 적은 것마다 명령과 결과가 `summary`에 있다
- 못 본 것은 「실제 자료로 못 봄: 이유」로 적는다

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
