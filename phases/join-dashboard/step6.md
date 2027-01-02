# Step 6: fix-judged-rules

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: `react-folder-outside`
- .claude/rules/typescript.md: `contract-type-or-interface`
- apps/playback/web/src/pages/dashboard/ui: `totals-row` · `total-cell` · `missing-total` · `dashboard-section` · `stale-band`
- apps/playback/web/src/pages/dashboard/model/rate-words.ts
- apps/playback/server/src/dashboard-source.ts

## 의도

- 구현의 규칙 판정이 찾은 어김을 고친다. 보이는 것과 답은 바뀌지 않는다

## 작업

- 한 파일만 쓰는 보조 컴포넌트 셋을 쓰는 파일로 옮기고 옛 폴더를 지운다: `TotalCell`과 `MissingTotal`은 `totals-row.tsx`로, `StaleBand`는 `dashboard-section.tsx`로. 옮긴 것은 export 하지 않는다
- `rate-words.ts`의 `RateWords`를 `type`으로 바꾼다
- `dashboard-source.ts`의 `countCalls` 위 주석을 지운다. 바로 아래 코드가 하는 일을 그대로 적은 것이다
- 예상 냄새: `comments` · `lazy_element`

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · 요청 범위 밖 수정 · **테스트 파일 수정** 금지. 테스트 파일에는 `*.test.*` · `*.msw.ts` · `test/` 폴더의 파일이 든다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
