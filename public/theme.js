// Apply the preference before the first paint, including on authentication redirects.
function applyTheme(mode) {
  document.documentElement.dataset.theme = mode;
  document.querySelectorAll(".theme-switch").forEach((button) => {
    const label = "Switch to " + (mode === "dark" ? "light" : "dark") + " mode";
    button.title = label;
    button.setAttribute("aria-label", label);
  });
}
let initialTheme = "light";
try {
  if (localStorage.getItem("folio-theme") === "dark") initialTheme = "dark";
} catch {
  /* Storage can be blocked in private browsing. */
}
applyTheme(initialTheme);
document.addEventListener("DOMContentLoaded", () => {
  applyTheme(initialTheme);
  document.querySelectorAll(".theme-switch").forEach((button) => {
    button.onclick = () => {
      const next =
        document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem("folio-theme", next);
      } catch {
        /* Session only. */
      }
    };
  });
});
