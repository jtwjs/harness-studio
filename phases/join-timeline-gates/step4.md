# Step 4: fix-rule-breaks

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/system-docs.md: sysdoc-point-not-copy · sysdoc-as-is
- apps/playback/web/src/pages/timeline/lib/check-places.ts · model/side-texts.ts
- docs/system/glossary.md의 「확인」 줄 · docs/system/timeline.md 6절의 마지막 줄

## 의도

- 채우는 수용 조건: 없음. 구현의 규칙 판정이 찾은 어김을 고친다. 동작은 바꾸지 않는다

## 작업

- `tdd: false`: 주석과 글만 고친다
- `check-places.ts`의 `findFreeY` 위 주석과 `side-texts.ts`의 `fitSideTexts` 위 주석을 지운다. 코드가 하는 일을 그대로 풀어 쓴 것이다
- `glossary.md` 「확인」: 결과와 출처의 값을 옮겨 적은 두 문장을, 값이 `apps/playback/server/src/contract.ts`의 `Check`에 있다는 한 문장으로 바꾼다
- `timeline.md` 6절의 「끝을 모르는 셸 행동을 끝난 것으로 보지 않는다.」 바로 뒤에 「지금 동작이다.」를 넣는다
- 테스트 둘은 검증 세션이 고쳤다: 세 층에서 보던 동작의 가운데 층 테스트를 지우고, 없는 칸을 글자가 아니라 역할로 찾는다

## Acceptance Criteria

- `bun run format:check` · `bun run typecheck` · `bunx eslint . --ignore-pattern ".claude/reports/**"` 통과
- 바뀐 부분의 테스트 통과. 검증 세션이 판정한다

## 금지사항

- hook 우회(`--no-verify`) · 테스트 파일 수정 · 요청 범위 밖 수정 금지
