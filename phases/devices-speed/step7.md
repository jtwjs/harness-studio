# Step 7: judged-rules

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/system-docs.md: sysdoc-always-true
- apps/playback/web/src/pages/devices/model/use-list-period.ts
- apps/playback/server/src/rule-records.ts: `refreshBlocks`
- docs/system/devices.md: 「불변량」의 2초 줄

## 의도

- 구현의 규칙 판정이 어김으로 낸 것을 고친다
- `tdd: false` 사유: 주석과 글만 바뀐다

## 작업

- `use-list-period.ts`: `useListPeriod` 위 주석에서 코드가 하는 일을 되풀이한 문장을 뺀다. 남길 것은 코드에 안 보이는 까닭뿐이다
- `rule-records.ts`: `refreshBlocks` 위 주석도 같다. 색인을 만드는 중에 거절된 세션만 맞추는 까닭이 코드에서 안 드러나면 그 까닭만 쓴다
- `devices.md`: 2초 줄에서 「아직」을 뺀다. 잰 값과 부하는 사용자가 적기로 정한 것이라 남긴다

## Acceptance Criteria

- `bun run typecheck` · `bunx eslint apps packages` · `bun run format:check` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- 동작을 바꾸지 않는다. 테스트 파일을 고치지 않는다
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
