import { describe, expect, it } from "vitest";
import { layMapRow, layMapWindow } from "./map-layout.ts";
import { createViewport } from "./view-window.ts";
import { context } from "@/shared/test/bdd.ts";

const span = (startX: number, endX: number, isDim = false) => ({
  startX,
  endX,
  isDim,
});

describe("작은 지도에서 한 단계의 줄", () => {
  it("같은 칸이나 바로 옆 칸에 걸친 네모는 잇고, 빈 칸을 둔 네모는 가른다", () => {
    expect(layMapRow([span(0.2, 1.1), span(2.4, 3), span(4, 6)], 100)).toEqual([
      { x: 0, widthX: 3, isDim: false },
      { x: 4, widthX: 2, isDim: false },
    ]);
  });

  context("고른 작업이 흐린 작업의 가운데에 겹친 경우", () => {
    it("겹친 칸은 고른 작업의 것이다", () => {
      expect(layMapRow([span(4, 6), span(0, 10, true)], 100)).toEqual([
        { x: 0, widthX: 4, isDim: true },
        { x: 4, widthX: 2, isDim: false },
        { x: 6, widthX: 4, isDim: true },
      ]);
    });
  });

  context("폭이 없는 네모가 지도의 오른쪽 끝에 있는 경우", () => {
    it("마지막 칸 하나에 그린다", () => {
      expect(layMapRow([span(100, 100)], 100)).toEqual([
        { x: 99, widthX: 1, isDim: false },
      ]);
    });
  });

  context("행동이 5,000개인 경우", () => {
    it("칠한 칸의 수만큼만 낸다", () => {
      const everyOtherCell = Array.from({ length: 5000 }, (_, index) => {
        const startX = (index * 2) % 560;

        return span(startX, startX + 0.3, index % 3 > 0);
      });

      expect(layMapRow(everyOtherCell, 560)).toHaveLength(280);
    });
  });
});

describe("작은 지도의 창", () => {
  const MAP_X = 600;
  const VIEW_X = 1000;
  const minutes = (count: number) => count * 60_000;
  const viewportOf = (viewX: number) =>
    createViewport({
      spans: Array.from({ length: 300 }, (_, minute) => ({
        startMs: minutes(minute),
        endMs: minutes(minute + 1),
      })),
      foldAfterMs: minutes(5),
      foldX: 4,
      viewX,
    });
  const map = viewportOf(MAP_X);
  const floor = viewportOf(VIEW_X);
  const windowOf = (view: ReturnType<typeof floor.fitDay>) =>
    layMapWindow({
      map: map.scaleOf(map.fitDay()),
      floor: floor.scaleOf(view),
      centerMs: view.centerMs,
      viewX: VIEW_X,
      mapX: MAP_X,
    });

  context("하루의 가운데를 한 시간 보는 경우", () => {
    it("그 한 시간의 자리를 덮는다", () => {
      const { x, widthX } = windowOf(floor.openAt(minutes(150), minutes(60)));

      expect(x).toBeCloseTo(240);
      expect(widthX).toBeCloseTo(120);
    });
  });

  context("하루가 한 화면에 다 드는 경우", () => {
    it("지도 전체를 덮는다", () => {
      const { x, widthX } = windowOf(floor.fitDay());

      expect(x).toBeCloseTo(0);
      expect(widthX).toBeCloseTo(MAP_X);
    });
  });

  context("하루의 처음과 끝에서 1분만 보는 경우", () => {
    it("8px을 지키고 지도 밖으로 나가지 않는다", () => {
      const first = windowOf(floor.openAt(0, minutes(1)));
      const last = windowOf(floor.openAt(minutes(300), minutes(1)));

      expect(first.x).toBeCloseTo(0);
      expect(first.widthX).toBeCloseTo(8);
      expect(last.x + last.widthX).toBeCloseTo(MAP_X);
      expect(last.widthX).toBeCloseTo(8);
    });
  });
});
