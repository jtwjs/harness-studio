# Step 2: branch-words

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「범위」의 「어긋난 브랜치」 뜻 · 「수용 조건」의 AC-5 · AC-220
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/react-components.md: calc-rules-in-model · fail-boundary · react-a11y · react-no-raw-html · style-tokens · style-cn · style-no-outer-margin
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · fsd-one-component · fsd-helper-same-file · fsd-kebab-case
- .claude/rules/design.md: 「범위」 · 「문구」
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/code-smells.md
- 규칙 파일은 첫 파일을 쓰기 전에 읽는다
- .claude/design/brief.md: 「화면의 낱말」
- `apps/playback/web/src/pages/devices/` 아래 `ui/table-head` · `ui/table-skeleton` · `ui/rule-cells` · `ui/rule-detail-body` · `ui/rule-projects` · `ui/verdict-group` · `ui/more-button` · `model/rule-words.ts`

## 의도

- 수용 조건: AC-5 · AC-220. 규칙의 첫 수가 무엇을 센 것인지 이름으로 보인다

## 작업

- 규칙의 표에서 첫 칸의 머리와, 규칙 상세의 같은 수의 이름이 「어긋난 브랜치」다. 뼈대의 머리도 종류를 따른다
- 훅의 표와 상세는 「어긋난 작업」 그대로다
- `leftOutOfDrift`가 1 이상이면 상세의 「어긋난 브랜치」 아래에 「브랜치를 모르거나 기준 브랜치에서 한 판정 N번은 빠져 있다」를 적는다. 0이나 `null`이면 적지 않는다
- 그 문장을 적을지 가르는 셈은 `model/`에 둔다
- 판정의 줄마다 줄 끝에 트랙 대신 `branch`를 보인다. 묶음 넷이 같다. 길면 앞을 줄이고 전체는 올리면 보인다. 작업의 이름과 링크는 그대로 둔다. `null`이면 비운다
- 한 때의 자리가 셋보다 많으면 처음 셋만 보이고 「N곳 더 보기」로 나머지를 편다. 단추는 `more-button`을 같이 쓴다. 나중에 자리마다 까닭 한 줄이 붙을 수 있으니, 자리 하나를 부품 안에서 한 덩이로 둔다. 까닭의 칸은 지금 만들지 않는다
- 경로는 빗금 뒤에서 먼저 꺾인다. 마지막 이름이 한 줄보다 길 때만 낱말 가운데서 꺾인다
- 결정: 줄 끝의 브랜치와 자리 접기는 지휘가 정했다(2027-01-01, 되돌릴 수 있다)
- 분모가 0일 때의 모양은 그대로 둔다
- 좁은 폭에서도 칸의 이름이 잘리지 않는다
- 코드에서 규칙의 이 수를 작업이라고 부르는 이름(`driftedWorks`)도 맞춘다
- 멈춤: 없음
- 예상 냄새: 없음: 낱말과 한 줄만 더한다

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 1440 · 1280 · 1100 · 720에서 머리가 잘리지 않는지 본다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-branch/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
