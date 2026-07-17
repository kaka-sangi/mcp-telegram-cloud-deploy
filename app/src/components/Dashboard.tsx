import React from "react";
import DashboardPage from "../pages/dashboard";

/** Compat re-export — prefer pages/dashboard for the control plane SPA. */
export function Dashboard() {
  return <DashboardPage />;
}

export { AuditView } from "./dashboard/AuditView";
export default Dashboard;
