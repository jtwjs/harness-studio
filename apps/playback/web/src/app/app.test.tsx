import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { render } from "@/shared/test/render.tsx";
import { App } from "./app.tsx";

test("앱 이름을 제목으로 보여 준다", () => {
  render(<App />);

  expect(screen.getByRole("heading", { name: "playback" })).toBeDefined();
});
