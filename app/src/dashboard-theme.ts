/**
 * Comprehensive dark design system for Gram Control dashboard.
 * Built on a deep navy palette with emerald accents for clarity + polish.
 * Every token is tuned for visible borders, clear separators, and visual hierarchy.
 */

export const dash = {
  // Background layers — subtle depth between surfaces
  bg: "#070B15", // Deepest background
  bgAlt: "#0B1020", // Sidebar / secondary background
  surface: "#111827", // Card / panel surface
  surfaceAlt: "#1A2332", // Elevated surface / hover
  surfaceRaised: "#1E293B", // Dropdown / dialog / popover

  // Borders — now VISIBLE (was 16% opacity, now 30-50%)
  border: "rgba(148, 163, 184, 0.28)",
  borderHover: "rgba(148, 163, 184, 0.45)",
  borderFocus: "rgba(56, 189, 248, 0.7)", // blue focus ring
  borderSubtle: "rgba(148, 163, 184, 0.12)",

  // Typography
  text: "#F1F5F9",
  textSecondary: "#CBD5E1",
  textMuted: "#64748B",
  textDim: "#475569",

  // Brand / accent
  accent: "#22C55E", // Emerald primary
  accentHover: "#16A34A",
  accentSoft: "rgba(34, 197, 94, 0.12)",
  accentGlow: "0 0 20px rgba(34, 197, 94, 0.15)",

  // Semantic
  blue: "#38BDF8",
  blueSoft: "rgba(56, 189, 248, 0.12)",
  success: "#22C55E",
  successSoft: "rgba(34, 197, 94, 0.12)",
  danger: "#F43F5E",
  dangerSoft: "rgba(244, 63, 94, 0.12)",
  warning: "#F59E0B",
  warningSoft: "rgba(245, 158, 11, 0.12)",
  info: "#38BDF8",

  // Shadows
  shadowSm: "0 1px 2px rgba(0,0,0,0.3)",
  shadowMd: "0 4px 12px rgba(0,0,0,0.35)",
  shadowLg: "0 8px 24px rgba(0,0,0,0.4)",

  // Typography families
  font: '"Inter", "Fira Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  mono: '"Fira Code", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',

  // Radius
  radiusSm: "6px",
  radiusMd: "8px",
  radiusLg: "12px",
  radiusXl: "16px",
} as const;

export const dashboardTheme = dash;

export const dashboardBaseCss = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Fira+Code:wght@400;500;600;700&display=swap');

:root {
  --dash-bg: ${dash.bg};
  --dash-bg-alt: ${dash.bgAlt};
  --dash-surface: ${dash.surface};
  --dash-surface-alt: ${dash.surfaceAlt};
  --dash-surface-raised: ${dash.surfaceRaised};
  --dash-border: ${dash.border};
  --dash-border-hover: ${dash.borderHover};
  --dash-border-focus: ${dash.borderFocus};
  --dash-border-subtle: ${dash.borderSubtle};
  --dash-text: ${dash.text};
  --dash-text-secondary: ${dash.textSecondary};
  --dash-text-muted: ${dash.textMuted};
  --dash-text-dim: ${dash.textDim};
  --dash-accent: ${dash.accent};
  --dash-accent-hover: ${dash.accentHover};
  --dash-accent-soft: ${dash.accentSoft};
  --dash-accent-glow: ${dash.accentGlow};
  --dash-blue: ${dash.blue};
  --dash-blue-soft: ${dash.blueSoft};
  --dash-success: ${dash.success};
  --dash-success-soft: ${dash.successSoft};
  --dash-danger: ${dash.danger};
  --dash-danger-soft: ${dash.dangerSoft};
  --dash-warning: ${dash.warning};
  --dash-warning-soft: ${dash.warningSoft};
  --dash-shadow-sm: ${dash.shadowSm};
  --dash-shadow-md: ${dash.shadowMd};
  --dash-shadow-lg: ${dash.shadowLg};
  --dash-font: ${dash.font};
  --dash-mono: ${dash.mono};
  --dash-radius-sm: ${dash.radiusSm};
  --dash-radius-md: ${dash.radiusMd};
  --dash-radius-lg: ${dash.radiusLg};
  --dash-radius-xl: ${dash.radiusXl};
  color-scheme: dark;
}

*, *::before, *::after { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: var(--dash-bg);
  color: var(--dash-text);
}

body {
  font-family: var(--dash-font);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

button, [role="button"], .cursor-pointer { cursor: pointer; }

/* Visible focus ring for keyboard nav */
:focus-visible {
  outline: 2px solid var(--dash-border-focus);
  outline-offset: 2px;
}

/* Scrollbar styling */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.2); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.35); }

/* Selection */
::selection { background: var(--dash-accent-soft); color: var(--dash-accent); }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;
