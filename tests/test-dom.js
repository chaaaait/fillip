/* Simulates the DOM shapes that Google Forms and Microsoft Forms actually
   produce, and fills them with the real matcher.js + content.js. */
const { loadPage, fillNow } = require("./load-page.js");

// Each value is its own key's name, so a filled box shows what it was taken for.
const PROFILE = { fullName: "fullName", email: "email", phone: "phone", college: "college", registrationNumber: "registrationNumber", country: "India" };

// Google Forms: input carries no useful name/id/placeholder. The question
// text lives in a separate heading that aria-labelledby points at.
const GOOGLE = `
<div role="listitem">
  <div role="heading" aria-level="3" id="q1"><span>What is your email address?</span></div>
  <div><input type="text" class="whsOnd zHQkBf" jsname="YPqjbf" aria-labelledby="q1"></div>
</div>
<div role="listitem">
  <div role="heading" aria-level="3" id="q2"><span>Ph. No.</span></div>
  <div><input type="text" class="whsOnd zHQkBf" aria-labelledby="q2"></div>
</div>
<div role="listitem">
  <div role="heading" aria-level="3" id="q3"><span>Collage / Univercity</span></div>
  <div><input type="text" class="whsOnd zHQkBf" aria-labelledby="q3"></div>
</div>`;

// Microsoft Forms: question text sits in a sibling span inside the
// question container, with no aria-labelledby on some question types.
const MICROSOFT = `
<div class="office-form-question">
  <span class="text-format-content">Full Name</span>
  <div><input type="text" class="office-form-textfield-input"></div>
</div>
<div class="office-form-question">
  <span class="text-format-content">Emaill Adress</span>
  <div><input type="text" class="office-form-textfield-input"></div>
</div>`;

// A generic company application form with ordinary attributes.
const COMPANY = `
<form>
  <label for="a1">Registeration Number</label><input id="a1" name="reg_no">
  <input name="candidate_phne" placeholder="Mobile">
  <input name="pwd" type="password" placeholder="Password">
  <input name="otp" placeholder="Enter OTP">
  <select name="country"><option>Select</option><option>India</option><option>USA</option></select>
</form>`;

function fill(body) {
  const w = loadPage(body);
  fillNow(w, PROFILE);
  return [...w.document.querySelectorAll("input, select")].map((el) => el.value);
}

const checks = [
  ["Google Forms", GOOGLE, ["email", "phone", "college"]],
  ["Microsoft Forms", MICROSOFT, ["fullName", "email"]],
  // The password and OTP boxes stay empty.
  ["Company form", COMPANY, ["registrationNumber", "phone", "", "", "India"]],
];

let fail = 0;
for (const [name, html, want] of checks) {
  const got = fill(html);
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) {
    console.log(`      expected: ${JSON.stringify(want)}`);
    console.log(`      got:      ${JSON.stringify(got)}`);
  }
}
process.exit(fail ? 1 : 0);
