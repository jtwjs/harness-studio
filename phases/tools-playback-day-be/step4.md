# Step 4: projects

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-7 · AC-170 · AC-184 · 「상황별 동작」의 「규칙 기록 · 훅 기록 · 세션 기록의 레포 이름이 다르다」 · 「훅 기록에 본 클론 칸이 없다」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-9 · R-12 · 「화면이 부르는 경로」의 `GET /api/projects` 줄
- apps/playback/server/src/sources/rule-files.ts의 `findRepoRoot` · apps/playback/server/src/contract.ts의 `ProjectRow`
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-170 가운데 본 클론이 다르면 다른 프로젝트인 것, AC-184의 재료(프로젝트의 목록)

## 작업

- `apps/playback/server/src/sources/main-clone.ts`: `findMainClone(folder: string, home: string): Promise<string | null>`. 위로 올라가며 `.git`을 찾는다. 폴더면 그 자리가 본 클론이다. 파일이면 `gitdir:` 줄의 `<본 클론>/.git/worktrees/<이름>`에서 본 클론을 읽는다. 깃 명령을 부르지 않는다. 폴더가 없으면 `null`이다
- `apps/playback/server/src/model/projects.ts`: `nameProjects(clones: string[]): Map<string, Pick<ProjectRow, "key" | "name" | "short" | "colorIndex">>`. 이름은 폴더 이름이다. `key`는 이름이고, 이름이 같은 본 클론이 둘 이상이면 이름 뒤에 `~`와 경로의 SHA-256 앞 여섯 자를 붙인다. `short`는 이름을 `-` · `_` · `.` · 빈칸으로 나눈 앞 두 낱말의 첫 글자이고, 낱말이 하나면 앞 두 글자다. 대문자로 쓴다. 같은 약자가 나면 뒤의 것은 첫 글자와 그 이름에서 아직 안 쓴 글자다. `colorIndex`는 이름의 차례다
- 본 클론을 못 찾은 폴더의 갈래: 같은 세션의 훅 기록 줄에 `mainRepo`가 있고 그 이름의 본 클론이 하나면 그것이다. 아니면 그 폴더를 따로 한 프로젝트로 둔다. 비슷한 이름으로 합치지 않는다
- 임시 폴더에서 시작한 세션(시험)은 넣지 않는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `side_effects_in_calculation`: 파일을 읽는 일은 `sources`에, 이름을 짓는 일은 `model`에 둔다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
