# Step 2: trim-comments

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/code-smells.md: `comments`

## 의도

- 맡은 수용 조건은 없다. 이 PR이 더하거나 옮긴 주석 가운데 코드가 하는 일을 되풀이하는 것을 지운다

## 작업

- 자리는 `apps/playback/web/src/` 아래의 아래 이름 바로 위 주석이다. 지워서 뜻이 안 보이면 이름을 고친다. 주석을 다른 말로 바꿔 남기지 않는다
  - `entities/day/model/slot-axis.ts`의 `comeSlots`
  - `entities/day/model/stacked-bars.ts`의 `mostStacked`
  - `entities/rule/model/sort-rows.ts`의 `sortRows`
  - `pages/devices/model/block-bars.ts`의 `blockBars`
  - `pages/devices/model/detail-counts.ts`의 `driftedProjects`
  - `pages/devices/model/hook-blocks.ts`의 `hookBlocks`
  - `pages/devices/model/hook-columns.ts`의 `hasProjectColumn`
  - `pages/devices/model/hook-groups.ts`의 `projectWords`
  - `pages/devices/ui/blocked-hook-cells/blocked-hook-cells.tsx`의 `BlockedHookCells`
- 코드에 안 보이는 이유 · 단위 · `null`의 까닭이 든 주석은 둔다. 위의 자리에 그런 것이 있으면 지우지 않고 끝 메시지에 적는다
- 이름을 고쳐 테스트 파일이 바뀌어야 하면 고치지 않고 알린다
- `rule.msw.ts`의 주석은 검증 세션이 고친다
- tdd가 아닌 까닭: 동작이 안 바뀐다
- 멈춤: 없음

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-join/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
