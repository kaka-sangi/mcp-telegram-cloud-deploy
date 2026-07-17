/**
 * Astryx dark-mode wiring for the control plane dashboard.
 *
 * `@astryxdesign/core` ships its component CSS + design tokens as `astryx.css`.
 * Themes (gothic, chocolate, y2k, ...) are additive stylesheets scoped via
 * `@scope ([data-astryx-theme="gothic"]) to ([data-astryx-theme])` — activating
 * one is just setting `data-astryx-theme="gothic"` on an ancestor element and
 * importing its `theme.css`. `mountAstryxTheme()` does both, plus forces dark
 * color-scheme so native form controls (date pickers, scrollbars) match.
 */
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-gothic/theme.css";

export const ASTRYX_THEME = "gothic";

/** Idempotent — safe to call from every entry point (SSR shell + island). */
export function mountAstryxTheme(root: HTMLElement = document.documentElement): void {
  root.dataset.astryxTheme = ASTRYX_THEME;
  root.dataset.colorMode = "dark";
  root.style.colorScheme = "dark";
}

/** Server-rendered shell markup needs the attributes present before hydration
 * to avoid a flash of unstyled content — this string is injected into the
 * SSR `<html>`/root tag by `render()` in `pages/dashboard.tsx`. */
export const ASTRYX_ROOT_ATTRS = `data-astryx-theme="${ASTRYX_THEME}" data-color-mode="dark" style="color-scheme: dark"`;
