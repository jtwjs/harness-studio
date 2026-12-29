import { QueryClientProvider } from "@tanstack/react-query";
import { render as renderWithoutProviders } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { createQueryClient } from "@/shared/api";

export const render = (ui: ReactElement) => {
  const client = createQueryClient({ retry: false });
  const Providers = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );

  return renderWithoutProviders(ui, { wrapper: Providers });
};
