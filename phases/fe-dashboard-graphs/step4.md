# Step 4: try-graphs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- .claude/rules/browser-check.md: 모두
- 캔버스 받기: `$(claude-harness root)/skills/sdd/references/design-brief.md` §4 · 계획 때 버전 1798869883-201c
- 「작업: 대시보드」 탭의 보드: .claude/design/canvas/Dashboard-pick-pr1.dc.html · .claude/design/canvas/Dashboard-pick-30d.dc.html · .claude/design/canvas/Dashboard-pick-1d.dc.html. 점선 칸(질문함 · 끝낸 일 · 도는 작업)과 일의 종류의 비율은 만들지 않는다

## 의도

- 그래프를 실제 기록과 그림에 견준다
- `tdd: false`인 까닭: 재기만 한다

## 작업

- 검증 세션이 트랙 작업 폴더에서 돈다. 서버는 4350, 화면은 5350에 띄운다. 자료 폴더는 임시 폴더다. 끝나면 자기가 띄운 것만 끈다
- Aside로 세 기간 · 1440과 720 · 밝은 모드와 어두운 모드를 연다. 보드와 나란히 보고 다른 곳을 적는다
- 실제 기록으로 세 기간을 연다. 읽기만 한다. 활동의 막대를 더한 것과 카드마다의 행동을 더한 것이 같은지 본다
- `docs/system/dashboard.md`에 활동과 작은 그래프가 무엇을 그리는지와 「날마다의 정확한 수는 30일에서 가장 많은 날만 보인다」를 적는다. 막대에 올리면 뜨는 글은 이 PR에 넣지 않는다(지휘). PR 본문의 남은 문제와, 머지 전 보고의 「그림에 없어서 정한 것」(오늘의 안 온 칸은 점선 바닥 · 모두 못 읽었으면 「못 읽음」)에도 적는다
- 빌드한 화면으로 여는 시간을 기간마다 한 번 잰다. 재기만 하고 더 빠르게 고치지 않는다
- `summary`에는 명령과 수, 통과했는지만 적는다. 프로젝트의 이름과 경로를 적지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- 위에 적은 것마다 명령과 결과가 `summary`에 있다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/dashboard-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
