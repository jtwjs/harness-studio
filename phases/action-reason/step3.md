# Step 3: why-section

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-1 · AC-5 · AC-7 · AC-8 · AC-9 · AC-15 · AC-16 · AC-18 · 「결정」
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「할 일과 이유를 고르는 법」 · 「상세의 차례」 · 「상태 관리 규약」 · 「불변 규칙」의 R-3 · R-7 · R-8 · 「코드 지도」의 화면: 상세
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model, fail-boundary, react-named-handler, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-effect-event, hook-stable-deps, hook-one-concern, state-server-in-query
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-model-not-ui, contract-generated-types, fsd-one-component, react-folder-outside
- .claude/rules/typescript.md: contract-no-explicit-any, contract-null-in-type
- .claude/rules/design.md: 「화면을 넘는 동작」 · 「문구」
- .claude/design/design-system-map.md가 가리키는 토큰 파일 · .claude/design/DESIGN.md(있는 것만)
- .claude/design/brief.md: 「화면의 낱말」
- apps/playback/web/src/pages/timeline/model/stage-reasons.ts · model/stage-evidence.ts · model/use-work-stages.ts · model/use-action-text.ts
- apps/playback/web/src/pages/timeline/ui/action-detail/action-detail.tsx · ui/stage-evidence/ · ui/foldable-text/
- 옛 테스트. 검증 세션이 고쳐 커밋한다: apps/playback/web/src/app/app.timeline-detail.test.tsx의 「단계를 적은 줄이 있는 작업인 경우」

## 의도

- 채우는 수용 조건: AC-1, AC-5, AC-7, AC-8, AC-9, AC-15, AC-16, AC-18. 왜 했는지를 읽되 지어낸 이유가 없다

## 작업

- `model/stage-reasons.ts`: 행동 하나의 할 일과 이유를 고르는 계산을 더한다. 고른 줄이 없으면 없는 까닭을 낸다. 없는 까닭마다 글이 다르다. 글은 PRD 「상황별 동작」 그대로다. `stageEvidence`와 「그 단계의 마지막 시작」을 찾는 계산을 같이 쓴다
- `ui/action-reason/`(새 폴더): 「왜」를 그린다. 차례는 ARCHITECTURE 「상세의 차례」의 2다
  - 말은 글자 그대로 보이고 세 줄을 넘으면 접는다(`FoldableText`의 글 꼴). 같이 부른 수는 2부터 보인다: 「이 말 뒤에 행동 N개를 같이 불렀다」
  - 말의 답을 기다리는 동안은 뼈대, 못 받으면 「말을 받지 못했다」만 보인다. 다시 시도는 두지 않는다
  - 할 일과 이유의 이름은 「이 단계에서 할 일」 · 「이 단계의 이유」다. 단계의 답은 여기서만 부르고 다시 시도한다. `useSuspenseQuery`로 부르고, 기다림과 못 받음은 이 자리의 `AsyncBoundary`가 맡는다. 단계 밖이거나 모르는 단계면 부르지 않는다
- `model/use-action-text.ts`: 한 번 못 받은 답을 다시 시도하는 동안에는 「못 받음」을 그대로 낸다. 안 그러면 「명령」이던 제목과 「말을 받지 못했다」가 뼈대로 바뀌었다가 돌아온다. 막힘의 이어짐의 끝 행동도 같다
- `ui/stage-evidence/`: 단계의 답을 읽기만 한다. 못 받았으면 아무것도 보이지 않는다
- `ui/action-detail/`: 제목과 걸린 시간 아래에 「왜」를 넣는다. 원문의 답과 단계의 답은 나란히 나간다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새
  - duplicated_code: 마지막 시작을 찾는 계산은 하나다
  - temporary_field: 없는 까닭은 빈 글이 아니라 타입으로 가른다
  - flag_driven_generality: 못 받음과 없음을 참 · 거짓 인자로 가르지 않는다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE의 불변 규칙과 `.claude/rules/`에 대 본다
3. 결과는 검증 세션이 `phases/action-reason/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- `.claude/rules/**`와 `CLAUDE.md`를 고치지 않는다. 고칠 것이 보이면 검증 세션에 알린다
- 공개 레포다. 사람 이름 · 회사 식별자 · 참고한 도구의 이름 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
