import { context, describe, expect, it } from "../fixtures";

/** `write-e2e-records.ts`가 쓰는 프로젝트다. 마지막 기록은 차례로 오늘, 어제, 30일 앞이다. */
const LATEST = "sample-shop";
const RECENT = "sample-notes";
const OLD = "sample-old";
const DASHBOARD = "대시보드";

describe("프로젝트를 골라 추가하고 빼는 흐름", () => {
  context("추가한 것이 없는 채로 켠 서버인 경우", () => {
    it("처음 화면에서 추가한 것 가운데 창에서 뺀 것은 새로 고쳐도 메뉴에 없고, 남은 것을 누르면 그 타임라인이 열린다", async ({
      projectPick,
    }) => {
      await projectPick.open();
      await projectPick.addRecent(2);
      await expect(projectPick.title(DASHBOARD)).toBeVisible();
      await expect(projectPick.menuLink(LATEST)).toHaveCount(1);
      await expect(projectPick.menuLink(RECENT)).toHaveCount(1);
      await expect(projectPick.menuLink(OLD)).toHaveCount(0);

      await projectPick.openPicker();
      await projectPick.showAdded();
      await projectPick.remove(RECENT);
      await expect(projectPick.undoOf(RECENT)).toBeVisible();
      await expect(projectPick.menuLink(RECENT)).toHaveCount(0);
      await projectPick.closePicker();
      await expect(projectPick.picker).toHaveCount(0);

      await projectPick.reload();
      await expect(projectPick.title(DASHBOARD)).toBeVisible();
      await expect(projectPick.menuLink(LATEST)).toHaveCount(1);
      await expect(projectPick.menuLink(RECENT)).toHaveCount(0);
      await projectPick.menuLink(LATEST).click();
      await expect(projectPick.title(LATEST)).toBeVisible();
      await expect(projectPick.timeline).toBeVisible();
    });
  });
});
