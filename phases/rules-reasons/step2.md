# Step 2: show-reasons

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-221 · AC-222 · AC-223
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/hooks.md: hook-in-model · hook-named-by-purpose · state-server-in-query · state-query-key-factory
- .claude/rules/frontend.md: 「서버 데이터와 폼」 · 「성능 · 캐시 · 배포」
- .claude/rules/react-components.md: calc-rules-in-model · fail-boundary · react-a11y · react-no-raw-html · style-tokens · style-cn · style-no-outer-margin
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · fsd-one-component · fsd-helper-same-file · fsd-kebab-case
- .claude/rules/design.md: 「범위」 · 「문구」
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/code-smells.md
- 규칙 파일은 첫 파일을 쓰기 전에 읽는다
- .claude/design/brief.md: 「화면의 낱말」
- `apps/playback/web/src/pages/devices/ui/verdict-group` · `ui/rule-detail-body` · `ui/blocked-scenes` · `entities/rule/api/rule-queries.ts` · `shared/ui/async-boundary` · `shared/ui/retry-note` · `ui/verdict-places`

## 의도

- 수용 조건: AC-221 · AC-222 · AC-223. 자리마다 코드를 열지 않고 무엇이 문제였는지 안다

## 작업

- 상세가 온 뒤 위반이 있으면 까닭을 따로 부른다. 기다리는 동안 수 · 때 · 자리는 그대로 보인다
- 쿼리는 `ruleQueries`에 `reasons(<규칙 id>, 기간)`을 더해 `queryOptions`로 만든다. 열쇠는 `ruleQueries.all()` 아래에 두고 기간을 담는다. 프로젝트는 담지 않는다. 다시 받는 때는 상세와 같게 둔다. 상세만 새로 오면 새 위반에 「까닭 기록 없음」이 잘못 붙는다
- 까닭은 `useSuspenseQuery`와 `AsyncBoundary`로 받는다. 경계는 까닭만의 것이다. 기다리거나 실패해도 수 · 때 · 자리는 그대로다
- 까닭을 기다리는 동안 편 자리와 편 줄은 까닭이 온 뒤에도 펴 있다
- 판정과 자리에 까닭을 맞추는 계산은 `model/rule-verdicts.ts`에 둔다. 까닭을 받는 것은 묶음을 쥔 쪽이고, 자리의 부품은 글자만 받는다
- 자리마다 바로 아래에 까닭 한 줄을 둔다. 판정의 `call`과 자리의 글자로 맞춘다. 까닭은 React 글자로만 그린다
- 받기 전에는 까닭의 자리에 뼈대를 둔다. 받았는데 그 자리의 까닭이 없으면 「까닭 기록 없음」을 적는다
- 실패하면 「위반한 때」의 머리 아래에 「까닭을 받지 못했다」와 「다시 시도」를 둔다. 부품은 `RetryNote`를 쓴다. 자리마다의 까닭 줄은 두지 않는다
- 접힌 자리는 까닭도 같이 접힌다
- 자리가 없는 위반은 「자리 기록 없음」 아래에 같은 까닭 줄을 둔다. 까닭의 `place`는 빈 글자다
- 까닭과 「까닭 기록 없음」은 글꼴이나 색으로 자리의 글과 갈린다
- 멈춤: 없음
- 예상 냄새: `long_component`: `verdict-group`이 커지면 자리와 까닭을 부품 하나로 나눈다

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 1440 · 1280 · 1100 · 720에서 두 줄이 겹치거나 잘리지 않는지 본다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-reasons/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
