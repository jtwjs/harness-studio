# Step 14: parts-check

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「결정」의 「부품 단계」 · 「수용 조건」의 AC-55, AC-143
- .claude/rules/browser-check.md · .claude/rules/bundle.md
- .claude/design/checkpoints/04-rules-impl.md · .claude/design/DESIGN.md · .claude/design/design-system-map.md

## 의도

- 채우는 수용 조건: AC-55 · AC-143을 실제 브라우저로 본다. 이 phase의 끝이고, 여기서 멈춰 사용자의 확인을 받는다

## 작업

검증 세션이 한다. 구현 세션에 넘기지 않는다

- 개발 서버를 켜고 부품 페이지를 1440과 720, 밝은 판과 어두운 판으로 찍는다. 잘린 글 · 가로로 넘친 곳 · 키로 못 닿는 단추를 찾는다. 자기가 켠 서버만 끈다. 브라우저는 Aside를 쓴다
- 배치가 바뀌는 폭의 바로 위와 아래(1001px · 999px)도 상세를 연 채로 한 번씩 본다. 옆 칸 · 본문 · 상세가 다 들어가지 않거나 표가 잘리면 폭을 올린다
- 시스템을 어두운 판으로 둔 브라우저에서 처음 열었을 때의 판을 본다(AC-55)
- 어두운 판으로 새로 고칠 때 밝은 바탕이 번쩍이는지, 바꾼 판이 새로 고친 뒤에도 남는지 본다. 번쩍이면 고치는 step을 더한다
- 빌드한 화면을 띄워 같은 주소를 연다(AC-143)
- 구현 보드와 나란히 놓고 다른 곳을 적는다. 고칠 것은 수정 step으로 이 phase에 더하고, 일부러 다른 것은 까닭을 적는다
- 번들: 넣기 전과 뒤의 크기를 재고, `radix-ui`와 `lucide-react`에서 쓰지 않는 부품이 들었는지 본다. 글꼴 셋의 라이선스 글이 빌드에 실리는지 본다. 안 실리면 싣는 step을 더한다
- `.claude/design/design-system-map.md`의 부품 이름 표를 채운다: 코드 이름 · 캔버스 보드 · 자리
- 여는 법과 그림과 다른 곳을 지휘에 보내고 멈춘다. 화면 조립 phase는 사용자의 확인 뒤에 시작한다

## Acceptance Criteria

- `summary`에 실행한 명령과 본 것을 적는다. 못 본 것은 「미확인」으로 적는다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-ui/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 실제 기록을 부품 페이지에 넣지 않는다. 그림을 레포에 커밋하지 않는다.
