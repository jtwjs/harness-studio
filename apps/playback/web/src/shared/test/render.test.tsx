import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { describe, expect, test } from "vitest";
import { render } from "./render.tsx";

const ClientProbe = ({
  onClient,
}: {
  onClient: (client: QueryClient) => void;
}) => {
  const client = useQueryClient();
  const reportClient = useEffectEvent(onClient);

  useEffect(() => {
    reportClient(client);
  }, [client]);

  return null;
};

const renderProbe = () => {
  const seen: QueryClient[] = [];
  render(<ClientProbe onClient={(client) => seen.push(client)} />);
  const [client] = seen;

  if (client === undefined) {
    throw new Error("탐침이 QueryClient를 받지 못했다");
  }

  return client;
};

describe("렌더 헬퍼", () => {
  describe("컴포넌트를 그리면", () => {
    test("그 컴포넌트가 QueryClient를 받는다", () => {
      expect(renderProbe()).toBeInstanceOf(QueryClient);
    });

    test("QueryClient의 재시도가 꺼져 있다", () => {
      expect(renderProbe().getDefaultOptions().queries?.retry).toBe(false);
    });
  });

  describe("두 번 부르면", () => {
    test("부를 때마다 다른 QueryClient를 쓴다", () => {
      expect(renderProbe()).not.toBe(renderProbe());
    });
  });
});
