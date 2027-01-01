import { QueryClientProvider } from "@tanstack/react-query";
import { render as renderWithoutProviders } from "@testing-library/react";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { createQueryClient } from "@/shared/api";

type Providers = ComponentType<{ children: ReactNode }>;

const createQueryProviders = (): Providers => {
  const client = createQueryClient();

  return ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

/** 앱 전체를 띄울 때는 앱의 공급자를 `wrapper`로 준다. 둘을 겹치면 쿼리 저장소가 둘이 된다. */
export const render = (
  ui: ReactElement,
  { wrapper = createQueryProviders() }: { wrapper?: Providers } = {},
) => renderWithoutProviders(ui, { wrapper });
