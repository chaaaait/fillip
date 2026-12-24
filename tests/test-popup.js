/* The popup and what it hands to a page: the real popup.html and popup.js, with a
   copy of Chrome's functions that writes down everything a page is given. */
const { JSDOM } = require("jsdom");
const { read, loadPage } = require("./load-page.js");

const ASHA = {
  fullName: "Asha Rao", salutation: "Ms.", email: "asha.rao@example.com", phone: "9876543210", city: "Vellore",
  degree: "B.Tech", major: "Computer Science", cgpa: "8.90", registrationNumber: "23ABC0000",
};
const boxes = (...labels) => labels.map((label, i) => `<label>${label} <input id="b${i}"></label>`).join("");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/* `frames` holds the HTML of the page and of the frames that Chrome gives access to.
   `lie` replaces what the page says it asks for. */
async function openPopup({ frames, profile = ASHA, url = "https://forms.example.com/apply", status = "complete", lie }) {
  const open = frames.map((html, i) => ({ documentId: `page${i}`, w: loadPage(html, { scripts: false }) }));
  if (lie) Object.assign(open[0].w, { scanPage: () => lie, fillPage: () => 1 });
  const log = []; // in order: "locked", "loaded", and the details that were given
  const run = async ({ documentId, w }, { files, func, args = [] }) => {
    if (args.length) log.push(args[0]);
    if (files) {
      log.push("loaded");
      for (const file of files) w.eval(read(file));
      return { documentId, result: null };
    }
    return { documentId, result: await w.eval(`(${func})(...${JSON.stringify(args)})`) };
  };

  const { window } = new JSDOM(read("popup.html").replace(/<script.*?<\/script>/g, ""), { runScripts: "outside-only", url: "https://popup.example.com/" });
  const tabs = [];
  window.chrome = {
    storage: { local: { get: async () => structuredClone({ profile }), setAccessLevel: async ({ accessLevel }) => log.push(accessLevel) } },
    tabs: { query: async () => [{ id: 7, url, status }], create: ({ url }) => tabs.push(url) },
    runtime: { openOptionsPage: () => tabs.push("options") },
    scripting: {
      executeScript: async ({ target, ...order }) => {
        if (!open.length) throw new Error("Cannot access contents of the page.");
        const wanted = target.allFrames ? open : open.filter(({ documentId }) => target.documentIds.includes(documentId));
        if (!wanted.length) throw new Error("No document with that id.");
        return Promise.all(wanted.map((frame) => run(frame, order)));
      },
    },
  };
  window.eval(`${read("profile.js")}\n${read("popup.js")}`);
  await wait(60);

  const { document } = window;
  const text = (id) => document.getElementById(id).textContent.trim();
  return {
    text, tabs, open, log,
    listed: () => [...document.querySelectorAll("#details label")].map((label) => label.textContent),
    untick: (key) => document.querySelector(`#details [value="${key}"]`).click(),
    press: async (id) => { document.getElementById(id).click(); await wait(60); return text("status"); },
    isOff: (id) => document.getElementById(id).disabled,
    isHidden: (id) => document.getElementById(id).hidden,
    given: () => log.filter((entry) => typeof entry === "object"),
    values: (i = 0) => [...open[i].w.document.querySelectorAll("input")].map((el) => el.value),
  };
}

const same = (got, want) => JSON.stringify(got) === JSON.stringify(want) || console.log(`  got ${JSON.stringify(got)}`);

const tests = {
  "lists what the page asks for, before the page gets anything": async () => {
    const popup = await openPopup({ frames: [boxes("Phone", "Full name", "Father's name", "Favourite colour", "PIN code")] });
    return same([popup.text("site"), popup.listed(), popup.text("missing"), popup.given(), popup.values().join("")],
      ["forms.example.com", ["Full name", "Phone"], "Not in your profile: PIN / ZIP code", [], ""]);
  },
  "the page gets those details and no others": async () => {
    const popup = await openPopup({ frames: [boxes("Phone", "Full name", "Father's name")] });
    const status = await popup.press("fill");
    return same([popup.given(), popup.values(), status],
      [[{ phone: ASHA.phone, fullName: ASHA.fullName }], [ASHA.phone, ASHA.fullName, ""], "Filled 2 boxes. Read them before you submit."]);
  },
  "an unticked detail stays here": async () => {
    const popup = await openPopup({ frames: [boxes("Phone", "Full name", "Degree and specialization")] });
    popup.untick("phone");
    popup.untick("major");
    await popup.press("fill");
    return same([popup.listed(), popup.given(), popup.values()],
      [["Full name", "Phone", "Degree", "Branch / specialisation"], [{ fullName: ASHA.fullName }], ["", ASHA.fullName, ""]]);
  },
  "nothing is given for a box that has an answer, unless you replace it": async () => {
    const popup = await openPopup({ frames: [boxes("Phone", "Full name").replace('id="b0"', 'id="b0" value="12345"')] });
    await popup.press("fill");
    const first = [popup.given(), popup.values()];
    await popup.press("overwrite");
    return same([...first, popup.values()], [[{ fullName: ASHA.fullName }], ["12345", ASHA.fullName], [ASHA.phone, ASHA.fullName]]);
  },
  "both halves of a combined answer are listed": async () => {
    const popup = await openPopup({ frames: [boxes("Degree and specialization", "Name (Mr./Ms.)")] });
    await popup.press("fill");
    return same([popup.listed(), popup.values()],
      [["Full name", "Title", "Degree", "Branch / specialisation"], ["B.Tech in Computer Science", "Ms. Asha Rao"]]);
  },
  "what a box out of view asks for is listed apart": async () => {
    const popup = await openPopup({ frames: [boxes("Full name", "City", "Phone", "City").replace('id="b2"', 'id="b2" data-at="0 5000 200 30"')] });
    const list = popup.text("details");
    const status = await popup.press("fill");
    return same([list, status], ["Full nameCityNot in view right now:Phone", "Filled 4 boxes. Read them before you submit."]);
  },
  "nothing in view: all of it is listed apart": async () => {
    const popup = await openPopup({ frames: [boxes("Phone").replace('id="b0"', 'id="b0" data-at="0 5000 200 30"')] });
    return same([popup.text("details"), popup.isOff("fill")], ["Not in view right now:Phone", false]);
  },
  "saved details are locked away before anything is loaded into the page": async () => {
    const popup = await openPopup({ frames: [boxes("Full name")] });
    return same(popup.log, ["TRUSTED_CONTEXTS", "loaded"]);
  },
  "a frame of the same site is filled too, each with its own details": async () => {
    const popup = await openPopup({ frames: [boxes("Full name"), boxes("Phone")] });
    const status = await popup.press("fill");
    return same([popup.given(), popup.values(0), popup.values(1), status],
      [[{ fullName: ASHA.fullName }, { phone: ASHA.phone }], [ASHA.fullName], [ASHA.phone], "Filled 2 boxes. Read them before you submit."]);
  },
  "a page that moved on gets nothing": async () => {
    const popup = await openPopup({ frames: [boxes("Full name")] });
    // Chrome takes the old id for the new page, so make this do the same.
    const old = popup.open[0];
    popup.open[0] = { documentId: "next", w: loadPage(boxes("Full name")) };
    popup.open.filter = (test) => (test(old) ? [popup.open[0]] : []);
    const status = await popup.press("fill");
    return same([status, popup.given(), popup.values()], ["The page has changed. Open Fillip again.", [], [""]]);
  },
  "a page that isn't encrypted gets a warning": async () => {
    const seen = [];
    for (const url of ["http://forms.example.com/", "https://forms.example.com/", "http://localhost:3000/", "http://127.0.0.1/", "http://localhost.example.com/"]) {
      const popup = await openPopup({ frames: [boxes("Full name")], url });
      seen.push([/isn't secure/.test(popup.text("warning")), popup.text("fill")]);
    }
    const [warned, fine] = [[true, "Fill it anyway"], [false, "Fill this page"]];
    return same(seen, [warned, fine, fine, fine, warned]);
  },
  "a form of another site is offered in its own tab": async () => {
    const popup = await openPopup({ frames: ['<iframe src="https://jobs.example.org/apply?id=1" data-at="0 0 600 500"></iframe>'] });
    popup.text("frameSite") && (await popup.press("openFrame"));
    return same([popup.text("frameSite"), popup.tabs, popup.isOff("fill")], ["jobs.example.org", ["https://jobs.example.org/apply?id=1"], true]);
  },
  "a page that lies gets nothing that isn't in the list, and can't have any address opened": async () => {
    const box = { key: "phone", details: ["phone", "oldEmail"], isAnswered: false, isInView: true };
    const seen = [];
    for (const otherSite of ["javascript:alert(1)", "chrome://settings/", "file:///C:/", 7]) {
      const popup = await openPopup({
        frames: [""], profile: { ...ASHA, oldEmail: "old@example.com" }, lie: { boxes: [box], covered: 0, otherSite },
      });
      const listed = popup.listed();
      await popup.press("fill");
      seen.push([listed, popup.given(), popup.isHidden("frame")]);
    }
    return same(seen, seen.map(() => [["Phone"], [{ phone: ASHA.phone }], true]));
  },
  "a cookie notice over the form is named as the reason": async () => {
    const notice = '<div data-at="0 0 900 9000" style="background-color: rgb(20, 20, 20)">Cookies?</div>';
    const popup = await openPopup({ frames: [boxes("Full name", "Phone") + notice] });
    return same([popup.text("asks"), popup.isOff("fill")],
      ["has something in front of its form, such as a cookie notice. Close it, then open Fillip again.", true]);
  },
  "a form that turns up late is still found": async () => {
    const popup = await openPopup({ frames: ["<p>One moment</p>"] });
    const first = [popup.text("asks"), popup.isOff("fill")];
    popup.open[0].w.document.body.innerHTML = boxes("Phone");
    await wait(700);
    return same([...first, popup.listed(), popup.isOff("fill"), await popup.press("fill")],
      ["asks for nothing that you have saved.", true, ["Phone"], false, "Filled 1 box. Read them before you submit."]);
  },
  "a page that has only just begun to load": async () => {
    const popup = await openPopup({ frames: [], status: "loading" });
    return same([popup.text("asks"), popup.isOff("fill")], ["This page is still loading. Open Fillip again in a moment.", true]);
  },
  "nothing saved: says so and leaves the page alone": async () => {
    const popup = await openPopup({ frames: [boxes("Full name")], profile: { fullName: "", city: "" } });
    return same([popup.text("asks"), popup.isOff("fill"), popup.log], ["No details saved yet. Press Edit profile to start.", true, ["TRUSTED_CONTEXTS"]]);
  },
  "a page that Chrome keeps closed": async () => {
    const popup = await openPopup({ frames: [], url: "chrome://settings/" });
    return same([popup.text("asks"), popup.isOff("fill"), popup.isOff("overwrite")], ["Fillip can't work on this page. Open a form first.", true, true]);
  },
};

(async () => {
  let passed = 0;
  for (const [name, run] of Object.entries(tests)) {
    const ok = await run().catch((e) => console.log("  " + e.stack));
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
    if (ok) passed++;
  }
  const total = Object.keys(tests).length;
  console.log(`${passed}/${total} passed`);
  process.exit(passed === total ? 0 : 1);
})();
