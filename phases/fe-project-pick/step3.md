# Step 3: change-added-projects

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 「추가」와 「빼기」 · 「비기능」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상태 관리 규약」 · 「요청 하나 따라가기」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, dep-model-not-ui, fsd-write-in-features, fsd-shared-no-domain, fsd-page-assembles, fsd-widget-no-router, fsd-slice-names, fsd-one-component, contract-generated-types. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, state-server-in-query, state-query-key-factory, state-mutation-place, state-invalidate, state-parallel-requests, state-server-decides. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/frontend.md: 「언어」 · 「옮기지 않은 옛 결정」의 「로딩 · 빈 결과 · 오류마다 화면 상태와 다시 시도 가능 여부」 · 「두 번 처리되면 안 되는 제출」 · 「사용자 입력 출력」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/references/fsd-layout.md 「`shared/`와 세그먼트」 · apps/playback/web/src/entities/day/api/day-queries.ts · apps/playback/web/src/entities/rule/의 `ruleQueries.status()`

## 의도

- 맡는 수용 조건은 없다. 쓰는 요청과 그 뒤의 무효화를 한 곳에 둔다. AC-10 · AC-11 · AC-12를 보는 다음 step이 이것을 쓴다
- `tdd: false`인 까닭: 화면이 없어 밖에서 보이는 동작이 없다. 다음 step의 통합 테스트가 본다

## 작업

새 슬라이스 `apps/playback/web/src/features/project-pick/`

```ts
// api/change-added.ts
export const changeAdded: (
  change: ChangeAddedRequest,
) => Promise<ChangeAddedResponse>;
// model/use-change-added.ts
/** 목록을 다시 받을 때까지 `isSaving`이다. */
export const useChangeAdded: () => {
  isSaving: boolean;
  error: Error | null;
  change: (change: ChangeAddedRequest) => void;
};
```

- 성공하면 `dayQueries.projects()`의 키 · `dayQueries.places()` · `ruleQueries`와 `dayQueries`의 기록을 세는 답 · 상태를 무효화한다. 프로젝트 목록과 고르는 창의 답을 다시 받을 때까지 기다린 뒤 `isSaving`이 풀린다. 그래야 단추와 메뉴가 같이 바뀐다
- 답이 오기 전에 메뉴를 먼저 바꾸지 않는다
- 도는 중에 `change`를 또 부르면 보내지 않는다
- `index.ts`는 밖에서 쓰는 것만 낸다
- 검증 세션이 만드는 것: `features/project-pick/api/project-pick.msw.ts`(다음 step의 테스트 커밋에서)
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `lazy_element`: 훅 하나와 요청 하나만 둔다. 스토어나 컨텍스트를 만들지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-web' typecheck` 통과(`verify.typecheck` 가운데 화면 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)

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
