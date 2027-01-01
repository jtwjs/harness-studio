# Step 2: multi-line-rule-text

본문의 규칙 글이 들여 쓴 줄로 이어지면 그 줄까지 글로 낸다. 리뷰 지적 091f18e-1이다.

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/code-smells.md
- apps/playback/server/src/sources/rule-files.ts
- apps/playback/server/src/sources/rule-files.test.ts: 「규칙의 글」

## 의도

- 수용 조건: AC-5의 상세가 보이는 규칙의 글. 앞부분만 보이면 그것을 전체로 읽고 규칙을 고치거나 뺀다

## 작업

- `apps/playback/server/src/sources/rule-files.ts`의 `bodyRules`가 규칙 줄 바로 뒤에 이어지는 들여 쓴 줄을 글에 넣는다. 줄바꿈과 들여쓰기는 글자 그대로 두고, 줄마다 끝의 빈칸은 뺀다
- 들여 쓰지 않은 줄 · 빈 줄 · 다음 규칙 줄에서 끝난다
- 파일 머리의 글은 그대로 둔다. 화면의 `RuleText`는 줄바꿈을 이미 보여 고치지 않는다
- 멈춤: 없음

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` · `verify.format` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 검증 절차

- 검증 세션이 이 레포의 `sysdoc-when`을 읽혀 넷이 다 나오는지 본다
