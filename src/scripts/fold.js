// The column on the left can be folded away on a wide screen, and brought back with the same button.
// The choice is kept in this browser. The [ key does the same, when you are not typing.
const root = document.documentElement;
const btn = document.getElementById("z-fold");

function set(off, keep) {
  root.classList.toggle("side-off", off);
  if (btn) {
    btn.setAttribute("aria-expanded", off ? "false" : "true");
    const say = off ? "Show the column" : "Hide the column";
    btn.setAttribute("aria-label", say);
    btn.title = say + " ( [ )";
  }
  if (keep) { try { localStorage.setItem("side", off ? "off" : "on"); } catch (e) { /* storage is optional */ } }
}

if (btn) {
  set(root.classList.contains("side-off"), false);
  btn.addEventListener("click", () => set(!root.classList.contains("side-off"), true));
  document.addEventListener("keydown", e => {
    if (e.key !== "[" || e.ctrlKey || e.metaKey || e.altKey) return;
    const at = document.activeElement;
    if (at && (at.tagName === "INPUT" || at.tagName === "TEXTAREA" || at.tagName === "SELECT" || at.isContentEditable)) return;
    set(!root.classList.contains("side-off"), true);
  });
  // only now may it move: the page never slides on its way in
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("side-ready")));
}
