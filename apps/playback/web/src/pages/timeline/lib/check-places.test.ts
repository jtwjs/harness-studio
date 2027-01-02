import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import { settlePasses, settleStops, shareHits } from "./check-places.ts";

type Area = { x: number; endX: number; y: number; endY: number };

const SIZE = 13;
const COUNT_X = 16;
const HOME_Y = 100;

const spot = (id: string, x: number, lane = "one", homeY = HOME_Y) => ({
  id,
  kind: lane,
  lane,
  x,
  homeY,
});
/** 그려진 표시와 그 옆의 수가 차지하는 자리다. */
const areaAt = (x: number, y: number, count = 1): Area => ({
  x: x - SIZE / 2,
  endX: x + SIZE / 2 + (count > 1 ? COUNT_X : 0),
  y: y - SIZE / 2,
  endY: y + SIZE / 2,
});
const areaOf = ({ x, y, marks }: { x: number; y: number; marks: unknown[] }) =>
  areaAt(x, y, marks.length);
const isOver = (one: Area, other: Area) =>
  one.x < other.endX &&
  other.x < one.endX &&
  one.y < other.endY &&
  other.y < one.endY;
const countOverlaps = (areas: Area[], others: Area[] = []) =>
  areas.flatMap((one, index) =>
    [...areas.slice(index + 1), ...others].filter((other) =>
      isOver(one, other),
    ),
  ).length;
const idsOf = (groups: { marks: { id: string }[] }[]) =>
  groups.map(({ marks }) => marks.map(({ id }) => id));

/** 세 칸에 섞여 몰린 표시다. 하루를 짧게 볼수록 `zoom`이 크다. */
const crowd = (count: number, zoom: number) =>
  Array.from({ length: count }, (_, index) => {
    const row = index % 3;

    return spot(
      `${index}`,
      (index * 37 + (index % 5) * 11) * zoom,
      `lane-${row}`,
      HOME_Y + row * 28,
    );
  }).toSorted((one, other) => one.x - other.x);
const ZOOMS = [0.01, 0.05, 0.2, 0.5, 1, 4];

describe("막힘의 자리", () => {
  context("둘레에 다른 표시가 없는 경우", () => {
    it("제자리에 둔다", () => {
      expect(settleStops([spot("a", 50)], [])).toEqual([
        { x: 50, y: HOME_Y, marks: [spot("a", 50)] },
      ]);
    });
  });

  context("같은 칸의 막힘이 가까운 경우", () => {
    it("첫 자리에 묶고, 떨어졌거나 다른 칸의 것은 묶지 않는다", () => {
      const groups = settleStops(
        [
          spot("a", 50),
          spot("b", 60),
          spot("c", 60, "two", HOME_Y + 200),
          spot("d", 200),
        ],
        [],
      );

      expect(idsOf(groups)).toEqual([["a", "b"], ["c"], ["d"]]);
      expect(groups[0]).toMatchObject({ x: 50, y: HOME_Y });
    });
  });

  context("제자리에 다른 표시가 있는 경우", () => {
    it("가로는 그대로 두고 아래로 내린다", () => {
      const taken = [areaAt(50, HOME_Y)];
      const groups = settleStops([spot("a", 50)], taken);

      expect(groups[0]?.x).toBe(50);
      expect(groups[0]?.y).toBeGreaterThan(HOME_Y);
      expect(countOverlaps(groups.map(areaOf), taken)).toBe(0);
    });
  });

  context("제자리와 그 아래가 다 찬 경우", () => {
    it("위로 올린다", () => {
      const taken = [areaAt(50, HOME_Y), areaAt(50, HOME_Y + 15)];
      const groups = settleStops([spot("a", 50)], taken);

      expect(groups[0]?.x).toBe(50);
      expect(groups[0]?.y).toBeLessThan(HOME_Y);
      expect(countOverlaps(groups.map(areaOf), taken)).toBe(0);
    });
  });

  it.each(ZOOMS)(
    "확대 %s에서 몰린 막힘을 하나도 빠뜨리지 않고 서로 겹치지 않게 둔다",
    (zoom) => {
      const taken = crowd(12, zoom).map(({ x, homeY }) => areaAt(x, homeY));
      const stops = crowd(40, zoom);
      const groups = settleStops(stops, taken);

      expect(idsOf(groups).flat().toSorted()).toEqual(
        stops.map(({ id }) => id).toSorted(),
      );
      expect(countOverlaps(groups.map(areaOf), taken)).toBe(0);
    },
  );
});

describe("통과의 자리", () => {
  context("막힘에서 떨어진 경우", () => {
    it("제자리에 둔다", () => {
      expect(settlePasses([spot("a", 50)], [areaAt(200, HOME_Y)])).toEqual([
        { x: 50, y: HOME_Y, marks: [spot("a", 50)] },
      ]);
    });
  });

  context("막힘에 바짝 붙은 경우", () => {
    it("그리지 않는다", () => {
      expect(settlePasses([spot("a", 52)], [areaAt(50, HOME_Y)])).toEqual([]);
    });
  });

  context("가까운 통과 가운데 앞의 것만 막힘에 걸리는 경우", () => {
    it("처음 빈 때에 묶음으로 둔다", () => {
      const groups = settlePasses(
        [spot("a", 52), spot("b", 75), spot("c", 80)],
        [areaAt(50, HOME_Y)],
      );

      expect(idsOf(groups)).toEqual([["a", "b", "c"]]);
      expect(groups[0]).toMatchObject({ x: 75, y: HOME_Y });
    });
  });

  it.each(ZOOMS)(
    "확대 %s에서 막힘과도, 같은 칸의 앞 통과와도 겹치지 않는다",
    (zoom) => {
      const stops = crowd(12, zoom).map(({ x, homeY }) => areaAt(x, homeY));
      const groups = settlePasses(crowd(60, zoom), stops);

      expect(countOverlaps(groups.map(areaOf), stops)).toBe(0);
      for (const lane of ["lane-0", "lane-1", "lane-2"]) {
        const inLane = groups.filter(({ marks }) => marks[0]?.lane === lane);
        expect(countOverlaps(inLane.map(areaOf))).toBe(0);
      }
    },
  );
});

describe("누르는 칸", () => {
  const widthOf = ({ x, endX }: Area) => endX - x;
  const heightOf = ({ y, endY }: Area) => endY - y;
  const holds = (area: Area | undefined, { x, y }: { x: number; y: number }) =>
    area !== undefined &&
    area.x < x &&
    x < area.endX &&
    area.y < y &&
    y < area.endY;

  context("이웃이 없는 경우", () => {
    it("표시를 가운데에 둔 24px 네모다", () => {
      const [area] = shareHits([{ x: 50, y: 100 }], [{ x: 200, y: 100 }]);

      expect(area).toEqual({ x: 38, endX: 62, y: 88, endY: 112 });
    });
  });

  context("훅 막힘의 바로 아래로 내려간 경우", () => {
    it("둘의 가운데까지만 받고 가로는 그대로다", () => {
      const hook = { x: 50, y: 100 };
      const check = { x: 52, y: 115 };
      const [area] = shareHits([check], [hook]);

      expect(holds(area, check)).toBe(true);
      expect(area?.y).toBe(107.5);
      expect(area && widthOf(area)).toBe(24);
    });
  });

  context("옆의 표시와 가로로 가까운 경우", () => {
    it("가로만 줄여 서로 겹치지 않는다", () => {
      const checks = [
        { x: 50, y: 100 },
        { x: 64, y: 102 },
      ];
      const areas = shareHits(checks, []);

      expect(checks.map((check, at) => holds(areas[at], check))).toEqual([
        true,
        true,
      ]);
      expect(areas.map(heightOf)).toEqual([24, 24]);
      expect(countOverlaps(areas)).toBe(0);
    });
  });
});
