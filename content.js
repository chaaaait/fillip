/* content.js — the popup loads this into the open page when you click Fillip's
   icon. matcher.js and visible.js are loaded first and share this isolated scope.

   The page may be hostile, so this code knows nothing about the user. scanPage()
   tells the popup which details the page asks for, and fillPage() is handed only
   those. It has no way to look up the rest. */

const FILLABLE = "input, textarea, select";

/* A drop-down question in Google Forms (role=listbox) and in Microsoft Forms
   (a button that opens one). Both name their question with aria-labelledby;
   Microsoft's language picker doesn't. */
const LIST =
  '[role="listbox"][aria-expanded][aria-labelledby], [role="button"][aria-haspopup="listbox"][aria-labelledby]';

const RADIO = 'input[type="radio"], [role="radio"]';

const ANY_BOX = `${FILLABLE}, ${LIST}, ${RADIO}`;

const SKIP_TYPES = new Set([
  "password", "hidden", "file", "submit", "button", "image",
  "reset", "checkbox", "radio", "range", "color",
]);

/* ---------- What a box asks ---------- */

/* The words in a node, with a space between elements: Microsoft Forms puts
   "Name" right against "Single line text". Choices in a list are not part of
   the question. */
function textOf(node) {
  if (!node) return "";
  if (node.nodeType === 3) return node.nodeValue;
  if (/^(SELECT|TEXTAREA|SCRIPT|STYLE)$/.test(node.tagName) || (node.matches && node.matches(LIST))) return "";
  return [...node.childNodes].map(textOf).join(" ").replace(/\s+/g, " ").trim();
}

/* aria-labelledby is THE hook for Google Forms and Microsoft Forms.
   Neither writes a useful name/id/placeholder onto the input; both point
   the input at the question heading element by id. A drop-down list may also
   point at the answer it shows, which is not part of the question. */
function ariaText(el, attribute) {
  const doc = el.getRootNode();
  return (el.getAttribute(attribute) || "")
    .split(/\s+/)
    .map((id) => id && doc.getElementById(id))
    .filter((node) => node && !(isList(el) && el.contains(node)))
    .map(textOf)
    .filter(Boolean)
    .join(" ");
}

function isList(el) {
  return el.matches(LIST);
}

function labelText(el) {
  const doc = el.getRootNode() || document;
  if (el.id) {
    try {
      const byFor = doc.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (byFor) return textOf(byFor);
    } catch (e) { /* invalid id for a selector */ }
  }
  const wrapping = el.closest("label");
  if (wrapping) return textOf(wrapping);
  return "";
}

/* Everything that takes an answer in one part of the page. */
function boxesIn(node) {
  if (node.nodeType !== 1) return [];
  const anyBox = `${ANY_BOX}, [role="checkbox"]`;
  const found = node.matches(anyBox) ? [node] : [...node.querySelectorAll(anyBox)];
  return found.filter((el) => !/^(hidden|submit|button|image|reset)$/.test(el.type));
}

/* For a box with no label: the words right before it, else around it. Never
   goes past another box, so it can't read a different question or the form's
   title. `own` is the box itself, or all the round buttons of one question. */
function nearbyText(own) {
  let node = own[0];
  let alone = null; // the largest part of the page holding only this question
  for (let hops = 0; node.parentElement && hops < 6; hops++) {
    for (let prev = node.previousSibling; prev; prev = prev.previousSibling) {
      if (boxesIn(prev).length || /^(H[1-6]|LEGEND)$/.test(prev.nodeName)) break;
      const text = textOf(prev);
      if (/[a-z0-9]/i.test(text)) return text.slice(0, 160);
    }
    node = node.parentElement;
    if (boxesIn(node).some((el) => !own.includes(el))) break;
    alone = node;
  }
  // Around round buttons there are only the answers, "Yes" and "No".
  return alone && own.length === 1 ? textOf(alone).slice(0, 160) : "";
}

function describeBox(el) {
  const get = (attribute) => el.getAttribute(attribute) || "";
  // Google Forms calls a date box just "Date". The question labels the part of
  // the page that holds only this box.
  const around = el.type === "date" && el.parentElement && el.parentElement.closest("[aria-labelledby]");
  const labelled = around && boxesIn(around).length === 1 ? around : el;
  return {
    question:
      ariaText(labelled, "aria-labelledby") || labelText(el) || get("aria-label") ||
      nearbyText([el]) || get("placeholder") || get("name") || get("id"),
    attributes: ["name", "id", "autocomplete", "data-testid", "aria-label", "placeholder"]
      .map(get).filter(Boolean).join(" "),
    notes: ariaText(labelled, "aria-describedby"),
  };
}

/* ---------- Value writing ---------- */

/* React and Vue track input through their own setter on the element. Assigning
   .value directly updates the DOM but leaves the framework's state stale, so
   the value is wiped on the next render. Going through the native prototype
   setter and then dispatching the events makes the framework observe it. */
function setNativeValue(el, value) {
  const proto = Object.getPrototypeOf(el);
  const desc = Object.getOwnPropertyDescriptor(proto, "value");
  if (desc && desc.set) {
    desc.set.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

/* The option saying exactly this, else the only one that fits. */
function fillSelect(el, p, key) {
  const target = String(p[key]).trim().toLowerCase();
  const same = (text) => key !== "salutation" && text.trim().toLowerCase() === target;
  const options = [...el.options];
  const hit = options.find((o) => same(o.value) || same(o.text)) || pickOption(options, p, key);
  if (!hit) return false;
  el.value = hit.value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

/* <input type="date"> only accepts YYYY-MM-DD regardless of how it displays. */
function normaliseDate(value) {
  const v = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const dmy = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return null;
}

/* A plain text box may say how it wants a date: "DD-MM-YYYY", or "M/d/yyyy"
   in Microsoft Forms. Without such a hint the saved text goes in unchanged. */
function formatDate(value, hint) {
  const iso = normaliseDate(value);
  const part = "(d{1,2}|m{1,2}|y{2,4})";
  const found = hint.match(new RegExp(`(?<![a-z])${part}([^a-z0-9]{0,3})${part}\\2${part}(?![a-z])`, "i"));
  if (!iso || !found) return value;

  const [, one, gap, two, three] = found;
  const [y, m, d] = iso.split("-");
  const write = (code) => {
    if (/y/i.test(code)) return code.length === 2 ? y.slice(2) : y;
    const number = /d/i.test(code) ? d : m;
    return code.length === 1 ? String(Number(number)) : number;
  };
  const parts = [one, two, three];
  if (new Set(parts.map((code) => code[0].toLowerCase())).size < 3) return value;
  return parts.map(write).join(gap);
}

/* ---------- Addresses ---------- */

const ADDRESS_PARTS = {
  address: ["addressLine2", "city", "state", "zip"],
  permanentAddress: ["permanentCity", "permanentState", "permanentZip"],
};

/* For a form with a single address box. Leaves out what the address already says. */
function wholeAddress(p, key) {
  return ADDRESS_PARTS[key].map((part) => p[part]).filter(Boolean).reduce(
    (all, part) => (all.toLowerCase().includes(part.toLowerCase()) ? all : `${all}, ${part}`),
    p[key]
  );
}

/* ---------- Radio buttons ----------
   One group = one question. Google Forms uses <div role="radio"> inside a
   role="radiogroup" that points at the question with aria-labelledby;
   ordinary forms use <input type="radio"> sharing a name. The question is
   matched like that of any text box; the option whose text matches the profile
   value is clicked. Exactly one option must match, or none is. */

function radioGroups() {
  const groups = new Map();
  for (const el of deepCollect(RADIO)) {
    const key =
      el.closest('[role="radiogroup"]') ||
      el.closest("fieldset") ||
      (el.name ? `name:${el.name}` : el);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(el);
  }
  return [...groups.entries()].map(([key, options]) => ({
    container: typeof key === "string" ? null : key === options[0] ? null : key,
    options,
  }));
}

function describeGroup({ container, options }) {
  if (!container) return { question: nearbyText(options), notes: "" };
  const legend = container.tagName === "FIELDSET" ? container.querySelector("legend") : null;
  const label = [
    container.getAttribute("aria-label"), ariaText(container, "aria-labelledby"), textOf(legend),
  ].filter(Boolean).join(" ");
  return { question: label || nearbyText(options), notes: ariaText(container, "aria-describedby") };
}

function optionText(el) {
  if (el.tagName === "OPTION") return el.text;
  return (
    el.getAttribute("aria-label") ||
    el.getAttribute("data-value") ||
    labelText(el) ||
    textOf(el) ||
    el.value ||
    ""
  );
}

function isChecked(el) {
  return el.tagName === "INPUT" ? el.checked : el.getAttribute("aria-checked") === "true";
}

/* The one option that fits, or null (see pickAnswer in matcher.js). "Course"
   may list degrees, branches, or both: "B.Tech (CSE)". "Gender" may offer "Mr"
   and "Ms", like "Title". */
const DEGREE_KEYS = ["degreeMajor", "major", "degree"];

function pickOption(options, p, key) {
  const texts = options.map(optionText);
  const keys = DEGREE_KEYS.includes(key) ? [key, ...DEGREE_KEYS] : [key];
  let index = key === "salutation" ? -1 : pickAnswer(texts, keys.map((k) => p[k]).filter(Boolean));
  if (index < 0 && /^(salutation|gender)$/.test(key)) index = pickTitle(texts, p.salutation || "");
  return index < 0 ? null : options[index];
}

function fillRadios(questions, p, overwrite) {
  let filled = 0;
  for (const { group, key } of questions) {
    if (!p[key]) continue;
    if (!overwrite && group.options.some(isChecked)) continue;
    const choice = pickOption(group.usable, p, key);
    if (!choice || isChecked(choice)) continue;
    choice.click();
    filled++;
  }
  return filled;
}

/* ---------- Drop-down questions in Google Forms and Microsoft Forms ----------
   Built from <div>s, so the list has to be opened and an answer clicked, as a
   person would. Google keeps the answers inside the list all the time.
   Microsoft adds them to the page only while the list is open. */

const OPTION = '[role="option"]';

/* The answer a list shows, or "". Google marks it as selected, and its
   "Choose" has an empty value. Microsoft puts an answer in a labelled <span>. */
function listAnswer(list) {
  const chosen = list.querySelector(`${OPTION}[aria-selected="true"]`);
  if (chosen) return chosen.getAttribute("data-value") || "";
  const shown = list.querySelector("[aria-label]");
  return shown ? textOf(shown) : "";
}

/* Waits until `ready` gives something, for two seconds at most. */
async function waitFor(ready) {
  for (const end = Date.now() + 2000; ; ) {
    const found = ready();
    if (found || Date.now() > end) return found;
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
}

/* True if it picked an answer, false if it left the list as it was, null if the
   list won't open. */
async function fillList(list, p, key, overwrite) {
  const isGoogle = list.getAttribute("role") === "listbox";
  const before = new Set(document.querySelectorAll(OPTION));
  const options = () =>
    isGoogle
      ? [...list.querySelectorAll(OPTION)].filter((o) => o.getAttribute("data-value"))
      : [...document.querySelectorAll(OPTION)].filter((o) => !before.has(o));
  const isOpen = () => list.getAttribute("aria-expanded") === "true";
  // Google's list opens only when the answer it shows is clicked.
  const press = () => ((isGoogle && list.querySelector(`${OPTION}[aria-selected="true"]`)) || list).click();

  // The answer to pick, or null if none fits or the list already shows it.
  const find = () => {
    const option = pickOption(options(), p, key);
    return option && optionText(option).trim() !== listAnswer(list).trim() ? option : null;
  };

  if (isOpen()) return false; // the user is choosing
  // Google complains about a required list that was opened and left empty.
  if (isGoogle && !find()) return false;

  press();
  if (!(await waitFor(() => isOpen() && options().length))) return null;
  const isTaken = !overwrite && options().some((o) => o.getAttribute("aria-selected") === "true");
  const choice = isTaken ? null : find();
  if (!choice) {
    press();
    await waitFor(() => !isOpen());
    return false;
  }
  const answer = optionText(choice).trim();
  choice.click();
  await waitFor(() => !isOpen() && listAnswer(list).trim() === answer);
  if (isOpen()) press();
  return listAnswer(list).trim() === answer;
}

async function fillLists(lists, p, overwrite) {
  let filled = 0;
  for (const { el, key } of lists) {
    const done = await fillList(el, p, key, overwrite);
    if (done === null) break; // the others won't open either
    if (done) filled++;
  }
  return filled;
}

/* ---------- Reading the whole page ---------- */

/* Titles of a section. In Google Forms a question is a heading too, but of
   level 3. In Microsoft Forms both are level 2. */
const HEADING = 'h2, h3, h4, h5, h6, legend, [role="heading"][aria-level="2"]';

/* Enough for a title. Boxes are checked by visible.js. */
function isVisible(el) {
  const { width, height } = el.getBoundingClientRect();
  const { visibility, opacity } = getComputedStyle(el);
  return (width > 0 || height > 0) && visibility !== "hidden" && opacity !== "0";
}

function isSectionTitle(el) {
  if (!isVisible(el) || el.closest('[data-automation-id="questionItem"]')) return false;
  // The <legend> of round buttons is their question.
  const ticks = `${RADIO}, [type="checkbox"], [role="checkbox"]`;
  return el.tagName !== "LEGEND" || boxesIn(el.parentElement).some((box) => !box.matches(ticks));
}

function takesText(el) {
  const type = (el.getAttribute("type") || el.type || "text").toLowerCase();
  return el.tagName === "SELECT" || !SKIP_TYPES.has(type);
}

/* Section titles, boxes, lists and round-button questions in page order, each
   with its profile key (see matchForm). Leaves out what the user can't see, and counts
   the questions that are just covered. */
function readPage() {
  const reachable = onlyReachable(deepCollect(ANY_BOX));
  const groups = new Map(radioGroups().map((group) => [group.options[0], group]));
  const items = [];
  let root = document;
  for (const el of deepCollect(`${HEADING}, ${ANY_BOX}`)) {
    if (el.getRootNode() !== root) {
      // The last heading says nothing about a part with its own shadow root.
      root = el.getRootNode();
      items.push({ isHeading: true, level: 0, question: "" });
    }
    const group = groups.get(el);
    if (group) {
      const usable = group.options.filter((option) => reachable.has(option));
      if (usable.length) items.push({ group: { ...group, usable }, isChoice: true, ...describeGroup(group) });
    } else if (el.matches(HEADING)) {
      const level = Number(el.getAttribute("aria-level") || el.tagName[1]) || 9; // <legend>
      if (isSectionTitle(el)) items.push({ isHeading: true, level, question: textOf(el) });
    } else if (!el.matches(RADIO) && takesText(el) && reachable.has(el)) {
      items.push({ el, isChoice: isList(el) || el.tagName === "SELECT", ...describeBox(el) });
    }
  }
  const keys = matchForm(items);
  const uncovered = onlyUncovered(items.flatMap(({ el, group }, i) => (keys[i] ? el || group.usable : [])));
  const found = items.map(({ group, ...item }, i) => ({
    ...item,
    key: keys[i],
    group: group && { ...group, usable: group.usable.filter((option) => uncovered.has(option)) },
  })).filter(({ el, group, key }) => !key || (group ? group.usable.length : uncovered.has(el)));
  return { items: found, covered: items.length - found.length };
}

/* ---------- Main ---------- */

/* A drop-down list showing "Select" or "--None--" has no answer yet. */
function isAnswered(el) {
  if (isList(el)) return listAnswer(el) !== "";
  if (!el.value || !el.value.trim()) return false;
  const shown = el.tagName === "SELECT" && el.options[el.selectedIndex];
  return !shown || !/^\W*$|^\W*(please\s+)?(select|choose|pick)\b|^\W+none\b/i.test(shown.text);
}

function applyValue(el, p, key, value = p[key]) {
  const type = (el.getAttribute("type") || el.type || "text").toLowerCase();
  if (el.tagName === "SELECT") return fillSelect(el, p, key);
  if (type === "date") {
    const iso = normaliseDate(value);
    if (!iso) return false;
    setNativeValue(el, iso);
    return true;
  }
  const { question, attributes, notes } = describeBox(el);
  setNativeValue(el, formatDate(value, `${attributes} ${question} ${notes}`));
  return true;
}

/* A form with a single address box wants all of the address in it. */
function wantsWholeAddress({ el, key, question }, items) {
  return (
    Boolean(el) && key in ADDRESS_PARTS &&
    (addressParts(question) !== "" ||
      (!items.some((item) => ADDRESS_PARTS[key].includes(item.key)) && !/street|\bline\b/i.test(coreOf(question))))
  );
}

/* The details one question may need. A list called "Course" can hold degrees,
   branches or both, and "Gender" can offer "Mr" and "Ms". */
function detailsFor(item, items) {
  const { el, group, key, isChoice } = item;
  if (wantsWholeAddress(item, items)) return [key, ...ADDRESS_PARTS[key]];
  if (isChoice && DEGREE_KEYS.includes(key)) return DEGREE_KEYS;
  if (isChoice && key === "gender") {
    const answers = group ? group.usable : [...(el.options || el.querySelectorAll(OPTION))];
    // Microsoft's list shows its answers only while it is open.
    if (!answers.length || offersTitles(answers.map(optionText))) return [key, "salutation"];
  }
  return [key];
}

/* What this page asks for, for the popup to show before anything is filled. Null if
   it is no page of the user's, see isOwnPage. */
function scanPage() {
  if (!isOwnPage()) return null;
  const putBack = keepPlace();
  let page;
  try {
    page = readPage();
  } finally {
    putBack();
  }
  const { items, covered } = page;
  const boxes = items
    .filter((item) => item.key)
    .map((item) => ({
      key: item.key,
      details: detailsFor(item, items),
      isAnswered: item.group ? item.group.options.some(isChecked) : isAnswered(item.el),
      isInView: isInView(item.el || item.group.usable[0]),
    }));
  return { boxes, covered, otherSite: otherSite() };
}

/* `p` holds the details that the popup handed over for this page. */
function fillForm(p, { overwrite } = {}) {
  // Read every box before typing: what one means can depend on the others.
  const { items } = readPage();
  let filled = 0;
  const lists = [];
  for (const item of items) {
    const { el, question, key } = item;
    if (!el || !p[key] || (isAnswered(el) && !overwrite)) continue;
    const value = wantsWholeAddress(item, items) ? wholeAddress(p, key) : p[key];
    if (isList(el)) lists.push({ el, key }); // needs time, so fillPage does these
    else if (addressParts(question) && !/\d{5}/.test(value)) continue; // no PIN saved
    else if (applyValue(el, p, key, value)) filled++;
  }
  filled += fillRadios(items.filter((item) => item.group), p, overwrite);
  return { filled, lists };
}

/* Looking at a box may scroll the page, and Google's lists and round buttons take
   the keyboard too. Notes where both are now, and returns a function that puts them
   back before the user sees a thing. */
function keepPlace() {
  const focused = document.activeElement;
  const places = new Map();
  for (const el of [...deepCollect(ANY_BOX), document.documentElement]) {
    // Out of the page too, if it is a frame: looking into it scrolls the page around it.
    const outer = (node) => parentOf(node) || (node.ownerDocument.defaultView || window).frameElement;
    for (let node = el; node && !places.has(node); node = outer(node)) places.set(node, [node.scrollLeft, node.scrollTop]);
  }
  return () => {
    const active = document.activeElement;
    if (active && active !== focused) {
      active.blur();
      if (focused && focused !== document.body) focused.focus({ preventScroll: true });
    }
    for (const [node, [left, top]] of places) {
      if (node.scrollLeft !== left || node.scrollTop !== top) node.scrollTo({ left, top, behavior: "instant" });
    }
  };
}

/* Returns how many boxes it filled. A second press waits for the first: two at once
   would close each other's lists. */
let lastFill = Promise.resolve();
function fillPage(details, overwrite) {
  lastFill = lastFill.catch(() => {}).then(() => fillOnce(details, overwrite));
  return lastFill;
}

async function fillOnce(details, overwrite) {
  const putBack = keepPlace();
  try {
    const { filled, lists } = isOwnPage() ? fillForm(details, { overwrite }) : { filled: 0, lists: [] };
    return filled + (await fillLists(lists, details, overwrite));
  } finally {
    putBack();
  }
}
