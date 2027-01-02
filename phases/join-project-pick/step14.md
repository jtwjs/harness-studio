# Step 14: fix-review-1

새 세션 코드 리뷰 1회차의 지적 셋을 고친다.

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md: repeated_switches, leftover_code. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model, fail-boundary. 화면 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-named-by-purpose. 화면 파일을 쓰기 전에 읽는다
- apps/playback/server/src/day-routes.ts
- apps/playback/server/src/sources/session-index.ts
- apps/playback/server/src/sources/session-index-store.ts
- apps/playback/web/src/widgets/app-shell/model/use-shell-projects.ts
- apps/playback/web/src/widgets/app-shell/ui/project-list-gate/project-list-gate.tsx

## 의도

- 뺀 프로젝트의 파일이 색인에 남아 있어도 남은 프로젝트의 수가 바뀌지 않는다
- 저장은 됐는데 목록을 다시 받지 못하면 처음 고르는 화면에서도 알린다
- 연 프로젝트가 없는 까닭을 한 곳에서 정해, 머리와 본문이 다른 말을 하지 않는다

## 작업

- 7016e05-1: 기록이 시작된 날(`firstCallMs`)을 색인의 모든 파일이 아니라 추가한 모든 프로젝트의 파일(맡긴 에이전트의 파일도)에서만 구한다. 고른 프로젝트 하나가 아니라 추가한 것 모두다
  - 색인이 쓰는 일을 막는 장치는 두지 않는다(`ARCHITECTURE.md`의 정한 것). 새로 추가한 프로젝트의 파일을 읽는 요청까지 막을 수 있다
  - 이 답 때문에 세션 파일을 새로 읽거나 맞추지 않는다. 지금도 색인에 든 것만 본다
  - 아무 데서도 안 쓰게 된 질의와 주석은 지운다
- 7016e05-2: `use-shell-projects.ts`의 추가한 것이 없는 갈래에서도, 목록을 다시 받다 실패했으면 `onListRetry`를 싣는다. 같은 까닭으로 빠진 다른 갈래가 있으면 같이 싣는다
- 7016e05-3: 연 프로젝트가 없는 까닭을 `widgets/app-shell/model/`의 순수 함수 하나가 정하고, `use-shell-projects.ts`와 `project-list-gate.tsx`는 그 값을 그린다. 이름과 꼴은 구현 세션이 정한다. 보이는 것과 받는 차례는 위 둘째 줄 말고는 바뀌지 않는다. 합치면 오히려 갈래나 인자가 늘면 멈추고 까닭을 알린다
- 하지 않는 것: 속도 고치기 · 모양과 글 바꾸기 · 규칙 글 고치기
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 리뷰어의 재현 스크립트를 다시 돌려, 뺀 파일이 색인에 남은 때에도 남은 프로젝트의 기록 전날이 「기록 없음」인 것을 본다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정** 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `*.msw.ts` · `test/` 폴더의 파일이 든다
- `phases/*/`와 `docs/`의 지난 설계는 고치지 않는다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
