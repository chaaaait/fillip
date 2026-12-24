/* Choosing from a list: drop-downs and round buttons. Each line is a saved
   value, the answers on offer, and the one to pick (null: leave it empty).
   Several values are tried in turn, as for "Course": degree, both, branch. */
const { pickAnswer, pickTitle } = require("../matcher.js");

const CSE = "Computer Science and Engineering";
const COURSE = ["B.Tech", `B.Tech in ${CSE}`, CSE];
const CIVIL = ["B.Tech", "B.Tech in Civil Engineering", "Civil Engineering"];

const cases = [
  // The same words
  ["Male", ["Female", "Male"], "Male"],
  ["Tamil Nadu", ["Kerala", "TAMILNADU"], "TAMILNADU"],
  ["Tamil Nadu", ["AP", "TN", "KL"], "TN"],
  ["Tamil Nadu", ["Telangana (TS)", "Tamil Nadu (TN)"], "Tamil Nadu (TN)"],
  ["Jammu and Kashmir", ["Jammu & Kashmir", "Kerala"], "Jammu & Kashmir"],
  ["India", ["British Indian Ocean Territory", "India", "Indonesia"], "India"],
  ["India", ["India (+91)", "Indonesia (+62)"], "India (+91)"],
  ["India", ["Indonesia (ID)", "India (IN)"], "India (IN)"],
  ["India", ["India +91", "+62 Indonesia"], "India +91"],
  ["Delhi", ["Delhi (NCT)", "Goa"], "Delhi (NCT)"],
  ["Chandigarh", ["Chandigarh (UT)", "Goa"], "Chandigarh (UT)"],
  ["Indian", ["India", "Nepal"], "India"],
  ["Male", ["Man", "Woman", "Non-binary", "Prefer not to say"], "Man"],
  ["Male", ["Male (M)", "Female (F)"], "Male (M)"],
  ["Male", ["Woman", "Other"], null],
  ["Male", ["M", "F"], null],
  ["No", ["Yes", "No"], "No"],
  ["Yes", ["Yes, I have", "No, I haven't"], "Yes, I have"],
  ["Yes", ["Yes, full-time", "Yes, part-time", "No"], null],
  ["पुरुष", ["महिला"], null],

  // Branches
  [CSE, ["Computer Engineering", "Computer Science & Engg.", "IT"], "Computer Science & Engg."],
  [CSE, ["Computer Engineering", "Computer Science", "IT"], "Computer Science"],
  [CSE, ["Computer Engineering", "IT"], null],
  [CSE, ["Computer", "IT", "Mechanical", "ENTC"], "Computer"],
  [CSE, [`${CSE} (CSE)`, "Information Technology (IT)"], `${CSE} (CSE)`],
  [CSE, [`CSE - ${CSE}`, "IT - Information Technology"], `CSE - ${CSE}`],
  [CSE, ["CSE", "CSE - AI and ML", "CSE - Data Science"], "CSE"],
  [CSE, ["CSE Core", "CSE with AI & ML", "CSE with Data Science"], "CSE Core"],
  [CSE, ["CSE (AI & ML)", "CSE (Data Science)", "ECE"], null],
  [CSE, ["CSE (CS)", "CSE (DS)", "ECE"], null], // Cyber Security
  [CSE, [`${CSE} (CS)`, `${CSE} (DS)`], null],
  [CSE, [`${CSE} with AI`, "ECE"], null],
  [CSE, ["CS/IT", "EC/EE"], "CS/IT"],
  [CSE, ["CSE/IT", "ECE/EEE", "Others"], "CSE/IT"],
  [CSE, ["Computer Science Engineering / Computer Engineering", "Electronics Engineering"], "Computer Science Engineering / Computer Engineering"],
  [CSE, ["Arts", "Science", "Commerce"], null],
  [CSE, ["Engineering", "Arts", "Science", "Commerce"], "Engineering"],
  [CSE, ["Mechanical", "Civil", "Chemical"], null],
  ["Computer Science", ["Mech", "CSE", "IT"], "CSE"],
  ["CSE", [CSE, "Information Technology"], CSE],
  ["CSE", ["CS", "EC"], "CS"],
  ["CSE", ["CSE (CS)", "CSE (DS)"], null],
  ["CSE (AI and ML)", ["CSE", "CSE - AI & ML", "CSE - Data Science"], "CSE - AI & ML"],
  ["Information Technology", ["CSE", "IT", "ECE"], "IT"],
  ["Civil Engineering", ["CSE", "ME", "CE"], "CE"],
  ["Mechanical Engineering", ["Mech", "Civil", "CSE"], "Mech"],
  ["Computer Engineering", ["CE", "ME", "EE"], null], // Civil
  ["Chemical Engineering", ["CE", "ME", "EE"], null],
  ["Electrical and Electronics Engineering", ["EE", "EEE", "ECE"], "EEE"],
  ["Electronics and Communication Engineering", ["EEE", "E&C", "CSE"], "E&C"],
  ["Engineering Physics", ["Physics", "Chemistry"], null],
  ["Data Science", ["Arts", "Science", "Commerce"], null], // may be Engineering
  ["Biotechnology", ["Bio Technology", "Chemical"], "Bio Technology"],

  // Degrees, alone or with the branch
  ["B.Tech", ["BE", "BTech", "MTech"], "BTech"],
  ["B.Tech", ["B.E / B.Tech", "MCA"], "B.E / B.Tech"],
  ["B.Tech", ["Bachelor of Technology", "Master of Technology"], "Bachelor of Technology"],
  ["B.Tech", ["B-Tech", "M-Tech"], "B-Tech"],
  ["B.Tech", ["BE", "B.Tech", "ME", "M.Tech", "Any Graduate", "Any PG"], "B.Tech"],
  ["B.Tech", ["B.Tech in Civil", "MBA"], null],
  ["B.Tech", ["B.Tech CS/IT", "MCA"], null],
  ["B.Tech", ["10th", "12th", "Diploma", "Post Graduate"], null],
  ["B.Tech", ["Bachelors", "Masters", "Doctoral", "None"], "Bachelors"],
  ["B.Tech", ["High School", "Bachelor's degree", "Master's degree"], "Bachelor's degree"],
  ["B.Tech", ["UG", "PG", "PhD"], "UG"],
  ["B.Tech", ["Under Graduate", "Post Graduate"], "Under Graduate"],
  ["B.Tech", ["UG (B.E / B.Tech)", "PG (M.E / M.Tech)"], "UG (B.E / B.Tech)"],
  ["B.Tech", ["Graduate", "Post Graduate"], null], // may mean that it is finished
  ["B.Tech", ["UG", "B.Tech"], "B.Tech"],
  ["MCA", ["UG", "PG"], "PG"],
  ["B.Arch", ["Bachelor's", "Master's"], "Bachelor's"],
  ["Diploma", ["UG", "PG"], null],
  ["BCA", ["Bachelor of Computer Applications", "Master of Computer Applications"], "Bachelor of Computer Applications"],
  ["B.Sc", ["Bachelor of Science", "Bachelor of Arts"], "Bachelor of Science"],
  [COURSE, ["MCA", "B.Tech CS/IT", "BCA", "B.Sc (CS/IT)", "M.Sc (CS/IT)", "MBA", "PGDM", "Any Other Graduate"], "B.Tech CS/IT"],
  [COURSE, ["B.Tech (CSE)", "B.Tech (ECE)", "M.Tech (CSE)"], "B.Tech (CSE)"],
  [COURSE, ["BE/B.Tech - CSE", "BE/B.Tech - IT"], "BE/B.Tech - CSE"],
  [COURSE, ["B.Tech/BE - CSE or IT", "MCA"], "B.Tech/BE - CSE or IT"],
  [COURSE, ["CSE", "ECE", "Mech"], "CSE"],
  [COURSE, ["Diploma in Engineering", "Bachelor of Engineering", "MBA"], null],
  [COURSE, ["Electrical and Electronic Engineering", "Mechanical Engineering", "Computer Science", "Computer Engineering", "Statistics"], "Computer Science"],
  [CIVIL, ["MCA", "B.Tech CS/IT", "B.Tech ECE"], null],
  [CIVIL, ["B.Tech/BE - CSE or IT", "MCA"], null],

  // Years and numbers
  ["3rd Year", ["I Year", "II Year", "III Year", "IV Year"], "III Year"],
  ["3rd Year", ["First", "Second", "Third", "Fourth"], "Third"],
  ["3rd Year", ["Year 2", "Year 3", "Year 4"], "Year 3"],
  ["3rd Year", ["1", "2", "3", "4"], "3"],
  ["2028", ["2026", "2027", "2028"], "2028"],
  ["2028", ["2027 - Passing Out", "2028 - Passing Out"], "2028 - Passing Out"],
  ["2028", ["2023-2027", "2024-2028", "2025-2029"], "2024-2028"],
  ["2028", ["2024-28", "2025-29"], "2024-28"],
  ["2027", ["2027-2031", "2028-2032"], null],
  ["2028", ["2020 - Passing Out", "Other - NOT Eligible"], null],
  ["0", ["Yes", "No"], "No"],
  ["2", ["Yes", "No"], "Yes"],
  ["0", ["None", "1", "2 or more"], "None"],
  ["0", ["No active backlogs", "1-2", "3+"], "No active backlogs"],
  ["2", ["0", "1", "2 or more"], "2 or more"],
  ["8.90", ["8.5", "8.9"], "8.9"],
  ["8.90", ["8", "9", "90"], null],
  ["8.9", ["CGPA Above 8.5 or Above 80%", "CGPA Above 7.3 or Above 70%"], null],
  ["1 month", ["1 year", "6 months"], null],
  ["98765 43210", ["+91", "+94"], null],
  ["05/08/2005", ["04", "05", "08"], null],
  ["2005-08-05", ["04", "05", "08"], null],
  ["05/08/2005", ["2004", "2005"], "2005"],

  // Places and colleges
  ["VIT Vellore", ["Amaravati", "Chennai", "Vellore"], "Vellore"],
  ["VIT Vellore", ["VIT", "SRM", "Other"], "VIT"],
  ["VIT Vellore", ["VIT, Chennai", "VIT, Vellore"], "VIT, Vellore"],
  ["VIT Vellore", ["VIT University", "SRM"], "VIT University"],
  ["VIT Vellore", ["VIT University, Chennai", "SRM"], null],
  ["Greater Noida", ["Noida", "Pune"], null],
  ["New Delhi", ["Delhi", "Chennai"], "Delhi"],
  ["Noida", ["Greater Noida", "Pune"], null],
  ["West Bengal", ["North", "South", "East", "West"], null], // it is in the East
];

// "Ms.", "Mrs." and "Miss" are three titles, "Mr" and "Shri" are one.
const titles = [
  ["Mr.", ["Ms", "Mr", "Mrs"], "Mr"],
  ["Mr", ["MR.", "MS.", "MRS."], "MR."],
  ["Ms.", ["Miss", "Ms.", "Mrs.", "Mr.", "Dr.", "None"], "Ms."],
  ["Ms.", ["Mr", "Mrs", "Miss", "Dr"], null],
  ["Ms.", ["Mr", "Mrs", "Miss", "Master"], null],
  ["Ms.", ["Bachelors", "Masters"], null],
  ["Ms.", ["BS", "MS", "PhD"], null], // degrees
  ["Ms.", ["Miss", "Ms", "Mrs"], "Ms"],
  ["Mrs.", ["Mr.", "Ms."], null],
  ["Mr.", ["Medical Representative", "Sales Manager"], null],
  ["Mr.", ["Shri", "Smt", "Kum"], "Shri"],
  ["Mrs.", ["Shri", "Smt.", "Kum."], "Smt."],
  ["Mr.", ["Shri", "Mr.", "Ms."], "Mr."],
  ["Mr.", ["Mr./Shri", "Ms./Smt."], "Mr./Shri"],
  ["Ms.", ["Mr.", "Ms./Mrs."], "Ms./Mrs."],
  ["Ms.", ["Miss or Ms", "Mrs or Ms"], null],
  ["Mister", ["Mr", "Mrs"], "Mr"],
  ["Dr.", ["Prof.", "Prof. Dr", "Dr.", "Mr."], "Dr."],
  ["Dr.", ["Doctor", "Mister"], "Doctor"],
  ["Mr.", ["Mr. (Male)", "Ms. (Female)"], "Mr. (Male)"],
  ["", ["", "Mr", "Ms"], null],
  ["Mr.", [], null],
];

let passed = 0;
for (const [value, answers, want] of [...cases, ...titles]) {
  const isTitle = titles.some((test) => test[1] === answers);
  const index = isTitle ? pickTitle(answers, value) : pickAnswer(answers, [].concat(value));
  const got = index < 0 ? null : answers[index];
  if (got === want) passed++;
  else console.log(`FAIL  ${[].concat(value)[0]}  from [${answers.join(" | ")}]\n      expected: ${want}\n      got:      ${got}`);
}
const total = cases.length + titles.length;
console.log(`${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
