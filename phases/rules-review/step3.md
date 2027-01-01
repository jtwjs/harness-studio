# Step 3: fix-rejudged-breaks

다시 판정에서 또 어긴 것으로 나온 자리를 고친다. 화면의 모습과 동작은 그대로다.

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/fsd.md: fsd-helper-same-file · fsd-one-component
- .claude/rules/react-components.md: calc-rules-in-model · style-variants · style-cn
- .claude/rules/code-smells.md
- 아래 「작업」에 적힌 파일

## 의도

- 수용 조건: 없음. 이미 있는 테스트가 그대로 통과한다

## 작업

화면의 자리는 `apps/playback/web/src/pages/devices/` 아래, 서버의 자리는 `apps/playback/server/src/model/` 아래다.

- `comment-hidden-only`: 코드가 하는 일을 되풀이하는 문장을 지운다
  - 서버 `rows.ts`의 `sumDrifts`: 첫 문장만 지운다. 열쇠와 이름이 다른 프로젝트의 것과 같을 수 있다는 이유는 남긴다
  - 서버 `day-violations.ts`의 `findViolations` · `rule-rows.ts`의 `onePerVerdict`: 주석을 지운다
- `fsd-helper-same-file`: `JudgedRules`와 `ViolationTimes`(`BarNote`도)를 `ui/block-summary/block-summary.tsx`로 옮기고 빈 폴더를 지운다. export하지 않는다. 합친 파일이 300줄을 넘으면 멈추고 알린다
- `calc-rules-in-model`: `ui/next-turns`의 `noNextWords`를 `model/`의 순수 함수로 옮긴다
- `style-variants`: 강조를 `cva`로 정의한다. 모습은 그대로다
  - `ui/tail-counts`의 수(0이면 강조하지 않는다)
  - `ui/kind-line`에서 `isPicked`가 정하는 글자 · 표시 · 수
- 안 고치는 것: 자리 배치를 정하는 `cn()`의 조건(`isNarrow` · `width` · `detailOf`)
- 멈춤: 없음

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` · `verify.format` 통과
- 검증 세션이 고친 뒤의 화면을 고치기 전 그림과 견줘 모습이 같은 것을 본다
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 검증 절차

- 검증 세션이 판정 스크립트 둘을 돌리고 [장치]의 그림을 다시 찍는다
