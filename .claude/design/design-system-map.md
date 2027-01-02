# 디자인 시스템 지도

이 레포의 부품과 토큰이 어디에 있는지 적는다. 값은 여기에 적지 않는다.

## 지금

- 디자인 시스템: playback 앱 안에 있다. 개발 서버의 `/parts`에서 부품을 한곳에서 본다
- 스타일의 뜻과 원칙: `.claude/design/DESIGN.md`. 값의 정본이 어디인지도 그 글의 머리에 있다
- 캔버스 소스: 발행한 캔버스. 주소와 받는 법은 `.claude/design/brief.md` 「디자인 URL」. 아래 표의 보드 가운데 `Impl-rules-error` · `Impl-rules-loading` · `Impl-shell-keys` · `Impl-shell-ready`는 캔버스에 없다. `git show 0612e34:.claude/design/canvas/<보드>.dc.html`로 꺼낸다
- 부품의 바탕: shadcn/ui. 부품을 앱 안에 복사해 두고 고쳐 쓴다
- 스타일 방식: tailwind

## 자리

| 무엇 | 자리 | 상태 |
| --- | --- | --- |
| 색 · 글자 · 간격의 토큰 | `apps/playback/web/src/app/styles/index.css` | 있음 |
| 바탕 부품(단추 · 입력 · 창 · 표) | `apps/playback/web/src/shared/ui/` | 있음. 입력은 없다 |
| 화면 부품 | FSD 층(`widgets` · `features` · `entities`)의 `ui/` | 껍데기와 장면이 있음 |
| 옛 이름을 쓰는 코드(`StatusSymbol` · `NoValue` · `/parts`) | `shared/ui/status-mark/` · `shared/ui/no-value/` · `pages/parts/` | 스타일 정본에서 뺀 색 이름 `state-neutral` · `state-none`을 아직 쓴다. 옛 화면을 걷어 내는 PR에서 지운다 |
| 화면 부품의 공통 패키지 | 만들지 않는다. 둘째 도구가 생길 때 사용자가 정한다 | 해당 없음 |

## 부품 이름

코드 이름이 생기면 표에 적는다. 브리프의 「재사용 후보」는 표의 이름으로 부른다. 자리는 `apps/playback/web/src/` 아래다.

| 코드 이름 | 캔버스 보드 | 자리 |
| --- | --- | --- |
| `Button` | `Impl-rules-error` | `shared/ui/button/` |
| `IconButton` | `Impl-shell-ready` | `shared/ui/icon-button/` |
| `LinkButton` | `Impl-rules-ready` | `shared/ui/link-button/` |
| `Chip` | `Impl-rules-ready` | `shared/ui/chip/` |
| `Disclosure` | `Impl-shell-ready` | `shared/ui/disclosure/` |
| `Switch` | `Impl-shell-keys` | `shared/ui/switch/` |
| `Kbd` | `Impl-shell-keys` | `shared/ui/kbd/` |
| `StatusMark` · `StatusSymbol` | `Impl-rules-ready` | `shared/ui/status-mark/` |
| `NoValue` | `Impl-rules-ready` | `shared/ui/no-value/` |
| `Skeleton` | `Impl-rules-loading` | `shared/ui/skeleton/` |
| `NoticeBand` | `Impl-shell-ready` | `shared/ui/notice-band/` |
| `Message` | `Impl-rules-error` | `shared/ui/message/` |
| `StatLines` | `Impl-rules-detail` | `shared/ui/stat-lines/` |
| `TrendBars` | `Impl-rules-ready` | `shared/ui/trend-bars/` |
| `Table` · `SortHeader` · `TableRow` · `TableCell` · `RowButton` · `GroupRow` | `Impl-rules-ready` | `shared/ui/table/` |
| `Dialog` | `Impl-shell-keys` | `shared/ui/dialog/` |
| `CheckMenu` | `Impl-rules-ready` | `shared/ui/menu/` |
| `RadioMenu` | `Parts-light` · `Parts-dark` | `shared/ui/menu/` |
| `TextBlock` · `BlockFrame` | `Impl-rules-detail` | `shared/ui/text-block/` |
| `FoldedBlock` | `Impl-rules-detail` | `shared/ui/folded-block/` |
| `SceneItem` · `SessionHead` | `Impl-rules-detail` | `entities/rule/` |
| `AppShell`(옆 메뉴 · 화면 머리 · 상세 칸의 자리) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `widgets/app-shell/` |
| `ProjectPicker`(프로젝트를 추가하고 빼는 창) | `Pick2-window` · `Pick2-states` | `widgets/app-shell/ui/project-picker/` |
| `FirstPick`(추가한 프로젝트가 없을 때의 본문) | `Pick2-window` · `Pick2-states` | `widgets/app-shell/ui/first-pick/` |
| `NotAdded`(추가하지 않은 프로젝트를 열었을 때의 본문) | `Pick2-window` · `Pick2-states` | `widgets/app-shell/ui/not-added/` |
| `Tooltip` | `Parts-light` · `Parts-dark` | `shared/ui/tooltip/` |
| `AttachedTooltip`(이미 그린 것에 다는 풍선) · `BlockTooltips`(네모의 풍선) | `Parts-light` · `Parts-dark` | `shared/ui/attached-tooltip/` · `pages/timeline/ui/block-tooltips/` |
| `ActionBlock`(타임라인의 네모) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `pages/timeline/ui/action-block/` |
| `BlockMark` · `MarkLines`(막힘 표시와 이어짐) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `pages/timeline/ui/block-mark/` · `pages/timeline/ui/mark-lines/` |
| `CheckMark` · `CheckSign`(게이트의 표시와 그 그림) | 없음 | `pages/timeline/ui/check-mark/` · `pages/timeline/ui/check-sign/` |
| `StageLanes`(단계 칸과 바닥의 자리) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `pages/timeline/ui/stage-lanes/` |
| `WorkPicker` · `ZoomControl`(작업 고르기와 확대) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `pages/timeline/ui/work-picker/` · `pages/timeline/ui/zoom-control/` |
| `ActionDetail` · `BlockChain`(상세 칸과 막힘의 이어짐) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `pages/timeline/ui/action-detail/` · `pages/timeline/ui/block-chain/` |
| `ActionChecks`(상세 칸의 부른 게이트) | 없음 | `pages/timeline/ui/action-checks/` |
| `ActionWork` · `StageEvidence`(한 일과 단계의 근거) | `Line-screen` | `pages/timeline/ui/action-work/` · `pages/timeline/ui/stage-evidence/` |
| `FoldableText`(세 줄에서 접는 글) · `RetryNote`(못 받음과 다시 시도) | `Line-screen` | `pages/timeline/ui/foldable-text/` · `shared/ui/retry-note/` |
| `DayStrip`(날짜 띠) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `pages/timeline/ui/day-strip/` |
| `MiniMap`(작은 지도) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `pages/timeline/ui/mini-map/` |
| `MadeMark` · `MadeSign`(커밋 · PR 표시) | `Parts-light` · `Parts-dark` | `pages/timeline/ui/made-mark/` · `pages/timeline/ui/made-sign/` |
| `DeviceCounts`(위의 줄의 장치 표시와 수) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `pages/timeline/ui/device-counts/` |
| `BoardLegend` · `LegendEntry`(그림을 읽는 법) | `Parts-light` · `Parts-dark` | `pages/timeline/ui/board-legend/` · `pages/timeline/ui/legend-entry/` |
| `DaySeam`(이어짐 칸) | `Parts-light` · `Parts-dark` | `pages/timeline/ui/day-seam/` |
| `PeriodPicker`(화면 머리의 기간) | `Parts-light` · `Parts-dark` · `Parts-narrow` | `entities/day/ui/period-picker/` |
| `WorksFrame`([작업]의 본문 자리와 뼈대) | `Day-screen` | `pages/works/ui/works-frame/` |
| `PeriodChart` · `PeriodPlot`(막히거나 위반한 때 · 고른 막대의 기둥) | `Day-screen` | `pages/works/ui/period-chart/` · `entities/day/ui/period-plot/` |
| `DeviceCount` · `DeviceMark`(장치의 색과 수 한 줄 · 색 표식) | `Day-screen` | `entities/day/ui/device-count/` · `entities/day/ui/device-mark/` |
| `WorksTable`(하루의 `DayTable`과 여러 날의 `GroupTable`) | `Day-screen` | `pages/works/ui/works-table/` · `pages/works/ui/day-table/` · `pages/works/ui/group-table/` |
| `WorkRow` · `BaseRow`(작업의 줄 · 기준 브랜치의 줄) | `Day-screen` | `pages/works/ui/work-row/` · `pages/works/ui/day-table/` |
| `steady-scrollbar`(스크롤 막대) | `Parts-light` · `Parts-dark` | `app/styles/index.css`의 유틸리티 |
| `BarStack` · `RowPlot`(쌓은 막대와 바닥선 · 줄의 그림) | `Day-screen` | `entities/day/ui/bar-stack/` · `pages/works/ui/row-plot/` |
| `WorkDetail`([작업]의 상세) | `Day-screen` | `pages/works/ui/work-detail/` |
| `RunLine` · `JudgedLine`(막힌 줄 · 규칙 판정의 줄) | `Day-screen` | `pages/works/ui/work-detail/` · `pages/works/ui/judged-line/` |
| `RefetchNote`(받는 중 · 마지막으로 받은 때) | `Line-screen` · `Day-screen` | `widgets/app-shell/ui/refetch-note/` |
| `TotalsRow` · `TotalCell`(위 칸의 합계와 큰 수) | `Dashboard-pick-pr1` · `Dashboard-pick-pr1-720` | `pages/dashboard/ui/totals-row/` |
| `ShareBar`(비율 막대) | `Dashboard-pick-pr1` | `pages/dashboard/ui/share-bar/` |
| `ProjectCards` · `ProjectCard`(프로젝트 카드) | `Dashboard-pick-pr1` · `Dashboard-pick-pr1-720` | `pages/dashboard/ui/project-cards/` · `pages/dashboard/ui/project-card/` |
| `ProjectActivity` · `ActivityPlot`(활동의 칸과 이름표 · 합계 막대와 프로젝트마다의 선) | `Dashboard-pick-pr1` · `Dashboard-pick-pr1-720` | `pages/dashboard/ui/project-activity/` · `pages/dashboard/ui/activity-plot/` |
| `CardGraph`(카드의 작은 그래프) | `Dashboard-pick-pr1` · `Dashboard-pick-1d` · `Dashboard-pick-30d` · `Dashboard-pick-since` | `pages/dashboard/ui/card-graph/` |
| `DashboardFrame`(대시보드의 본문 자리와 뼈대) | `Dashboard-pick-loading` | `pages/dashboard/ui/dashboard-frame/` |
| `MissingTotal` · `UnreadMark`(수가 없는 까닭 · 못 읽음) | `Dashboard-pick-counting` · `Dashboard-pick-unread` | `pages/dashboard/ui/totals-row/` · `pages/dashboard/ui/unread-mark/` |
| `DashboardFailure` · `StaleBand`(못 받음 · 옛 값의 띠) | `Dashboard-pick-error` · `Dashboard-pick-stale` | `pages/dashboard/ui/dashboard-failure/` · `pages/dashboard/ui/dashboard-section/` |

### 새 부품

견본에 있고 코드에는 아직 없다. 보드는 `Parts-light`와 `Parts-dark`에 다 있고, 720 너비의 모습은 `Parts-narrow`에 있다. 코드가 생기면 코드 이름과 자리를 적어 위의 표로 옮긴다.

| 부품 | 코드 이름 | 캔버스 보드 | 상태 |
| --- | --- | --- | --- |
| 작은 탭 | | `Parts-light` · `Parts-dark` | 아직 없음 |
| 종류 고르기 | | `Parts-light` · `Parts-dark` | 아직 없음 |
| 시간 막대 | | `Parts-light` · `Parts-dark` · `Parts-narrow` | [작업]은 `PeriodPlot`과 `RowPlot`. 다른 화면의 것은 아직 없음 |
| 바닥선 아래 눈금 | | `Parts-light` · `Parts-dark` | 아직 없음 |
| 합친 막힘 | | `Parts-light` · `Parts-dark` | 아직 없음 |
| 비율(분수 · 막대 · 네모) | | `Parts-light` · `Parts-dark` | 대시보드는 `ShareBar`. 다른 화면의 것은 아직 없음 |
| 단계 띠 | | `Parts-light` · `Parts-dark` · `Parts-narrow` | 아직 없음 |
| 먼저 볼 것의 줄 | | `Parts-light` · `Parts-dark` · `Parts-narrow` | 아직 없음 |
| 횟수를 견주는 가로 막대 | | `Parts-light` · `Parts-dark` | 아직 없음 |
| 거미줄과 표 | | `Parts-light` · `Parts-dark` · `Parts-narrow` | 아직 없음 |

### 견본에 맞춰 고칠 부품

| 코드 이름 | 고칠 것 | 캔버스 보드 |
| --- | --- | --- |
| `Button` · `LinkButton` · `IconButton` | 테두리 `line-control`, 초점 `accent-ink` | `Parts-light` · `Parts-dark` |
| `Table` · `TableRow` · `GroupRow` | 줄 높이, 줄 안의 그래프의 바닥선(`base-row`), 여는 꺾쇠, 올린 줄의 밑줄, 초점과 고른 줄의 선 | `Parts-light` · `Parts-dark` |
| `Dialog` | 도움말과 「기록 폴더」의 머리 · 닫기 | `Parts-light` · `Parts-dark` |
