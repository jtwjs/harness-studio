import { test } from "@playwright/test";

import { ProjectPickPage } from "../pom/project-pick.page";

export const it = test.extend<{ projectPick: ProjectPickPage }>({
  projectPick: async ({ page }, provide) => {
    await provide(new ProjectPickPage(page));
  },
});
export const describe = it.describe;
export const context = it.describe;

export { expect } from "@playwright/test";
