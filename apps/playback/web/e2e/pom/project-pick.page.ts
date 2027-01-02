import type { Locator, Page } from "@playwright/test";

const PICKER = "프로젝트 추가";

/** 처음 고르는 화면과 고르는 창, 그 결과가 보이는 메뉴와 본문이다. */
export class ProjectPickPage {
  readonly picker: Locator;
  readonly timeline: Locator;
  private readonly menu: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.picker = page.getByRole("dialog", { name: PICKER });
    // 받는 동안에도 같은 이름의 뼈대가 있다.
    this.timeline = page
      .getByRole("region", { name: "타임라인", exact: true })
      .and(page.locator(':not([aria-busy="true"])'));
    this.menu = page.getByRole("navigation", {
      name: "프로젝트",
      exact: true,
      // 창이 열리면 뒤의 메뉴는 접근성 트리에서 빠진다.
      includeHidden: true,
    });
  }

  open() {
    return this.page.goto("/");
  }

  reload() {
    return this.page.reload();
  }

  title(name: string) {
    return this.page.getByRole("heading", { level: 1, name, exact: true });
  }

  menuLink(project: string) {
    return this.menu.locator(`a[href^="/p/${project}"]`);
  }

  addRecent(count: number) {
    return this.page
      .getByRole("button", { name: `${count}개 모두 추가`, exact: true })
      .click();
  }

  async openPicker() {
    await this.page.getByRole("button", { name: PICKER, exact: true }).click();
  }

  async showAdded() {
    await this.picker.getByRole("radio", { name: /^추가함/ }).click();
  }

  async remove(project: string) {
    await this.picker
      .getByRole("button", { name: `${project} 빼기`, exact: true })
      .click();
  }

  undoOf(project: string) {
    return this.picker.getByRole("button", {
      name: `${project} 빼기 되돌리기`,
      exact: true,
    });
  }

  async closePicker() {
    await this.picker
      .getByRole("button", { name: `${PICKER} 닫기`, exact: true })
      .click();
  }
}
