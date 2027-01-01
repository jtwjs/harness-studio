# Step 8: list-asked-once

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md: AC-4
- .claude/rules/hooks.md: hook-call-order, state-server-in-query, state-query-key-factory
- .claude/rules/every-change.md: comment-hidden-only
- apps/playback/web/src/pages/devices/ui/devices-page/devices-page.tsx
- apps/playback/web/src/pages/devices/ui/devices-section/devices-section.tsx
- docs/system/devices.md: 「구조와 흐름」의 「1초 넘게 먼저 오면」 문단

## 의도

- 채우는 수용 조건: AC-4의 「목록이 온 뒤 또 부르지 않는다」. 장치의 목록이 프로젝트의 목록보다 1초 넘게 먼저 오면 지금은 본문이 붙을 때 한 번 더 부른다. 테스트로 재현했다

## 작업

- 화면을 열 때 새로 부르는 일은 `DevicesPage` 하나가 맡는다. `usePrefetchQuery`를 `useQuery`로 바꾸고 결과는 쓰지 않는다. 다시 그리지 않게 `notifyOnChangeProps: []`를 준다
- 본문(`DevicesSection`)의 `useSuspenseQuery`에는 `refetchOnMount: false`를 준다. 받은 답이 없으면 그래도 부른다
- 창으로 돌아올 때와 기록이 바뀌었을 때 다시 부르는 것은 그대로다
- 까닭이 코드에 안 드러나면 주석 한 줄만 쓴다
- `devices.md`: 「1초 넘게 먼저 오면 한 번 더 부를 수 있다」 문단을 지우고, 여는 부름을 화면 하나가 맡는 까닭을 적는다
- `staleTime`을 늘리지 않는다. 돌아왔을 때 옛 표가 남는다

## Acceptance Criteria

- `bun run typecheck` · `bunx eslint apps packages` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회 · 테스트 파일 수정 · 요청 범위 밖 수정 금지
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
