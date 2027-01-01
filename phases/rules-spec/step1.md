# Step 1: rule-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/contract.ts` · `apps/playback/web/src/shared/api/schemas.ts` · `apps/playback/server/src/rule-records.ts` · `apps/playback/server/src/model/rule-rows.ts` · `apps/playback/server/src/model/hook-rows.ts`

## 의도

- 맡은 수용 조건은 없다. 서버와 화면이 나란히 만들 수 있게 `GET /api/rules`와 `GET /api/rules/rule/:id`의 답의 꼴을 굳힌다

## 작업

계약에 아래를 더한다. 이름과 꼴을 바꾸지 않는다.

```ts
/** 위반이 있음 · 위반 없이 지킴이 있음 · 해당 없음이나 모름뿐임 · 판정이 없음이다. */
export type RuleGroup = "violated" | "kept" | "never-hit" | "not-judged";

// RuleRow
group: HookGroup | RuleGroup | null;
/** 훅이면 `part`는 이 훅에 또 막힌 작업, `whole`은 고른 기간에 이 훅이 돈 작업이다. 글 규칙이면 `part`는 위반한 작업, `whole`은 위반이나 지킴 판정이 있는 작업이다. */
drifted: Ratio | null;
/** 글 규칙만 채운다. 한 번 부른 판정마다 하나이고 이른 것부터다. `violatedAt`의 길이는 `judgments.violated`와 같다. */
violatedAt: string[];
/** 글 규칙만 채운다. 위반이 아닌 판정도 든다. */
judgedAt: string[];
/** 글 규칙만 값이 있다. 고른 기간 밖까지 읽은 기록 전체의 판정이다. */
judgedEver: Count | null;
/** 글 규칙만 채운다. 규칙이 있는 파일의 이름이고 겹치지 않는다. */
files: string[];

// RulesResponse
recordedFrom: PeriodResponse["recordedFrom"];
/** 프로젝트를 몰라 뺀 위반의 수다. 프로젝트를 골랐으면 0이다. */
noProjectViolations: number;

export type RuleVerdict = {
  at: string;
  result: keyof JudgmentCounts;
  project: string | null;
  work: Scene["work"];
  /** 어긴 자리다. 위반이 아니면 비어 있다. */
  places: string[];
};
/** 위반이 많은 것부터다. 규칙 파일에만 있고 판정이 없는 프로젝트도 든다. */
export type RuleProject = {
  project: string;
  judgments: Judgments;
  drifted: Ratio;
  file: string | null;
  text: string | null;
};
// RuleDetailResponse. 훅이면 둘 다 `null`이다
verdicts: RuleVerdict[] | null; // 새것부터
ruleProjects: RuleProject[] | null;
```

- `schemas.ts`의 검증 스키마를 같은 꼴로 맞춘다
- 서버는 새 칸을 빈 꼴로 채운다: 배열은 `[]`, `noProjectViolations`는 `0`, `recordedFrom.violations`와 `judgedEver`는 `null`, 글 규칙의 `group`은 지금처럼 `null`이다. 상세의 글 규칙은 `verdicts`와 `ruleProjects`가 `[]`다. 세는 일은 서버 phase가 한다
- 상세의 `byRepo`와 `violationRateByWork`를 계약 · 스키마 · 서버에서 지운다. `ruleProjects`와 `row.drifted`가 대신한다. `RepoCounts` 타입과 `countByRepo` · `countWorks`처럼 쓰는 곳이 없어진 것도 지운다
  - 정본이던 정의: 일 기준의 위반 비율 → `RuleRow.drifted`의 설명
  - 쓰이는 곳(2027-01-01에 `byRepo` · `violationRateByWork`로 `apps`를 찾음): 계약 · 스키마 · `rule-records.ts` · `rule-rows.ts`와 테스트 · 시험 자료 넷
- 검증 세션이 넘기기 전에 커밋하는 것: `rule-records.test.ts` · `rule-rows.test.ts` · `rule-queries.test.ts` · `shared/test/rule-samples.ts`의 꼴 맞추기
- 예상 냄새: `duplicated_source_of_truth`: 어긋난 작업의 수를 `row.drifted` 한 곳에만 둔다
- tdd가 아닌 까닭: 수용 조건을 맡지 않고 세는 동작을 더하지 않는다

## Acceptance Criteria

- `bun run typecheck` · `bunx eslint apps packages` · `bun run build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- `! grep -rnE 'byRepo|violationRateByWork' apps --include='*.ts' --include='*.tsx'` 통과

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-spec/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
