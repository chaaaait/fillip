/* Opens a page in jsdom with the real files that Fillip puts in a page, and fills it the
   way the popup does: ask the page first, then hand over only what it asked for. */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const ROOT = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const details = new Function(`${read("profile.js")}; return { SECTIONS, pickDetails };`)();

/* jsdom has no layout. Every element gets its own row here, one below the other,
   unless it says where it is: data-at="left top width height". The window shows 768
   pixels of the page. */
function addLayout(w) {
  const rows = new Map();
  let scrolled = 0;
  const element = w.Element.prototype;
  element.getBoundingClientRect = function () {
    if (!rows.has(this)) rows.set(this, rows.size);
    const [left, top, width, height] = (this.getAttribute("data-at") || `0 ${rows.get(this) * 50} 200 30`).split(" ").map(Number);
    return { left, top: top - scrolled, width, height, right: left + width, bottom: top - scrolled + height };
  };
  const isAt = (el, x, y) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    const inside = el.shadowRoot ? [...el.shadowRoot.querySelectorAll("*")] : [];
    return (x >= left && x < right && y >= top && y < bottom) || inside.some((part) => isAt(part, x, y));
  };
  // The last one in the page lies on top.
  const elementsFromPoint = (x, y) => {
    if (x < 0 || y < 0 || x >= w.innerWidth || y >= w.innerHeight) return [];
    for (const el of w.document.querySelectorAll("[data-at]")) el.getBoundingClientRect();
    const isAllSolid = w.document.adoptedStyleSheets.some(({ text }) => text.includes("{ * { pointer-events: auto"));
    const isSolid = (el) => !el.closest("[inert]") && (isAllSolid || w.getComputedStyle(el).pointerEvents !== "none");
    return [...rows.keys()].filter((el) => isAt(el, x, y) && isSolid(el)).sort((a, b) => (a.compareDocumentPosition(b) & 4 ? 1 : -1));
  };
  for (const { prototype } of [w.Document, w.ShadowRoot]) {
    prototype.elementsFromPoint = elementsFromPoint;
    prototype.elementFromPoint = (x, y) => elementsFromPoint(x, y)[0] || null;
    prototype.adoptedStyleSheets = [];
  }
  w.CSSStyleSheet = class { replaceSync(text) { this.text = text; } };
  element.checkVisibility = function () {
    for (let el = this; el; el = el.parentElement) if (w.getComputedStyle(el).display === "none") return false;
    return w.getComputedStyle(this).visibility !== "hidden";
  };
  for (const side of ["Width", "Height"]) {
    const size = { get() { return this.getBoundingClientRect()[side.toLowerCase()]; } };
    Object.defineProperty(element, `client${side}`, size);
    Object.defineProperty(w.HTMLElement.prototype, `offset${side}`, size);
  }
  Object.defineProperty(w, "scrollY", { get: () => scrolled });
  Object.defineProperty(w.document.documentElement, "scrollTop", { get: () => scrolled, set: (to) => { scrolled = to; } });
  element.scrollIntoView = function () {
    const { top, height } = this.getBoundingClientRect();
    scrolled = Math.max(0, scrolled + top + height / 2 - w.innerHeight / 2);
  };
  element.scrollTo = function ({ left, top }) { this.scrollLeft = left; this.scrollTop = top; };
}

/* Nor does it draw. This knows the colours that getComputedStyle gives in jsdom. */
class OffscreenCanvas {
  getContext() {
    let shown = [0, 0, 0];
    return {
      fillStyle: "",
      fillRect() {
        const [r, g, b, alpha = 1] = this.fillStyle === "#fff" ? [255, 255, 255] : (this.fillStyle.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number);
        shown = [r, g, b].map((value, i) => value * alpha + shown[i] * (1 - alpha));
      },
      getImageData: () => ({ data: [...shown, 255] }),
    };
  }
}

const PAGE_FILES = ["matcher.js", "visible.js", "content.js"];

/* `scripts: false` leaves loading them to the popup. */
function loadPage(html, { url = "https://forms.example.com/", scripts = true } = {}) {
  const w = new JSDOM(`<!DOCTYPE html><body>${html}</body>`, { runScripts: "outside-only", url }).window;
  addLayout(w);
  w.CSS = { escape: (s) => s };
  w.OffscreenCanvas = OffscreenCanvas;
  w.chrome = { dom: { openOrClosedShadowRoot: (el) => el.shadowRoot } };
  // In Chrome a box called "id" takes the place of form.id. The same goes for any name.
  for (const form of w.document.forms) {
    for (const box of form.elements) if (box.name in form) Object.defineProperty(form, box.name, { value: box });
  }
  // Frames aren't loaded, so all of them look like pages of another site.
  Object.defineProperty(w.HTMLIFrameElement.prototype, "contentDocument", { value: null });
  // It can't look at ::before and ::after either. Say that there are none.
  const real = w.getComputedStyle.bind(w);
  w.getComputedStyle = (el, part) => (part ? { content: "none" } : real(el));
  Object.defineProperty(w.location, "ancestorOrigins", { value: [], configurable: true });
  if (scripts) for (const file of PAGE_FILES) w.eval(read(file));
  return w;
}

function handOver(w, profile, overwrite) {
  const boxes = w.scanPage().boxes.filter((box) => overwrite || !box.isAnswered);
  return details.pickDetails(profile, boxes.flatMap((box) => box.details));
}

/* Everything but Google's and Microsoft's drop-down lists, which take a moment. */
function fillNow(w, profile, overwrite = false) {
  return w.fillForm(handOver(w, profile, overwrite), { overwrite });
}

/* The number of boxes filled, lists included. */
function press(w, profile, overwrite = false) {
  return w.fillPage(handOver(w, profile, overwrite), overwrite);
}

module.exports = { ROOT, PAGE_FILES, read, details, loadPage, fillNow, press };
