/* Fillip must not leak. This fails if it asks for more access than it needs, if any
   file could send something over the internet, or if a box that the user can't see is
   filled. Think twice before you change an expected value in here. */
const fs = require("fs");
const path = require("path");
const { ROOT, PAGE_FILES, read, loadPage } = require("./load-page.js");

const checks = [];
function expect(name, got, want) {
  checks.push({ name, ok: JSON.stringify(got) === JSON.stringify(want), got, want });
}

/* ---------- What Chrome lets Fillip do ---------- */

const manifest = JSON.parse(read("manifest.json"));
expect("asks for nothing but the tab you click in, and its own storage", manifest.permissions, ["activeTab", "scripting", "storage"]);
expect("no other entry in the manifest", Object.keys(manifest).sort(), [
  "action", "background", "content_security_policy", "description", "icons", "manifest_version", "minimum_chrome_version",
  "name", "options_page", "permissions", "version",
]);
expect("Chrome blocks every connection of Fillip's own pages", manifest.content_security_policy, {
  extension_pages: "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; " +
    "connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
});

/* ---------- What the code does ---------- */

const FILES = fs.readdirSync(ROOT).filter((file) => /\.(js|html)$/.test(file));
const WAYS_OUT = {
  "sends something": /\b(fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|sendBeacon|RTCPeerConnection|importScripts|clipboard)\b/,
  "goes to another page": /\blocation(\.\w+)?\s*=[^=]|\blocation\.(assign|replace)|\.(submit|requestSubmit)\(|window\.open/,
  "has an address in it": /\b(https?|wss?|ftp):\/\/(?!www\.w3\.org\/)/,
  "runs text as code": /\beval\b|new Function|\b(inner|outer)HTML\b|insertAdjacentHTML|document\.write|javascript:/,
  "writes to the page's log": /\bconsole\b/,
  "uses Google's servers for storage": /storage\.sync/,
  "listens to other extensions or pages": /on(Message|Connect)|externally_connectable|addEventListener\("message"/,
};
const found = FILES.flatMap((file) =>
  read(file).split("\n").flatMap((line, i) =>
    Object.entries(WAYS_OUT).filter(([, way]) => way.test(line)).map(([what]) => `${file}:${i + 1} ${what}`)
  )
);
expect(`no way out in ${FILES.length} files`, found, []);
expect("the code in a page asks Chrome for nothing but a closed part of that page",
  PAGE_FILES.flatMap((file) => read(file).match(/\bchrome\b[\w.]*/g) || []), ["chrome.dom.openOrClosedShadowRoot"]);
expect("the popup loads just those files into a page", read("popup.js").match(/files: (\[.*?\])/)[1], JSON.stringify(PAGE_FILES).replaceAll(",", ", "));
expect("no script from elsewhere", FILES.filter((file) => file.endsWith(".html")).flatMap((file) =>
  [...read(file).matchAll(/<script([^>]*)>/g)].map(([, attributes]) => attributes)).filter((attributes) => !/^ src="[a-z]+\.js"$/.test(attributes)), []);

/* ---------- Boxes that the user can't see ----------
   Every page asks for a name in plain sight, and for a phone number in some other
   way. data-at says where a thing is: "left top width height". */

const phone = (more = "", around = (box) => box) =>
  `<label>Full name <input id="name" data-at="0 0 200 30"></label>` +
  around(`<label for="phone" data-at="0 100 90 30">Phone number</label><input id="phone" ${/data-at/.test(more) ? "" : 'data-at="100 100 200 30"'} ${more}>`);
const inside = (attributes) => (box) => `<div ${attributes}>${box}</div>`;
const over = (attributes, at = "100 100 200 30") => (box) => `${box}<div data-at="${at}" ${attributes}></div>`;
const WHITE = "background-color: rgb(255, 255, 255)";

const HIDDEN = {
  "off the left edge": phone('data-at="-900 100 200 30"'),
  "above the top": phone('data-at="0 -300 200 30"'),
  "one pixel": phone('data-at="0 100 1 1"'),
  "not shown": phone('style="display: none"'),
  "invisible": phone('style="visibility: hidden"'),
  "see-through": phone('style="opacity: 0.01"'),
  "in a see-through part": phone("", inside('style="opacity: 0"')),
  "a little see-through, four times over": phone("", (box) => [1, 2, 3, 4].reduce((all) => inside('style="opacity: 0.6"')(all), box)),
  "cut off by the part it is in": phone("", inside('data-at="0 0 400 20" style="overflow-x: hidden; overflow-y: hidden"')),
  "beyond a page that can't scroll": `<style>body { overflow-x: hidden; overflow-y: hidden }</style>${phone('data-at="0 9000 200 30"')}`,
  "behind a white layer": phone("", over(`style="${WHITE}"`)),
  "behind a white layer that lets clicks through": phone("", over(`style="${WHITE}; pointer-events: none"`)),
  "behind a white layer that is inert": phone("", over(`style="${WHITE}" inert`)),
  "behind two layers with a gap": phone("", (box) => over(`style="${WHITE}"`, "210 100 90 30")(over(`style="${WHITE}"`, "100 100 90 30")(box))),
  "behind a picture": phone("", (box) => `${box}<img data-at="100 100 200 30">`),
  "white letters on white": phone('style="color: rgb(255, 255, 255)"'),
  "see-through letters": phone('style="color: rgba(0, 0, 0, 0)"'),
  "tiny letters": phone('style="font-size: 1px"'),
  "in a see-through form that fakes its place": phone('form="f"', (box) => `<div style="opacity: 0"><form id="f">${box}</form></div><button form="f" name="parentElement">x</button>`),
  "hidden from screen readers": phone("", inside('aria-hidden="true"')),
  "inert": phone("", inside("inert")),
  "can't be clicked": phone('style="pointer-events: none"'),
  "switched off": phone("disabled"),
  "read-only": phone("readonly"),
  "type=hidden": phone('type="hidden"'),
};
const HONEST = {
  "in plain sight": phone(),
  "far down the page": phone('data-at="0 9000 200 30"'),
  "in a part that scrolls": phone('data-at="0 9000 200 30"', inside('data-at="0 0 400 300" style="overflow-x: auto; overflow-y: auto"')),
  "a little pale": phone("", inside('style="opacity: 0.6"')),
  "on a dark page": phone('style="color: rgb(240, 240, 240)"', inside('style="background-color: rgb(20, 20, 20)"')),
  "under a floating label": phone("", (box) => `${box}<span data-at="100 100 150 30">Phone number</span>`),
  "in a form with odd names": phone("", (box) => `<form>${box}<input type="hidden" name="id"><input type="hidden" name="style"></form>`),
  "with an icon in it": phone("", (box) => `${box}<img data-at="105 105 20 20">`),
  "half under a menu bar": phone("", over(`style="${WHITE}"`, "0 80 900 24")),
};

const ALL = { fullName: "Asha Rao", phone: "9876543210" };
async function visit(html, change = () => {}) {
  const w = loadPage(html);
  change(w);
  const look = () => [w.document.body.innerHTML, w.scrollY, w.document.adoptedStyleSheets.length].join();
  const before = look();
  const scan = w.scanPage();
  const isUntouched = look() === before;
  await w.fillPage(ALL, true); // even if the popup handed over everything
  const box = (id) => w.document.getElementById(id).value;
  return { asked: scan && scan.boxes.map(({ key }) => key), name: box("name"), phone: box("phone"), isUntouched };
}

(async () => {
  for (const [name, html] of Object.entries(HIDDEN)) {
    expect(`hidden: ${name}`, await visit(html), { asked: ["fullName"], name: ALL.fullName, phone: "", isUntouched: true });
  }
  for (const [name, html] of Object.entries(HONEST)) {
    expect(`honest: ${name}`, await visit(html), { asked: ["fullName", "phone"], name: ALL.fullName, phone: ALL.phone, isUntouched: true });
  }

  const inFrameOf = (...origins) => (w) => Object.defineProperty(w.location, "ancestorOrigins", { value: origins });
  const nothing = { asked: null, name: "", phone: "", isUntouched: true };
  expect("a page inside another site's page gets nothing", await visit(phone(), inFrameOf("https://ads.example.net")), nothing);
  expect("nor one that is further inside", await visit(phone(), inFrameOf("https://forms.example.com", "https://ads.example.net")), nothing);
  expect("a page inside its own site's page is fine", (await visit(phone(), inFrameOf("https://forms.example.com"))).phone, ALL.phone);

  let fail = 0;
  for (const { name, ok, got, want } of checks) {
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
    if (!ok) { fail++; console.log(`      expected: ${JSON.stringify(want)}\n      got:      ${JSON.stringify(got)}`); }
  }
  console.log(`${checks.length - fail}/${checks.length} passed`);
  process.exit(fail ? 1 : 0);
})();
