import { describe, expect, it } from "vitest";
import { createViewport } from "./view-window.ts";
import { context } from "@/shared/test/bdd.ts";

const minutes = (count: number) => count * 60_000;
const span = (start: number, end: number) => ({
  startMs: minutes(start),
  endMs: minutes(end),
});
const viewportOf = (spans: { startMs: number; endMs: number }[], viewX = 500) =>
  createViewport({ spans, foldAfterMs: minutes(5), foldX: 40, viewX });

describe("타임라인의 보이는 창", () => {
  const viewport = viewportOf([span(0, 2), span(8, 10), span(14, 15)]);
  const opened = viewport.openAt(minutes(9), minutes(5));
  const minutesOf = (view: typeof opened) =>
    Math.round((viewport.lengthMs(view) / 60_000) * 100) / 100;

  context("5분을 보고 있는 경우", () => {
    it("5분이 폭을 채운다", () => {
      expect(opened).toEqual({ centerMs: minutes(9), minuteX: 100 });
      expect(minutesOf(opened)).toBe(5);
    });

    it("넓히면 정한 길이를 하나씩 지나 1분에서 멈추고 가운데의 때를 지킨다", () => {
      const two = viewport.zoomIn(opened);
      const one = viewport.zoomIn(two);

      expect([two, one, viewport.zoomIn(one)].map(minutesOf)).toEqual([
        2, 1, 1,
      ]);
      expect(one.centerMs).toBe(minutes(9));
    });

    it("좁히면 하루 전체에서 멈추고 가운데의 때를 지킨다", () => {
      const day = viewport.zoomOut(opened);

      expect(day.minuteX).toBeCloseTo(viewport.fitDay().minuteX);
      expect(viewport.zoomOut(day).minuteX).toBeCloseTo(day.minuteX);
      expect(day.centerMs).toBe(minutes(9));
    });
  });

  context("정한 길이가 아닌 길이를 보고 있는 경우", () => {
    it("바로 옆의 정한 길이로 간다", () => {
      const three = viewport.openAt(minutes(9), minutes(3));

      expect(minutesOf(viewport.zoomIn(three))).toBe(2);
      expect(minutesOf(viewport.zoomOut(three))).toBe(5);
    });
  });

  context("한 화면에 맞추는 경우", () => {
    it("접은 틈까지 하루가 폭에 꼭 들고 한가운데를 본다", () => {
      const day = viewport.fitDay();
      const scale = viewport.scaleOf(day);

      expect(scale.widthX).toBeCloseTo(500);
      expect(scale.toX(day.centerMs)).toBeCloseTo(250);
    });

    it("접은 틈이 많은 하루도 폭에 든다", () => {
      const spans = Array.from({ length: 20 }, (_, index) =>
        span(index * 10, index * 10 + 1),
      );
      const many = viewportOf(spans, 100);

      expect(many.scaleOf(many.fitDay()).widthX).toBeCloseTo(100);
    });
  });

  context("작업 하나의 때에 맞추는 경우", () => {
    it("그 때의 처음과 끝이 폭의 양 끝에 온다", () => {
      for (const range of [span(8, 15), span(0, 10)]) {
        const view = viewport.fitRange(range);
        const scale = viewport.scaleOf(view);
        const centerX = scale.toX(view.centerMs);

        expect(scale.toX(range.startMs)).toBeCloseTo(centerX - 250);
        expect(scale.toX(range.endMs)).toBeCloseTo(centerX + 250);
      }
    });

    it("1분보다 짧으면 1분을 보인다", () => {
      const view = viewport.fitRange({
        startMs: minutes(9),
        endMs: minutes(9) + 2000,
      });

      expect(minutesOf(view)).toBe(1);
      expect(view.centerMs).toBeCloseTo(minutes(9) + 1000);
    });
  });

  context("바닥을 끄는 경우", () => {
    it("오른쪽으로 끌면 그만큼 앞의 때를 보고, 접은 틈은 접은 폭으로 지난다", () => {
      expect(viewport.panBy(opened, 100).centerMs).toBeCloseTo(minutes(8));
      expect(viewport.panBy(opened, 140).centerMs).toBeCloseTo(minutes(2));
      expect(viewport.panBy(opened, -100).centerMs).toBeCloseTo(minutes(10));
    });

    it("하루의 처음과 끝에서 멈춘다", () => {
      expect(viewport.panBy(opened, 9999).centerMs).toBeCloseTo(0);
      expect(viewport.panBy(opened, -9999).centerMs).toBeCloseTo(minutes(15));
    });
  });

  context("한 때를 붙들고 확대하는 경우", () => {
    const xOf = (view: typeof opened, ms: number) => {
      const { toX } = viewport.scaleOf(view);

      return toX(ms) - toX(view.centerMs);
    };

    it("보이는 길이를 배수로 나누고, 접은 틈 너머의 때도 붙든 자리에 둔다", () => {
      for (const atMs of [minutes(8.5), minutes(1)]) {
        const x = xOf(opened, atMs);
        const view = viewport.zoomAround(opened, { atMs, x }, 2);

        expect(minutesOf(view)).toBe(2.5);
        expect(xOf(view, atMs)).toBeCloseTo(x);
      }
    });

    it("1분과 하루 전체에서 멈추고, 하루보다 길게 보던 길이는 늘리지 않는다", () => {
      const hold = { atMs: minutes(9), x: 0 };
      const day = viewport.fitDay();
      const wider = { ...day, minuteX: day.minuteX / 2 };

      expect(minutesOf(viewport.zoomAround(opened, hold, 100))).toBe(1);
      expect(viewport.zoomAround(opened, hold, 0.01).minuteX).toBeCloseTo(
        day.minuteX,
      );
      expect(viewport.zoomAround(wider, hold, 0.5).minuteX).toBeCloseTo(
        wider.minuteX,
      );
    });

    it("가운데의 때는 하루의 처음과 끝을 넘지 않는다", () => {
      const last = viewport.openAt(minutes(15), minutes(5));
      const first = viewport.openAt(0, minutes(5));

      expect(
        viewport.zoomAround(last, { atMs: minutes(17), x: 200 }, 2).centerMs,
      ).toBe(minutes(15));
      expect(
        viewport.zoomAround(first, { atMs: minutes(-2), x: -200 }, 2).centerMs,
      ).toBe(0);
    });
  });

  context("주소의 값이 하루를 벗어난 경우", () => {
    it("하루 안의 가까운 때와 볼 수 있는 길이로 연다", () => {
      const view = viewport.openAt(minutes(99), minutes(999));

      expect(view.centerMs).toBe(minutes(15));
      expect(view.minuteX).toBeCloseTo(viewport.fitDay().minuteX);
      expect(minutesOf(viewport.openAt(minutes(9), 1))).toBe(1);
    });
  });
});
