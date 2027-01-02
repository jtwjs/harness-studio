# Step 13: fix-style-rules

규칙 판정(구현)에서 나온 화면 코드의 어김 둘을 고친다. 보이는 모양은 바뀌지 않는다.

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: style-no-outer-margin, style-variants, style-cn. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/widgets/app-shell/ui/project-picker/project-picker.tsx
- apps/playback/web/src/shared/ui/dialog/dialog.tsx

## 의도

- 표시 부품은 바깥 여백을 스스로 정하지 않고 부모가 정한다
- 크기마다 다른 클래스는 `cva` 한 곳에 있다

## 작업

- `project-picker.tsx`: `SearchField` · `ShownChoice` · `PickTable`의 맨 바깥 요소에서 바깥 여백(`mt-3` · `mt-3 mb-2` · `-mr-4 -ml-1`)을 없앤다. 간격은 이 부품들을 놓는 쪽이 정한다. 방법(감싸는 칸 · 부모가 넘기는 `className`)은 구현 세션이 고른다
- `dialog.tsx`: 제목의 글자 크기를 `size`의 삼항식이 아니라 `cva`로 정한다
- 뼈대 · 받은 표 · 빈 글 · 실패 글의 네 상태에서 자리와 크기가 1px도 바뀌지 않는다. 표의 구르는 자리와 초점 테두리도 같다
- 하지 않는 것: 모양 바꾸기 · 다른 부품 고치기 · `fail-boundary`의 예외 둘(지휘가 받음, 2027-01-02) · 규칙 글 고치기
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 창의 네 상태를 고치기 전과 뒤에 견준다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정** 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `*.msw.ts` · `test/` 폴더의 파일이 든다
- `phases/*/`와 `docs/`의 지난 설계는 고치지 않는다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
