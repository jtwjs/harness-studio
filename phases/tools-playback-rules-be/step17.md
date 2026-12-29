# Step 17: bun-minimum

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 「서버를 켜는 컴퓨터의 Bun」으로 시작하는 줄 · 「수용 조건」의 AC-150
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「코드 지도」의 `packages/core/src/bun-version.ts` 줄 · 「ADR 문턱을 넘지 않은 기술 결정」의 「Bun의 판」 줄
- packages/core/src/start-server.ts · packages/core/src/index.ts · apps/playback/server/src/main.ts · .bun-version
- packages/core/package.json · apps/playback/server/package.json
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log

## 의도

- 채우는 수용 조건: AC-150. Bun 1.2.18은 파일을 읽다가 멈출 수 있어, 규칙 목록이 끝나지 않는다. 고친 판이 1.5.0부터라 레포의 판을 올리고, 낮은 판으로 켜면 까닭을 알린다

## 작업

- 커밋을 둘로 나눈다. 첫 커밋은 판 올리기, 둘째 커밋은 낮은 판을 막는 코드다
- 판 올리기: `.bun-version`을 `1.5.0`으로 바꾼다. `packages/core/package.json`과 `apps/playback/server/package.json`의 `@types/bun`을 지금처럼 `^` 없이 `1.5.0`으로 바꾼다. `bun.lock`은 Bun 1.5.0의 `install`로 다시 만든다. 다른 의존성의 판이 바뀌면 멈추고 알린다
- `packages/core/src/bun-version.ts`를 만든다
  - `describeOldBun({ current, required }: { current: string; required: string }): string | null`. 낮으면 한 줄 글, 아니면 `null`이다. 글에는 지금 판 · 필요한 판 · 까닭(파일을 읽다가 멈출 수 있다) · 올리는 명령 `bun upgrade`가 든다
  - 견주기는 `Bun.semver.order`로 한다. 글자로 견주지 않는다. 1.10.0은 1.5.0보다 높다
  - 필요한 판은 레포 맨 위의 `.bun-version`을 읽어 얻는다. 코드와 주석에 판 번호를 적지 않는다
- `startServer`가 포트를 열기 전에 본다. 낮으면 그 글을 `console.error`로 한 번 쓰고 0이 아닌 종료 코드로 프로세스를 끝낸다. 스택은 나오지 않는다. 앱마다 부르지 않아도 되게 `startServer` 안에 둔다
- `bun install`을 돌리기 전에 `bun --version`이 1.5.0인지 본다. 아니면 멈추고 알린다. `bun upgrade`는 돌리지 않는다
- 예상 냄새: `duplicated_code`: 필요한 판은 `.bun-version` 한 곳에만 있다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과
- Bun 1.5.0으로 `bun install --frozen-lockfile` 통과
- 검증 세션이 Bun 1.2.18로 `apps/playback/server/src/main.ts`를 켜서, 한 줄 글과 0이 아닌 종료 코드를 본다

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
