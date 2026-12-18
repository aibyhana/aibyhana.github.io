// The search of the theme called Enterprise AI, drawn as a terminal: it answers as you type, from the list of notes
// (brain/search.json, fetched once). Up and down choose a note, Enter opens it (or, with none chosen, the search page), Escape clears.
// "/" comes to the search at the top of the home page, or to the one in the masthead on other pages.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let data = null, loading = null;
const load = src => loading || (loading = fetch(src).then(r => r.json()).then(d => (data = d)).catch(() => (data = [])));

export function start() {
  document.querySelectorAll("form[data-ask]").forEach(wire);
  if (window.__askKeys) return;
  window.__askKeys = true;
  window.addEventListener("keydown", e => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = document.activeElement;
    if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable)) return;
    const to = document.getElementById("e-q") || document.getElementById("m-q");
    if (!to || !to.offsetParent) return;
    e.preventDefault(); e.stopPropagation(); to.focus();
  }, true);
}

function wire(form) {
  const input = form.querySelector("input"), list = form.querySelector(".j-found");
  if (!input || !list || form.dataset.ready) return;
  form.dataset.ready = "1";
  let shown = [], at = -1;
  const mark = (text, words) => { let out = esc(text); words.forEach(w => { if (w) out = out.replace(new RegExp("(" + esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>"); }); return out; };
  const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); at = -1; };
  const move = d => {
    if (!shown.length) return;
    at = (at + d + shown.length) % shown.length;
    Array.from(list.children).forEach((li, i) => li.classList.toggle("on", i === at));
    input.setAttribute("aria-activedescendant", input.id + "-" + at);
  };
  const run = () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { shown = []; close(); return; }
    if (!data) { load(input.dataset.src).then(run); return; }
    const words = q.split(/\s+/);
    const hits = data.filter(d => { const all = (d.t + " " + (d.g || []).join(" ") + " " + d.x).toLowerCase(); return words.every(w => all.includes(w)); })
      .map(d => { const t = d.t.toLowerCase(); return { d, s: (words.every(w => t.includes(w)) ? 10 : 0) + (t.startsWith(words[0]) ? 5 : 0) }; })
      .sort((a, b) => b.s - a.s).map(h => h.d);
    shown = hits.slice(0, 7);
    at = -1;
    list.innerHTML = shown.length
      ? shown.map((d, i) => '<li id="' + input.id + "-" + i + '" role="option"><a href="' + esc(d.u) + '"><b>' + mark(d.t, words) + "</b><span>" + esc(((d.g || [])[0] || "").split("/").pop()) + "</span><time>" + esc(d.d || "") + "</time></a></li>").join("") +
        (hits.length > shown.length ? '<li class="j-more">' + (hits.length - shown.length) + " more. Enter shows them all.</li>" : "")
      : '<li class="j-none">No notes have “' + esc(input.value.trim()) + "” in them.</li>";
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  };
  input.addEventListener("focus", () => { load(input.dataset.src); if (input.value.trim()) run(); });
  input.addEventListener("input", run);
  input.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Escape") { input.value = ""; shown = []; close(); }
    else if (e.key === "Enter" && at >= 0 && shown[at]) { e.preventDefault(); location.href = shown[at].u; }
  });
  document.addEventListener("click", e => { if (!form.contains(e.target)) close(); });
}
