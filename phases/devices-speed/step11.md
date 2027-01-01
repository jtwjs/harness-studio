# Step 11: one-list-key

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md: AC-4 · AC-5
- .claude/rules/hooks.md · fsd.md · react-components.md · every-change.md · system-docs.md
- apps/playback/web/src/entities/rule/api/rule-queries.ts
- apps/playback/web/src/pages/devices/model/use-list-period.ts · use-received-list.ts
- apps/playback/web/src/pages/devices/ui/devices-page/ · opened-devices/ · devices-section/
- docs/system/devices.md: 「구조와 흐름」의 목록을 부르는 세 문단

## 의도

- 채우는 수용 조건: AC-4 · AC-5. 지금은 같은 표가 날이 없는 열쇠와 날이 적힌 열쇠 둘에 담긴다. 그래서 앞 기간에서 돌아오면 받아 둔 표를 못 찾고, 기간의 길이를 바꾸면 두 번 부르고, 표가 1초 넘게 먼저 오면 또 부른다. 조건을 더 붙이지 않고 열쇠를 하나로 만든다

## 작업

- `ruleQueries.list`는 날이 적힌 기간만 받는다. 화면이 캐시에서 읽는 목록은 이것 하나다
- 먼저 부르는 답은 따로 둔 `ruleQueries.firstList`가 맡는다. 날이 `null`이면 서버가 고른다. 쓰지 않고 떠나면 남지 않는다(`gcTime: 0`)
- `list`의 `queryFn`은 먼저 부른 답이 도는 중이거나 와 있으면 그것을 기다린다. 기간이 같으면 쓰고, 다르면 날을 적어 부른다. 한 번 본 답은 버린다. 꺼진 관찰자도 「대기 중」인 빈 칸을 캐시에 남긴다. 그 칸을 도는 부름으로 읽지 않는다
- 먼저 부르기는 프로젝트의 목록을 아직 못 받은 때만 한다. 그 훅은 `pages/devices/model/`에 둔다
- `use-list-period.ts`는 지운다. 화면이 연 날로 만든 기간 하나를 표와 상세가 같이 쓴다
- `devices.md`: 목록을 부르는 문단을 새 꼴에 맞게 고친다. 「1초 넘게 먼저 오면 한 번 더 부를 수 있다」 문단은 지운다

## Acceptance Criteria

- `bun run typecheck` · `bunx eslint apps packages` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌리고, 시간과 그림을 다시 견준다. 구현 세션은 테스트를 돌리지 않는다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회 · 테스트 파일 수정 · 요청 범위 밖 수정 금지
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
