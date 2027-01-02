# Step 1: fix-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「API (둘째 PR)」 · 「불변 규칙」의 R-1, R-6
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/contract.ts · apps/playback/server/src/routes.ts(`ERROR_STATUS` · `ROUTES` · `answerApi`) · apps/playback/server/src/day-routes.ts의 `readPlaces`

## 의도

- 맡는 수용 조건은 없다. 나란히 도는 두 phase가 같이 쓸 계약을 굳힌다: `GET /api/projects/found` · `POST /api/projects/added` · 새 에러 이름 둘 · 상태와 바뀜 알림에 더하는 칸
- `tdd: false`인 까닭: 수용 조건을 맡지 않는다

## 작업

`contract.ts`에 더하고 바꾼다.

```ts
// ApiErrorKey에 더한다. 앞은 추가한 목록 파일을 읽지 못한 것, 뒤는 쓰지 못한 것이다
"projects-unreadable" | "projects-unsaved";

export type ProjectPick = Pick<ProjectRow, "key" | "name"> & {
  /** 홈은 `~`로 줄였다. */
  folder: string;
  /** 세션 파일을 마지막으로 고친 날이다. 기록이 없으면 `null`이다. */
  lastDay: string | null;
  isAdded: boolean;
};
export type FoundProjectsResponse = {
  projects: ProjectPick[];
  /** 어느 프로젝트인지 찾지 못한 세션의 수다. */
  unknownSessions: number;
  measured: Measured;
};
/** 값은 `ProjectRow`의 `key`다. 두 번 보내도 결과가 같다. */
export type ChangeAddedRequest = { add: string[]; remove: string[] };
/** 바꾼 뒤에 추가되어 있는 프로젝트의 `key`다. */
export type ChangeAddedResponse = { added: string[] };
```

- `StatusResponse`에 `projectListFile: string`(추가한 목록 파일의 자리)을 더한다. `StatusResponse["index"]`에 `projects: string[]`(지금 읽는 프로젝트의 `key`)을 더한다
- `ChangeEvent`에 `listChanged: boolean`(추가한 목록이 바뀌었다)을 더한다
- `SessionPlacesResponse["unknown"]`을 `{ sessions: number }`로 줄인다. 행동의 수와 마지막 날은 색인해야 나오는 값이다. `readPlaces`에서 그 둘을 세던 코드도 지운다. 이 줄을 단언하는 `day-routes.test.ts`의 「어느 프로젝트인지 적히지 않은 세션」은 검증 세션이 넘기기 전에 고쳐 커밋한다
- `ERROR_STATUS`에 새 이름 둘을 500으로 더한다
- 경로 둘을 `ROUTES`에 더한다. 둘 다 아직 `refuse("not-found")`만 답한다. `Route`에 `method: "GET" | "POST"`를 더하고, 경로와 방법이 둘 다 맞는 것을 고른다. 경로는 아는데 방법이 다르면 지금처럼 `bad-request`다
- 새 칸은 동작이 없어도 타입이 맞는 값으로 채운다: `projectListFile`은 자료 폴더의 `projects.json` 자리, `index.projects`는 빈 배열, `listChanged`는 `false`
- 화면(`apps/playback/web`)은 고치지 않는다. 이 step 뒤에 화면의 타입 검사가 실패하는 것이 맞다
- 멈춤: 없음
- 예상 냄새: `speculative_generality`: 셋째 PR의 앱 칸을 미리 넣지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫. 화면은 다른 phase가 계약에 맞춘다)
- `bunx eslint apps/playback/server` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다. 화면 몫은 보지 않는다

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
