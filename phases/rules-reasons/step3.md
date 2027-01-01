# Step 3: await-new-reasons

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-221 · AC-222
- .claude/rules/react-components.md: calc-rules-in-model
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/code-smells.md
- `apps/playback/web/src/pages/devices/ui/violated-group` · `pages/devices/model/rule-verdicts.ts`

## 의도

- 수용 조건: AC-222. 받는 중에는 까닭이 없다고 말하지 않는다

## 작업

- 까닭을 다시 받는 동안, 앞에 받은 까닭에 짝이 없는 자리에는 「까닭 기록 없음」 대신 처음 받을 때의 뼈대를 보인다. 짝이 있는 자리는 까닭을 그대로 둔다
- 다 받은 뒤에도 짝이 없으면 「까닭 기록 없음」을 적는다
- 진짜 기록이 없는 자리는 다시 받을 때마다 뼈대가 잠깐 보인다. 이것은 감수한다. 진짜 기록의 자리 214개 가운데 그런 자리는 0개였다
- 처음 받기에 실패한 뒤 다시 시도하는 동안의 모양은 바꾸지 않는다
- 멈춤: 없음

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` 통과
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
