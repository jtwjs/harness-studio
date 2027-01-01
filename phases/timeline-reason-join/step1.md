# Step 1: system-docs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「무엇을」 · 「키워드」 · 「결정」
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「불변 규칙」 · 「말과 행동을 잇는 법」 · 「코드 지도」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/system-docs.md: sysdoc-always-true, sysdoc-point-not-copy, sysdoc-why-only, sysdoc-valid-nots, sysdoc-as-is, sysdoc-basis-two
- docs/system/timeline.md · docs/system/devices.md의 원문을 말하는 줄 · docs/system/glossary.md

## 의도

- 채우는 수용 조건: 없음. 코드가 바뀌어 틀려진 문장을 같은 PR에서 고친다
- `tdd: false` 사유: 글만 고친다

## 작업

- `docs/system/timeline.md`: 3절 그림의 원문 칸에 말과 설명을 더한다. 5절에 세 불변량을 더한다: 같은 응답의 말만 잇는다 · 보이는 길이는 값 하나다 · 핀치하는 동안 바닥의 네모를 다시 그리지 않는다. 6절의 원문 줄에 말과 설명도 든다고 쓴다. 7절의 코드 자리를 맞춘다
- 5절과 6절의 줄 끝에는 근거의 종류를 괄호로 적는다
- `docs/system/devices.md`: 원문의 답을 말하는 줄이 틀려졌으면 고친다. 안 틀려졌으면 두고 그렇게 알린다
- `docs/system/glossary.md`: PRD 「키워드」의 다섯 말을 더한다. 이미 있는 말은 더하지 않는다

## Acceptance Criteria

- `bun run format:check` 통과

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE의 불변 규칙과 `.claude/rules/`에 대 본다
3. 결과는 검증 세션이 `phases/timeline-reason-join/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- `.claude/rules/**`와 `CLAUDE.md`를 고치지 않는다. 고칠 것이 보이면 검증 세션에 알린다
- 공개 레포다. 사람 이름 · 회사 식별자 · 참고한 도구의 이름 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
