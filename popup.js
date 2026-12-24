/* popup.js — the only part of Fillip that sees both the user's details and a page.
   It asks the page which details its boxes want, lists them, and once a button is
   pressed hands over the ticked ones. A page never gets a detail that wasn't listed.

   Chrome gives access to the open tab when the user clicks Fillip's icon
   ("activeTab"), and to nothing else. */

const $ = (id) => document.getElementById(id);

let profile = {};
let tab;
let pages = []; // the page, and frames of the same site: [{ documentId, result }]

function setStatus(text, cls = "") {
  $("status").textContent = text;
  $("status").className = cls;
}

const inPage = (target, options) =>
  chrome.scripting.executeScript({ target: { tabId: tab.id, ...target }, injectImmediately: true, ...options });

/* What every frame that Fillip can reach asks for, see scanPage in content.js. */
async function scanTab() {
  const everywhere = { allFrames: true };
  // Loading the files twice in one frame would throw, so skip frames that have them.
  const frames = await inPage(everywhere, { func: () => typeof scanPage === "function" });
  await Promise.all(
    frames.filter((frame) => !frame.result).map(({ documentId }) =>
      inPage({ documentIds: [documentId] }, { files: ["matcher.js", "visible.js", "content.js"] })
        .catch(() => null) // the frame closed in the meantime
    )
  );
  const scans = await inPage(everywhere, { func: () => (typeof scanPage === "function" ? scanPage() : null) });
  return scans.filter((scan) => scan.result);
}

/* Without encryption, others on the same network can read what a form sends. */
function isInsecure(url) {
  const { protocol, hostname } = new URL(url);
  return protocol === "http:" && !/^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/.test(hostname);
}

function tickBox({ key, name }) {
  const label = document.createElement("label");
  label.append(Object.assign(document.createElement("input"), { type: "checkbox", value: key, checked: true }), name);
  return label;
}

/* Shows what the page asks for. Returns the number of details. */
function showPage() {
  const boxes = pages.flatMap((page) => page.result.boxes);
  const saved = expandProfile(profile);
  const detailsOf = (some) => listDetails(some.flatMap((box) => box.details).filter((key) => saved[key]));
  const asked = detailsOf(boxes);
  const missing = listDetails(boxes.map((box) => box.key).filter((key) => !saved[key])).map(({ name }) => name)
    .filter((name) => !asked.some((detail) => detail.name === name));

  $("site").textContent = new URL(tab.url).host || "This page";
  $("asks").textContent = asked.length
    ? `asks for ${asked.length} of your details. Untick what it shouldn't get.`
    : pages.some((page) => page.result.covered)
      ? "has something in front of its form, such as a cookie notice. Close it, then open Fillip again."
      : "asks for nothing that you have saved.";
  // A page can ask for a lot in a place where the user isn't looking.
  const inView = detailsOf(boxes.filter((box) => box.isInView));
  const others = asked.filter(({ key }) => !inView.some((detail) => detail.key === key));
  const note = Object.assign(document.createElement("span"), { textContent: "Not in view right now:" });
  $("details").replaceChildren(...inView.map(tickBox), ...(others.length ? [note, ...others.map(tickBox)] : []));
  $("missing").textContent = missing.length ? `Not in your profile: ${missing.join(", ")}` : "";
  $("fill").disabled = $("overwrite").disabled = !asked.length;

  if (asked.length && isInsecure(tab.url)) {
    $("warning").textContent = "This page isn't secure (http). Others on the same Wi-Fi may be able to read what you send.";
    $("fill").textContent = "Fill it anyway";
  }

  const frame = pages.map((page) => page.result.otherSite).find((url) => /^https?:/.test(url));
  $("frame").hidden = !frame || asked.length >= 3;
  if (frame) {
    $("frameSite").textContent = new URL(frame).host;
    $("openFrame").onclick = () => chrome.tabs.create({ url: frame });
  }
  return asked.length;
}

/* Returns how many boxes were filled, or null if the page has moved on. */
async function handOver(overwrite) {
  const ticked = new Set([...document.querySelectorAll("#details :checked")].map((box) => box.value));
  const isTicked = (key) => partsOf(key).every((part) => ticked.has(part));
  const orders = pages.map(({ documentId, result }) => {
    const boxes = result.boxes.filter((box) => overwrite || !box.isAnswered);
    return { documentId, details: pickDetails(profile, boxes.flatMap((box) => box.details).filter(isTicked)) };
  }).filter(({ details }) => Object.keys(details).length);

  // Chrome can take the id of a page that was left for the page that came after it.
  // So see which ones are open before anything goes there.
  const open = await inPage({ allFrames: true }, { func: () => typeof fillPage });
  if (orders.some(({ documentId }) => !open.some((frame) => frame.documentId === documentId))) return null;

  const frames = await Promise.all(orders.map(({ documentId, details }) =>
    inPage({ documentIds: [documentId] }, {
      args: [details, overwrite],
      func: (some, replace) => fillPage(some, replace),
    })
  ));
  const counts = frames.map(([frame]) => frame.result);
  return counts.includes(null) ? null : counts.reduce((sum, count) => sum + count, 0);
}

async function fill(overwrite) {
  setStatus("Filling…");
  const filled = await handOver(overwrite).catch(() => null);
  if (filled === null) setStatus("The page has changed. Open Fillip again.", "err");
  else if (!filled) setStatus("Nothing left to fill here.", "warn");
  else setStatus(`Filled ${filled} box${filled === 1 ? "" : "es"}. Read them before you submit.`, "ok");
}

async function start() {
  // From here on, code inside a web page can't read what is saved.
  await chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  ({ profile = {} } = await chrome.storage.local.get("profile"));
  if (!Object.values(profile).some(Boolean)) {
    $("asks").textContent = "No details saved yet. Press Edit profile to start.";
    return;
  }

  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // A form can turn up a few seconds after the rest of its page.
  for (const end = Date.now() + 5000; Date.now() < end; await new Promise((again) => setTimeout(again, 500))) {
    try {
      pages = await scanTab();
    } catch (e) {
      $("asks").textContent = tab.status === "loading"
        ? "This page is still loading. Open Fillip again in a moment."
        : "Fillip can't work on this page. Open a form first.";
      return;
    }
    if (!pages.length) $("asks").textContent = "Fillip couldn't read this page. Reload it, then open Fillip again.";
    else if (showPage()) return;
  }
}

$("fill").addEventListener("click", () => fill(false));
$("overwrite").addEventListener("click", () => fill(true));
$("editProfile").addEventListener("click", () => chrome.runtime.openOptionsPage());
start();
