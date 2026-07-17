/**
 * Astrayx-inspired dark kit (facebook/astryx is not published on npm).
 * Tokens: OLED dark + green CTA from ui-ux-pro-max "Gram Control" system.
 * Stack: Tailwind v4 + Radix + Lucide.
 */

export const dash = {
  bg: "#020617",
  surface: "#0F172A",
  surface2: "#1E293B",
  border: "rgba(148, 163, 184, 0.16)",
  text: "#F8FAFC",
  textMuted: "#94A3B8",
  accent: "#22C55E",
  accentSoft: "rgba(34, 197, 94, 0.14)",
  accentBlue: "#38BDF8",
  success: "#22C55E",
  danger: "#F43F5E",
  warning: "#F59E0B",
  glow: "0 0 24px rgba(34, 197, 94, 0.18)",
  font: '"Fira Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  mono: '"Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
} as const;

export const dashboardTheme = dash;

export const dashboardBaseCss = `
@import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&family=Fira+Sans:wght@300;400;500;600;700&display=swap');

:root {
  --dash-bg: ${dash.bg};
  --dash-surface: ${dash.surface};
  --dash-surface-2: ${dash.surface2};
  --dash-border: ${dash.border};
  --dash-text: ${dash.text};
  --dash-text-muted: ${dash.textMuted};
  --dash-accent: ${dash.accent};
  --dash-accent-soft: ${dash.accentSoft};
  --dash-accent-blue: ${dash.accentBlue};
  --dash-success: ${dash.success};
  --dash-danger: ${dash.danger};
  --dash-warning: ${dash.warning};
  --dash-font: ${dash.font};
  --dash-mono: ${dash.mono};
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
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

button, [role="button"], .cursor-pointer { cursor: pointer; }

:focus-visible {
  outline: 2px solid var(--dash-accent);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;
