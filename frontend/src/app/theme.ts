/** Single source of truth for the UI theme. Light is the default —
 *  dark only when the user explicitly chose it. */
export type UiTheme = "light" | "dark";

export function getTheme(): UiTheme {
  try {
    return localStorage.getItem("glybette-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function setTheme(theme: UiTheme) {
  try {
    localStorage.setItem("glybette-theme", theme);
  } catch {
    /* private mode */
  }
}
