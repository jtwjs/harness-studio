# Step 15: message-variants

다시 판정이 짚은 `style-variants` 어김 하나를 고친다.

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: style-variants, style-cn, style-no-outer-margin. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/shared/ui/message/message.tsx
- apps/playback/web/src/shared/ui/dialog/dialog.tsx: 같은 레포의 `cva` 꼴

## 의도

- `place`로 고르는 클래스를 이 레포의 다른 부품처럼 `cva`로 정한다

## 작업

- `message.tsx`의 `LAYOUT`에서 클래스(`frame` · `box` · `title`)를 `cva`로 옮긴다. 태그(`Title`)는 클래스가 아니니 `place`마다 정하는 값으로 둔다
- 밖에서 받는 `className`은 지금처럼 맨 바깥 요소의 클래스 뒤에 `cn()`으로 합친다
- 그려지는 클래스와 태그, props는 바뀌지 않는다
- 하지 않는 것: 다른 부품 고치기 · 모양 바꾸기
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 `place` 셋을 앞뒤로 그려 HTML이 같은 것을 본다(클래스의 차례는 견주지 않는다)

## 검증 절차

1. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 요청 범위 밖 수정 · 테스트 파일 수정 · `phases/`와 `docs/` 수정 금지
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
