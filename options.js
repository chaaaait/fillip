/* options.js — the profile page. The boxes come from SECTIONS in profile.js. */

let isSaved = true;
window.addEventListener("beforeunload", (event) => {
  if (!isSaved) event.preventDefault(); // Chrome asks whether to leave
});

function render(profile) {
  const root = document.getElementById("form");
  root.replaceChildren();
  isSaved = true;

  for (const section of SECTIONS) {
    const h = document.createElement("h2");
    h.textContent = section.title;
    root.appendChild(h);

    const grid = document.createElement("div");
    grid.className = "grid";

    for (const field of section.fields) {
      const wrap = document.createElement("div");
      wrap.className = "field" + (field.wide ? " wide" : "");

      const value = profile[field.key] || "";
      if (!value) wrap.classList.add("needed");

      const label = document.createElement("label");
      label.textContent = field.label;
      label.setAttribute("for", field.key);

      const input = document.createElement(field.multiline ? "textarea" : "input");
      if (field.multiline) input.rows = 4;
      else input.type = "text";
      input.id = field.key;
      input.autocomplete = "off";
      input.value = value;
      input.addEventListener("input", () => {
        isSaved = false;
        wrap.classList.toggle("needed", !input.value.trim());
      });

      wrap.appendChild(label);
      wrap.appendChild(input);
      grid.appendChild(wrap);
    }
    root.appendChild(grid);
  }
}

chrome.storage.local.get("profile", ({ profile }) => render(profile || {}));

/* What is in the boxes right now, saved or not. */
function readForm() {
  const profile = {};
  for (const key of ALL_KEYS) {
    const el = document.getElementById(key);
    if (el) profile[key] = el.value.trim();
  }
  return profile;
}

let statusTimer;
function showStatus(text, isError) {
  const saved = document.getElementById("saved");
  saved.textContent = text;
  saved.className = isError ? "err" : "";
  clearTimeout(statusTimer);
  if (!isError) statusTimer = setTimeout(() => { saved.textContent = ""; }, 8000);
}

document.getElementById("save").addEventListener("click", () => {
  chrome.storage.local.set({ profile: readForm() }, () => {
    isSaved = true;
    showStatus("Saved.");
  });
});

/* ---------- Import and export ---------- */

/* A profile file is flat JSON: { "fullName": "...", "email": "..." }.
   Only keys that have a box are taken, and blank values are skipped so they
   can't erase a saved one. */
function parseProfile(text) {
  let data;
  try {
    data = JSON.parse(text) || {};
  } catch (e) {
    return {};
  }
  const found = {};
  for (const key of ALL_KEYS) {
    const value = data[key];
    if (typeof value !== "string" && typeof value !== "number") continue;
    if (String(value).trim()) found[key] = String(value).trim();
  }
  return found;
}

const fileInput = document.getElementById("importFile");
document.getElementById("import").addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;
  const found = parseProfile(await file.text().catch(() => ""));
  fileInput.value = ""; // so choosing the same file again still counts as a change

  const count = Object.keys(found).length;
  if (!count) {
    showStatus("No profile details found in that file.", true);
    return;
  }
  const profile = Object.assign(readForm(), found);
  chrome.storage.local.set({ profile }, () => {
    render(profile);
    showStatus(`Imported ${count} details.`);
  });
});

document.getElementById("export").addEventListener("click", () => {
  const filled = Object.entries(readForm()).filter(([, value]) => value);
  if (!filled.length) {
    showStatus("Nothing to export yet.", true);
    return;
  }
  const json = JSON.stringify(Object.fromEntries(filled), null, 2);
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "fillip-profile.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showStatus("Saved in your downloads. Keep that file private.");
});
