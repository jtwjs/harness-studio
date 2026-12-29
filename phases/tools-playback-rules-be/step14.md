# Step 14: judgments-in-rows

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「글 규칙에 판정은 있는데 모두 해당 없음이나 모름이다」 · 「결정」의 「목록 한 줄의 수」 · 「수용 조건」의 AC-134, AC-145
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「코드 지도」의 `apps/playback/server/src/contract.ts` 줄 · 「상세 설계」의 `/api/rules` 줄과 `/api/rules/rule/` 줄
- apps/playback/server/src/model/rule-rows.ts · apps/playback/server/src/model/hook-rows.ts · apps/playback/server/src/model/rows.ts · apps/playback/server/src/routes.ts
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 step이 고친다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-134 · AC-145. 글 규칙은 막음이 없어 목록의 수가 모두 「기록 없음」이다. 판정의 수와 위반율이 줄에 없으면 어긴 규칙을 찾으려고 하나씩 열어야 한다

## 작업

- `apps/playback/server/src/contract.ts`를 고친다. 이 계약을 쓰는 화면이 아직 없어 옛 칸을 남기지 않는다
  - `RuleRow`에 `judgments: Judgments | null`과 `violationRate: Ratio | null`을 더한다. 글 규칙만 값이 있고 훅의 줄과 `hook-unknown` 줄은 둘 다 `null`이다. 위반율은 판정 기준이다: `part`는 어김, `whole`은 어김과 지킴의 합이다
  - `RuleDetailResponse`에서 `judgments`와 `rates`를 지우고 `violationRateByWork: Ratio | null`을 더한다. 글 규칙만 값이 있다. 지운 값은 `row`에 있다
- 위반율은 셀 판정이 한 줄도 없을 때만 `{ none: "no-record" }`다. 판정은 있는데 모두 해당 없음이나 모름이면 `{ part: 0, whole: 0 }`이다. 일 기준도 같다: 셀 판정은 있는데 브랜치를 아는 어김과 지킴이 없으면 `{ part: 0, whole: 0 }`이다. 「기록 없음」은 기록이 한 줄도 없다는 뜻으로만 쓴다
- `apps/playback/server/src/model/rule-rows.ts`를 고친다: 줄에 두 값을 싣는다. `details`에는 `byRepo` · `pairs` · `violationRateByWork`만 남긴다. 세는 법은 바꾸지 않는다
- `apps/playback/server/src/model/rows.ts`의 `orderRows`를 고친다: 상태와 막은 횟수가 같으면 어김이 많은 것부터, 그다음 이름의 차례다. 막은 횟수가 없는 줄은 지금처럼 같은 상태의 끝에 온다
- `apps/playback/server/src/routes.ts`의 상세 응답 셋(글 규칙 · 훅 · `hook-unknown`)을 새 꼴에 맞춘다
- `RulesResponse.judgments`(꼭 지킬 규칙과 권함의 합계)와 `RepoCounts.judgments`는 그대로다
- 예상 냄새: `duplicated_code`: 줄의 값과 상세의 값을 따로 세지 않는다. 한 번 센 것을 줄에 싣는다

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
