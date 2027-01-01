# Step 9: undo-asked-once

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md: AC-4 · AC-5
- docs/system/devices.md: 「구조와 흐름」

## 의도

- 채우는 수용 조건: AC-5. step 8의 고침은 날이 바뀐 뒤 옆 메뉴로 프로젝트를 오가면 옛 표를 남긴다. 표의 답이 1초 넘게 먼저 올 때 한 번 더 부르는 것은 받아들인다(지휘)

## 작업

- `git revert c79abb5`로 되돌린다. 세 파일이 앞의 꼴로 돌아간다
- 커밋 메시지는 레포의 꼴로 고치고 `결정:` 줄을 쓴다
- 그 밖의 것은 고치지 않는다

## Acceptance Criteria

- `git diff c79abb5~1 HEAD -- apps/playback/web/src/pages docs/system`이 비어 있다
- `bun run typecheck` · `bunx eslint apps packages` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회 · 테스트 파일 수정 · 요청 범위 밖 수정 금지
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
