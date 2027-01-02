---
paths: ["apps/playback/web/src/**/*.test.ts", "apps/playback/web/src/**/*.test.tsx", "apps/playback/web/src/**/*.stories.tsx", "apps/playback/web/e2e/**"]
checked: 2026-12-31
---

# FE 테스트: 자리마다 도구 하나

무엇을 테스트하고 무엇을 안 하는지는 공통 `testing.md` §0이 정본이다. 여기는 어느 자리를 어느 도구로 볼지만 정한다. ⏬ 렌더 헬퍼 · MSW · 스토리를 걸거나, 경계를 고르는 질문을 화면 장면으로 바꿔 물을 때 `.claude/references/testing-fe-setup.md`를 연다.

- **[test-one-tool-per-place]** 자리마다 아래 표의 도구 하나로 테스트한다. 한 로직을 두 도구로 보면 고칠 때 둘 다 깨진다

| 자리 | 도구 | 무엇을 | 파일 |
|---|---|---|---|
| `entities`의 `model/` 계산 · `lib/` 함수(`shared` · 슬라이스) | Vitest 단위, 목 0개 | 규칙 · 파생 계산 · 범용 함수. 쓸지는 `testing.md` §0 | 대상 옆 `*.test.ts` |
| Storybook을 쓰는 레포에서, 재사용 컴포넌트(`shared/ui` · `src/entities/<이름>/ui` · 디자인 시스템 패키지) 가운데 `story-two-states`에 걸리는 것 | Storybook 스토리. play는 상호작용에만 | 상태별 모양(빈 · 로딩 · 에러). 긴 텍스트는 그 스토리 안에서 같이 본다. 부품별 Vitest는 쓰지 않는다 | 컴포넌트 폴더 안 `*.stories.tsx` |
| `features` · `widgets` 흐름 | Vitest + Testing Library + MSW, 통합 | 완료 기준에 든 흐름. 예: 목록 · 필터 · 빈 화면 · 에러 · 재시도 · 콜백으로 올리는 이동 | 대상 옆 `*.test.tsx` |
| `pages` 핵심 여정 | Playwright E2E(POM), 적게. 방식은 `e2e.md` | 회귀 비용이 큰 흐름만 | `e2e/specs/*.spec.ts` |

짝 테스트 검사(`tdd-guard`)가 막는 자리는 `entities`의 `model/`(React 훅 제외)과 `shared/lib`다. 훅 파일(`use-*.ts`)과 `features` · `widgets`의 `model/` 계산은 그 슬라이스의 통합 테스트가 맡는다. 분기 없는 `shared` 래퍼는 이 검사가 못 걸러서 리뷰가 거른다. Next의 async 서버 컴포넌트는 `nextjs.md`의 `next-no-async-render-test`를 따른다.

## 통합

- **[test-render-helper]** 렌더는 `shared/test`의 `render.tsx` 헬퍼 하나로 한다. 테스트마다 프로바이더를 새로 조립하지 않는다. 조립하면 테스트끼리 다른 환경에서 돈다
- **[test-fresh-client]** 헬퍼는 부를 때마다 새 QueryClient를 만들고 재시도를 끈다. 같이 쓰면 앞 테스트의 캐시가 남는다
- **[test-reset-store]** zustand 전역 스토어는 테스트마다 처음 상태로 되돌린다. 안 그러면 테스트 순서에 따라 결과가 달라진다
- **[test-query-by-role]** 쿼리는 `getByRole` → `getByLabelText` 순으로 한다. 역할이나 라벨로 찾을 수 없는 글(안내 문구 · 시각 · 수)은 `getByText`로 찾는다. 누르거나 입력할 것은 `getByText`로 찾지 않는다. 클릭 · 입력 · 호버 · 키보드 같은 이벤트는 `@testing-library/user-event`의 `userEvent`로 낸다. `fireEvent`는 `userEvent`에 없는 것(휠 등)에만 쓴다. `fireEvent`는 이벤트 하나만 보내서, 실제 사용자가 누를 때와 다르게 돈다. 클래스명을 단언하면 스타일만 바꿔도 깨진다

## MSW

- **[msw-one-handler-place]** HTTP는 MSW로 고정한다. 핸들러는 컴포넌트 폴더가 아니라 흉내 내는 요청 함수 옆에 둔다: 읽기는 `entities/<도메인>/api/<도메인>.msw.ts`, 쓰기는 `features/<행동>/api/<행동>.msw.ts`. 테스트와 스토리가 같은 함수를 쓴다
- **[msw-function-per-case]** 상황마다 함수 하나로 내보낸다(`articleHandlers.list(rows)`). 핸들러 자체는 테스트하지 않는다
- **[msw-no-global-default]** 전역 기본 핸들러를 두지 않고 `server.use(…)`로 그 테스트의 상황만 넣는다. 예외는 하나다: 앱 전체를 띄우는 테스트가 같이 쓰는 응답은 `app/test/open-app.tsx`의 `prepareApp`에 두고, 다른 상황은 그 테스트에서 덮는다. 테스트마다 `server.resetHandlers()`로 되돌린다. 핸들러 없는 요청은 실패로 둔다. 진짜 네트워크로 새지 않는다

## 스토리

- **[story-two-states]** 스토리는 상태가 둘 이상인 재사용 컴포넌트에만 쓴다. 상태는 화면에 다르게 보이는 경우(빈 · 로딩 · 에러 · 선택됨 · 꺼짐)다. 크기 · 색 변형과 글 길이는 세지 않는다. 상태가 하나면 스토리도 부품 테스트도 쓰지 않고 쓰는 화면의 통합 테스트가 맡는다
- **[story-fixed-data]** 스토리 데이터는 고정값이다. 렌더 중 시각이 들어가면 화면이 매번 달라진다

## 이 레포 현황

| 자리 | 이 레포 지금 | 새 코드는 |
|---|---|---|
| 재사용 컴포넌트의 상태별 모양 | Storybook 없음. 부품 페이지 `apps/playback/web/src/pages/parts`가 대신한다 | 부품 페이지에 상태를 더한다. Storybook을 들이지 않는다 |
| 화면의 흐름(pages 핵심 여정) | 파일에 쓰는 흐름은 E2E가 `apps/playback/web/e2e/specs`에서 본다. 나머지는 앱 전체를 띄우는 통합 테스트가 본다. 화면마다 파일이 다르다: `apps/playback/web/src/app/app.<화면>.test.tsx`. 어느 화면에나 걸리는 것은 `app.test.tsx`에 있다 | 그 화면의 파일에 더한다. 한 화면의 파일이 길면 `app.<화면>-<부분>.test.tsx`로 나눈다. E2E를 더할지는 `frontend.md` 「테스트와 확인」의 결정을 따른다 |
| pages의 `model/` 계산 | 단위 테스트가 대상 옆에 있다(`timeline` · `works`) | 화면 하나만 쓰는 계산도 대상 옆 `*.test.ts`로 본다. 훅은 통합 테스트가 맡는다 |
