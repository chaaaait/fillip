/* Whole pages, run through the real matcher.js and content.js: round buttons,
   drop-down lists, and questions that depend on the rest of the page. */
const { loadPage, fillNow, press } = require("./load-page.js");

const PROFILE = { college: "VIT Vellore", hasInternship: "Yes", gender: "" };

// Google Forms: div role=radio inside role=radiogroup, question via aria-labelledby.
const GOOGLE = `
<div role="listitem">
  <div role="heading" id="q1">Campus</div>
  <div role="radiogroup" aria-labelledby="q1">
    <div role="radio" aria-checked="false" data-value="Amaravati" aria-label="Amaravati"></div>
    <div role="radio" aria-checked="false" data-value="Chennai" aria-label="Chennai"></div>
    <div role="radio" aria-checked="false" data-value="Vellore" aria-label="Vellore"></div>
  </div>
</div>
<div role="listitem">
  <div role="heading" id="q2">Have You Completed Any Internship?</div>
  <div role="radiogroup" aria-labelledby="q2">
    <div role="radio" aria-checked="false" data-value="Yes" aria-label="Yes"></div>
    <div role="radio" aria-checked="false" data-value="No" aria-label="No"></div>
  </div>
</div>
<div role="listitem">
  <div role="heading" id="q3">Gender</div>
  <div role="radiogroup" aria-labelledby="q3">
    <div role="radio" aria-checked="false" aria-label="Male"></div>
    <div role="radio" aria-checked="false" aria-label="Female"></div>
  </div>
</div>`;

// Native radios: fieldset/legend, labels; one group already answered.
const NATIVE = `
<form>
  <fieldset><legend>Have you done any internship</legend>
    <label><input type="radio" name="intern" value="y"> Yes</label>
    <label><input type="radio" name="intern" value="n"> No</label>
  </fieldset>
  <fieldset><legend>Campus</legend>
    <label><input type="radio" name="campus" value="che" checked> Chennai</label>
    <label><input type="radio" name="campus" value="vel"> Vellore</label>
  </fieldset>
</form>`;

function load(html) {
  const w = loadPage(html);
  // Google Forms toggles aria-checked in its own click handler; mimic it.
  w.document.addEventListener("click", (e) => {
    const r = e.target.closest && e.target.closest('[role="radio"]');
    if (!r) return;
    r.parentElement.querySelectorAll('[role="radio"]').forEach((x) => x.setAttribute("aria-checked", "false"));
    r.setAttribute("aria-checked", "true");
  });
  return w;
}

const checks = [];
function expect(name, got, want) {
  checks.push({ name, ok: JSON.stringify(got) === JSON.stringify(want), got, want });
}

{
  const w = load(GOOGLE);
  const res = fillNow(w, PROFILE);
  const picked = [...w.document.querySelectorAll('[role="radio"][aria-checked="true"]')].map((r) => r.getAttribute("aria-label"));
  expect("Google: Campus=Vellore, Internship=Yes, Gender untouched", picked, ["Vellore", "Yes"]);
  expect("Google: count", res.filled, 2);
}
{
  const w = load(NATIVE);
  const res = fillNow(w, PROFILE);
  const picked = [...w.document.querySelectorAll("input:checked")].map((r) => r.value);
  expect("Native: Internship=Yes, answered Campus kept", picked, ["y", "che"]);
  expect("Native: count", res.filled, 1);
  const res2 = fillNow(w, PROFILE, true);
  const picked2 = [...w.document.querySelectorAll("input:checked")].map((r) => r.value);
  expect("Native overwrite: Campus -> Vellore", picked2, ["y", "vel"]);
}

{
  // "male" is inside "female": the exact match must win.
  const w = load(GOOGLE);
  fillNow(w, Object.assign({}, PROFILE, { gender: "Male" }));
  const g = [...w.document.querySelectorAll('[aria-labelledby="q3"] [aria-checked="true"]')].map((r) => r.getAttribute("aria-label"));
  expect("Google: Gender=Male, not Female", g, ["Male"]);
}

{
  // Yes/No radios: "0" backlogs -> No; Nationality "Indian" vs "Others".
  const html = `
  <div role="radiogroup" aria-label="Nationality">
    <div role="radio" aria-checked="false" aria-label="Indian"></div>
    <div role="radio" aria-checked="false" aria-label="Others"></div>
  </div>
  <div role="radiogroup" aria-label="History of backlogs">
    <div role="radio" aria-checked="false" aria-label="Yes"></div>
    <div role="radio" aria-checked="false" aria-label="No"></div>
  </div>
  <div role="radiogroup" aria-label="Active Arrears/Backlogs">
    <div role="radio" aria-checked="false" aria-label="Yes"></div>
    <div role="radio" aria-checked="false" aria-label="No"></div>
  </div>`;
  const w = load(html);
  const res = fillNow(w, { nationality: "Indian", backlogHistory: "No", backlogs: "0" });
  const picked = [...w.document.querySelectorAll('[aria-checked="true"]')].map((r) => r.getAttribute("aria-label"));
  expect("Nationality=Indian, History=No, Active(0)=No", picked, ["Indian", "No", "No"]);
  expect("Yes/No count", res.filled, 3);
}

{
  // Text box: the combined answer is built from the two saved values.
  const w = load(`<div id="d1">Degree &amp; specialization *</div><input type="text" aria-labelledby="d1">`);
  const box = w.document.querySelector("input");
  fillNow(w, { degree: "B.Tech", major: "Computer Science and Engineering" });
  expect("Degree & specialization combined", box.value, "B.Tech in Computer Science and Engineering");
}

{
  // Microsoft Forms: the question is tied to its box, and the form's title is
  // six steps up. The title must neither answer a question nor block one.
  const ms = (title, questions) => `
  <div><div>${title}</div><div id="list">${questions.map(([q, hint, type], i) => `
    <div data-automation-id="questionItem">
      <div id="Q${i}"><span>${i + 1}.</span><span>${q}</span><span>${type || "Single line text."}</span></div>
      <div><div><span><input type="text" placeholder="${hint || "Enter your answer"}" aria-label="Single line text" aria-labelledby="Q${i}"></span></div></div>
    </div>`).join("")}</div></div>`;
  const values = (w) => [...w.document.querySelectorAll("input")].map((i) => i.value);
  const me = { fullName: "Asha Rao", registrationNumber: "23ABC0000", college: "VIT Vellore", email: "asha.rao@example.com", dateOfBirth: "05/08/2005" };

  const w = load(ms("Enrollment Form, Example College", [["Name"], ["Signature"], ["Any comments"], ["Father's Name"], ["Email address"]]));
  fillNow(w, me);
  expect("Microsoft: unknown questions stay blank", values(w), ["Asha Rao", "", "", "", "asha.rao@example.com"]);

  const w2 = load(ms("Research Internship Form", [["Name"], ["Registration Number"]]));
  fillNow(w2, me);
  expect("Microsoft: \"Research\" in the title blocks nothing", values(w2), ["Asha Rao", "23ABC0000"]);

  // Its date box is a text box that says which order it wants.
  const w3 = load(ms("Form", [
    ["Date of Birth", "Please input date (M/d/yyyy)", "Date."],
    ["Date of Birth", "Please input date (dd-MM-yyyy)", "Date."],
    ["Date of Birth (YYYY-MM-DD)"], ["DOB in DDMMYYYY"], ["Date of Birth"],
  ]));
  fillNow(w3, me);
  expect("Dates are written the way the box asks", values(w3), ["8/5/2005", "05-08-2005", "2005-08-05", "05082005", "05/08/2005"]);
}

{
  // Google calls a date box just "Date", in the user's language. The question
  // labels the part of the page around it.
  const google = (question, i) => `<div><div id="t${i}">${question}</div>
    <div aria-labelledby="t${i}"><div><input type="date" aria-labelledby="d${i}"></div><div id="d${i}">Datum</div></div></div>`;
  const w = load(google("Date Of Birth *", 1) + google("Expected Date Of Joining *", 2) + `
    <section aria-labelledby="s"><h2 id="s">Personal details</h2>
    <label>Date of birth <input type="date"></label><label>Hobby <input type="text"></label></section>`);
  fillNow(w, { dateOfBirth: "05/08/2005" });
  expect("Google: date of birth with a calendar", [...w.document.querySelectorAll("[type=date]")].map((i) => i.value), ["2005-08-05", "", "2005-08-05"]);
}

{
  // Google's "Other: ____" box sits among the options. Typing there picks "Other".
  const w = load(`<div role="listitem"><div id="g1">Which do you use as your personal mobile phone?</div>
  <div role="radiogroup" aria-labelledby="g1">
    <div><div role="radio" aria-checked="false" aria-label="Android phone"></div><span>Android phone</span></div>
    <div><div role="radio" aria-checked="false" aria-label="Other"></div><span>Other:</span><div><div><input type="text" aria-label="Other response"></div></div></div>
  </div></div>`);
  const res = fillNow(w, { phone: "9876543210" });
  expect("Google: the \"Other\" box stays blank", [w.document.querySelector("input").value, res.filled], ["", 0]);
}

{
  // Boxes with no label of their own are read from the text right beside them.
  const w = load(`<h1>College Registration</h1><section>
  <div><p>Email</p><div><input id="a"></div></div>
  <div><p>Comments</p><div><input id="b"></div></div>
  <table><tr><td>Mobile no.</td><td><input id="c"></td></tr></table>
  <label>State <select id="d"><option value="">Choose</option><option>Kerala</option><option>Tamil Nadu</option></select></label></section>`);
  fillNow(w, { email: "asha.rao@example.com", phone: "9876543210", state: "Tamil Nadu", college: "VIT Vellore", registrationNumber: "23ABC0000" });
  expect("No label: nearby text only", ["a", "b", "c", "d"].map((id) => w.document.getElementById(id).value), ["asha.rao@example.com", "", "9876543210", "Tamil Nadu"]);
}

{
  // Hand-written pages: labels tied to nothing, everything on one level, or two
  // questions in one table row. The words right before a box are its question.
  const w = load(`<h1>College Registration</h1><form>
  <label>Father Name</label><input name="fname"><small>Never shared by email</small>
  <label>Name</label><input name="name"><br>
  Mobile No: <input name="m"><br>
  <b>Club</b> <input name="club_name"><br>
  Gender: <input type="radio" name="g" value="Male"> Male <input type="radio" name="g" value="Female"> Female<br>
  <table><tr><td>College</td><td><input name="c"></td><td>Mother's phone</td><td><input name="p2"></td></tr></table>
  <div><input name="x1" placeholder="Email"></div><div><input name="x2" placeholder="Your message"></div>
  <input type="submit" value="Send"></form>`);
  fillNow(w, { fullName: "Asha Rao", phone: "9876543210", gender: "Female", college: "VIT Vellore", email: "asha.rao@example.com" });
  expect("Hand-written page: each box reads its own words",
    [...w.document.querySelectorAll("input:not([type])")].map((i) => i.value),
    ["", "Asha Rao", "9876543210", "", "VIT Vellore", "", "asha.rao@example.com", ""]);
  expect("Hand-written page: round buttons", w.document.querySelector("[name=g]:checked").value, "Female");
}

{
  const pick = (question, options, profile) => {
    const w = load(`<div role="radiogroup" aria-label="${question}">${options.map((o) => `<div role="radio" aria-checked="false" aria-label="${o}"></div>`).join("")}</div>`);
    fillNow(w, profile);
    const hit = w.document.querySelector('[aria-checked="true"]');
    return hit && hit.getAttribute("aria-label");
  };
  const me = { major: "Computer Science and Engineering", degree: "B.Tech", phone: "9876543210", state: "Tamil Nadu" };
  expect("Round buttons: short forms and joined options", [
    pick("Department", ["CSE", "IT", "ECE"], me),
    pick("Qualification Degree", ["B.E / B.Tech", "MCA"], me),
    pick("Branch", ["Computer Science Engineering / Computer Engineering", "Electronics Engineering"], me),
    pick("State", ["AP", "TN", "KL"], me),
  ], ["CSE", "B.E / B.Tech", "Computer Science Engineering / Computer Engineering", "TN"]);
  // The full list of cases is in test-answers.js.
  expect("Round buttons: a course can name the degree, the branch or both", [
    pick("Course", ["B.Tech CS/IT", "MCA"], me),
    pick("Course", ["CSE", "ECE"], me),
    pick("Branch", ["B.Tech (CSE)", "B.Tech (ECE)"], me),
    pick("Course", ["B.Tech CS/IT", "MCA"], { degree: "B.Tech", major: "Civil Engineering" }),
    pick("Course", ["B.Tech CS/IT", "MCA"], { degree: "B.Tech" }),
  ], ["B.Tech CS/IT", "CSE", "B.Tech (CSE)", null, null]);
  expect("Round buttons: 8.90 is 8.9, not 8 or 90", [
    pick("CGPA", ["8.5", "8.9"], { cgpa: "8.90" }),
    pick("CGPA", ["8", "9", "90"], { cgpa: "8.90" }),
    pick("10th percentage", ["90", "91", "92"], { class10Percentage: "91.2" }),
  ], ["8.9", null, null]);
  expect("Round buttons: no clear match, no answer", [
    pick("Department", ["IT", "ECE"], me),
    pick("Is this your WhatsApp number?", ["Yes", "No"], me),
    pick("Have you joined the WhatsApp group?", ["Yes", "No"], me),
  ], [null, null, null]);
}

const textBoxes = (...labels) => labels.map((l) => `<div><label>${l} <input></label></div>`).join("");
{
  // What a box means can depend on the other boxes.
  const fill = (profile, ...labels) => {
    const w = load(textBoxes(...labels));
    fillNow(w, profile);
    return [...w.document.querySelectorAll("input")].map((i) => i.value);
  };
  const names = (...labels) => fill({ fullName: "Asha Rao" }, ...labels);
  expect("Name + Surname", names("Name *", "Surname *"), ["Asha", "Rao"]);
  expect("Name + First name + Last name", names("Name", "First name", "Last name"), ["Asha Rao", "Asha", "Rao"]);
  expect("Full name + Surname", names("Full name", "Surname"), ["Asha Rao", "Rao"]);

  // "School" alone may mean a university, or a school inside one.
  const study = { college: "VIT Vellore", schoolName: "Example Public School" };
  expect("School alone", fill(study, "School"), [""]);
  expect("School + College", fill(study, "School name", "College"), ["Example Public School", "VIT Vellore"]);
  expect("School with a class", fill(study, "School name (Class 10)"), ["Example Public School"]);

  const home = {
    address: "12 Example Street", city: "Vellore", state: "Tamil Nadu", zip: "600001",
    permanentAddress: "7 Example Road, Kochi", permanentCity: "Kochi", permanentState: "Kerala", permanentZip: "682001",
  };
  expect("One address box gets the whole address", fill(home, "Your address *", "Permanent address"),
    ["12 Example Street, Vellore, Tamil Nadu, 600001", "7 Example Road, Kochi, Kerala, 682001"]);
  expect("Address + City", fill(home, "Address", "City"), ["12 Example Street", "Vellore"]);
  expect("Address with pincode + City", fill(home, "Address with pincode *", "City"), ["12 Example Street, Vellore, Tamil Nadu, 600001", "Vellore"]);
  expect("Address with pincode, but no PIN saved", fill({ ...home, zip: "" }, "Address with pincode"), [""]);
  expect("Address line 1 alone", fill(home, "Address line 1"), ["12 Example Street"]);

  const reach = { phone: "9876543210", email: "asha.rao@example.com", collegeEmail: "asha.college@example.com" };
  expect("An alternate number is a different one", fill(reach, "Contact number", "Alternate contact number"), ["9876543210", ""]);
  expect("College email + Alternate email", fill(reach, "College email", "Alternate email"), ["asha.college@example.com", "asha.rao@example.com"]);
}

{
  // Nothing to read beside the box: its name in the page's code must be clear.
  const w = load(`<table><tr><th>A</th><th>B</th><th>C</th></tr><tr>${["email", "club_name", "applicant[name]"].map((n) => `<td><input name="${n}" id="mui-12"></td>`).join("")}</tr></table>`);
  fillNow(w, { fullName: "Asha Rao", email: "asha.rao@example.com" });
  expect("Only a code name", [...w.document.querySelectorAll("input")].map((i) => i.value), ["asha.rao@example.com", "", "Asha Rao"]);
}

{
  // A heading is about the whole section, not about the box after it.
  const w = load(`<section><h3>Contact</h3><input placeholder="Name"><input placeholder="Email"></section>
  <div><h3>Mobile number</h3><input id="own"></div>`);
  fillNow(w, { fullName: "Asha Rao", phone: "9876543210", email: "asha.rao@example.com" });
  expect("Section headings are not questions", [...w.document.querySelectorAll("input")].map((i) => i.value), ["Asha Rao", "asha.rao@example.com", "9876543210"]);
}

/* A plain "City" or "Name" belongs to the question before it or to the section
   above it. The rules for that are in test-form.js; here, that each kind of page
   is read right. */
const asha = {
  fullName: "Asha Rao", phone: "9876543210", gender: "Female", city: "Vellore", state: "Tamil Nadu",
  college: "VIT Vellore", cgpa: "8.90", graduationYear: "2028", class10Percentage: "91.2", permanentCity: "Pune",
};
const written = (w) => [...w.document.querySelectorAll("input:not([type=radio]), select")].map((box) => box.value);
const picked = (w) => [...w.document.querySelectorAll('[aria-checked="true"], input:checked')].map((el) => el.id);
{
  // Google Forms: a section title is a heading of level 2, a question of level 3.
  let n = 0;
  const section = (title) => `<div role="listitem"><div role="heading" aria-level="2">${title}</div><div>Please fill</div></div>`;
  const question = (title) => `<div role="listitem"><div role="heading" aria-level="3" id="g${++n}">${title}</div><input aria-labelledby="g${n}"></div>`;
  const gender = (id) => `<div role="listitem"><div role="heading" aria-level="3" id="g${++n}">Gender</div><div role="radiogroup" aria-labelledby="g${n}">
    <div role="radio" aria-checked="false" aria-label="Male"></div><div role="radio" aria-checked="false" aria-label="Female" id="${id}"></div></div></div>`;
  const w = load(`<div role="heading" aria-level="1">Parent meeting</div>` +
    section("Student details") + question("Name *") + gender("own") +
    section("Class X") + question("Percentage *") +
    section("Parent details") + question("Name *") + gender("parent") + question("Mobile number *") +
    section("Permanent address") + question("City *"));
  fillNow(w, asha);
  expect("Google sections", [written(w), picked(w)], [["Asha Rao", "91.2", "", "", "Pune"], ["own"]]);
}
{
  // Microsoft Forms: both have level 2, but a question sits in a "questionItem".
  const section = (title) => `<div id="s${title.length}"><div role="heading" aria-level="2" data-automation-id="sectionTitle">${title}</div></div>`;
  const question = (title, i) => `<div data-automation-id="questionItem"><div id="m${i}"><span role="heading" aria-level="2">${i}. ${title}</span></div><input aria-labelledby="m${i}"></div>`;
  const w = load(section("Guardian information") + question("Full name", 1) + question("Father's name", 2) + question("Phone", 3) +
    section("Personal information") + question("Full name", 4) + question("Permanent address", 5) + question("City", 6) + question("Current city", 7));
  fillNow(w, asha);
  expect("Microsoft sections", written(w), ["", "", "", "Asha Rao", "", "Pune", "Vellore"]);
}
{
  // Ordinary pages: headings and <legend>. The <legend> of round buttons is their question.
  const w = load(`<h1>Parent portal</h1><h2>Student</h2>${textBoxes("Name")}
    <h2>Emergency contact</h2>${textBoxes("Name")}
    <fieldset><legend>Gender</legend><label><input type="radio" name="x"> Female</label></fieldset>${textBoxes("Phone")}
    <h3>Address</h3>${textBoxes("City")}<label>State <select><option></option><option>Tamil Nadu</option></select></label>
    <fieldset><legend>Graduation details</legend>${textBoxes("College name", "City", "Percentage")}</fieldset>
    <fieldset><legend>Post graduation details</legend>${textBoxes("College name", "City", "Percentage")}</fieldset>`);
  fillNow(w, { ...asha, collegeCity: "Vellore" });
  expect("Sections of an ordinary page", [written(w), picked(w)], [["Asha Rao", "", "", "", "", "VIT Vellore", "Vellore", "8.90", "", "", ""], []]);
}
{
  // "Email" and "Phone" as answers are not boxes to fill.
  const answers = (tag) => ["Post", "Email", "Phone"].map((a) => tag(a)).join("");
  const w = load(`<div id="how">How should we contact you?</div>
    <div role="radiogroup" aria-labelledby="how">${answers((a) => `<div role="radio" aria-checked="false" aria-label="${a}"></div>`)}</div>
    <fieldset><legend>How should we contact you?</legend>${answers((a) => `<label><input type="radio" name="how"> ${a}</label>`)}</fieldset>
    <div role="group">${answers((a) => `<div role="checkbox" aria-checked="false" aria-label="${a}"></div>`)}</div>`);
  const { filled } = fillNow(w, { ...asha, email: "asha.rao@example.com" });
  expect("Answers are not boxes", [filled, w.scanPage().boxes.length, picked(w)], [0, 0, []]);
}
{
  // Parts with their own shadow root are not under the last heading of the page.
  const w = load(`<h2>Parent details</h2>${textBoxes("Name")}<x-box></x-box>`);
  w.document.querySelector("x-box").attachShadow({ mode: "open" }).innerHTML = textBoxes("Name");
  fillNow(w, asha);
  expect("A heading stays in its part of the page", [written(w), w.document.querySelector("x-box").shadowRoot.querySelector("input").value], [[""], "Asha Rao"]);
}

{
  // Drop-down lists: same care as round buttons. A list showing "Select" is unanswered.
  const list = (label, options, chosen) => `<label>${label} <select>${options.map((o) => `<option${o === chosen ? " selected" : ""}>${o}</option>`).join("")}</select></label>`;
  const days = Array.from({ length: 31 }, (_, i) => String(i + 1));
  const months = days.slice(0, 12).map((n) => n.padStart(2, "0"));
  const w = load([
    list("Gender", ["Select", "Female", "Male (M)"]),
    list("Degree", ["-- Choose --", "BTech", "MTech"]),
    list("Degree", ["Select", "B.Tech in Civil", "B.Tech in CSE"]),
    list("Current year", ["Please select", "1", "2", "3", "4"]),
    list("State", ["Kerala", "Tamil Nadu (TN)"], "Kerala"),
    list("State", ["--None--", "Kerala", "Tamil Nadu (TN)"]),
    list("Date of birth: day", ["Select", ...days]),
    list("Date of birth: month", ["Select", ...months]),
    list("Date of birth: year", ["Select", "2004", "2005", "2006"]),
  ].join(""));
  fillNow(w, { gender: "Male", degree: "B.Tech", yearOfStudy: "3rd Year", state: "Tamil Nadu", dateOfBirth: "05/08/2005" });
  expect("Drop-down lists: one clear match or nothing", [...w.document.querySelectorAll("select")].map((s) => s.value),
    ["Male (M)", "BTech", "Select", "3", "Kerala", "Tamil Nadu (TN)", "Select", "Select", "2005"]);
}

{
  // "Mr" or "Ms": by its answers. A "Title" to type may be a job title.
  const list = (label, options) => `<label>${label} <select>${options.map((o) => `<option>${o}</option>`).join("")}</select></label>`;
  const round = (label, options) => `<div id="${label}">${label}</div><div role="radiogroup" aria-labelledby="${label}">${options.map((o) =>
    `<div role="radio" aria-checked="false" aria-label="${o}" id="${label}: ${o}"></div>`).join("")}</div>`;
  const pages = {
    lists: list("Title", ["Select", "Mr", "Mrs", "Ms", "Dr"]) + textBoxes("First name"),
    jobs: list("Title", ["Select", "Manager", "Marketing Specialist"]) + textBoxes("First name", "Title"),
    typed: textBoxes("Salutation (Mr/Ms)", "Name (Mr./Ms.)", "Name"),
    round: round("Title", ["Mr.", "Ms."]) + round("Gender", ["Mr.", "Ms."]),
    none: round("Title", ["Mr.", "Mrs."]) + round("Gender", ["Mr.", "Mrs."]),
    degrees: list("Title", ["Select", "BS", "MS", "PhD"]) + round("Title", ["BS", "MS"]),
  };
  const fill = (page, profile) => { const w = load(pages[page]); fillNow(w, profile); return [...written(w), ...picked(w)]; };
  const me = { ...asha, salutation: "Ms." };
  expect("Title: from a list", fill("lists", me), ["Ms", "Asha"]);
  expect("Title: never a job", fill("jobs", me), ["Select", "Asha", ""]);
  expect("Title: typed, alone and before the name", fill("typed", me), ["Ms.", "Ms. Asha Rao", "Asha Rao"]);
  expect("Title: round buttons, also when called gender", fill("round", me), ["Title: Ms.", "Gender: Ms."]);
  expect("Title: none that fits", fill("none", me), []);
  expect("Title: a degree is not a title", fill("degrees", { ...me, salutation: "MS" }), ["Select"]);
  expect("Title: not saved, not guessed from the gender", [...fill("lists", asha), ...fill("typed", asha), ...fill("round", asha)], ["Select", "Asha", "", "", "Asha Rao"]);
}

/* Small copies of the drop-down questions in Google Forms and Microsoft Forms.
   They act like the real ones did on 23 Dec 2026:
     Google     keeps its answers inside, and opens only when the answer it shows
                is clicked. Opened and left empty, it says "required".
     Microsoft  adds its answers to the end of the page once it is opened.
   Both scroll to the question and keep the keyboard there. */
const googleList = (id, question, options, chosen = "", more = "") => `<div><div id="${id}">${question}</div>
  <div role="listbox" tabindex="0" aria-expanded="false" aria-labelledby="${id}" ${more}>${["", ...options].map((o) =>
    `<div role="option" data-value="${o}" aria-selected="${o === chosen}"><span>${o || "Choose"}</span></div>`).join("")}</div></div>`;
const microsoftList = (id, question, options, chosen) => `<div><div id="${id}"><span>${question}</span><span>Single choice.</span></div>
  <div role="button" tabindex="0" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="${id}" aria-describedby="${id}_placeholder_content"
    data-options="${options.join("|")}"><span id="${id}_placeholder_content">${chosen ? `<span aria-label="${chosen}">${chosen}</span>` : "Select your answer"}</span></div></div>`;

function loadLists(html, profile) {
  const w = load(html);
  const doc = w.document;
  const opened = [];
  const later = (change) => w.setTimeout(change, 5);
  const touch = (el) => { el.focus(); doc.documentElement.scrollTop = 900; };
  doc.addEventListener("click", ({ target }) => {
    const option = target.closest('[role="option"]');
    const google = target.closest('[role="listbox"][aria-expanded]');
    const button = target.closest('[role="button"]');
    if (google && option) {
      const isOpen = google.getAttribute("aria-expanded") === "true";
      const shown = option.getAttribute("aria-selected") === "true";
      if (!isOpen && !shown) return;
      touch(google);
      later(() => {
        if (isOpen) google.querySelectorAll('[role="option"]').forEach((o) => o.setAttribute("aria-selected", String(o === option)));
        else opened.push(google.getAttribute("aria-labelledby"));
        google.setAttribute("aria-expanded", String(!isOpen));
      });
    } else if (button) {
      const isOpen = button.getAttribute("aria-expanded") === "true";
      touch(button);
      later(() => {
        doc.querySelectorAll("[data-layer]").forEach((layer) => layer.remove());
        button.setAttribute("aria-expanded", String(!isOpen));
        if (isOpen) return;
        opened.push(button.getAttribute("aria-labelledby"));
        const now = button.dataset.now || (button.querySelector("[aria-label]") || {}).textContent;
        doc.body.insertAdjacentHTML("beforeend", `<div data-layer="${button.getAttribute("aria-labelledby")}"><div role="listbox">${button.dataset.options.split("|").map((o) =>
          `<div role="option" aria-selected="${o === now}"><span><span aria-label="${o}">${o}</span></span></div>`).join("")}</div></div>`);
      });
    } else if (option) {
      const layer = option.closest("[data-layer]");
      const owner = doc.querySelector(`[role="button"][aria-labelledby="${layer.dataset.layer}"]`);
      later(() => {
        owner.querySelector("span").innerHTML = `<span aria-label="${option.textContent}">${option.textContent}</span>`;
        owner.setAttribute("aria-expanded", "false");
        layer.remove();
      });
    }
  });
  return {
    w, opened,
    press: (overwrite) => press(w, profile, overwrite),
    answers: () => [...doc.querySelectorAll('[role="listbox"][aria-expanded], [role="button"][data-options]')].map((el) =>
      el.dataset.options ? (el.querySelector("[aria-label]") || {}).textContent || "" : el.querySelector('[aria-selected="true"]').dataset.value),
    leftOpen: () => doc.querySelectorAll('[aria-expanded="true"], [data-layer]').length,
  };
}

async function listChecks() {
  const me = { fullName: "Asha Rao", gender: "Female", state: "Tamil Nadu", major: "Computer Science and Engineering", degree: "B.Tech", college: "VIT Vellore", graduationYear: "2028" };
  for (const [site, list] of [["Google", googleList], ["Microsoft", microsoftList]]) {
    const page = () => loadLists(
      `<label>Name <input></label>` +
      list("a", "Gender *", ["Male", "Female", "Prefer not to say"]) +
      list("b", "Which state do you live in?", ["Kerala", "Tamil Nadu"]) +
      list("c", "Branch", ["CSE", "ECE"], "ECE") +
      list("d", "Name of your college", ["College A", "College B"]) +
      list("e", "Father's occupation", ["Farmer", "Teacher"]), me);

    const first = page();
    const result = await first.press(false);
    expect(`${site} list: clear answers only, own answer kept`, first.answers(), ["Female", "Tamil Nadu", "ECE", "", ""]);
    expect(`${site} list: counted`, result, 3);
    expect(`${site} list: nothing left open`, first.leftOpen(), 0);
    expect(`${site} list: page and keyboard are back`, [first.w.document.documentElement.scrollTop, first.w.document.activeElement.tagName], [0, "BODY"]);
    // Google's answers can be read without opening the list.
    expect(`${site} list: opened only when needed`, first.opened, site === "Google" ? ["a", "b"] : ["a", "b", "d"]);
    expect(`${site} list: a second press changes nothing`, await first.press(false), 0);

    const second = page();
    await second.press(true);
    expect(`${site} list: the replace button replaces`, second.answers(), ["Female", "Tamil Nadu", "CSE", "", ""]);
    expect(`${site} list: a right answer is not replaced or counted`, [await second.press(true), second.answers(), second.leftOpen()], [1, ["Female", "Tamil Nadu", "CSE", "", ""], 0]);

    const third = page();
    await Promise.all([third.press(false), third.press(false)]);
    expect(`${site} list: pressed twice quickly`, [third.answers(), third.leftOpen()], [["Female", "Tamil Nadu", "ECE", "", ""], 0]);
  }
  // If Microsoft ever shows an answer in another way, the open list still tells.
  const odd = loadLists(microsoftList("a", "Gender", ["Male", "Female"]).replace("data-options", 'data-now="Male" data-options').replace("Select your answer", "Male"), { gender: "Female" });
  const kept = await odd.press(false);
  expect("Microsoft list: an answer shown in an unknown way is kept", [kept, odd.w.document.querySelector("span").textContent, odd.leftOpen()], [0, "Gender", 0]);
  expect("Microsoft list: ... unless replacing", [await odd.press(true), odd.answers()], [1, ["Female"]]);

  // "State" asked for two addresses and a school.
  for (const [site, list] of [["Google", googleList], ["Microsoft", microsoftList]]) {
    const states = ["Kerala", "Karnataka", "Tamil Nadu"];
    const form = loadLists(textBoxes("Permanent address") + list("a", "State *", states) + textBoxes("Current address") + list("b", "State *", states) +
      textBoxes("School name (Class 12)") + list("c", "State *", states), { state: "Tamil Nadu", permanentState: "Karnataka", schoolName: "Example Public School" });
    await form.press(false);
    expect(`${site} lists: each "State" belongs to the question before it`, [form.answers(), form.opened, form.leftOpen()], [["Karnataka", "Tamil Nadu", ""], ["a", "b"], 0]);
  }

  // A list counts when another box is read: the college settles "School", and
  // the state is not repeated in the address.
  const mixed = loadLists(
    `<label>School name <input></label><label>Address <input></label>` +
    microsoftList("b", "State", ["Kerala", "Tamil Nadu"]) + googleList("a", "College", ["VIT Vellore", "Other"]),
    { schoolName: "Example Public School", college: "VIT Vellore", address: "12 Example Street", city: "Vellore", state: "Tamil Nadu" });
  await mixed.press(false);
  expect("Lists and boxes on one page", [...[...mixed.w.document.querySelectorAll("input")].map((i) => i.value), ...mixed.answers()],
    ["Example Public School", "12 Example Street", "Tamil Nadu", "VIT Vellore"]);

  // "Title" may be a job. Only the answers tell.
  for (const [site, list] of [["Google", googleList], ["Microsoft", microsoftList]]) {
    const form = loadLists(list("a", "Title *", ["Mr.", "Ms.", "Dr."]) + textBoxes("Name") + list("b", "Title", ["Manager", "Marketing Specialist"]), { fullName: "Asha Rao", salutation: "Ms" });
    await form.press(false);
    expect(`${site} lists: a title before the name, never a job`, [form.answers(), form.leftOpen()], [["Ms.", ""], 0]);
  }

  // A list that doesn't react must not hold up the page: one try, then stop.
  // Round buttons in Google Forms move the page and the keyboard as well.
  const round = loadLists(`<label>Notes <input id="here"></label><div role="radiogroup" aria-label="Gender"><div role="radio" tabindex="0" aria-checked="false" aria-label="Female"></div></div>`, { gender: "Female" });
  const roundDoc = round.w.document;
  roundDoc.querySelector('[role="radio"]').addEventListener("click", (e) => { e.target.focus(); roundDoc.documentElement.scrollTop = 900; });
  roundDoc.getElementById("here").focus();
  await round.press(false);
  expect("Round buttons: page and keyboard are back", [roundDoc.querySelectorAll('[aria-checked="true"]').length, roundDoc.documentElement.scrollTop, roundDoc.activeElement.id], [1, 0, "here"]);

  const stuck = loadLists(["a", "b", "c", "d"].map((id) => microsoftList(id, "Gender", ["Male", "Female"])).join(""), { gender: "Female" });
  stuck.w.document.addEventListener("click", (e) => e.stopImmediatePropagation(), true);
  const started = Date.now();
  const none = await stuck.press(false);
  expect("Lists that don't open: given up quickly", [none, Date.now() - started < 3000], [0, true]);

  const off = loadLists(googleList("a", "Gender", ["Male", "Female"], "", 'aria-disabled="true"') +
    `<div>Country</div><div role="button" aria-haspopup="listbox" aria-expanded="false" aria-describedby="picker" data-options="India|Japan">Japan</div>`, { gender: "Female", country: "India" });
  await off.press(false);
  expect("Lists that are switched off, or not a question, are left alone", off.opened, []);
}

listChecks().then(() => {
  let fail = 0;
  for (const c of checks) {
    console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name}`);
    if (!c.ok) { fail++; console.log(`      expected: ${JSON.stringify(c.want)}\n      got:      ${JSON.stringify(c.got)}`); }
  }
  process.exit(fail ? 1 : 0);
});
