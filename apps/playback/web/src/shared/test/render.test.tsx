import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { describe, expect, test } from "vitest";
import { render } from "./render.tsx";

const ClientProbe = ({
  onClient,
}: {
  onClient: (client: QueryClient) => void;
}) => {
  const client = useQueryClient();

  useEffect(() => {
    onClient(client);
  }, [client, onClient]);

  return null;
};

const renderProbe = () => {
  const seen: QueryClient[] = [];
  render(<ClientProbe onClient={(client) => seen.push(client)} />);

  return seen[0];
};

describe("렌더 헬퍼", () => {
  describe("컴포넌트를 그리면", () => {
    test("그 컴포넌트가 QueryClient를 받는다", () => {
      expect(renderProbe()).toBeDefined();
    });

    test("QueryClient의 재시도가 꺼져 있다", () => {
      expect(renderProbe()?.getDefaultOptions().queries?.retry).toBe(false);
    });
  });

  describe("두 번 부르면", () => {
    test("부를 때마다 다른 QueryClient를 쓴다", () => {
      const first = renderProbe();
      const second = renderProbe();

      expect(first).toBeDefined();
      expect(second).not.toBe(first);
    });
  });
});
