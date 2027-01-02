# Step 2: name-found-projects

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「키워드」 · 「수용 조건」의 AC-4
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「불변 규칙」의 R-2, R-3 · 「경계 · 의존 방향」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/model/projects.ts(`nameProjects` · `placeSessions`) · apps/playback/server/src/session-places.ts · 짝 테스트 둘

## 의도

- 채우는 수용 조건: AC-4의 이름 몫. 이름과 약자를 거르기 전에 정해야 추가하고 빼도 주소가 안 바뀐다

## 작업

- `nameProjects(clones: string[], withoutRecords: string[] = [])`: `clones`의 이름을 지금과 똑같이 먼저 정하고, `withoutRecords`(추가했지만 기록이 없는 본 클론)의 이름을 그 뒤에 붙인다. 뒤에 붙인 것과 이름이 겹쳐도 앞의 `key` · `name` · `short`는 그대로다. 뒤의 것이 비켜 간다
- 새 파일 `apps/playback/server/src/found-projects.ts`

```ts
export type FoundProject = {
  clone: string;
  row: ProjectName;
  isAdded: boolean;
  /** 세션 번호에서 본 세션 파일로 간다. 기록이 없으면 비어 있다. */
  sessionFiles: Map<string, string>;
};
export type FoundProjects = {
  projects: FoundProject[];
  places: SessionPlaces;
  unknownSessions: number;
};
/** 거르지 않는다. 세션 기록의 폴더를 못 읽으면 `null`이다. */
export const findProjects: (
  records: { hookLines: HookLine[]; sessionFiles: Map<string, string> },
  added: string[],
  settings: { config: Config; home: string; index: SessionIndex },
) => Promise<FoundProjects | null>;
```

- `findSessionPlaces`를 한 번만 부른다. 시험 세션(임시 폴더에서 시작한 것)은 `unknownSessions`에 넣지 않는다
- `found-projects.ts`는 `logs.ts`를 가져오지 않는다
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 세션을 본 클론으로 묶는 일을 `day-routes.ts`에 또 두지 않는다. 다음 step이 거기 것을 지운다
- 예상 냄새: `flag_driven_generality`: `nameProjects`에 모드 인자를 두지 않는다. 둘째 인자는 이름을 붙일 목록이다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫. 화면은 다른 phase가 계약에 맞춘다)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다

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
