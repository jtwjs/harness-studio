import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";
import { AppProviders } from "./providers/app-providers.tsx";
import "./styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html에 #root가 없다");

createRoot(root).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
);
