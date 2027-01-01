# Step 4: space-violations

## 읽어야 할 파일

- CLAUDE.md
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-222 줄만
- .claude/rules/react-components.md: style-tokens · style-cn · style-no-outer-margin
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/code-smells.md
- `apps/playback/web/src/pages/devices/ui/verdict-group` · `ui/violated-group` · `ui/verdict-places`

## 의도

- 수용 조건: AC-222. 위반한 때의 묶음이 한눈에 갈리고, 못 받은 까닭이 빈칸으로 남지 않는다

## 작업

- 「위반한 때」에서 때와 때 사이를 더 띄운다. 이미 있는 간격 단계에서 고른다. 추천은 `gap-3`이다. 같은 때 안의 머리 · 자리 · 까닭 사이는 그대로 둔다 (사용자가 정함, AI 추천 수용)
- 「지킨 때」처럼 줄 아래에 아무것도 없는 묶음의 간격은 그대로 둔다
- 까닭을 받은 적이 있는데 다시 받기에 실패하면, 짝이 없는 자리에 「까닭을 받지 못했다」를 흐린 글로 적는다. 짝이 있는 자리는 그대로다
- 처음 받기에 실패했을 때는 지금처럼 머리 아래에만 알리고 자리마다의 줄은 두지 않는다
- 멈춤: 없음

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` 통과
- 검증 세션이 1440에서 때 사이의 간격을 본다
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-reasons/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
