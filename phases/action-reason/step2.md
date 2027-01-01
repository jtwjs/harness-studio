# Step 2: title-and-folded-source

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-14 · AC-19 · AC-20 · AC-21 · AC-33 · 「결정」의 「상세를 읽는 차례」
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「제목과 원문」 · 「상세의 차례」 · 「상태 관리 규약」 · 「불변 규칙」의 R-3 · R-8 · 「코드 지도」의 화면: 상세
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model, fail-boundary, react-named-handler, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-effect-event, hook-stable-deps, hook-one-concern, state-server-in-query
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-model-not-ui, contract-generated-types, fsd-one-component, react-folder-outside
- .claude/rules/typescript.md: contract-no-explicit-any, contract-null-in-type
- .claude/rules/design.md: 「화면을 넘는 동작」 · 「문구」
- .claude/design/design-system-map.md가 가리키는 토큰 파일 · .claude/design/DESIGN.md(있는 것만)
- .claude/design/brief.md: 「화면의 낱말」
- apps/playback/web/src/pages/timeline/ui/action-detail/action-detail.tsx · ui/action-work/ · ui/source-action/ · ui/block-chain/block-chain.tsx · ui/foldable-text/
- apps/playback/web/src/pages/timeline/model/action-facts.ts · model/action-words.ts · model/source-words.ts · model/use-work-stages.ts(읽기만 하는 훅의 꼴)
- apps/playback/web/src/entities/day/model/tool-kind.ts · apps/playback/web/src/entities/rule/ui/source-block/source-block.tsx · apps/playback/web/src/entities/rule/index.ts · apps/playback/web/src/shared/ui/link-button · text-block(`BlockFrame`) · skeleton
- 옛 테스트. 검증 세션이 고쳐 커밋한다: apps/playback/web/src/app/app.timeline-detail.test.tsx의 「네모를 누른 경우」 · 「기록에 그대로 있지 않은 값인 경우」 · 「막힌 명령이 길고 보인 글에 도구의 머리말이 붙은 경우」 · 「막히지 않은 행동인 경우」 · 「막힌 행동인 경우」 · 「막힌 행동의 원문을 받지 못한 경우」

## 의도

- 채우는 수용 조건: AC-14, AC-19, AC-20, AC-21, AC-33. 무엇을 얼마나 오래 했는지가 원문보다 먼저 보인다

## 작업

- `model/action-title.ts`(새 파일): 행동과 설명을 받아 제목과 「원문을 펴 둘지」를 낸다. 법은 ARCHITECTURE 「제목과 원문」의 표다. 답을 기다리는 중 · 못 받음 · 받음을 타입으로 가른다
- `model/use-action-text.ts`(새 파일): 보통 행동은 `dayQueries.actionSource`, 막힌 행동은 `ruleQueries.source`의 답을 `enabled: false`로 읽기만 해 한 꼴로 낸다: 기다림 · 못 받음 · 받음(설명 · 말 · 원문)
- `ui/action-work/`: 맨 아래의 원문 칸이 된다. 보통 행동과 막힌 행동 모두 여기 하나에서 답을 부르고 다시 시도한다. `useSuspenseQuery`로 부르고, 기다림과 못 받음은 이 칸의 `SourceBoundary`가 맡는다. 접고 펴는 단추는 하나이고, 펴 둘 행동이면 처음부터 편다. 다른 행동을 열면 처음 꼴로 돌아간다
  - 단추의 글: 명령 「명령 보기」 · 읽기 「읽은 자리 보기」 · 고치기 「고친 내용 보기」 · 쓰기 「쓴 내용 보기」 · 그 밖 「도구에 준 값 보기」. 편 뒤에는 「보기」를 「접기」로 바꾼 글이다
- `ui/source-action/`: 편 글을 모두 보인다. 안에서 다시 접지 않는다. `entities/rule/ui/source-block`은 [장치] 화면도 쓰니 고치지 않는다
- `ui/block-chain/`: 연 행동의 명령을 빼고 보인 글만 둔다. 연 행동의 원문을 못 받은 까닭과 다시 시도는 원문 칸에 하나만 있다. 다른 막힘의 자리는 지금처럼 그 자리에서 부르고 다시 시도한다. 끝 행동은 다시 시도한 답으로 그린다
- `model/action-facts.ts`: 제목 아래 한 줄(종류 · 시각 · 돈 시간 · 단계)과 아래쪽 사실(다음 행동까지 · 작업 · 맡긴 행동)로 나눈다. 걸린 시간의 말은 지금 그대로다
- `ui/action-detail/`: ARCHITECTURE 「상세의 차례」의 1 · 3 · 4 · 5를 그 차례로 놓는다. 2(「왜」)는 다음 step이 넣는다. 제목은 자르지 않고 줄을 바꾼다. 뼈대는 제목 한 줄의 높이다
- 「단계의 근거」 줄: 기록에 적힌 단계면 그림대로 「훅 기록에 적힌 단계」, 이은 단계면 지금의 글이다. 「추정」은 제목 아래 한 줄이 아니라 이 줄의 값 옆에 둔다. `StageEvidence`의 글은 이 줄 아래에 둔다. 단계 밖이거나 모르는 단계면 이 줄을 두지 않는다. 맡긴 행동의 단계는 「추정」만 보인다
- 모양의 정본은 사용자가 고른 그림 「한 일을 제목으로」다. 그림은 레포에 없고 검증 세션이 넘김 메시지로 파일 자리를 알린다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새
  - repeated_switches: 종류마다 갈리는 단추의 글과 제목을 `model`의 한곳에서 정한다
  - leftover_code: 쓰지 않게 된 `FoldableText`의 명령 갈래와 타입을 지운다
  - inconsistent_failures: 못 받음은 원문 칸 하나가 알린다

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
