# Step 2: check-in-real-browser

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「무엇을」 · 「비기능」 · 「수용 조건」의 AC-6 · AC-10 · AC-11 · AC-12 · AC-22 · 「가정」
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「테스트 전략」 · 「공통 관심사」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- 검증 세션의 임시 폴더에 남긴 재는 스크립트와 고치기 전 빌드
- .claude/rules/browser-check.md: browser-drive-self, browser-read-only, browser-no-history, browser-sizes

## 의도

- 채우는 수용 조건: AC-6. AC-10 · 11 · 12 · 22에서 브라우저의 확대 값은 시험 환경에 없어 여기서 본다
- `tdd: false` 사유: 코드를 바꾸지 않고 재기만 한다. 검증 세션이 돈다

## 작업

- 지어낸 기록으로 실제 서버와 화면을 다른 포트에 띄운다. 4310 · 5310 · 3800 · 4399는 건드리지 않고, 띄운 것은 끝나면 끈다
- 명령 · 읽기 · 고치기 · 맡기기 · 막힌 행동마다 이유가 있을 때와 없을 때의 상세를 1440과 720에서 찍어 고른 그림과 견준다
- 핀치를 흉내 내 보이는 길이만 바뀌고 `visualViewport.scale`이 1인 것을 바닥과 작은 지도에서 본다. 막는 코드를 뺀 빌드에서는 2가 되는 것도 본다
- 상세가 뜨는 시간을 고치기 전과 후로 번갈아 다섯 번씩 잰다. 서버가 읽는 시간으로 가르고 화면의 값은 같이 적는다. 부하를 일부러 만들지 않는다
- 실제 자료로도 한 번 띄운다. 읽기만 하고, `summary`에는 명령과 개수와 통과 여부만 적는다
- 사람만 볼 수 있는 것(손의 느낌 · Cmd와 + −)은 미확인으로 적고 사람이 볼 것으로 넘긴다

## Acceptance Criteria

- `summary`에 돌린 명령과 결과가 있다
- 서버가 읽는 시간의 가운데가 고치기 전보다 50ms 넘게 느리지 않다

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE의 불변 규칙과 `.claude/rules/`에 대 본다
3. 결과는 검증 세션이 `phases/timeline-reason-join/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- `.claude/rules/**`와 `CLAUDE.md`를 고치지 않는다. 고칠 것이 보이면 검증 세션에 알린다
- 공개 레포다. 사람 이름 · 회사 식별자 · 참고한 도구의 이름 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
