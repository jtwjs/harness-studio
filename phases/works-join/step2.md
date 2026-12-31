# Step 2: system-docs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/system-docs.md: sysdoc-when, sysdoc-always-true, sysdoc-point-not-copy, sysdoc-why-only, sysdoc-valid-nots, sysdoc-no-todo, sysdoc-seven-parts, sysdoc-same-pr, sysdoc-as-is, sysdoc-basis-two
- docs/system/timeline.md · docs/system/glossary.md

## 의도

- 채우는 수용 조건: 없음(글). 다음 사람이 [작업]의 수가 왜 타임라인과 같은 함수에서 나오는지 안다

## 작업

- `docs/system/works.md`를 일곱 칸으로 쓴다: 하루와 기간이 같은 함수로 센다 · 상세를 따로 부르지 않는 이유 · 수는 고른 기간 안의 것 · 게이트를 세지 않는 이유
- `docs/system/timeline.md`의 코드 자리 표와 흐름을 옮긴 파일에 맞춘다
- `docs/system/glossary.md`에 새 낱말(기간 · 이어 막힌 줄)을 더한다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: 없음

## Acceptance Criteria

- `bun run format:check` 통과
- 두 글이 가리키는 파일이 모두 있다
- TDD 아님: 글만 바꾼다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-join/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
