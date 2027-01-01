# Step 4: update-system-doc

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-pinch-2027-01-02/PRD.md: 「무엇을」
- docs/plans/timeline-pinch-2027-01-02/ARCHITECTURE.md: 「불변 규칙」 · 「코드 지도」
- .claude/rules/system-docs.md. 첫 글자를 고치기 전에 통째로 읽는다
- docs/system/timeline.md: 「5. 불변량」의 「끌기와 확대」와 「7. 코드 자리」의 화면 표

## 의도

- 채우는 수용 조건: 없음. 코드가 바뀌어 틀려진 문장을 같은 PR에서 고친다(`sysdoc-same-pr`)
- `tdd: false`: 글만 바뀌어 돌릴 동작이 없다

## 작업

- 「끌기와 확대」에서 「핀치하는 동안은 바닥의 그려 둔 그림을 글자까지 늘리고 네모를 다시 그리지 않는다.」로 시작하는 줄의 첫 문장만 바꾼다
  - 지금: `핀치하는 동안은 바닥의 그려 둔 그림을 글자까지 늘리고 네모를 다시 그리지 않는다.`
  - 새 글자: `핀치하는 동안은 바닥의 그려 둔 그림을 늘리고 네모를 다시 그리지 않는다.`
- 그 줄 바로 아래에 이 한 줄을 더한다

  ```markdown
  - 핀치하는 동안 그림 안의 글자와 표시는 제 폭을 지킨다. 그림에 더하는 글자와 표시에는 `data-keep-shape`를 단다. 빠뜨리면 그것만 옆으로 퍼져, 벌리는 동안 이름을 읽을 수 없다 (사용자가 정함)
  ```

- 「7. 코드 자리」 화면 표에서 「그려 둔 그림을 늘리고, 바닥을 덮는지 본다」 행 아래에 이 두 행을 더한다

  ```text
  | 늘린 그림 안에서 글자와 표시를 제 폭으로 되돌린다 | `pages/timeline/model/use-kept-shapes.ts` |
  | 행동을 잇는 선을 작업과 단계마다 하나로 묶는다 | `pages/timeline/model/link-bundles.ts` |
  ```

- 표의 칸 폭은 `bunx prettier --write docs/system/timeline.md`로 맞춘다. 다른 줄은 고치지 않는다

## Acceptance Criteria

- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.lint`(`bun run lint`)와 `bun run format:check` 통과
- `verify.test` 통과. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. ARCHITECTURE.md의 경계와 `.claude/rules/`의 판정을 대조한다.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/timeline-pinch/index.json`의 해당 step에 적는다. 구현 세션은 적지 않는다.
   - 성공: `status:"completed"` + `summary`
   - 판정 상한을 넘어 멈춤: `status:"error"` + `error_message`
   - 판단 불가나 차단: `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정** 금지.
- 쌓기만 하는 기록(`docs/plans/` · `phases/`)은 이름을 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서는 예외다.
- `.claude/rules/` · `contract.ts` · `shared/api` · `pages/devices` · 서버를 고치지 않는다. 고쳐야 하면 멈추고 검증 세션에 알린다.
- 세 고침(정렬 한 번 · 선 묶기 · 되돌리기) 밖의 것을 더하지 않는다. 필요해 보이면 멈추고 알린다.
