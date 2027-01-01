# Step 5: judged-rules

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md

## 의도

- 채우는 수용 조건: 없음. 규칙 판정에서 나온 어김을 고친다. 동작은 바뀌지 않는다

## 작업

- comment-hidden-only: 코드가 하는 일을 되풀이하는 주석을 지운다. `apps/playback/server/src/`의 `config.ts`(「같은 폴더가 여러 번 들어도」) · `model/rows.ts`(「훅 줄은 상태로 놓지 않는다」) · `model/range-records.ts`(「하네스 밖의 훅은 넣지 않는다」)
- contract-validate-at-edge: `sources/session-index-store.ts`의 `readBlockedBy`가 `JSON.parse`의 결과를 `as`로 확정한다. `unknown`으로 받아 꼴을 보고 좁힌다. 꼴이 다르면 던진다. 지금 JSON이 아닐 때와 같다. 「훅 모름」으로 읽으면 색인의 꼴과 코드가 어긋난 잘못이 틀린 수로 숨는다. 오류의 글에 읽은 값을 넣지 않는다
- contract-null-in-type: `model/scenes.ts`의 `createTogetherOf`, `sources/blocked-by.ts`의 `LEADING_NAME`과 `HOOK_FILE`을 쓰는 두 곳에서 두 번 이어진 `?.`를 없앤다
- 고치지 않는 것: `shared/model/letter-keys/letter-keys-store.ts`의 `try/catch`. 판정은 어김이라고 했지만 그 규칙(fail-catch-in-handler)의 `paths`는 `.tsx`만이라 이 파일에 걸리지 않는다. 지우면 저장소를 막은 브라우저에서 앱이 열리지 않는다

## Acceptance Criteria

- `bun run format:check` · `bun run lint` · `bun run typecheck` · `bun run build` 통과
- `$step.test` 통과. 검증 세션이 판정한다

## 금지사항

- hook 우회 · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · 요청 범위 밖 수정 · 테스트 파일 수정(구현 세션) 금지
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다. 부하를 일부러 만들지 않는다
