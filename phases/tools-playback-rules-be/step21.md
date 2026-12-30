# Step 21: next-counts

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 「훅의 상세에서 막힌 뒤 대개 어떻게 됐는지 본다」 줄 · 「수용 조건」의 AC-153
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「화면이 부르는 경로」의 상세 줄 · 「ADR 문턱을 넘지 않은 기술 결정」의 「「직후 결과」의 합계를 세는 자리」 줄
- .claude/rules/typescript.md: contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/contract.ts · apps/playback/server/src/model/scenes.ts · apps/playback/server/src/model/rows.ts · apps/playback/server/src/routes.ts

## 의도

- 채우는 수용 조건: AC-153. 상세를 연 사람이 장면을 하나씩 세지 않고 막힌 뒤 대개 어떻게 됐는지 안다

## 작업

- `contract.ts`의 `RuleDetailResponse`에 `nextCounts: { next: NextKey; blocked: number }[] | null`을 더한다. 주석에 이름과 타입에 안 보이는 것만 쓴다: 훅만 값이 있고 `null`은 세지 않았다는 뜻이다. 더한 값은 `row.blocked`와 같다. 0인 결과는 없다
- `model/scenes.ts`의 `buildScenes`가 `{ scenes, nextCounts }`를 낸다. 한 번 훑어 둘을 같이 만든다
  - 시험의 거절을 뺀다. 「차단」을 세는 묶음(`blockKeyOf`)마다 한 번 센다. 묶는 법을 새로 만들지 않는다
  - 한 묶음의 결과가 서로 다르면 `running`이 아닌 것을 쓴다. 그것끼리도 다르면 가장 새 장면의 것이다
  - 배열의 차례는 정해 둔다: `success` · `blocked-again` · `blocked-other` · `failure` · `user-interrupted` · `none` · `running` · `no-record`
- `routes.ts`: 훅의 상세에만 싣는다. 「훅 미상」과 글 규칙은 `null`이다
- 화면의 부품 페이지가 상세 응답을 만들어 쓰면 타입이 맞게 그 자리도 고친다. 없으면 화면은 건드리지 않는다
- 예상 냄새: `duplicated_code`: 거절을 묶는 식을 다시 쓰지 않는다. `long_function`: `buildScenes`에서 합계를 세는 일을 함수로 뺀다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 코드 · 주석 · 시험 자료 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL).
- 실제 기록(규칙 기록 · 훅 기록 · 세션 기록)을 레포에 넣지 않는다. 시험 자료에는 만든 값만 쓴다(R-13).
- 서버 로그(`console.*`)에 명령 원문 · 도구 결과 · 지시 글 · 답 글 · 자유 글(`note`)을 쓰지 않는다. 종류 이름과 수만 쓴다(R-8 · R-15).
- 도구의 자료 폴더 밖에는 어떤 파일도 쓰지 않는다. 기록 폴더와 레포는 읽기만 하고, 깃을 읽을 때 잠금을 잡지 않는다(R-1 · R-9).
