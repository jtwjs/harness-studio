# Step 4: alongside-and-unreadable-files

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「상황별 동작」의 행 「막힌 호출과 한 번에 같이 불린 호출이 있다」 · 「규칙 기록이나 훅 기록의 폴더는 읽히는데 그 안의 파일 하나를 읽지 못한다」 · 「수용 조건」의 AC-38, AC-130, AC-131
- docs/system/glossary.md: 「같이 막힌 호출」 · 「같이 낸 호출」
- .claude/rules/typescript.md: contract-no-explicit-any, contract-type-or-interface, contract-null-in-type
- .claude/rules/every-change.md: comment-hidden-only
- apps/playback/server/src/contract.ts · apps/playback/server/fixtures/records.ts

## 의도

- 채우는 수용 조건: 없음. AC-130 · AC-131이 쓸 응답의 칸과 만든 기록을 굳힌다
- 지휘가 정했다(2026-12-29): 장면에 「같은 메시지에서 같이 냈고 그 줄에 막히지 않은 호출의 수」를 싣는다. 한 메시지에서 호출을 여럿 내는 일이 흔해, 이 수가 없으면 막힌 호출 옆의 성공한 호출이 왜 다음 행동이 아닌지 장면에서 읽히지 않는다
- 검증 세션이 정했다: 규칙 기록과 훅 기록의 폴더에서 못 읽은 파일의 수를 상태에 싣는다. 한 달치가 말없이 덜 세지지 않게 한다

## 작업

- tdd: false. 까닭: 타입 두 칸과 시험 자료다
- `apps/playback/server/src/contract.ts`의 `Scene`에 칸 하나를 더한다. `together` 다음 줄에 둔다

```ts
type Scene = {
  // 앞의 칸은 그대로
  together: number;
  /** 같은 메시지에서 같이 냈고 이 줄에 막히지 않은 호출의 수다. 세션 기록을 읽지 못했으면 `null`이다. */
  alongside: number | null;
  // 뒤의 칸은 그대로
};
```

- `StatusResponse`에 칸 하나를 더한다. `offListHooks` 다음 줄에 둔다

```ts
type StatusResponse = {
  // 앞의 칸은 그대로
  unreadableFiles: { key: "rule-log" | "hook-log"; files: number }[];
  // 뒤의 칸은 그대로
};
```

- 칸의 뜻
  - `alongside`: 막힌 호출과 메시지 번호가 같은 호출 가운데 `together`에 세지 않은 것의 수다. 다른 줄(다른 훅)에 막힌 호출도 여기 든다. 혼자 낸 호출이면 0이다. 0과 `null`은 다르다
  - `unreadableFiles`: 못 읽은 파일이 하나라도 있는 폴더만 싣는다. 없으면 빈 배열이다. 세션 기록은 싣지 않는다(못 읽으면 그 장면이 「기록 없음」으로 보인다)
- `apps/playback/server/fixtures/records.ts`의 `sampleRecords`에 장면 하나를 더한다(다른 장면의 훅 이름 · 세션 번호 · 메시지 번호와 겹치지 않게 한다)
  - 한 세션의 한 메시지에서 호출 셋을 같이 낸다. 첫 호출은 새 이름의 훅에 막힌다(거절 줄 · 훅 기록의 `blocked` 줄 · 실패한 결과 줄). 둘째 호출은 성공한다. 셋째 호출은 이미 있는 다른 훅에 막힌다(거절 줄 · 훅 기록의 `blocked` 줄 · 실패한 결과 줄)
  - 세션 기록의 줄 차례: 호출 셋의 줄이 먼저 오고, 결과 셋의 줄이 그 뒤에 온다. 그래야 줄의 차례만 보는 코드가 둘째 호출을 다음 행동으로 잘못 읽는 것을 잡는다
  - 그 뒤 새 메시지에서 낸 호출 하나는 실패한다
  - 붙임 phase가 이 장면에서 볼 값: 첫 호출의 장면은 같이 막힌 수 1 · 같이 낸 수 2 · 다음 행동 「실패」다
- 지금의 장면을 만드는 함수가 한 메시지에 호출 하나만 낼 수 있으면, 이 장면을 낼 수 있게 그 함수를 고치거나 줄을 내는 함수(`toolUse` · `toolResult` · `denyLine` · `hookLine`)로 직접 짠다. 이미 있는 장면의 줄은 바꾸지 않는다
- 이 step은 세는 코드를 쓰지 않는다. `alongside`는 서버 phase의 장면 step이, `unreadableFiles`는 훅 기록 step과 경로 step이 채운다
- 끝 메시지에 새 장면의 세션 번호 · 훅 이름 · 부른 번호 셋을 적는다. 뒤의 step과 붙임 phase가 그 값으로 찾는다
- 예상 냄새: `duplicated_source_of_truth`: 같이 낸 호출의 수를 `together`에 섞어 한 칸으로 두지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `grep -c 'alongside' apps/playback/server/src/contract.ts` 출력이 `1`
- `grep -c 'unreadableFiles' apps/playback/server/src/contract.ts` 출력이 `1`
- `grep -cE '^(import|export (const|function|class|default|\*))' apps/playback/server/src/contract.ts` 출력이 `0`(타입만 있다)
- step 2의 AC 명령(만든 기록을 임시 폴더에 쓰는 한 줄)이 종료 0

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-spec/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 코드 · 주석 · 시험 자료 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL).
- 실제 기록(규칙 기록 · 훅 기록 · 세션 기록)을 레포에 넣지 않는다. 시험 자료에는 만든 값만 쓴다(R-13).
- 서버 로그(`console.*`)에 명령 원문 · 도구 결과 · 지시 글 · 답 글 · 자유 글(`note`)을 쓰지 않는다. 종류 이름과 수만 쓴다(R-8 · R-15).
- 도구의 자료 폴더 밖에는 어떤 파일도 쓰지 않는다. 기록 폴더와 레포는 읽기만 하고, 깃을 읽을 때 잠금을 잡지 않는다(R-1 · R-9).
