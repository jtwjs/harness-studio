# Step 9: named-counts

## 읽어야 할 파일

- CLAUDE.md
- apps/playback/web/src/pages/timeline/ui/device-counts/device-counts.tsx · ui/day-frame/day-frame.tsx · ui/work-picker/work-picker.tsx
- apps/playback/web/src/shared/ui/tooltip/tooltip.tsx
- .claude/design/DESIGN.md: 「위의 줄」
- .claude/rules/frontend.md · .claude/rules/design.md · .claude/rules/fsd.md · .claude/rules/react-components.md · .claude/rules/typescript.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 새 수용 조건은 맡지 않는다. AC-60과 AC-189의 수가 무엇의 수인지 기호만으로 알 수 없는 것을 고친다

## 작업

- 1440에서 상세 칸이 닫혀 있으면 「훅 막음」과 「규칙 위반」의 이름을 늘 보인다. 지금은 며칠에 걸친 작업을 고르면 이름이 빠진다. 자리는 날짜 띠의 날 수를 줄여 얻는다. 띠는 받은 폭에 맞춰 날 수를 스스로 정한다
- 상세 칸이 열린 때와 720은 지금처럼 기호와 수만 둔다
- 두 수 모두 올리거나 키보드로 초점을 두면 풍선에 이름이 뜬다. 지금은 작업을 모르는 위반이 있을 때만 풍선이 있고, 초점을 둘 수 없다. 그 위반이 있으면 이름과 함께 같은 풍선에 쓴다. 낭독기가 읽는 이름은 그대로 둔다
- `.claude/design/DESIGN.md` 「위의 줄」에서 이름을 빼는 때를 적은 줄을 고친다. 상세 칸이 열린 때와 720만 남기고, 이름을 뺀 때에도 올리거나 초점을 두면 이름이 뜬다고 적는다
- 멈춤: 없음. 디자인 장부의 「멈춤」에 적힌 줄이 없다
- 예상 냄새: 없음: 있는 부품 둘을 고친다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-join/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
