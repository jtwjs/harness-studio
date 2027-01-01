# Step 2: light-status

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-null-in-type
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-named-by-purpose, state-server-in-query, state-query-key-factory, state-parallel-requests
- .claude/rules/react-components.md: react-actions-outside, calc-rules-in-model, fail-boundary
- .claude/rules/fsd.md: fsd-page-assembles, dep-model-not-ui, contract-generated-types
- apps/playback/server/src/routes.ts: `hasKnownLines` · `readFolders` · `answerStatus`
- apps/playback/server/src/config.ts: `recordFolderState` · `checkFolders`
- apps/playback/server/src/contract.ts: `FolderState` · `RulesResponse` · `StatusResponse`
- apps/playback/server/src/rule-records.ts: `readGaps` · `readRules` · `readRecords`의 `repos.unreadable`
- apps/playback/server/src/model/hook-rows.ts · model/rule-rows.ts: `undividedLines`
- apps/playback/web/src/shared/api/schemas.ts: `rulesSchema` · `statusSchema`
- apps/playback/web/src/pages/devices/ui/devices-section/devices-section.tsx · ui/off-list-hooks/off-list-hooks.tsx
- apps/playback/web/src/widgets/app-shell/model/read-folders.ts
- 이 동작을 단언하는 테스트. 검증 세션이 고쳐 커밋한다
  - apps/playback/server/src/routes.test.ts: 「상태 경로」
  - apps/playback/server/src/config.test.ts: 아는 줄이 없는 폴더
  - apps/playback/server/src/model/hook-rows.test.ts · rule-rows.test.ts: `undividedLines`
  - apps/playback/web/src/app/app.devices.test.tsx: 목록에 없는 훅 · `web/src/app/test/open-app.tsx`의 상태 견본

## 의도

- 채우는 수용 조건: AC-1, AC-2. 화면이 안 쓰는 세기가 표의 계산과 겹쳐 서로 늦춘다

## 작업

- 서버와 화면을 같은 step에서 고친다. 계약의 타입이 화면의 검사와 묶여 있어 한쪽만 고치면 타입 검사가 깨진다
- `StatusResponse`에서 `brokenLines` · `unreadKinds` · `widerHookLines` · `outsideHookLines` · `undividedLines` · `unreadableRepos` · `offListHooks` · `unreadableFiles`를 뺀다. `FolderState`에서 `no-known-lines`를 뺀다
- `RulesResponse`에 `offListHooks`를 더한다. 꼴과 `inTable`의 설명은 그대로 옮긴다. 값은 `buildHooks`가 이미 만든 것이다
- `answerStatus`는 `readLogs`와 `readWorkLog`를 부르지 않는다. 폴더가 열리는지 · `reading` · `readAt` · `records` · `index`만 낸다
- 쓰는 곳이 없어진 것을 지운다: `hasKnownLines`, `readGaps`, 두 모델의 `undividedLines`와 그것만 세는 함수, `repos.unreadable`. `sources/`의 읽는 함수가 세는 수는 남긴다
- 화면: 스키마를 맞춘다. `DevicesSection`은 `status`를 부르지 않고 `query.data.offListHooks`를 보인다
- 커밋 메시지에 결정을 한 줄 쓴다. 무엇을 뺐는지와, 다시 필요하면 `sources/`가 센 수를 상태가 아닌 답에 싣는다는 길을 적는다
- 예상 냄새
  - leftover_code: 지운 칸의 타입 · 함수 · import를 남기지 않는다
  - middle_man: `readFolders`가 넘기기만 하게 되면 합친다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- `phases/devices-speed/PLAN.md` 「정한 것」의 「하지 않는 것」을 만들지 않는다. 그것이 필요해 보이면 멈추고 알린다
