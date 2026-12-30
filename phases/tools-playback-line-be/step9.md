# Step 9: change-events

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-10 · 「비기능」의 새 행동이 보이는 시간
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「화면이 부르는 경로」의 events 줄 · 「불변 규칙」의 R-1 · R-10 · R-21
- apps/playback/server/src/routes.ts · apps/playback/server/src/main.ts · packages/core/src/start-server.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-10의 서버 쪽

## 작업

- 경로 `GET /api/events`: `text/event-stream`. 기록이 바뀌면 `event: change`에 `ChangeEvent`를 JSON 한 줄로 보낸다. 색인을 다 만들었을 때도 한 번 보낸다. 그때는 모든 프로젝트다. 이어지자마자 주석 줄(`:`로 시작)을 하나 보내 화면의 `open`이 바로 나게 한다. `Cache-Control: no-store`를 붙인다
- `apps/playback/server/src/sources/record-watch.ts`: 듣는 쪽이 하나라도 있을 때만 1초마다 세션 파일 · 최근 하루에 고친 세션의 맡긴 에이전트 파일 · 훅 기록 · 규칙 기록 · 작업 기록의 크기와 고친 때를 본다. 앞의 확인이 끝나야 다음을 센다. 듣는 쪽이 여럿이어도 확인은 하나다. 연결이 끊기면(`cancel`) 뺀다
- 세션 파일이 바뀌면 그 프로젝트만, 훅 기록 · 규칙 기록이 바뀌면 붙은 줄이 가리키는 세션의 프로젝트를 싣는다. 못 찾으면 모든 프로젝트다. 작업 기록은 드물게 바뀌니 모든 프로젝트다. 훅 기록은 행동마다 붙으니, 붙은 자리부터만 읽고 파일을 처음부터 다시 읽지 않는다. 세션이 어느 프로젝트인지는 한 번 찾으면 담아 두고, 모르는 세션이 나올 때만 다시 찾는다. 바뀐 것이 없으면 보내지 않는다
- 파일을 열어 두거나 잠그지 않는다(R-1). 파일 감시 API를 쓰지 않는 까닭을 커밋의 `결정:` 줄에 적는다: 맡긴 에이전트의 폴더가 뒤에 생겨 폴더마다 다시 걸어야 한다
- `event-stream`의 쓰는 법은 Context7의 `/oven-sh/bun`에서 먼저 본다. 시간은 밖에서 받아 테스트가 1초를 기다리지 않게 한다: `createPlayback`의 `deps`에 선택 칸 `wait?: () => Promise<void>`를 더하고, 없으면 1초를 기다린다
- `record-watch.ts`가 내는 것 둘
  - `type Marks = Map<string, { size: number; mtimeMs: number }>`(경로에서 간다). `findChanges(before: Marks, after: Marks): { path: string; fromByte: number }[]`는 순수 함수다. 새 파일과 줄어든 파일과 크기가 같고 때만 바뀐 파일의 `fromByte`는 0, 커진 파일은 앞의 크기, 지운 파일은 0이다. `after`의 차례이고 지운 것이 뒤다
  - `createRecordWatch({ look, projectsOf, wait }): { listen, announce }`. `look: () => Promise<Marks>`, `projectsOf: (changes) => Promise<string[]>`. `listen(send: (projects: string[]) => void)`는 그만 듣는 함수를 내고, `announce(projects)`는 듣는 모두에게 보낸다. 처음 듣는 쪽이 생기면 한 번 보아 견줄 값으로 삼고, 기다렸다 보기를 되풀이한다. 보다가 실패하면 그 번은 건너뛰고 다음에 다시 본다. 실패한 번의 변화는 다음 번에 든다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `side_effects_in_calculation`: 앞뒤 값을 견줘 바뀐 프로젝트를 내는 것은 순수 함수로 둔다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
