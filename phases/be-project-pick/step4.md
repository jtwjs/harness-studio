# Step 4: sync-index-to-list

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「비기능」 · 「수용 조건」의 AC-1, AC-4, AC-19
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「색인 맞추기 (둘째 PR)」 · 「불변 규칙」의 R-6, R-8
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/session-index.ts(`refreshAll` · `state`) · apps/playback/server/src/routes.ts의 `indexAll` · `createPlayback` · `readAhead` · apps/playback/server/src/day-routes.ts의 `isCounting`
- 옛 테스트: `sources/session-index.test.ts`의 `refreshAll` · `routes.test.ts`의 「서버를 켠 뒤 미리 읽기」 · `day-routes.test.ts`의 「저장한 색인」

## 의도

- 채우는 수용 조건: AC-1의 색인 몫 · AC-4의 색인 몫 · AC-19. 추가하지 않은 프로젝트에서 추린 값이 디스크에 남지 않게 한다

## 작업

- `SessionIndex.refreshAll(files: string[], kept: string[] = files)`: `kept`에 없는 파일을 지우고 `files`를 맞춘다. 둘 다 본 세션 파일을 받고, 맡긴 에이전트의 파일은 안에서 찾아 더한다. 그래야 부른 바로 뒤에 `state()`가 `building`이 된다. 진행 수는 `files`와 거기 딸린 파일의 것이다
- `state()`는 읽을 파일이 있는 `refreshAll`이 도는 동안만 `building`이다. 맞춘 적이 없어도 `ready`다. 목록 파일이 깨진 채 켜면 맞추기를 시작하지 않으니, 처음부터 `building`이면 화면이 끝나지 않을 일을 기다린다
- 새 파일 `apps/playback/server/src/index-sync.ts`

```ts
export type IndexSync = {
  /** 목록이 마지막으로 맞춘 것과 다르면 뒤에서 맞추기 시작한다. 던지지 않는다. */
  follow: (projects: FoundProject[]) => void;
  /** 도는 것이 모두 끝날 때까지 기다린다. */
  settled: () => Promise<void>;
  /** 지금 읽는 프로젝트의 `key`다. 빼기만 할 때는 비어 있다. */
  reading: () => string[];
};
export const createIndexSync: (options: {
  index: SessionIndex;
  onSettled: () => Promise<void>;
}) => IndexSync;
```

- 남길 것은 추가한 프로젝트 모두의 세션 파일과 맡긴 에이전트의 파일이다. 읽을 것은 새로 들어온 프로젝트의 파일이다. 켠 뒤 처음에는 모두가 새로 들어온 것이다
- 둘을 동시에 돌리지 않는다. 도는 중에 `follow`가 또 오면 마지막 목록만 기억했다가 끝난 뒤 한 번 더 돈다
- `follow`를 부른 바로 뒤의 `state()`는 이미 `building`이다. 읽을 것이 없고 지울 것만 있을 때는 `ready`로 둔다
- 부르는 자리는 `routes.ts`에서 입구의 답을 받은 곳 하나다. 그래서 다른 서버가 목록을 바꾸거나, 깨진 파일을 사람이 고친 뒤 다시 시도해도 색인이 따라온다
- 목록 파일이나 세션 기록의 폴더를 못 읽었으면 `follow`를 부르지 않는다. 색인은 그대로다. 그때 상태는 「읽는 중」이 아니다
- `readAhead`는 입구를 한 번 부르고 `settled()`를 기다린다. `indexAll`은 지운다
- 맞추기가 끝나면 지금처럼 추가한 프로젝트 모두를 바뀐 것으로 알린다
- 알고 두는 한계: 빼기 전에 시작한 요청이 뺀 프로젝트의 파일을 색인에 다시 넣을 수 있다. 다음에 맞출 때나 켤 때 지워진다. 막는 장치를 더하지 않는다
- 멈춤: 없음
- 예상 냄새: `mutable_data`: 마지막으로 맞춘 목록과 기다리는 목록은 `createIndexSync` 안에만 둔다
- 예상 냄새: `duplicated_source_of_truth`: 추가한 목록을 여기에 정본처럼 두지 않는다. 견주는 데만 쓴다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫. 화면은 다른 phase가 계약에 맞춘다)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 경계 테스트:
  - `읽는 중에 또 추가하고 빼서 마지막 목록과 색인이 어긋날 수 있는 경우`
  - `색인한 뒤 목록 파일이 깨진 채 켜서 색인을 모두 지울 수 있는 경우`

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/project-add-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
