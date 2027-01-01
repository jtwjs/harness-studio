# Step 1: fix-rule-breaks

규칙 판정에서 어긴 것으로 나온 자리를 고친다. 화면의 모습과 동작은 그대로다.

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/react-components.md: calc-rules-in-model · style-no-outer-margin · style-variants · style-cn
- .claude/rules/fsd.md: fsd-helper-same-file
- .claude/rules/typescript.md: contract-type-or-interface
- .claude/rules/code-smells.md
- 아래 「작업」에 적힌 파일

## 의도

- 수용 조건: 없음. 이미 있는 테스트가 그대로 통과한다

## 작업

자리는 `apps/playback/web/src/pages/devices/` 아래다. 서버의 파일은 경로를 적었다.

- `comment-hidden-only`: 코드가 하는 일을 되풀이하는 주석을 지운다. 규칙의 「쓸 수 있는 것」에 드는 부분이 있으면 그 문장만 남긴다
  - `model/rule-groups.ts`의 `judgedRules` · `firstOpened`
  - `model/rule-texts.ts`의 `withOwnTexts`
  - `model/violation-bars.ts`의 `violationBars`
  - `model/rule-violations.ts`의 `ruleViolations`
  - `model/row-mover.ts`의 `rowMover`
  - `model/rule-words.ts`의 `strengthWords`
  - `model/sort-order.ts`의 `nextOrder`
  - `model/block-bars.ts`의 `mostCounted`
  - `ui/times-frame`의 `TimesFrame` · `ui/tail-counts`의 `TailCounts`
  - `apps/playback/server/src/model/rule-rows.ts`의 `representativeOf`
  - 이 PR이 더한 주석 가운데 같은 종류가 더 있으면 같이 지운다. 단위 · `null`의 까닭 · 안 드러나는 이유는 남긴다
- `fsd-helper-same-file`: `RuleCells`를 `ui/rule-table/rule-table.tsx`로, `TableSkeleton`을 `ui/devices-frame/devices-frame.tsx`로 옮기고 빈 폴더를 지운다. 저마다 한 곳만 쓰고 상태와 훅이 없고, 합쳐도 300줄이 안 된다
- `calc-rules-in-model`: `ui/rule-detail-body`에서 판정 수를 더하는 계산을 `model/rule-words.ts`의 순수 함수로 뺀다
- `style-no-outer-margin`: `ui/verdict-group`의 `BranchName`이 바깥 여백을 갖지 않게 한다. `className`을 받아 `cn()`으로 자기 클래스 뒤에 합치고, 부모가 `ml-auto`를 준다
- `style-variants`: `ui/rule-projects`의 `NamedCount`의 강조를 `cva`로 정의한다. 0이면 강조하지 않는 지금 모습은 그대로다
- `contract-type-or-interface`: `model/rule-verdicts.ts`의 `ReceivedReasons`와 `model/table-columns.ts`의 `TableColumns`를 `type`으로 바꾼다
- 안 고치는 것: `ui/violated-group`과 `ui/rule-detail`의 `isError` · `model/`의 상수 자리. 까닭은 검증 세션이 회차 기록에 적는다
- 멈춤: 없음

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` 통과
- 검증 세션이 고친 뒤의 화면을 고치기 전 그림과 견줘 모습이 같은 것을 본다
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-review/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정** 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
