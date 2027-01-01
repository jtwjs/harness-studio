import { describe, expect, it } from "vitest";
import { stretchedFloor, stretchPicture } from "./stretched-picture.ts";
import { createViewport } from "./view-window.ts";
import { context } from "@/shared/test/bdd.ts";

const VIEW_X = 500;
const minutes = (count: number) => count * 60_000;
const span = (start: number, end: number) => ({
  startMs: minutes(start),
  endMs: minutes(end),
});
const viewportOf = (...spans: { startMs: number; endMs: number }[]) =>
  createViewport({
    spans,
    foldAfterMs: minutes(5),
    foldX: 40,
    viewX: VIEW_X,
  });

describe("늘린 그림", () => {
  context("틈이 없는 하루를 5분으로 보고 있는 경우", () => {
    const viewport = viewportOf(span(0, 600));
    const from = viewport.openAt(minutes(300), minutes(5));
    const pictureAt = (hold: { atMs: number; x: number }, factor: number) =>
      stretchPicture({
        viewport,
        viewX: VIEW_X,
        from,
        to: viewport.zoomAround(from, hold, factor),
        holdMs: hold.atMs,
      });

    it("옮기기만 하면 배수는 1이고 손이 옮긴 만큼 간다", () => {
      const picture = stretchPicture({
        viewport,
        viewX: VIEW_X,
        from,
        to: viewport.panBy(from, 30),
        holdMs: from.centerMs,
      });

      expect(picture.scaleX).toBeCloseTo(1);
      expect(picture.x).toBeCloseTo(30);
      expect(picture.coversFloor).toBe(true);
    });

    it("바닥의 가운데에서 오므리면 그려 둔 세 폭이 바닥보다 좁아지기 전까지 바닥을 덮는다", () => {
      const hold = { atMs: minutes(300), x: 0 };

      expect(pictureAt(hold, 0.5).scaleX).toBeCloseTo(0.5);
      expect(pictureAt(hold, 0.35).coversFloor).toBe(true);
      expect(pictureAt(hold, 0.3).coversFloor).toBe(false);
    });

    it("바닥의 끝에서 오므리면 먼 쪽 끝이 비기 전까지 바닥을 덮는다", () => {
      for (const side of [-1, 1]) {
        const hold = { atMs: minutes(300 + 2.5 * side), x: 250 * side };

        expect(pictureAt(hold, 0.55).coversFloor).toBe(true);
        expect(pictureAt(hold, 0.45).coversFloor).toBe(false);
      }
    });

    it("시각 줄의 칸을 그림과 같이 늘려, 붙든 때는 제자리에 두고 양 끝은 그림의 끝에 맞춘다", () => {
      const picture = pictureAt({ atMs: minutes(301), x: 100 }, 2);
      const { leftX, widthX } = stretchedFloor(VIEW_X, picture);
      const holdRatio = (VIEW_X / 2 + 100) / VIEW_X;

      expect(leftX + widthX * holdRatio).toBeCloseTo(350);
      expect(leftX).toBeCloseTo(-350);
      expect(leftX + widthX).toBeCloseTo(650);
    });
  });

  context("붙든 때의 옆에 접은 틈이 있는 경우", () => {
    it("붙든 때가 늘린 그림과 새로 그릴 그림에서 같은 자리에 있다", () => {
      const viewport = viewportOf(span(0, 2), span(8, 10), span(14, 15));
      const from = viewport.openAt(minutes(9), minutes(5));
      const xIn = (view: typeof from, ms: number) => {
        const { toX } = viewport.scaleOf(view);

        return toX(ms) - toX(view.centerMs);
      };

      for (const holdMs of [minutes(8.1), minutes(1.9), minutes(14.5)]) {
        const x = xIn(from, holdMs);
        const to = viewport.zoomAround(from, { atMs: holdMs, x }, 2);
        const picture = stretchPicture({
          viewport,
          viewX: VIEW_X,
          from,
          to,
          holdMs,
        });

        expect(picture.scaleX).toBeCloseTo(2);
        expect(picture.scaleX * x + picture.x).toBeCloseTo(xIn(to, holdMs));
      }
    });
  });
});
