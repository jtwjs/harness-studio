# Step 5: shared-calls-in-index

## 읽어야 할 파일

- CLAUDE.md
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「경계 · 의존 방향」
- docs/system/devices.md: 「불변량」에서 2초를 다룬 줄
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/day-routes.ts`의 `createSessionLookup` · `findSessionsOf` · `findOtherDeciding` · `apps/playback/server/src/sources/session-index.ts` · `apps/playback/server/src/sources/session-index-store.ts`의 `createIndexQueries`와 짝 테스트

## 의도

- [장치]의 30일 목록이 2초 목표에 가깝다. 실제 기록에서 겹친 세션을 찾는 일이 350ms쯤을 쓴다. 모든 부른 번호를 DB에서 꺼내 글로 만들고 다시 DB에 넣기 때문이다. DB 안에서 바로 찾으면 110ms쯤이다
- 결정: 이번 PR에 넣는다(지휘, 2027-01-01)

## 작업

- 색인에 `filesSharing(among: string[], others: string[]): string[]`를 더한다. `among` 가운데 `others`의 파일과 부른 번호가 같은 행동이 하나라도 있는 파일이다. 행동끼리만 견주고 결과는 보지 않는다. 겹침을 거쳐 이어진 파일은 내지 않는다
- `createSessionLookup`의 `withCopies`가 이것을 쓴다. 더 나오지 않을 때까지 되풀이하는 것은 그대로다. 아직 들지 않은 세션의 파일을 `among`으로 묻는다
- 답은 바꾸기 전과 글자까지 같다. [장치] · [작업] · 타임라인이 같은 함수를 쓴다
- `filesWith`는 트랙의 세션을 찾는 데 계속 쓴다. 지우지 않는다
- DB의 표 · 색인 · 읽는 판이 바뀌어야 하면 고치지 않고 멈춰 알린다
- 속도를 위한 다른 고침은 하지 않는다
- 새 파일은 Write로, 고침은 Edit로 쓴다
- 예상 냄새: 없음: 조회 하나를 바꾼다

## Acceptance Criteria

- `verify.typecheck` · `verify.build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
  - 부른 번호가 바로 겹친 파일만 낸다
  - 베낀 행동이 있으면 이어 연 세션이, 없으면 원래 세션이 그 작업의 주인이다
- 검증 세션이 진짜 기록으로 바꾸기 전과 후의 답을 견준다: 30일 · 7일 · 하루의 [장치], [작업], 타임라인

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-be/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
