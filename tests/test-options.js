/* Import and Export on the profile page, run against the real options.html and
   options.js. Needs jsdom: npm install */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "options.html"), "utf8").replace(/<script.*?<\/script>/g, "");
const code = ["profile.js", "options.js"].map((file) => fs.readFileSync(path.join(root, file), "utf8")).join("\n");

function openPage(store) {
  const { window } = new JSDOM(html, { runScripts: "outside-only", url: "https://example.com/" });
  const files = [];
  window.chrome = { storage: { local: {
    get: (keys, done) => done(structuredClone(store)),
    set: (values, done) => { Object.assign(store, structuredClone(values)); done(); },
  } } };
  window.Blob = class { constructor(parts) { files.push(parts.join("")); } };
  window.URL.createObjectURL = () => "blob:test";
  window.URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = () => {}; // jsdom can't download
  window.eval(code);

  const byId = (id) => window.document.getElementById(id);
  return {
    keys: () => [...window.document.querySelectorAll("#form input, #form textarea")].map((el) => el.id),
    box: (id) => byId(id).value,
    type: (id, value) => { byId(id).value = value; byId(id).dispatchEvent(new window.Event("input")); },
    closeAsksFirst: () => !window.dispatchEvent(new window.Event("beforeunload", { cancelable: true })),
    click: (id) => byId(id).click(),
    status: () => byId("saved").textContent,
    exportFile: () => { byId("export").click(); return files.at(-1); },
    importFile: async (text) => {
      Object.defineProperty(byId("importFile"), "files", { value: [{ text: async () => text }], configurable: true });
      byId("importFile").dispatchEvent(new window.Event("change"));
      await new Promise((done) => setTimeout(done, 0));
    },
  };
}

const tests = {
  "save stores the boxes": async () => {
    const store = {};
    const page = openPage(store);
    page.type("fullName", " Asha Rao ");
    page.click("save");
    return store.profile.fullName === "Asha Rao" && page.status() === "Saved.";
  },
  "closing the page with typing that isn't saved asks first": async () => {
    const page = openPage({ profile: { city: "Pune" } });
    const atFirst = page.closeAsksFirst();
    page.type("fullName", "Asha Rao");
    const afterTyping = page.closeAsksFirst();
    page.click("save");
    const afterSaving = page.closeAsksFirst();
    page.type("fullName", "Asha");
    await page.importFile('{"city":"Vellore"}');
    return !atFirst && afterTyping && !afterSaving && !page.closeAsksFirst();
  },
  "import fills the boxes and saves": async () => {
    const store = {};
    const page = openPage(store);
    await page.importFile('{"fullName":"Asha Rao","cgpa":9.1}');
    return page.box("fullName") === "Asha Rao" && store.profile.fullName === "Asha Rao" &&
      store.profile.cgpa === "9.1" && page.status() === "Imported 2 details.";
  },
  "import replaces old values and keeps the rest": async () => {
    const store = { profile: { email: "old@example.com", city: "Pune" } };
    await openPage(store).importFile('{"email":"new@example.com"}');
    return store.profile.email === "new@example.com" && store.profile.city === "Pune";
  },
  "import keeps typing that was not saved yet": async () => {
    const store = {};
    const page = openPage(store);
    page.type("city", "Pune");
    await page.importFile('{"fullName":"Asha Rao"}');
    return page.box("city") === "Pune" && store.profile.city === "Pune";
  },
  "a blank value in the file erases nothing": async () => {
    const store = { profile: { phone: "12345" } };
    await openPage(store).importFile('{"phone":"  ","fullName":"Asha Rao"}');
    return store.profile.phone === "12345";
  },
  "unknown keys are ignored": async () => {
    const store = {};
    await openPage(store).importFile('{"fullName":"Asha Rao","password":"x","apiKey":"y"}');
    return !("password" in store.profile) && !("apiKey" in store.profile);
  },
  "a wrong file changes nothing": async () => {
    for (const text of ["not json", "", "null", "[1,2]", '{"name":"package"}', '{"fullName":{"a":1}}']) {
      const store = { profile: { city: "Pune" } };
      const page = openPage(store);
      await page.importFile(text);
      if (JSON.stringify(store) !== '{"profile":{"city":"Pune"}}') return false;
      if (page.status() !== "No profile details found in that file.") return false;
    }
    return true;
  },
  "export has only what is filled in": async () => {
    const page = openPage({ profile: { fullName: "Asha Rao", city: "", password: "x" } });
    return page.exportFile() === '{\n  "fullName": "Asha Rao"\n}';
  },
  "AI-PROMPT.md asks for every detail that is safe to tell an AI chat": async () => {
    // With these, someone could reach the user or pose as them.
    const keptBack = ["dateOfBirth", "aadhaarLast4", "email", "collegeEmail", "phone", "address", "addressLine2", "zip",
      "permanentAddress", "permanentZip", "registrationNumber"];
    const prompt = fs.readFileSync(path.join(root, "AI-PROMPT.md"), "utf8");
    const asked = [...prompt.matchAll(/^\[(\w+)\] /gm)].map((match) => match[1]);
    const wanted = openPage({}).keys().filter((key) => !keptBack.includes(key));
    const store = {};
    await openPage(store).importFile(JSON.stringify(Object.fromEntries(asked.map((key) => [key, "x"]))));
    return asked.length > 0 && asked.join() === wanted.join() && Object.keys(store.profile).filter((key) => store.profile[key]).length === asked.length;
  },
  "an exported file imports back the same": async () => {
    const profile = { fullName: "Asha Rao", internshipDescription: 'Line 1\n"Line 2"' };
    const store = {};
    await openPage(store).importFile(openPage({ profile }).exportFile());
    return Object.keys(profile).every((key) => store.profile[key] === profile[key]);
  },
};

(async () => {
  let passed = 0;
  for (const [name, run] of Object.entries(tests)) {
    const ok = await run().catch((e) => { console.log("  " + e.message); return false; });
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
    if (ok) passed++;
  }
  const total = Object.keys(tests).length;
  console.log(`${passed}/${total} passed`);
  process.exit(passed === total ? 0 : 1);
})();
