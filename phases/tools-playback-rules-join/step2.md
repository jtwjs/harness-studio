# Step 2: real-environment

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-1 · AC-17 · AC-54 · AC-95 · AC-96 · AC-109 · AC-111 · AC-112 · AC-127 · AC-128 · AC-143 · AC-157 · AC-159
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「공통 관심사」 · 「테스트 전략」
- apps/playback/server/fixtures/records.ts: `sampleRecords`가 내는 장면 한 벌

## 의도

- 채우는 수용 조건: 「끝까지 확인 몫」 가운데 첫 PR의 것인 AC-1 · AC-17 · AC-54 · AC-95 · AC-96 · AC-109 · AC-111 · AC-112 · AC-127 · AC-128, 그리고 규칙 화면이 든 진짜 빌드에서 AC-143

## 작업

- 검증 세션이 돈다. 목을 끄고 실제 서버와 화면을 붙인다. 브라우저는 Aside를 쓴다. 띄운 서버는 띄운 PID로만 끈다. 연 탭은 닫고 화면이 저장한 값을 지운다
- 만든 기록으로 보는 것(그림은 여기서만 찍는다):
  - 수용 조건마다 Given대로 기록을 만들고 서버를 켜 화면에서 Then을 본다. `sampleRecords`에 없는 장면은 임시 폴더에 더 만든다
  - AC-17: 첫 PR에 있는 화면은 규칙 판단 화면 하나다. 그 화면을 열고 상세와 장면까지 펼친 앞뒤로, 기록 폴더와 레포의 파일마다 해시를 견준다. 화면 셋을 다 여는 것은 뒤 PR에서 다시 본다
  - AC-54: 폭 720에서 본다
  - AC-143: `build`한 것을 띄워 부품 페이지의 주소를 연다. 부품 페이지가 없고 규칙 판단 화면이 보인다. `dist`에서 부품 페이지의 글자를 찾아 0건인지도 본다
  - 「읽는 중」 띠: 서버를 막 켠 때 보이고, 목록이 오면 사라진다
  - 창으로 돌아온 때: 목록과 상세를 아래로 내리고 장면을 펼친 채 다른 창에 갔다 온다. 스크롤의 값이 앞뒤로 같다. 목록과 상세의 요청이 한 번씩인지도 센다. 첫 화면이 뜨는 시간을 잰다. 네트워크를 끊은 채 요청이 나가는지도 본다
  - 글이 든 응답에 브라우저가 저장하지 않게 하는 머리글이 있다
- 실제 기록으로 보는 것(읽기만 한다. 글을 옮기거나 찍지 않고 수와 통과 여부만 적는다):
  - 열 너비: 1440과 720에서 수와 차례 화살표가 잘리는 칸의 수를 센다. 「차단」의 가장 큰 수의 자리도 센다
  - 가장 긴 명령이 든 장면을 펼친다. 상세 칸이 가로로 넘치지 않는다
  - 장면이 가장 많은 규칙을 연다. 상세가 온 뒤 스크롤이 멈추지 않는다
  - 첫 목록과 다시 연 목록이 오는 시간, 그때의 부하(`uptime`)와 메모리
- `build`가 낸 `licenses/packages.md`에 `radix-ui` · `lucide-react`와 새로 넣은 의존성이 드는지 본다
- 실패를 찾으면 수정 step을 이 phase에 더하고, 고친 뒤 이 step을 다시 돈다
- `summary`에 돌린 명령과 개수 · 통과 여부를 적는다. 못 본 것은 까닭과 같이 적는다
- 테스트를 먼저 쓰지 않는 까닭: 코드를 바꾸지 않는 확인이다
- 멈춤: 없음

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-join/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 실제 기록의 글 · 이름 · 경로를 레포 · PR · 메시지에 옮기지 않는다. 브라우저의 그림도 실제 기록으로는 남기지 않는다.
