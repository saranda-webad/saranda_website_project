export const WINTER_STORAGE_KEY = "saranda-winter-effects";

// Winter runs November through the end of February (local time).
export function isWinterSeason(date = new Date()) {
  const month = date.getMonth();
  return month >= 10 || month <= 1;
}

// Development-only preview: add ?winter=1 or ?winter=0 to the URL.
export function getWinterOverride(search = "") {
  if (process.env.NODE_ENV === "production" || !search) return null;

  const value = new URLSearchParams(search).get("winter");
  if (value === "1" || value === "on") return true;
  if (value === "0" || value === "off") return false;
  return null;
}

export function readWinterPreference() {
  try {
    return window.localStorage.getItem(WINTER_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeWinterPreference(enabled) {
  try {
    window.localStorage.setItem(WINTER_STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Storage can be unavailable in private modes; the toggle still works for this visit.
  }
}
