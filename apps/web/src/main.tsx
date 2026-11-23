import "@/locales/i18n";
import { AntDesign } from "@/providers/ant-design";
import { queryClient } from "@/providers/query-client";
import { AppRoutes } from "@/routes/app-routes";
import { initializeTheme } from "@/utils/theme";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./index.css";

initializeTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AntDesign>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AntDesign>
    </QueryClientProvider>
  </StrictMode>,
);
