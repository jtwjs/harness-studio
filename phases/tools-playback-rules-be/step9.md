# Step 9: scenes-model

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「막힌 뒤의 성공이 고친 것인지 돌아간 것인지」 · 「한 메시지에서 같이 부른 호출이 같이 막혔다」 · 「막힌 호출과 한 번에 같이 불린 호출이 있다」 · 「수용 조건」의 AC-37, AC-38, AC-103, AC-104, AC-105, AC-110, AC-113, AC-123, AC-130
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「코드 지도」의 `apps/playback/server/src/model/scenes.ts` 줄 · 「화면이 부르는 경로」의 `GET /api/rules/rule/<규칙 id>` 줄
- apps/playback/server/src/model/rows.ts · apps/playback/server/src/model/hook-rows.ts · apps/playback/server/src/model/status-words.ts(앞 step이 만든 것)
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-3, R-4, R-5, R-12, R-14 · 「세는 법」
- apps/playback/server/src/sources/rule-log.ts · apps/playback/server/src/sources/hook-log.ts · apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/sources/rule-files.ts(이 step이 받는 값의 타입)
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-37(다시 막힌 횟수와 막힌 세션 수를 따로) · AC-38(「재발」과 「성공」, 한 번에 불린 호출은 다음 행동이 아니다, 끝의 값은 「미상」) · AC-103(「행동 없음」) · AC-104 가운데 「기록 없음」까지(「세션 기록과 다름」은 관측 줄을 읽는 PR이 맡는다) · AC-105 · AC-110(다음 행동을 막은 패턴) · AC-113 · AC-123(「진행 중」과 「기록 없음」의 기준) · AC-130(같이 막힌 호출과 같이 낸 호출을 갈라 센다). 막힌 뒤 무슨 일이 났는지가 규칙이 도움이 됐는지를 가르는 근거다

## 작업

- `apps/playback/server/src/model/scenes.ts`를 만든다
  - `buildScenes(input: { denies: Deny[]; rowOf: (deny: Deny) => string | null; sessions: Map<string, SessionEvents | null>; facts: SessionFacts; denyOfCall: Map<string, Deny[]>; now: Date }): Scene[]`: 한 줄(훅 하나나 `hook-unknown`)의 거절 줄들을 받아 장면을 낸다. 거절 줄 하나가 장면 하나다. 시각이 나중인 것부터 놓는다
  - `rowOf`는 거절 줄이 목록의 어느 줄에 드는지를 낸다(`model/hook-rows.ts`의 `createHookOf`가 만든 함수를 부르는 쪽이 넘긴다). 「같은 규칙」은 이 값이 같다는 뜻이다. 이 값이 빈 글자(「훅 미상」)이면 규칙 값(`rule`)까지 같아야 같은 규칙이다
  - `patternCounts(input: { denies: Deny[]; rowOf: (deny: Deny) => string | null; facts: SessionFacts }): { pattern: string; blocked: number }[]`: 상세마다의 막은 수다. 상세의 글자는 `buildScenes`의 `pattern`과 같은 함수로 낸다. 시험 세션의 거절 줄은 뺀다. 수가 큰 차례이고, 같으면 `pattern`의 글자 차례다. 메시지를 모르는 거절 줄은 줄마다 한 번이다. 한 메시지에서 같은 상세가 같이 막힌 것은 한 번, 다른 상세가 같이 막힌 것은 상세마다 한 번이다
- 장면의 칸
  - `pattern`: 규칙 값이 `훅/상세` 꼴이면 `/` 뒤의 글자, 막는 패턴의 id이면 그 id, 훅 이름뿐이면 빈 글자다
  - `together`: 같은 세션의 같은 메시지에서 그 줄에 같이 막힌 호출의 수다. 한 호출에 거절 줄이 둘이어도 호출은 하나다. 메시지를 모르면 1이다
  - `alongside`: 막힌 호출과 메시지 번호가 같은 호출 가운데 `together`에 세지 않은 것의 수다. 다른 줄에 막힌 호출도 든다. 혼자 낸 호출이면 0이다. 그 세션의 `SessionEvents`가 없거나 막힌 호출을 세션 기록에서 못 찾았으면 `null`이다(`next`가 `no-record`인 첫 갈래와 같은 때다)
  - `after`: 늘 `unknown`이다
  - `test`: 그 세션이 시험이면 `true`다. 시험 장면도 목록에 넣는다
- 다음 행동(`next`)을 가르는 법. 위에서부터 처음 맞는 것이다
  1. 그 세션의 `SessionEvents`가 없다(`null`이거나 표에 없다) · 거절 줄에 부른 번호가 없다 · 그 부른 번호의 호출을 세션 기록에서 못 찾았다 → `no-record`
  2. 막힌 호출의 결과(`result`) 뒤의 일을 차례로 본다. 막힌 호출과 메시지 번호가 같은 호출은 건너뛴다(한 번에 같이 불린 호출이다). 메시지 번호가 다른 첫 호출이 「다음 행동」이다. 그 앞에 사람이 친 줄(`user`)이 먼저 나오면 → `user-interrupted`
  3. 다음 행동이 없다 → 그 세션의 마지막 일(`lastMs`)이 `now`에서 기준 시간 안이면 `running`, 아니면 `none`
  4. 다음 행동의 부른 번호가 거절 줄에 있다 → 그 거절 줄 가운데 하나라도 같은 규칙이면 `blocked-again`, 아니면 `blocked-other`. `blocked-again`이면 `nextPattern`에 그 거절 줄의 `pattern`을 싣는다
  5. 다음 행동의 결과가 있다 → `failed`면 `failure`, 아니면 `success`
  6. 다음 행동의 결과가 없다 → 그 세션의 마지막 일이 기준 시간 안이면 `running`, 아니면 `no-record`
- 막힌 호출의 결과 줄이 세션 기록에 없으면 막힌 호출 바로 뒤부터 본다
- 기준 시간은 `status-words.ts`에 둔다. 값은 ARCHITECTURE 「세는 법」이 정본이다
- 「다음 행동의 부른 번호가 거절 줄에 있다」를 볼 때는 이 줄의 거절 줄만이 아니라 거절 기록 전체를 본다. 그래서 `buildScenes`는 전체 거절 줄에서 부른 번호로 찾는 표 `denyOfCall`을 받는다. 한 호출을 훅 여럿이 같이 막으면 거절 줄이 여럿이라 값은 배열이다
- 같은 세션 안에서 다시 막힌 횟수와 막힌 세션 수는 `model/hook-rows.ts`가 센 값을 그대로 쓴다. 이 파일에서 다시 세지 않는다. AC-37과 AC-105의 수는 상세 응답의 `row`에 있다
- 예상 냄새: `side_effects_in_calculation`: `model`의 함수는 파일을 읽지 않고 로그를 쓰지 않는다. 읽은 값을 인자로 받아 값을 돌려준다
- 예상 냄새: `referential_opacity`: 지금 시각은 인자로 받는다
- 예상 냄새: `long_function`: 위 여섯 갈래를 한 함수의 긴 분기로 쓰지 않는다. 「다음 행동을 찾기」와 「찾은 것을 열쇠로 바꾸기」를 가른다
- 예상 냄새: `duplicated_source_of_truth`: 다시 막힌 횟수를 이 파일에서 따로 세지 않는다
- 예상 냄새: `primitive_obsession`: 다음 행동은 `contract.ts`의 `NextKey`로만 낸다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다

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
- (선택) 이 step만의 멈춤 조건: `apps/playback/server/src/contract.ts`의 꼴을 바꿔야 하면 고치지 않고 멈춘다. 화면 phase가 같은 파일을 보고 나란히 돈다. 검증 세션에 바꿀 칸과 까닭을 알린다
