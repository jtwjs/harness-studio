# Step 9: day-routes

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-7 · AC-8 · AC-164 · AC-181 · AC-183
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「요청 하나 따라가기」 · 「불변 규칙」의 R-1 · R-8 · R-21 · 「화면이 부르는 경로」의 `GET /api/status` · `GET /api/projects` · 하루의 줄
- apps/playback/server/src/routes.ts와 그 테스트 · apps/playback/server/src/sources/file-memory.ts · apps/playback/server/fixtures/day-records.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-181의 판 번호, AC-183. 앞 step의 계산을 두 경로로 낸다

## 작업

- `GET /api/projects`: 프로젝트마다의 이름과 마지막 날. 마지막 날은 그 프로젝트의 세션 파일을 고친 때가 늦은 것부터 읽어 처음 나온 행동의 날이다. 행동이 하나도 없으면 `null`이다. 시험 세션뿐인 프로젝트는 내지 않는다. 폴더의 경로는 어느 답에도 싣지 않는다
- `GET /api/projects/:project/days/:day`: 고른 날 0시 뒤에 고친 세션 파일과 그 맡긴 에이전트의 파일만 읽는다. 모두 `FileMemory`를 지난다. 이 기억은 규칙 목록이 쓰는 것과 따로 둔다. `readAll`이 넘기지 않은 파일을 버리기 때문이다. 다른 날을 열어도 앞서 읽은 것을 버리지 않게 한다: 넘길 파일을 지금까지 부른 가장 이른 날부터로 잡는다
- 작업 기록의 이름은 `repo`가 이 프로젝트의 본 클론 이름과 같은 줄만 쓴다. 트랙의 이름은 프로젝트끼리 겹칠 수 있다
- 경로의 값이 둘이다. `Route`의 `answer`가 값을 여럿 받게 넓힌다. 있던 경로의 동작은 그대로다. 날은 `YYYY-MM-DD`이고 있는 날이어야 한다. 아니면 400이다
- 에러는 있던 `ApiError`다: 날의 꼴이 틀리거나 없는 날이면 `bad-request`(400), 모르는 프로젝트면 `not-found`(404), 세션 기록 폴더를 읽지 못하면 `unreadable`(500)이다. 작업이 없는 날은 에러가 아니라 빈 `actions`다
- `GET /api/status`의 `records.found`를 채운다. 칸과 `known`은 스펙 phase가 굳혔으니 `contract.ts`를 고치지 않는다. `known`은 도구가 아는 판 3이고, `found`는 설치된 하네스의 `records.json`의 `version`이다. 읽지 못하면 `null`이고 서버는 멈추지 않는다. 파일의 자리는 설정 `PLAYBACK_HARNESS_DIR`로 받고 기본값은 없다. `Config`의 이름은 `harnessDir`이다. 비면 `found`는 `null`이다. 계약의 이 칸은 화면이 아직 읽지 않는다 `version`이 수가 아니어도 `null`이다
- 기록 파일은 읽기로만 연다. 읽는 동안 줄이 붙어도 오류가 나지 않는다
- 경로마다 걸린 시간의 로그는 있던 꼴이다. 프로젝트 이름과 날을 로그에 쓰지 않는다
- `main.ts`가 서버를 켠 뒤 하루의 파일을 미리 읽지 않는다. 처음 부를 때 읽는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `large_class`: 하루를 모으는 일이 길어지면 `routes.ts`에서 `day-source.ts`로 뺀다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
