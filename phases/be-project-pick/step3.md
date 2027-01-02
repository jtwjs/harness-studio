# Step 3: keep-added-at-gate

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-1, AC-2, AC-3, AC-20
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「불변 규칙」의 R-1, R-2, R-3, R-4, R-6 · 「데이터 흐름」 · 「경계 · 의존 방향」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/logs.ts · apps/playback/server/src/rule-records.ts(`readHooks` · `UNPLACED` · `unplacedRules`) · apps/playback/server/src/day-routes.ts(`findProjects` · `readSessionProjects` · `readPlaces`) · apps/playback/server/src/routes.ts(`answerMeasured` · `answerScoped` · `answerReasons` · `answerSceneSource` · `answerActionSource`) · apps/playback/server/src/reason-source.ts · apps/playback/server/src/scene-source.ts · apps/playback/server/src/blocked-results.ts
- 동작이 바뀌는 옛 테스트: `logs.test.ts` 전체 · `rule-records.test.ts`의 「세션 기록의 폴더를 읽지 못하는 경우」 넷과 「세션이 임시 폴더에서 시작한 경우」 · `routes.test.ts` · `day-routes.test.ts` · `reason-source.test.ts` · `scene-source.test.ts`

## 의도

- 채우는 수용 조건: AC-1의 목록 몫 · AC-2 · AC-3 · AC-20. 입구 하나에서 거르면 화면 하나만 빠뜨리는 일이 없다

## 작업

`logs.ts`의 입구가 찾고, 이름을 정하고, 거른 기록만 낸다.

```ts
export type Unread = "unreadable" | "projects-unreadable";
export type Logs = {
  // ruleLog · hookLog · removedCalls · sessionFiles는 추가한 프로젝트의 것만 남긴 값이다
  /** 거르지 않은 것이다. 고르는 창의 답과 이름에만 쓴다. */
  found: FoundProjects;
  /** 기록을 남기기 시작한 때다. 거르기 전의 기록으로 센다. */
  started: { blockMs: number | null; judgedMs: number | null };
};
createRecordReader(settings & { projectList: ProjectList }): () => Promise<Logs | Unread>;
```

- 목록 파일을 먼저 본다. 못 읽었으면 `projects-unreadable`, 세션 기록의 폴더를 못 읽었으면 `unreadable`이다. 기록이나 프로젝트를 묻는 답은 모두 그 이름으로 거절한다. `/api/status`와 `/api/events`는 지금처럼 답한다
- 세션이 추가한 프로젝트의 것인 줄만 남긴다: 거절 · 판정 · 규칙을 실은 줄 · 훅의 줄 · 게이트의 줄. 세션을 모르는 줄과 시험 세션의 줄도 빠진다
- `ruleLog.first` · `last`와 `hookLog.first` · `last`는 거르기 전의 값을 둔다(`measuredOf`가 쓴다). 못 읽은 줄의 수도 그대로 둔다
- 막음이나 판정을 「기록 없음」으로 볼지 정하던 처음 때(`firstBlockMsOf` · 모든 프로젝트의 `firstJudgedMs`)는 `started`를 쓴다. 프로젝트 하나를 고른 때의 `firstJudgedMs`는 지금처럼 그 프로젝트의 것이다
- `findPlaces`를 없앤다. 쓰던 곳은 `found`를 쓴다. `day-routes.ts`는 `found.projects` 가운데 `isAdded`만 프로젝트로 본다. `readPlaces`의 짐작한 세션도 추가한 것만이고, 모르는 세션은 `found.unknownSessions`다
- `rule-records.ts`에서 프로젝트를 못 가른 채 줄을 내던 길(`UNPLACED` · `unplacedRules` · `ranges`와 `projectOf`의 `null`)을 지운다
- `answerActionSource`도 입구를 거친다. 그 행동의 파일이 거른 `sessionFiles`의 세션 것이 아니면 `not-found`다
- 테스트가 쓰는 견본 기록에 추가한 목록 파일을 두는 일은 검증 세션이 `fixtures/`와 테스트 파일에서 먼저 커밋한다
- 한 step에 여러 파일인 까닭: `Logs`의 꼴이 바뀌면 쓰는 쪽이 한꺼번에 바뀌어야 타입 검사가 지난다
- 멈춤: 없음
- 예상 냄새: `shotgun_surgery`: 거르는 조건은 `logs.ts`에만 쓴다. 읽는 쪽에 프로젝트를 거르는 줄을 더하지 않는다
- 예상 냄새: `inconsistent_failures`: 못 읽은 것은 `Unread`의 이름으로만 넘긴다
- 예상 냄새: `leftover_code`: `createProjectFinder`가 받던 꼴을 바꾸면 옛 꼴을 남기지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫. 화면은 다른 phase가 계약에 맞춘다)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- `grep -rn "findPlaces\|UNPLACED\|unplacedRules" apps/playback/server/src` 0줄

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
