# Step 1: design-ledger

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- .claude/rules/design.md: 통째로 · .claude/rules/rule-writing.md
- .claude/design/brief.md: 「화면/뷰포트」 · 「상태」 · 「인터랙션」
- .claude/design/design-system-map.md · .claude/design/DESIGN.md

## 의도

- 채우는 수용 조건: 없음. 색과 글자의 값을 코드의 어디에 둘지가 이 장부의 「미정」이라, 정하지 않고 다음 step을 하면 코드가 먼저 정해 버린다

## 작업

시작 조건: 디자인 장부(`.claude/rules/design.md`)의 빈칸을 채워도 된다는 사용자의 답. 규칙 파일이라 검증 세션이 고친다. 구현 세션에 넘기지 않는다

- 「미정」 일곱 칸을 승인된 글자로 채운다. 다른 줄은 고치지 않는다
- `.claude/design/design-system-map.md` 「자리」 표의 토큰 줄을 그 결정에 맞춘다: `apps/playback/web/src/app/styles/index.css`
- `.claude/design/DESIGN.md`에 주 단추를 올렸을 때의 색(`accent-hover`)과 창 뒤를 덮는 막(`scrim`)의 값을 두 판에 적는다. 같은 파일 「States」의 「주 단추는 한 단계 밝아진다」를 「주 단추는 한 단계 어두워진다」로 고친다. 올림 색은 밝은 판 `#0861c9`, 어두운 판 `#1d66d8`이다
- 테스트를 먼저 쓰지 않는 까닭: 글만 고친다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과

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
- 승인된 글자 밖의 것을 장부에 쓰지 않는다.
