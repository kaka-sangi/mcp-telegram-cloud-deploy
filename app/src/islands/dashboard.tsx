import { createRoot } from "react-dom/client";
import { mountAstryxTheme } from "../astryx-theme";
import { dashboardBaseCss } from "../dashboard-theme";
import Dashboard from "../pages/dashboard";
import "../dashboard.css";

mountAstryxTheme();

// Inject base tokens once for the SPA shell host page.
if (!document.getElementById("dash-base-css")) {
  const style = document.createElement("style");
  style.id = "dash-base-css";
  style.textContent = dashboardBaseCss;
  document.head.appendChild(style);
}

const rootEl = document.getElementById("dashboard-root") ?? document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<Dashboard />);
}
