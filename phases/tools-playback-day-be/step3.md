# Step 3: work-log

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-172 · AC-182 · 「상황별 동작」의 「작업 기록에 JSON으로 읽히지 않는 줄이 있다」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「읽는 기록」의 작업 기록 줄
- apps/playback/server/src/config.ts와 그 테스트 · apps/playback/server/src/sources/log-lines.ts · apps/playback/server/src/sources/rule-log.ts · apps/playback/server/src/main.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-172의 재료(트랙의 이름)와 AC-182 가운데 읽고 건너뛴 줄을 세는 것. 할 일과 이유를 화면에 내는 것은 뒤의 phase가 한다

## 작업

- `apps/playback/server/src/sources/work-log.ts`: `readWorkLog(file: string | null): Promise<WorkLog>`. `WorkLog = { titles: { repo: string; track: string; title: string; atMs: number }[]; stages: { repo: string; track: string | null; branch: string | null; stage: string; todo: string; why: string; atMs: number }[]; brokenLines: number }`. 같은 레포와 트랙의 이름이 여럿이면 뒤의 줄이 맞다. 고르는 것은 여기서 하지 않고 줄의 차례대로 낸다
- 파일이 없으면 빈 값이다. 읽히지 않는 줄은 건너뛰어 센다. 모르는 종류의 줄은 세지 않고 지나간다. 줄바꿈 없이 끝난 마지막 줄은 세지 않는다
- `apps/playback/server/src/config.ts`: 설정에 `workLogFile`을 더한다. 환경 변수는 `PLAYBACK_WORK_LOG`이고 기본값은 `XDG_CONFIG_HOME`(없으면 `~/.config`) 아래 `claude-harness/work-log.jsonl`이다. 있던 기록 폴더의 설정과 같은 법으로 검사하되, 이 파일이 없는 것은 오류로 알리지 않는다
- 서버 로그에 할 일과 이유의 글을 쓰지 않는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `duplicate_code`: 줄을 나눠 읽는 일은 `log-lines.ts`의 것을 쓴다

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
