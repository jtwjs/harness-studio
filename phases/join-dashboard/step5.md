# Step 5: quiet-refresh-and-words

## 읽어야 할 파일

- CLAUDE.md
- .claude/design/brief.md: 「전이표: 대시보드」의 「새로 고치는 중」과 「오래된 값」
- .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md · .claude/rules/hooks.md · .claude/rules/fsd.md
- apps/playback/web/src/pages/dashboard/ui: `dashboard-page` · `dashboard-period` · `opened-dashboard` · `dashboard-section` · `project-card`
- apps/playback/web/src/pages/dashboard/model/use-dashboard-period.ts
- apps/playback/web/src/entities/day/model/use-change-events.ts · apps/playback/web/src/widgets/app-shell/model/use-refetch-note.ts
- apps/playback/web/src/pages/works/ui/opened-works/opened-works.tsx: 저절로 받을 때 알리지 않는 본보기

## 의도

- 세션이 도는 동안 저절로 다시 받을 때마다 「받는 중」이 잠깐씩 켜진다. 다른 화면처럼 알리지 않는다
- 카드 끝의 「가장 많이 6」은 무엇의 수인지 읽히지 않는다. 「위반 6」으로 바꾼다

## 작업

- 카드의 규칙 줄 끝의 글을 `위반 <수>`로 바꾼다
- 기록이 바뀌어 저절로 받는 동안에는 기간 옆의 「받는 중」을 보이지 않는다. 이미 받은 기간으로 돌아와 다시 받을 때와 「다시 시도」를 눌렀을 때는 지금처럼 보인다
- 저절로 받다가 실패하면 본문 위 띠가 지금처럼 나온다. 「오래된 값」에서 저절로 다시 받는 동안에는 띠를 그대로 둔다. 다른 화면의 `useRefetchNote`와 같은 뜻이다
- 「받는 중」은 머리 띠에 있고 알림은 본문의 `OpenedDashboard`가 듣는다. 알림을 두 번 듣지 않는다. 잇는 꼴은 구현 세션이 고르고 커밋 메시지의 `결정:` 줄에 쓴다
- 예상 냄새: `duplicated_source_of_truth` · `global_data`

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · 요청 범위 밖 수정 · **테스트 파일 수정** 금지. 테스트 파일에는 `*.test.*` · `*.msw.ts` · `test/` 폴더의 파일이 든다
- 타임라인 · 작업 · 장치 화면의 동작과 브리프의 줄을 바꾸지 않는다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
