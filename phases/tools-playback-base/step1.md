# Step 1: server-pair-test-target

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「코드 지도」의 `.claude/harness.json` 줄 · 「phase 나눔」의 `tools-playback-base` 줄
- .claude/rules/testing.md: test-behavior-only(§0의 「쓰지 않는 것의 예」까지)
- .claude/harness.json(`tdd` 칸)

## 의도

- 채우는 수용 조건: 없음. 이 phase는 깔기 작업이 남긴 것을 채운다(ARCHITECTURE 「phase 나눔」). 서버 코드에 짝 테스트 검사가 걸려야 뒤 phase의 서버 step이 테스트 먼저로 돈다

## 작업

- tdd: false. 까닭: 설정 파일만 바꾼다. 분기가 없다
- 이 step의 일은 모두 검증 세션이 한다. `.claude/harness.json`은 구현 세션이 고치면 테스트 무변경 판정이 종료 1을 낸다. 구현 세션에는 넘기지 않는다
- 검증 세션이 `.claude/harness.json`의 `tdd.include`에 `apps/playback/server/src/*`를 더한다
- 검증 세션이 `tdd.exclude`에 `apps/playback/server/src/main.ts`(진입 파일. 분기가 없다) · `apps/playback/server/src/contract.ts`(타입 선언만 있다) · `apps/playback/server/src/model/status-words.ts`(상수 선언만 있다)를 더한다. 셋 다 `.claude/rules/testing.md` §0의 「쓰지 않는 것의 예」(타입 선언 · 분기 없는 선언)에 든다
- `verify.$step.test`와 서버의 `test` 스크립트는 이 step에서 바꾸지 않는다. 서버에 테스트가 하나도 없는 동안 `bun test`는 종료 1이라 `verify.test`가 깨진다. 그 둘은 `tools-playback-rules-be`의 첫 step에서 첫 서버 테스트와 같이 넣는다
- 고친 뒤 대상 판정을 확인한다. 짝 테스트 훅은 `tdd.include`와 `tdd.exclude`의 글자를 `fnmatch`로 경로에 댄다. `apps/playback/server/src/sources/rule-log.ts`는 걸려야 하고, `main.ts` · `contract.ts` · `model/status-words.ts`는 안 걸려야 한다. 아래 AC의 명령이 이것을 본다. 결과를 `summary`에 적는다
- 멈춤: 없음

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `python3 -c "import json,fnmatch;t=json.load(open('.claude/harness.json'))['tdd'];m=lambda p,ps:any(fnmatch.fnmatch(p,x) for x in ps);a='apps/playback/server/src/';ok=m(a+'sources/rule-log.ts',t['include']) and not m(a+'sources/rule-log.ts',t['exclude']) and all(m(a+f,t['exclude']) for f in ('main.ts','contract.ts','model/status-words.ts'));raise SystemExit(0 if ok else 1)"` 종료 0

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-base/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
