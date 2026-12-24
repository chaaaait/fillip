/* Fails if private details are about to be uploaded.

     node tests/check-private.js                      general patterns
     node tests/check-private.js <your-profile.json>  also every detail in your
                                                      own exported profile

   Looks at what Git would upload: tracked files, plus new files that .gitignore
   does not exclude. Prints the file, line and kind of detail, never the detail. */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });

/* Shared by thousands of people, and normal words in code and tests. The
   GitHub link is public anyway: it is part of the repo's own address. */
const NOT_PRIVATE = [
  "salutation", "gender", "nationality", "country", "city", "state", "permanentCity", "permanentState",
  "college", "collegeCity", "collegeState", "degree", "major", "yearOfStudy", "graduationYear",
  "backlogs", "backlogHistory", "class10Year", "class12Year", "hasInternship", "internshipDuration",
  "hasFullTimeExperience", "fullTimeExperience", "pastEmployment", "github",
];

const PRIVATE_FILES = /(^|\/)(CLAUDE[^/]*\.md|\.env[^/]*|[^/]*profile[^/]*\.json)$/i;

const GENERAL = [
  ["an email address", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ["an Indian mobile number", /(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)/g],
  ["a 12-digit ID number", /(?<!\d)\d{4}[\s-]\d{4}[\s-]\d{4}(?!\d)/g],
  ["a user folder on a computer", /[a-z]:[\\/]+users[\\/]+\w+/gi],
  ["an API key", /sk-ant-[\w-]{8,}/g],
];
const FAKE = /@example\.(com|org)$|@users\.noreply\.github\.com$|^98765\s?43210$/i;

/* The text as whole words, however it is spaced or capitalised. */
function phrase(text) {
  const body = text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}]|\\d\\.)${body}(?![\\p{L}\\p{N}]|\\.\\d)`, "giu");
}

/* The last 10 digits, however they are grouped. */
function phone(text) {
  return new RegExp([...text.replace(/\D/g, "").slice(-10)].join("[\\s().-]*"), "g");
}

/* DD/MM/YYYY written in any common order, with a number or a month name. */
function date(text) {
  const parts = /^(\d{1,2})\D(\d{1,2})\D(\d{4})$/.exec(text);
  if (!parts) return phrase(text);
  const [day, month, year] = parts.slice(1).map(Number);
  const name = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ")[month - 1];
  const d = `0?${day}(?:st|nd|rd|th)?`;
  const m = `(?:0?${month}|${name}[a-z]*)`;
  const s = "[\\s/.,-]+";
  return new RegExp(`(?<!\\d)(?:${d}${s}${m}${s}${year}|${m}${s}${d}${s}${year}|${year}${s}${m}${s}${d})(?!\\d)`, "gi");
}

function patternsFor(key, value) {
  if (key === "phone") return [phone(value)];
  if (key === "dateOfBirth") return [date(value)];
  if (key === "fullName") return value.split(/\s+/).filter((word) => word.length > 3).map(phrase);
  if (/email/i.test(key)) return [phrase(value), phrase(value.split("@")[0])];
  if (key === "linkedin") return [phrase(value.split("/").filter(Boolean).pop())];
  // Long text is also checked in pieces, so half an address still counts.
  const pieces = value.split(/[,.;:]\s+/).filter((piece) => piece.length >= 12);
  return [value, ...pieces].map(phrase);
}

function readProfile(file) {
  let profile;
  try {
    profile = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    console.log(`STOPPED  Can't read the profile to check against: ${file}`);
    process.exit(1);
  }
  return Object.entries(profile)
    .map(([key, value]) => [key, String(value).trim()])
    .filter(([key, value]) => !NOT_PRIVATE.includes(key) && value.length >= 3)
    .flatMap(([key, value]) => patternsFor(key, value).map((pattern) => [`your ${key}`, pattern]));
}

const own = process.argv[2] ? readProfile(process.argv[2]) : [];
const files = [...new Set(git("ls-files", "-co", "--exclude-standard", "-z").split("\0").filter(Boolean))];
const editedSinceStaged = new Set(git("diff", "--name-only", "-z").split("\0"));
const problems = new Set();

for (const file of files) {
  if (PRIVATE_FILES.test(file)) problems.add(`${file}  is a private file`);

  const versions = [];
  const onDisk = path.join(root, file);
  if (fs.existsSync(onDisk)) versions.push(fs.readFileSync(onDisk, "utf8"));
  if (editedSinceStaged.has(file)) versions.push(git("show", `:${file}`)); // what a commit would take

  for (const text of versions) {
    const isBinary = text.includes("\0"); // random bytes can look like an email
    for (const [kind, pattern] of isBinary ? own : [...GENERAL, ...own]) {
      for (const hit of text.matchAll(pattern)) {
        if (FAKE.test(hit[0])) continue;
        problems.add(`${file}:${text.slice(0, hit.index).split("\n").length}  ${kind}`);
      }
    }
  }
}

if (problems.size) {
  console.log([...problems].map((problem) => `LEAK  ${problem}`).join("\n"));
  console.log(`\n${problems.size} private details found. Don't upload until they are gone.`);
  process.exit(1);
}
console.log(`OK  ${files.length} files, no private details${own.length ? "" : " (general patterns only)"}`);
