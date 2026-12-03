export const SIDEBAR_MIN_WIDTH = 200;
export const SIDEBAR_MAX_WIDTH = 400;
export const SIDEBAR_DEFAULT_WIDTH = 256;
export const SIDEBAR_WIDTH_KEY = "skillai-sidebar-width";

/** Clamp a sidebar width; anything non-numeric falls back to the default. */
export function clampSidebarWidth(value) {
  const width = Number(value);
  if (!Number.isFinite(width) || width <= 0) return SIDEBAR_DEFAULT_WIDTH;
  return Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width)));
}

/**
 * Finds the [groupLabel, pageLabel] for a pathname in sidebar groups ({ label, items: [{ label, to }] }).
 * `extra` maps exact paths to a [group, page] pair and wins over group matches; otherwise the
 * longest matching item path (exact or as a parent segment) wins.
 */
export function findNavContext(groups, pathname, extra = {}, fallback = ["", "Albero Recruitment AI"]) {
  const path = String(pathname || "/").replace(/\/+$/, "") || "/";
  if (extra[path]) return extra[path];
  let best = null;
  for (const group of groups) {
    for (const item of group.items) {
      const matches = path === item.to || (item.to !== "/" && path.startsWith(`${item.to}/`));
      if (matches && (!best || item.to.length > best.length)) best = { group: group.label, page: item.label, length: item.to.length };
    }
  }
  return best ? [best.group, best.page] : fallback;
}
