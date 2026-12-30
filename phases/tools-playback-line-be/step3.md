# Step 3: session-index

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-20 · AC-21 · AC-22 · AC-23
- docs/plans/playback-first-2026-12-29/PRD.md: 「상황별 동작」의 「색인」으로 시작하는 줄 넷과 「자료 폴더 설정이」로 시작하는 줄
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「도구가 쓰는 것」의 색인 줄과 그 아래 · 「불변 규칙」의 R-1 · R-8 · R-15
- docs/plans/playback-first-2026-12-29/ADR.md: 기록을 읽는 방식
- apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/sources/log-lines.ts의 `readLines` · apps/playback/server/src/sources/file-memory.ts · apps/playback/server/src/config.ts의 `dataFolderState`
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-20 · AC-21 · AC-22 · AC-23. 켤 때마다 모든 기록을 다시 읽지 않고, 읽은 것을 메모리에 다 들지 않으려는 것이다

## 작업

- `apps/playback/server/src/sources/session-index.ts`: `openSessionIndex({ config, repoRoots })`가 색인을 연다. 저장소는 `bun:sqlite`이고 파일은 자료 폴더의 `session-index.sqlite`다. 폴더는 0700, 파일과 곁에 생기는 파일은 0600이다. 이미 있는 폴더의 권한은 바꾸지 않는다
- 내는 것:

```ts
type SessionIndex = {
  /** 넘긴 파일만 지금 크기와 고친 때에 맞춘다. 같은 파일을 맞추는 일은 함께 기다린다. */
  refresh: (files: string[]) => Promise<void>;
  /** 목록에 없는 파일을 색인에서 뺀 뒤 남은 파일을 모두 맞춘다. */
  refreshAll: (files: string[]) => Promise<void>;
  eventsOf: (file: string) => SessionEvents | null;
  factsOf: (file: string) => FirstFacts | null;
  /** 겹친 부른 번호는 가장 이른 때 하나다. */
  callTimesOf: (files: string[]) => { call: string; atMs: number }[];
  /** 여러 파일에 있으면 가장 이른 때의 파일이다. */
  fileOf: (call: string) => string | null;
  state: () => StatusResponse["index"];
  close: () => void;
};
```

- 파일마다 경로 · 크기 · 고친 때 · 추리는 코드의 판 · 다 읽은 마지막 줄의 끝 자리 · 그 자리 바로 앞 바이트의 지문 · 깨진 줄의 수를 적는다. 행동 · 결과 · 지시는 줄마다 하나이고 파일과 때로 찾게 한다
- 커졌고 지문이 같으면 끝 자리부터 이어 읽는다. 지문이 다르거나 작아졌거나 코드의 판이 다르면 그 파일의 줄을 지우고 처음부터 읽는다. 줄바꿈이 없는 마지막 줄은 끝 자리에 넣지 않는다. 읽을 수 있는 꼴이면 값은 내되, 다음에 다시 읽어도 한 번만 센다
- 크기와 고친 때가 같은 파일은 읽지 않는다. 크기는 같고 고친 때만 다르면 처음부터 읽는다
- `eventsOf`와 `factsOf`는 같은 파일을 `readSession`과 `readFirstFacts`로 읽은 값과 같다. 이어 읽어도 같다(같은 호출이 붙은 줄에 다시 있어도 한 번이고, 사람의 첫 글이 뒤에 붙으면 지시문 이름이 그때 생긴다). 맞춘 적이 없는 파일은 `null`이다
- `state()`: `refreshAll`이 한 번 끝나기 전에는 `building`이다. `totalFiles`는 넘겨받은 파일의 수이고 `readFiles`는 그 가운데 맞춰 본 수다(못 읽은 파일도 센다). 한 번 끝난 뒤에는 다시 맞추는 동안에도 `ready`다
- 파일 하나를 고치는 것은 트랜잭션 하나다. 읽다 실패한 파일은 앞의 값을 버리고 `null`이다
- 색인 파일이 깨졌거나 표의 꼴이 다르면 지우고 다시 만든다. 다른 서버가 쓰는 중이라 잠긴 것은 깨진 것이 아니니 지우지 않고 기다린다. 자료 폴더가 레포나 기록 폴더 안이거나 쓸 수 없으면 같은 코드로 `:memory:`에 두고 `problem`에 까닭을 준다. 서버는 켜 둔다
- 담는 것은 이 PR이 쓰는 값뿐이다: `SessionEvents`의 칸, 시작 폴더, 지시문 파일 이름. 명령 원문 · 도구 결과 · 지시 글 · 답 글은 어느 칸에도 두지 않는다(R-8). 할 일과 이유, 단계도 두지 않는다
- `readSession`이 줄에서 값을 추리는 코드를 색인도 쓴다. 자리부터 읽는 길을 `readLines`에 더한다
- `bun:sqlite`의 쓰는 법은 Context7의 `/oven-sh/bun`에서 먼저 본다. `strict`를 켠다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `large_class`: 표와 질의, 파일을 맞추는 일을 두 파일로 가른다. `duplicated_code`: 줄을 추리는 법은 하나다. `inconsistent_failures`: 못 읽은 파일은 있던 대로 `null`이다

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
