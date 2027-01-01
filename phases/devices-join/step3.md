# Step 3: estimate-room

실제 환경 확인(step 2)에서 찾은 것을 고치는 step이다. 고친 뒤 step 2의 화면 확인을 다시 돈다.

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/hooks.md · .claude/rules/design.md의 표와 폭에 걸리는 줄
- `apps/playback/web/src/pages/devices/model/hook-columns.ts`

## 의도

- 채우는 수용 조건: 없음. 「추정」을 붙인 수가 그래프의 마지막 막대를 덮지 않는다

## 작업

- 현상: 실제 기록의 30일에서 막음 칸의 「추정 180」이 그래프의 오른쪽 끝을 최대 13px 덮는다. 상세를 열었을 때(1440 · 1280)와 좁은 창(720)에서 그렇다. 두 자리 추정도 8px 덮는다
- 원인: 막음 칸이 64px인데 「추정 180 245」는 79px이다. 넘친 글이 왼쪽의 그래프로 나간다
- 막음 칸을 `w-26`(104px)으로 넓힌다. 세 자리 추정과 네 자리 막음까지 들어간다. 그래프 뒤의 폭을 더한 `tailWidth`의 세 값도 같은 만큼(40px) 넓힌다. 안 맞추면 위 카드의 그래프와 표의 그래프가 어긋난다
- 이름 칸 · 그래프 · 다른 칸의 폭은 그대로다

## Acceptance Criteria

- `bun run format:check` · `bun run lint` · `bun run typecheck` · `bun run build` 통과
- `$step.test` 통과. 검증 세션이 판정한다
- 1440(상세 닫음 · 상세 엶)과 720에서 「추정」 글의 왼쪽 끝이 그래프의 오른쪽 끝보다 오른쪽이고, 위 카드의 그래프와 표의 그래프의 왼쪽 · 오른쪽 끝이 같다. 검증 세션이 브라우저로 잰다. jsdom은 배치를 흉내 내지 않아 테스트를 먼저 쓰지 않는다

## 금지사항

- hook 우회 · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · 요청 범위 밖 수정 · 테스트 파일 수정(구현 세션) 금지
