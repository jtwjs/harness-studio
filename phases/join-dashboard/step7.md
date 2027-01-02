# Step 7: fix-reviewed

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md · .claude/rules/react-components.md · .claude/rules/typescript.md
- .claude/design/DESIGN.md의 「올림(hover)」 줄
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md의 R-1 · R-2
- apps/playback/server/src/dashboard-source.ts · model/dashboard-verdicts.ts · sources/rule-files.ts
- apps/playback/web/src/pages/dashboard: `ui/dashboard-page` · `ui/opened-dashboard` · `ui/dashboard-section` · `ui/project-card` · `model/share-of.ts`
- apps/playback/web/src/features/project-pick/model/use-change-added.ts

## 의도

- 첫 리뷰가 찾은 것을 고친다. 실패하는 테스트가 먼저 있다

## 작업

1. 추가한 프로젝트가 0개일 때 미리 받은 대시보드의 답을, 프로젝트를 추가한 뒤에 보이지 않는다. 새 답이 올 때까지 뼈대를 보이고, 받지 못하면 「대시보드를 불러오지 못했어요」를 보인다. 다른 탭에서 추가해 목록이 바뀐 때도 같다. 이미 프로젝트가 있는 대시보드에서 하나를 더 추가할 때는 지금처럼 앞의 값을 그대로 둔다
2. 규칙 파일이나 규칙 폴더가 있는데 못 읽은 프로젝트가 하나라도 있으면 `judged`를 `{ none: "unreadable" }`로 낸다. `verdicts`는 그대로 수를 낸다. 규칙 폴더가 없는 것은 못 읽은 것이 아니고 규칙 0개다. `readRuleFiles`를 쓰는 다른 곳의 답은 바뀌지 않는다. 화면의 글은 지금 있는 것을 쓴다
3. 겹친 행동을 하나로 줄이는 범위를 프로젝트 하나로 한다. 카드의 행동이 그 프로젝트의 [작업]과 같은 범위에서 세어진다
4. `shareOf`에서 1을 넘지 않게 막는 코드와 그 까닭의 주석을 지운다. 서버가 주는 `value`는 `listed`를 넘지 않는다
5. 카드의 올림을 `DESIGN.md`대로 한다: 테의 색을 바꾸지 않고 이름에 밑줄만 선다. 카드의 어디에 올려도 같다

- 예상 냄새: `speculative_generality` · `inconsistent_failures`

## Acceptance Criteria

- `apps/playback/server/src/dashboard-source.test.ts` · `apps/playback/web/src/app/app.first-pick.test.tsx` · `apps/playback/web/src/app/app.dashboard-cards.test.tsx` 통과
- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · 요청 범위 밖 수정 · **테스트 파일 수정** 금지. 테스트 파일에는 `*.test.*` · `*.msw.ts` · `test/` 폴더의 파일이 든다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
