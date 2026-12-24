const { matchField } = require("../matcher.js");

// [signature, expected key or null]
const CASES = [
  // --- plain, well-formed fields ---
  ["email", "email"],
  ["Email Address", "email"],
  ["your_email_id", "email"],
  ["phone", "phone"],
  ["Mobile Number", "phone"],
  ["full name", "fullName"],
  ["First Name", "firstName"],
  ["Last Name", "lastName"],
  ["Street Address", "address"],
  ["City", "city"],
  ["State / Province", "state"],
  ["Zip Code", "zip"],
  ["Country", "country"],

  // --- misspellings (the ones asked about, plus common variants) ---
  ["emaill", "email"],
  ["emial", "email"],
  ["emai", "email"],       // truncated typo, still unambiguous
  ["Emaill Adress", "email"],
  ["phne", "phone"],
  ["phon", "phone"],
  ["phoen", "phone"],
  ["ph no", "phone"],
  ["Ph. No.", "phone"],
  ["mob no", "phone"],
  ["mobil number", "phone"],
  ["adress", "address"],
  ["addres line 1", "address"],
  ["collage name", "college"],
  ["univeristy", "college"],
  ["linkdin profile", "linkedin"],
  ["githb url", "github"],
  ["pincode", "zip"],
  ["Pin Code", "zip"],

  // --- Google Forms / MS Forms style natural-language questions ---
  ["What is your email address?", "email"],
  ["Please enter your phone number", "phone"],
  ["Your full name", "fullName"],
  ["Name of your college / university", "college"],
  ["Which year of study are you in?", "yearOfStudy"],
  ["Registration Number (e.g. 23BCE1234)", "registrationNumber"],
  ["Enter your GitHub profile link", "github"],
  ["Current CGPA", "cgpa"],
  ["Expected year of graduation", "graduationYear"],
  ["Branch / Specialization", "major"],

  // --- ordering traps: must NOT fall through to the wrong rule ---
  ["email address", "email"],           // not address
  ["mailing address", "address"],       // not email
  ["date of birth", "dateOfBirth"],     // not yearOfStudy
  ["graduation year", "graduationYear"],// not yearOfStudy
  ["college name", "college"],          // not fullName
  ["company name", null],               // vetoed from fullName
  ["username", null],                   // vetoed from fullName
  ["team name", null],
  ["project name", null],
  ["country code", null],               // vetoed from country and phone
  ["phonetic spelling", null],          // vetoed from phone

  // --- things we must never touch ---
  ["password", null],
  ["Confirm Password", null],
  ["Enter OTP", null],
  ["CVV", null],
  ["Card Number", null],
  ["captcha", null],
  ["Search this site", null],
  ["Aadhaar Number", null],
  ["Coupon code", null],

  // --- genuinely unrelated fields should stay null ---
  ["How did you hear about us?", null],
  ["Upload your resume", null],
  ["Additional comments", null],
  ["Years of experience", null],
];

let pass = 0;
const failures = [];

for (const [signature, expected] of CASES) {
  const result = matchField(signature);
  const got = result ? result.key : null;
  if (got === expected) {
    pass++;
  } else {
    failures.push({ signature, expected, got });
  }
}

console.log(`${pass}/${CASES.length} passed`);
if (failures.length) {
  console.log("\nFAILURES:");
  for (const f of failures) {
    console.log(`  "${f.signature}"\n    expected: ${f.expected}\n    got:      ${f.got}`);
  }
  process.exit(1);
}
