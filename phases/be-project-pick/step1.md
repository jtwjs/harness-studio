# Step 1: store-added-projects

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-5, AC-6, AC-7, AC-21
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「추가한 목록 파일 (둘째 PR)」 · 「불변 규칙」의 R-6, R-7 · 「공통 관심사」의 개인정보
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/config.ts의 `isMissing` · apps/playback/server/src/sources/file-memory.ts(파일을 다루는 결)

## 의도

- 채우는 수용 조건: AC-5 · AC-6 · AC-7 · AC-21의 파일 몫. 추가한 목록을 잃거나 덮어쓰지 않는 것이 여기서 정해진다

## 작업

새 파일 `apps/playback/server/src/sources/project-list.ts`

```ts
export const projectListFileOf: (dataDir: string) => string;
export type ProjectList = {
  /** 본 클론의 경로다. 파일이 없으면 빈 배열이다. */
  read: () => Promise<string[] | "projects-unreadable">;
  change: (change: {
    add: string[];
    remove: string[];
  }) => Promise<string[] | "projects-unreadable" | "projects-unsaved">;
};
export const createProjectList: (dataDir: string) => ProjectList;
```

- 파일이 없는 것만 빈 목록이다. 권한이 없거나 JSON이 아니거나 꼴이 다르면 `projects-unreadable`이다. `version`이 1이 아닌 것도 꼴이 다른 것이다
- `change`는 한 번에 하나씩 돈다. 앞의 것이 실패해도 뒤의 것이 돈다. 차례가 오면 파일을 다시 읽고, 못 읽으면 쓰지 않는다
- 묶음과 맨 위의 모르는 칸을 그대로 둔다. 남는 묶음은 읽은 객체를 그대로 쓴다
- 이미 있는 것을 더하거나 없는 것을 빼면 파일을 쓰지 않고 성공으로 답한다
- 같은 폴더에 새 파일로 쓴 뒤 이름을 바꾼다. 자료 폴더가 없으면 만든다. 쓰기가 실패하면 쓰다 만 새 파일을 지우고 `projects-unsaved`다
- 경로나 예외의 글을 로그에 찍지 않는다
- 멈춤: 없음
- 예상 냄새: `inconsistent_failures`: 실패는 위의 두 이름으로만 알리고 던지지 않는다
- 예상 냄새: `invariant_outside_data`: 「한 번에 하나」를 부르는 쪽에 맡기지 않고 이 모듈이 지킨다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫. 화면은 다른 phase가 계약에 맞춘다)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 경계 테스트:
  - `목록 파일이 깨져 있어 덮어쓰면 추가한 목록을 잃는 경우`
  - `두 변경을 한꺼번에 보내 하나가 사라질 수 있는 경우`
  - `쓰다가 실패해 목록이 반만 남을 수 있는 경우`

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
