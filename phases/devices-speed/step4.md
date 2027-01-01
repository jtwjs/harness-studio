# Step 4: ask-list-first

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-null-in-type
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-named-by-purpose, state-server-in-query, state-query-key-factory, state-parallel-requests
- .claude/rules/react-components.md: react-actions-outside, calc-rules-in-model, fail-boundary
- .claude/rules/fsd.md: fsd-page-assembles, dep-model-not-ui, contract-generated-types
- apps/playback/web/src/entities/rule/api/rule-queries.ts
- apps/playback/web/src/entities/day/model/use-opened-day.ts
- apps/playback/web/src/pages/devices/model/use-received-list.ts
- apps/playback/web/src/pages/devices/ui/devices-page/devices-page.tsx · ui/opened-devices/opened-devices.tsx · ui/devices-section/devices-section.tsx
- .claude/rules/frontend.md: 「옮기지 않은 옛 결정」의 「한 화면에서 요청 여러 개」 · 「캐시할 것과 안 할 것」
- 이 동작을 단언하는 테스트. 검증 세션이 고쳐 커밋한다
  - apps/playback/web/src/entities/rule/api/rule-queries.test.ts
  - apps/playback/web/src/app/app.devices.test.tsx: 표를 부른 쿼리의 단언

## 의도

- 채우는 수용 조건: AC-4, AC-5. 서로 기대지 않게 된 두 부름을 나란히 보낸다

## 작업

- `ruleQueries.list`의 `lastDay`는 `null`을 받는다. `null`이면 서버가 마지막 날을 고르게 쿼리에서 뺀다. 열쇠의 꼴은 `{ days, lastDay, project }` 그대로다. 상세와 까닭은 날이 꼭 있어야 한다
- `DevicesPage`가 TanStack Query의 `usePrefetchQuery`로 목록을 먼저 부른다. `lastDay`는 주소의 날이고 없으면 `null`이다. 본문의 `useSuspenseQuery`가 같은 열쇠를 쓰면 도는 부름을 이어받는다
- 본문과 `useReceivedList`는 같은 기간을 쓴다. 기간은 `pages/devices/model/`의 훅 하나가 정한다
  - 주소에 날이 있으면 그 날이다
  - 없으면 `null`이다. 다만 `null`로 받은 답의 `lastDay`가 화면이 연 날(`useOpenedDay`)과 다르면 화면이 연 날이다
- 화면에 보이는 날 · 상세와 까닭의 기간은 지금처럼 `useOpenedDay`의 날이다
- `null`로 부른 목록을 다시 받을 때는, 그 열쇠에 이미 있는 답의 `lastDay`를 적어 부른다. 날이 바뀌어도 열쇠와 보이는 표가 그대로다
- 받은 답을 다른 열쇠에 복사하거나 모듈 변수에 두지 않는다
- 예상 냄새
  - duplicated_source_of_truth: 답을 두 열쇠에 넣지 않는다
  - duplicated_code: 기간을 정하는 조건을 한 훅에만 둔다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)
- `bun run build` 통과

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- `phases/devices-speed/PLAN.md` 「정한 것」의 「하지 않는 것」을 만들지 않는다. 그것이 필요해 보이면 멈추고 알린다
