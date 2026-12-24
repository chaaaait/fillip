/* visible.js — can the user see a box? The popup loads this into the page, between
   matcher.js and content.js.

   A page can hide a box that asks for a phone number, and read what is typed into it.
   So a box counts only if a person could find it, look at it and read it. No check
   knows every trick. That is why the popup also names each detail before it hands
   anything over. */

/* ---------- Walking through the page ---------- */

/* A page, or a shadow root in it, and every shadow root inside that. Forms made of
   custom elements keep their boxes in there, where querySelectorAll doesn't look. */
function rootsIn(root, rootOf) {
  const inner = [...root.querySelectorAll("*")].map(rootOf).filter(Boolean);
  return [root, ...inner.flatMap((part) => rootsIn(part, rootOf))];
}

function deepCollect(selector, root = document) {
  return rootsIn(root, (el) => el.shadowRoot).flatMap((part) => [...part.querySelectorAll(selector)]);
}

const isHtml = (el) => /xhtml$/.test(el.namespaceURI);

/* A closed shadow root too: it can't hold a box for Fillip, but it can hide one. This
   is the only Chrome function that is used inside a page. It knows nothing of the user. */
function anyRootOf(el) {
  return isHtml(el) ? chrome.dom.openOrClosedShadowRoot(el) : null;
}

/* One step out, also from a slot or a shadow root. This asks the browser itself, since a
   page can fake it: in <form><input name="parentElement"></form>, form.parentElement is
   that input, and the part that hides both would be skipped. */
const realGetter = (type, name) => Object.getOwnPropertyDescriptor(type.prototype, name).get;
const realParent = realGetter(Node, "parentElement");
const realSlot = realGetter(Element, "assignedSlot");
function parentOf(node) {
  return realSlot.call(node) || realParent.call(node) || node.getRootNode().host || null;
}

function styleOf(node, part) {
  return node.ownerDocument.defaultView.getComputedStyle(node, part);
}

function isSet(value) {
  return Boolean(value) && !/^(none|normal)$/.test(value);
}

/* ---------- Is it on the page? ---------- */

/* What is left of [start, end] when a part of the page shows only [from, to], or
   where it ends up once the user scrolls that part. */
function cutOff([start, end], [from, to], overflow, scrolled) {
  if (overflow === "visible") return [start, end];
  if (/auto|scroll/.test(overflow) && end - from + scrolled > 0) return [from, Math.min(to, from + end - start)];
  return [Math.max(start, from), Math.min(end, to)];
}

/* Effects that can wipe something out while it still counts as visible. A finished
   animation leaves "blur(0px)" behind, which is fine. */
function isWipedOut({ maskImage, mixBlendMode, filter }) {
  return (
    isSet(maskImage) || isSet(mixBlendMode) ||
    /(opacity|brightness|contrast)\((0\)|0\.[0-4]|[2-9]|\d\d|[\d.]+e)|blur\((?!0px)|url\(/.test(filter)
  );
}

/* False for something see-through, tiny, cut off by the part of the page it is in,
   or in a place that no scrolling reaches. Doesn't move the page. */
function isReachable(el) {
  if (!el.checkVisibility({ visibilityProperty: true })) return false;
  const { documentElement: html, body, defaultView: view } = el.ownerDocument;
  // The page scrolls the way <html> says, else the way <body> does.
  const scroller = styleOf(html).overflowX === "visible" && body ? body : html;

  const box = el.getBoundingClientRect();
  let [x, y] = [[box.left, box.right], [box.top, box.bottom]];
  let opacity = 1;
  let position = "static";
  for (let node = el; node; node = parentOf(node)) {
    const style = styleOf(node);
    opacity *= style.opacity;
    if (opacity < 0.25 || isWipedOut(style) || node.matches('[inert], [aria-hidden="true"]')) return false;
    if (node === scroller || node === html) continue;
    if (node !== el) {
      // Only the part that a fixed or absolute box is placed in can cut it off.
      const holds = [style.transform, style.perspective, style.filter, style.contain].some(isSet);
      if (!holds && (position === "fixed" || (position === "absolute" && style.position === "static"))) continue;
      const part = node.getBoundingClientRect();
      x = cutOff(x, [part.left, part.right], style.overflowX, node.scrollLeft);
      y = cutOff(y, [part.top, part.bottom], style.overflowY, node.scrollTop);
    }
    position = style.position;
  }

  const page = styleOf(scroller);
  const scrolls = (overflow) => (position === "fixed" ? "hidden" : overflow === "visible" ? "auto" : overflow);
  x = cutOff(x, [0, view.innerWidth], scrolls(page.overflowX), view.scrollX);
  y = cutOff(y, [0, view.innerHeight], scrolls(page.overflowY), view.scrollY);
  return x[1] - x[0] >= 8 && y[1] - y[0] >= 8;
}

/* ---------- Can the user type there? ---------- */

/* 0 for a colour that is see-through, 1 for one that covers. */
function alphaOf(colour) {
  if (colour === "transparent") return 0;
  const [, alpha] = colour.match(/(?:^rgba.*,|\/) ?([\d.]+)\)$/) || [];
  return alpha === undefined ? 1 : Number(alpha);
}

/* The red, green and blue that come out when these colours lie on each other. */
let pixel;
function mix(colours) {
  pixel = pixel || new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  for (const colour of colours) {
    pixel.fillStyle = colour;
    pixel.fillRect(0, 0, 1, 1);
  }
  return [...pixel.getImageData(0, 0, 1, 1).data].slice(0, 3);
}

function isDark(doc) {
  const { colorScheme = "" } = styleOf(doc.documentElement);
  return /dark/.test(colorScheme) && (!/light/.test(colorScheme) || matchMedia("(prefers-color-scheme: dark)").matches);
}

/* False if it can't be clicked, or if the letters would be too small, pushed out of the
   box, or in the colour of what is behind them. */
function isWritable(el) {
  const style = styleOf(el);
  if (style.pointerEvents === "none") return false;
  const scale = el.getBoundingClientRect().width / el.offsetWidth;
  const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  if (room * scale < 12 || parseFloat(style.fontSize) * scale < 6 || Math.abs(parseFloat(style.textIndent)) > room) return false;

  const layers = [];
  for (let node = el; node; node = parentOf(node)) {
    const { backgroundColor, backgroundImage } = styleOf(node);
    // A picture can have any colour. In the box itself it is an icon or an arrow.
    if (node !== el && /url\(/.test(backgroundImage)) return true;
    const [shade] = (backgroundImage || "").match(/(rgb|hsl|lab|lch|color)a?\([^()]*\)/) || []; // of a gradient
    if (shade) layers.unshift(shade);
    layers.unshift(backgroundColor);
    if (alphaOf(backgroundColor) === 1) break;
  }
  const behind = mix([isDark(el.ownerDocument) ? "#121212" : "#fff", ...layers]);
  const letters = mix([style.webkitTextFillColor || style.color]);
  return behind.some((value, i) => Math.abs(value - letters[i]) > 40);
}

/* ---------- Is something in front of it? ---------- */

/* True if it has no paint of its own that hides what is behind it. `part` is for its
   ::before or ::after. */
function isPlain(node, part) {
  const style = styleOf(node, part);
  if (part && (!isSet(style.content) || style.opacity < 0.1)) return true;
  const isThick = ["Top", "Right", "Bottom", "Left"].some((side) => parseFloat(style[`border${side}Width`]) >= 10);
  return (
    alphaOf(style.backgroundColor) < 0.5 && !isThick && !isSet(style.backgroundImage) &&
    !isSet(style.backdropFilter) && !/\d\dpx inset/.test(style.boxShadow)
  );
}

function hasPlainDecoration(node) {
  return isPlain(node, "::before") && isPlain(node, "::after");
}

/* True for a floating label or an empty layer: what is behind it shows at this point. */
function isSeeThrough(node, x, y) {
  let opacity = 1;
  for (let outer = node; outer; outer = parentOf(outer)) opacity *= styleOf(outer).opacity;
  if (opacity < 0.1) return true;
  if (!isHtml(node) || /^(IMG|VIDEO|CANVAS|IFRAME|EMBED|OBJECT)$/.test(node.tagName)) return false;
  const root = anyRootOf(node);
  const inside = root ? root.elementsFromPoint(x, y).filter((el) => root.contains(el)) : [];
  return isPlain(node) && hasPlainDecoration(node) && inside.every((el) => isSeeThrough(el, x, y));
}

/* Nine points spread over a box, starting in the middle. */
const POINTS = [0.5, 0.2, 0.8].flatMap((across) => [0.5, 0.25, 0.75].map((down) => [across, down]));

/* True if nothing hides it at this point of its page and, if that page is in a frame,
   of the page around it. `shows` tells whether something in front lets it show. */
function isClearAt(el, x, y, shows = isSeeThrough) {
  for (let node = el; node; ) {
    const root = node.getRootNode();
    const front = root.elementFromPoint(x, y);
    if (!node.contains(front)) {
      if (!front || !shows(front, x, y)) return false;
      const stack = root.elementsFromPoint(x, y); // slow on a large page, so only now
      const place = stack.findIndex((other) => node.contains(other));
      if (place < 0 || !stack.slice(0, place).every((other) => shows(other, x, y))) return false;
    }
    const frame = root.host ? null : root.defaultView.frameElement;
    if (frame) {
      const { left, top, width } = frame.getBoundingClientRect();
      const scale = width / frame.offsetWidth;
      x = left + (x + frame.clientLeft) * scale;
      y = top + (y + frame.clientTop) * scale;
    }
    node = root.host || frame;
  }
  return true;
}

/* False if half of it or more is behind something else, or isn't there at all.
   Scrolls to look, so call keepPlace first. */
function isUncovered(el, shows) {
  const isClear = () => {
    const { left, top, width, height } = el.getBoundingClientRect();
    let clear = 0;
    for (const [i, [across, down]] of POINTS.entries()) {
      if (isClearAt(el, left + width * across, top + height * down, shows)) clear++;
      if (clear === 5) return true;
      if (i + 1 - clear === 5) break;
    }
    return false;
  };
  if (isClear()) return true;
  el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  return isClear();
}

/* The user sees a layer that lets clicks through, but elementsFromPoint doesn't. This
   runs `look` while the things that `selector` finds are solid. It takes a style sheet, as
   a change to the layers themselves could make the page's own code run. */
function whileSolid(selector, roots, look) {
  const undo = [];
  try {
    for (const root of roots) {
      const { CSSStyleSheet: Sheet } = (root.ownerDocument || root).defaultView;
      const sheet = new Sheet();
      sheet.replaceSync(`@layer { ${selector} { pointer-events: auto !important } }`);
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      undo.push(() => { root.adoptedStyleSheets = root.adoptedStyleSheets.filter((other) => other !== sheet); });
      for (const el of root.querySelectorAll('[inert], [style*="pointer-events" i]')) undo.push(makeSolid(el));
    }
    return look();
  } finally {
    undo.forEach((putBack) => putBack());
  }
}

/* A style sheet has no say over these two attributes. Custom elements are left alone:
   they can have code that runs when an attribute changes. */
function makeSolid(el) {
  const { style } = el;
  const priority = style.getPropertyPriority("pointer-events");
  if (el.localName.includes("-")) return () => {};
  if (priority) style.setProperty("pointer-events", "auto", priority);
  const wasInert = el.getAttribute("inert");
  if (wasInert !== null) el.removeAttribute("inert");
  return () => {
    if (priority) style.setProperty("pointer-events", "none", priority);
    if (wasInert !== null) el.setAttribute("inert", wasInert);
  };
}

/* ---------- The answer ---------- */

function isEnabled(el) {
  return !el.matches(":disabled") && !el.readOnly && el.getAttribute("aria-disabled") !== "true";
}

/* What there is to see of a box. Round buttons are often hidden behind a styled label. */
function facesOf(el) {
  return (el.type === "radio" ? [el, ...el.labels] : [el]).filter(isReachable);
}

/* The boxes, lists and round buttons that a person could find and use. */
function onlyReachable(boxes) {
  const takesLetters = (el) => el.matches("input, textarea, select") && el.type !== "radio";
  return new Set(boxes.filter((el) => isEnabled(el) && facesOf(el).length && (!takesLetters(el) || isWritable(el))));
}

/* The ones among them that aren't behind something else. This takes a while on a large
   page. */
function onlyUncovered(boxes) {
  // All faces first: scrolling could bring a cut-off one into view.
  const faces = new Map(boxes.map((el) => [el, facesOf(el)]));
  const clear = (some, shows) => some.filter((el) => faces.get(el).some((face) => isUncovered(face, shows)));

  const roots = [];
  for (let view = window; view; view = view.frameElement && view.parent) roots.push(...rootsIn(view.document, anyRootOf));
  const found = whileSolid("*", roots, () => clear(boxes, isSeeThrough));

  // elementsFromPoint gives the element for its ::before, so those take a turn of their own.
  const isPainted = (el) => ["::before", "::after"].some((part) => styleOf(el, part).pointerEvents === "none" && !isPlain(el, part));
  if (!roots.some((root) => [...root.querySelectorAll("*")].some(isPainted))) return new Set(found);
  return new Set(whileSolid("::before, ::after", roots, () => clear(found, hasPlainDecoration)));
}

/* True if the user is looking at it right now. */
function isInView(el) {
  return facesOf(el).some((face) => {
    const { left, top, width, height } = face.getBoundingClientRect();
    return isClearAt(face, left + width / 2, top + height / 2);
  });
}

/* ---------- Pages inside a page ---------- */

/* True for the page itself, and for a page inside it that belongs to the same site
   and is in view. Ads and trackers sit in frames too. */
function isOwnPage() {
  if ([...location.ancestorOrigins].some((origin) => origin !== self.origin)) return false;
  for (let view = window; view.frameElement; view = view.parent) {
    const frame = view.frameElement;
    if (!isReachable(frame) || frame.getBoundingClientRect().width < frame.offsetWidth / 2) return false;
  }
  return true;
}

/* The largest page of another site in this one, or null. The form may be in there,
   but Fillip has no access to it. */
function otherSite() {
  const size = (el) => el.clientWidth * el.clientHeight;
  const [largest] = deepCollect("iframe")
    .filter((el) => /^https?:/.test(el.src) && !el.contentDocument && el.clientWidth >= 250 && el.clientHeight >= 200)
    .filter(isReachable)
    .sort((a, b) => size(b) - size(a));
  return largest ? largest.src : null;
}
