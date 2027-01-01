# Step 12: drop-first-list

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md
- .claude/rules/hooks.md · fsd.md · react-components.md · every-change.md · system-docs.md
- apps/playback/server/src/rule-records.ts · day-routes.ts · routes.ts · contract.ts
- apps/playback/web/src/entities/rule/ · pages/devices/
- docs/system/devices.md

## 의도

- 화면이 표를 먼저 부르는 것을 걷어 낸다. 빨라졌다고 말할 수 없고, 옛 표나 두 번 부르기가 다섯 번 나왔다. 안 쓰는 계산을 없앤 것은 그대로 남긴다

## 작업

- 화면: `firstList`와 `use-first-list.ts`를 지우고, 표를 부르는 코드를 main의 꼴로 돌린다. 목록에 넣지 않은 훅을 표의 답에서 읽는 것은 남긴다
- 서버: 마지막 날을 고르는 코드를 지운다. 기간의 길이만 받으면 main처럼 `bad-request`다. 이것 때문에 나눈 함수(`gatherSources` · `settlePeriod` · `linkHooks`)와, 프로젝트를 밖에서 찾아 넘기던 것도 main의 꼴로 돌린다. 맞춘 파일을 또 맞추지 않는 것(`matched`)은 남긴다
- `devices.md`: 「화면은 목록을 프로젝트의 목록과 나란히 부른다」부터 「목록을 다시 받을 때도 연 날을 적어 부른다」까지 네 문단과, 「코드 자리」의 `use-first-list.ts` 줄을 지운다. `linkHooks`는 `readHooks`로 고친다. 잰 값은 30일 가운데 2.3초에서 2.8초, 7일 가운데 2.0초, 부하 4~8로 고친다

## Acceptance Criteria

- `bun run typecheck` · `bunx eslint apps packages` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)
- main과 견준 차이에 표를 부르는 차례를 바꾸는 코드가 없다

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회 · 테스트 파일 수정 · 요청 범위 밖 수정 금지
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
