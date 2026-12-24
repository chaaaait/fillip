/* profile.js — the details Fillip can save. Used by the profile page and the popup,
   and never loaded into a web page. */

/* `wide` spans both columns. `short` is what the popup calls it. */
const SECTIONS = [
  {
    title: "Identity",
    fields: [
      { key: "fullName", label: "Full name" },
      { key: "firstName", label: "First name" },
      { key: "lastName", label: "Last name" },
      { key: "salutation", label: "Title (Mr., Ms., Dr.)", short: "Title" },
      { key: "dateOfBirth", label: "Date of birth (DD/MM/YYYY)", short: "Date of birth" },
      { key: "gender", label: "Gender" },
      { key: "nationality", label: "Nationality" },
      { key: "aadhaarLast4", label: "Aadhaar (last 4 digits only)" },
    ],
  },
  {
    title: "Contact",
    fields: [
      { key: "email", label: "Email (personal, the default)", short: "Email" },
      { key: "collegeEmail", label: "College email" },
      { key: "phone", label: "Phone" },
      { key: "address", label: "Address line 1", wide: true },
      { key: "addressLine2", label: "Address line 2", wide: true },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "zip", label: "PIN / ZIP code" },
      { key: "country", label: "Country" },
    ],
  },
  {
    // Leave blank if same as current: "Permanent ..." boxes then stay empty.
    title: "Permanent address",
    fields: [
      { key: "permanentAddress", label: "Permanent address", wide: true },
      { key: "permanentCity", label: "Permanent city" },
      { key: "permanentState", label: "Permanent state" },
      { key: "permanentZip", label: "Permanent PIN code" },
    ],
  },
  {
    title: "Education",
    fields: [
      { key: "college", label: "College / university", wide: true },
      { key: "collegeCity", label: "College city" },
      { key: "collegeState", label: "College state" },
      { key: "degree", label: "Degree" },
      { key: "major", label: "Branch / specialisation" },
      { key: "yearOfStudy", label: "Current year of study" },
      { key: "graduationYear", label: "Expected graduation year" },
      { key: "registrationNumber", label: "Registration number" },
      { key: "cgpa", label: "CGPA" },
      { key: "backlogs", label: "Active backlogs" },
      { key: "backlogHistory", label: "Ever had a backlog? (Yes/No)", short: "Past backlogs" },
    ],
  },
  {
    title: "School",
    fields: [
      { key: "schoolName", label: "School name", wide: true },
      { key: "class10Percentage", label: "Class 10 percentage" },
      { key: "class10Year", label: "Class 10 year of passing" },
      { key: "class12Percentage", label: "Class 12 percentage" },
      { key: "class12Year", label: "Class 12 year of passing" },
    ],
  },
  {
    title: "Experience",
    fields: [
      { key: "hasInternship", label: "Completed an internship? (Yes/No)", short: "Whether you did an internship" },
      { key: "internshipCompany", label: "Internship company" },
      { key: "internshipRole", label: "Internship role" },
      { key: "internshipDuration", label: "Internship duration" },
      { key: "internshipDescription", label: "Internship description", wide: true, multiline: true },
      { key: "hasFullTimeExperience", label: "Full-time experience? (Yes/No)", short: "Whether you worked full-time" },
      { key: "fullTimeExperience", label: "Total full-time experience" },
      { key: "pastEmployment", label: "Past employer boxes (NA if none)", short: "Past employers" },
    ],
  },
  {
    title: "Links",
    fields: [
      { key: "linkedin", label: "LinkedIn URL", wide: true },
      { key: "github", label: "GitHub URL", wide: true },
      { key: "portfolio", label: "Portfolio / website", wide: true },
    ],
  },
];

const ALL_KEYS = SECTIONS.flatMap((s) => s.fields.map((f) => f.key));

/* ---------- What a page gets ---------- */

/* Forms disagree on whether they want one name box or two. Derive whichever
   shape is missing so both kinds of form get filled from one stored profile. */
function expandProfile(profile) {
  const p = Object.assign({}, profile);
  const full = (p.fullName || "").trim();
  const first = (p.firstName || "").trim();
  const last = (p.lastName || "").trim();

  if (full && !first) p.firstName = full.split(/\s+/)[0];
  if (full && !last) {
    const parts = full.split(/\s+/);
    if (parts.length > 1) p.lastName = parts.slice(1).join(" ");
  }
  if (!full && (first || last)) p.fullName = [first, last].filter(Boolean).join(" ");
  if (p.degree && p.major) p.degreeMajor = `${p.degree} in ${p.major}`;
  if (p.salutation && p.fullName) p.titledName = `${p.salutation} ${p.fullName}`;
  return p;
}

/* Two answers that are made of others. */
const BUILT_FROM = { degreeMajor: ["degree", "major"], titledName: ["salutation", "fullName"] };

function partsOf(key) {
  return BUILT_FROM[key] || [key];
}

/* Out of everything that is saved, only the details a page asks for. */
function pickDetails(profile, keys) {
  const all = expandProfile(profile);
  return Object.fromEntries([...new Set(keys)].filter((key) => all[key]).map((key) => [key, all[key]]));
}

/* The same details as the popup lists them: [{ key, name }], in the order of the
   profile page. */
function listDetails(keys) {
  const wanted = new Set(keys.flatMap(partsOf));
  return SECTIONS.flatMap((section) => section.fields)
    .filter(({ key }) => wanted.has(key))
    .map(({ key, label, short }) => ({ key, name: short || label }));
}
