# Step 1: speech-with-action

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「무엇을」 · 「수용 조건」의 AC-2 · AC-3 · AC-4
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「답의 꼴」 · 「말과 행동을 잇는 법」 · 「불변 규칙」의 R-1 · R-2 · 「코드 지도」의 서버
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-null-in-type
- .claude/rules/secrets.md: secret-no-log
- apps/playback/server/src/contract.ts: `Piece` · `ActionSourceResponse` · `SceneSourceResponse`
- apps/playback/server/src/sources/session-log.ts: `actionsIn` · `readAction` · `readSaidTexts` · `readSessionTexts` · `message`를 읽는 곳
- apps/playback/server/src/action-source.ts · apps/playback/server/src/scene-source.ts · apps/playback/server/src/reason-source.ts
- apps/playback/web/src/shared/api/schemas.ts: `piece` · `actionSourceSchema` · `sceneSourceSchema` · apps/playback/web/src/shared/api/contract.ts · index.ts
- 답 전체를 단언하는 옛 테스트. 검증 세션이 고쳐 커밋한다: apps/playback/server/src/action-source.test.ts · scene-source.test.ts · rule-records.test.ts · routes.test.ts · day-routes.test.ts, apps/playback/web/src/entities/day/api/day.msw.ts · entities/rule/api/rule.msw.ts · app/test/open-app.tsx

## 의도

- 채우는 수용 조건: AC-2, AC-3, AC-4. 이유를 사실로 읽으려면 그 행동과 같은 응답에서 한 말만 이어야 한다
- 화면의 답 검사를 같이 고친다. 계약 타입과 검사가 타입으로 묶여 있어 따로 커밋하면 타입 검사가 깨진다

## 작업

- `contract.ts`: `ActionWords`를 더한다. 꼴은 ARCHITECTURE 「답의 꼴」 그대로다. `ActionSourceResponse`와 `SceneSourceResponse`가 그 두 칸을 같이 갖는다
- `sources/session-log.ts`
  - `Action` 곁에 에이전트의 말 `Speech = { text: string; calls: number }`을 둔다. 훅이 보인 글 `said`와 이름을 섞지 않는다
  - 줄을 차례로 받아 찾는 행동의 말과 같이 부른 수를 내는 계산을 하나 두고, `readAction`과 `readSessionTexts`가 같이 쓴다. 잇는 법은 ARCHITECTURE 「말과 행동을 잇는 법」이다
  - `readAction`은 행동을 찾은 뒤 같은 응답의 다음 글이나 다음 응답이 나올 때까지만 더 읽는다. 파일 끝까지 읽지 않는다
  - 이어 연 세션에는 같은 부른 번호가 또 나온다. 첫 것만 쓴다
  - `READER_VERSION`과 색인의 값을 바꾸지 않는다
- `action-source.ts` · `scene-source.ts`: 도구에 준 값의 `description`과 말을 답에 싣는다. 말은 `pieceOf`로 자르고 설명은 자르지 않는다. 막힌 장면의 답에서는 막힌 행동의 것만 싣는다
- `shared/api`: 두 답의 검사에 칸을 더하고 `ActionWords`를 내보낸다
- 가린 샘플(에이전트 줄. 한 응답이 여러 줄로 나뉘고 `message.id`가 같다)

  ```json
  {"type":"assistant","message":{"id":"msg_sample_01","content":[{"type":"text","text":"테스트가 왜 깨지는지 본다"}]}}
  {"type":"assistant","message":{"id":"msg_sample_01","content":[{"type":"tool_use","id":"call_1","name":"Bash","input":{"command":"sample run","description":"Run sample tests"}}]}}
  {"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"call_1","content":"ok"}]}}
  {"type":"assistant","message":{"id":"msg_sample_01","content":[{"type":"tool_use","id":"call_2","name":"Read","input":{"file_path":"/sample/a.ts"}}]}}
  ```

- 예상 냄새
  - duplicated_code: 말을 잇는 계산을 두 함수에 따로 쓰지 않는다
  - mysterious_name: 훅이 보인 글은 `said`, 에이전트의 말은 `speech`다
  - leaky_boundary: 기록의 줄 꼴은 `sources/session-log.ts` 밖으로 내보내지 않는다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE의 불변 규칙과 `.claude/rules/`에 대 본다
3. 결과는 검증 세션이 `phases/action-reason/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- `.claude/rules/**`와 `CLAUDE.md`를 고치지 않는다. 고칠 것이 보이면 검증 세션에 알린다
- 공개 레포다. 사람 이름 · 회사 식별자 · 참고한 도구의 이름 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- 말과 설명을 색인 · 하루의 답 · 로그 · 오류의 답에 싣지 않는다
