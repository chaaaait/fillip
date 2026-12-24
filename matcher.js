/* matcher.js — pure string logic, no DOM. Shared by the content script and the test harness. */

/* ---------- Damerau-Levenshtein (optimal string alignment) ----------
   Counts insert, delete, substitute AND transposition as 1 edit each.
   Transposition matters: "emial" -> "email" is 1 edit here, but 2 under
   plain Levenshtein. Transpositions are the most common human typo. */
function editDistance(a, b) {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (al === 0) return bl;
  if (bl === 0) return al;

  const d = [];
  for (let i = 0; i <= al; i++) d[i] = [i];
  for (let j = 0; j <= bl; j++) d[0][j] = j;

  for (let i = 1; i <= al; i++) {
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[al][bl];
}

/* Tolerance scales with word length. Short words get zero tolerance because
   at length <= 4 almost anything is 1 edit from anything ("city"/"cite"). */
function fuzzyTolerance(len) {
  if (len <= 4) return 0;
  if (len <= 7) return 1;
  return 2;
}

/* ---------- Field rules ----------
   Order IS priority. Checked top to bottom, first match wins.
   Rationale for the ordering:
     - "email address" contains "address"  -> email must precede address
     - "date of birth" contains "date"     -> dob must precede anything date-ish
     - "graduation year" contains "year"   -> graduationYear must precede yearOfStudy
     - "college name" contains "name"      -> college must precede the name fields
     - "name" is the most generic token    -> name fields go last

   These look at the question itself and the box's name/id, not at notes:
   exact:  substring test against the squashed text (spaces stripped)
   fuzzy:  single words, compared token-by-token with edit distance
   abbrev: exact whole-token match only, for short forms like "ph" / "dob"
   not:    substrings that veto the rule entirely
   notWords: whole-token vetoes, for words that are also inside keywords
           ("city" must veto college, but "univercity" must not)
   also:   for rules built on everyday words. Lists the other words that may
           stand beside the keywords. Any word beyond these and FILLER means
           the question is about something else ("Registration fee", "Middle
           name", "Programming skills"), so the rule is skipped
   sure:   phrases that settle it. Then only another rule's keyword counts as
           a word too many: "Name and phone number" asks for two things

   These may be satisfied by a note too, as in "Percentage (in class 10)":
   needs:  if present, at least one of these substrings must also appear
   orChoice: a list or round buttons will do instead of needs. What they offer
           shows if a "Title" is "Mr" or a job
   level:  10 or 12; the label must be about that school class
   collegeOnly: skipped for any school (Class 10/12) question. Without it,
           "Class 10 Year of Passing" got the graduation year and
           "Class 10 School Name" got the college. schoolOnly is the reverse
   keywordsInNotes: the other way round, for "Email (VIT mail only)": the
           question must satisfy needs, a note may hold the keywords
*/

const words = (text) => text.trim().split(/\s+/);

/* Words that never change what a question is asking for. */
const FILLER = words(`
  a an the of in on at to for from by with and or if any is are am was be do does did
  have has you your yours yourself ur u my me i we us it this that which what who where
  when how as so also only not yes no na nil none etc applicable tentative
  please pls plz kindly enter write fill provide give mention specify select choose share submit paste
  question answer option options required mandatory compulsory optional field box input
  here below above following already full valid correct exact proper current currently present
  presently now personal own official details detail info information format letters
  capital block caps digit digits number numbers num figures dd mm yy yyyy
  student students candidate candidates applicant applicants participant participants
  leader vit
`);

const SCHOOL_WORDS = `class standard std grade matric matriculation xth xii xiith ssc sslc hsc puc
  intermediate higher senior secondary high school board exam examination cbse icse isc equivalent`;
const MARK_WORDS = "mark marks score scored obtained secured overall cgpa gpa percent transcript result pass";
const YEAR_WORDS = "year passing passed pass passout out yop completion completed completing";
const COLLEGE_WORDS = `college university institute institution campus graduation graduate
  undergraduate ug btech tech engineering bachelor bachelors vellore chennai`;
const DEGREE_WORDS = `name type level highest educational education academic study pursuing studying
  enrolled doing ug btech tech bachelor bachelors graduation undergraduate college university`;
const MAJOR_WORDS = `name subject area field study studies course degree college university
  graduation undergraduate bachelor bachelors engineering btech tech ug dept cse ece eee mech civil
  major branch specialization specialisation stream discipline department academic specialize specialise specialized specialised`;
const ADDRESS_WORDS = `line residential residence house flat apt building door local area locality
  mailing postal physical communication correspondence contact complete billing shipping delivery live
  living staying`;
const PLACE_WORDS = "name india location village territory residence residential residing reside live living stay staying";
const INTERNSHIP_WORDS = `internship internships intern latest last previous past recent prior
  earlier before completed complete done company experience`;
// Ways to ask how the user can be reached, and whether it is their main one.
const REACH_WORDS = `reach reachable contact communication correspondence call calling receive get
  updates certificate primary secondary alternate alternative other another additional active working
  latest new main available permanent local indian daytime
  preferred best registered registration used home residence residential confirm re retype verify validate`;
const TITLE_WORDS = "title prefix salutation honorific mrms";
const NAME_WORDS = `first last surname person individual attendee delegate volunteer intern trainee
  alumni alumnus alumna contact customer legal real good complete preferred certificate initial initials`;
const PROFILE_WORDS = "profile url link links id username handle account page linkedin github gitlab portfolio website";

/* Fillip only knows the user. A question about anyone else stays blank. */
const RELATIVES = words(`father mother parent guardian spouse husband wife brother sister sibling
  child son daughter kid kids ward emergency nominee referee reference referral`);
const ROLES = words(`faculty professor mentor guide supervisor manager coordinator proctor warden
  advisor teacher principal dean officer tpo incharge hod recruiter landlord organiser organizer
  teammate roommate mate member friend relative partner`);
const SOMEONE = "participant|student|candidate|applicant|player|author|person";
const ANOTHER_PERSON = new RegExp(
  `\\b(${SOMEONE}) (no |number )?[2-9]\\b|\\bcontact person\\b|` +
  `\\b(2nd|3rd|[4-9]th|second|third|co|joint|other|another) (${SOMEONE}|founder|investigator|presenter)s?\\b`
);

// A name, but not the user's full name.
const OTHER_NAMES = [
  "username", "filename", "nickname", "companyname", "coursename",
  "collegename", "schoolname", "institutionname", "productname",
  "eventname", "teamname", "projectname", "displayname", "screenname",
  "brandname", "domainname",
  // Both names are asked for, but the other way round.
  "lastnamefirst", "lastnameandfirst", "surnamefirst", "surnameandfirst", "lastfirst", "surnamegiven",
  "organizationname", "organisationname", "employername", "universityname",
  "fathername", "mothername", "guardianname", "parentname", "spousename",
  "referencename", "refereename", "managername", "supervisorname",
  "bankname", "contactnumber", "contactno", "certificatename", "certificationname", "employer", "organization", "organisation", "school",
];
const SALUTATION = ["saluta", "salution", "saluation", "honorific"]; // two are typos

const BACKLOG_WORDS = `active standing pending live existing uncleared remaining total count today many
  semester semesters sem course degree subjects papers ${COLLEGE_WORDS}`;
const BACKLOG_HISTORY = ["history", "past", "cleared", "previous", "everhad", "haveyouever"];

const SCHOOL_CONTEXT = [
  "school", "class10", "class12", "classx", "10th", "12th", "matric",
];

/* 10, 12 or null. "x"/"10" alone are too common, so they count only next to
   a word like "class"/"standard". "ssc"/"hsc" are whole tokens: as
   substrings they hide inside "address city" -> "addresscity". */
function schoolLevel(tokens, squashed) {
  const has = (list) => tokens.some((t) => list.includes(t));
  const levelWord = has(["class", "standard", "std", "grade"]);
  // "X percentage", "10 %", but not "out of 10".
  const [, marksOf] = tokens.join(" ").match(/(?<!out of )\b(x|10|12) (?:percent|percentage|marks|board)\b/) || [];
  if (
    hasAny(squashed, ["class12", "12th", "classxii", "intermediate", "highersecondary", "seniorsecondary"]) ||
    has(["xii", "xiith", "hsc", "puc"]) || marksOf === "12" ||
    (levelWord && has(["12"]))
  ) return 12;
  if (
    hasAny(squashed, ["class10", "10th", "matric"]) ||
    has(["xth", "ssc", "sslc"]) || marksOf ||
    (levelWord && has(["x", "10"]))
  ) return 10;
  return null;
}

const FIELD_RULES = [
  {
    // The one Aadhaar box we fill. Only reachable past NEVER_FILL through
    // isAadhaarLast4(); a full Aadhaar number stays blocked.
    key: "aadhaarLast4",
    exact: ["aadhaar", "aadhar"],
    fuzzy: [],
    abbrev: [],
    needs: ["last4", "lastfour"],
    not: [],
    also: words("last four card"),
  },
  {
    key: "dateOfBirth",
    exact: ["dateofbirth", "birthdate", "birthday", "dob"],
    fuzzy: ["birthdate", "birthday"],
    abbrev: ["dob"],
    not: [],
    also: words("date birth day month year ddmmyyyy mmddyyyy"),
  },
  {
    key: "class12Percentage",
    exact: ["percentage", "percent", "marks", "aggregate", "score"],
    fuzzy: ["percentage"],
    abbrev: [],
    level: 12,
    not: ["percentile"],
    also: words(`${SCHOOL_WORDS} ${MARK_WORDS} diploma`),
  },
  {
    key: "class12Year",
    exact: ["yearofpassing", "passingyear", "passoutyear", "yop", "year", "passout", "passing"],
    fuzzy: [],
    abbrev: ["yop"],
    level: 12,
    not: [],
    also: words(`${SCHOOL_WORDS} ${YEAR_WORDS} diploma`),
  },
  {
    key: "class10Percentage",
    exact: ["percentage", "percent", "marks", "aggregate", "score"],
    fuzzy: ["percentage"],
    abbrev: [],
    level: 10,
    not: ["percentile"],
    also: words(`${SCHOOL_WORDS} ${MARK_WORDS}`),
  },
  {
    key: "class10Year",
    exact: ["yearofpassing", "passingyear", "passoutyear", "yop", "year", "passout", "passing"],
    fuzzy: [],
    abbrev: ["yop"],
    level: 10,
    not: [],
    also: words(`${SCHOOL_WORDS} ${YEAR_WORDS}`),
  },
  {
    // One school for both classes. Any other school detail stays blank.
    key: "schoolName",
    exact: ["school"],
    fuzzy: [],
    abbrev: [],
    schoolOnly: true,
    not: [
      "percent", "marks", "year", "yop", "board", "city", "state",
      "address", "location", "email", "phone",
    ],
    also: words(`${SCHOOL_WORDS} name last previous attended studied`),
  },
  {
    key: "graduationYear",
    exact: [
      "graduationyear", "yearofgraduation", "expectedgraduation",
      "passingyear", "passoutyear", "yearofpassing", "graduation",
      "passout", "passingout",
    ],
    fuzzy: ["graduation", "passing"],
    abbrev: [],
    // "Graduation College Name", "Graduation Degree" etc. are not years.
    needs: ["year", "passing", "passout", "batch", "expectedgraduation"],
    not: [],
    collegeOnly: true,
    also: words(`${COLLEGE_WORDS} ${YEAR_WORDS} date graduating expected batch course degree program programme intended`),
  },
  {
    key: "registrationNumber",
    exact: [
      "registrationnumber", "registrationno", "registernumber", "registerno",
      "regno", "regnumber", "rollnumber", "rollno", "studentid", "studentno",
      "enrollment", "enrolment", "universityid", "applicationnumber",
    ],
    fuzzy: ["registration", "enrollment", "enrolment"],
    abbrev: ["regno", "rollno"],
    not: [],
    also: words(`${COLLEGE_WORDS} registration registered register reg regn enroll enrolled roll id class application`),
  },
  {
    key: "cgpa",
    // College "percentage" boxes take the CGPA figure (user's call). Class
    // 10/12 percentages are caught earlier by level rules; collegeOnly
    // keeps any other school question out.
    exact: ["cgpa", "gpa", "grades", "percentage", "percent", "aggregate", "marks"],
    fuzzy: ["percentage", "aggregate"],
    abbrev: ["cgpa", "gpa", "cpi"],
    not: ["gradelevel", "percentile"],
    collegeOnly: true,
    also: words(`${COLLEGE_WORDS} ${MARK_WORDS} all semesters grade cumulative average point points academic degree course latest`),
  },
  {
    key: "linkedin",
    exact: ["linkedin"],
    fuzzy: ["linkedin"],
    abbrev: [],
    not: [],
    also: words(PROFILE_WORDS),
  },
  {
    key: "github",
    exact: ["github", "gitlab"],
    fuzzy: ["github"],
    abbrev: [],
    not: [],
    also: words(PROFILE_WORDS),
  },
  {
    key: "portfolio",
    exact: [
      "portfolio", "personalwebsite", "personalsite", "website",
      "yoursite", "blogurl", "homepage",
    ],
    fuzzy: ["portfolio", "website"],
    abbrev: [],
    not: ["companywebsite", "websiteofcompany"],
    also: words("site blog url link home page web online profile"),
  },
  {
    // MUST precede "email". Plain "Email" gets the personal address (the
    // default); any email box that names the college gets the VIT one.
    key: "collegeEmail",
    exact: ["college", "university", "institut", "student", "academic", "vitstudent", "official"],
    fuzzy: ["college", "university", "institute"],
    abbrev: ["vit", "edu"],
    keywordsInNotes: true,
    needs: ["mail"],
    not: ["personal", "mailing", "registrationn"],
    sure: ["emailid", "mailid", "emailaddress"],
    also: words(`${REACH_WORDS} ${COLLEGE_WORDS} email mail gmail address`),
  },
  {
    key: "email",
    exact: ["email", "emailid", "mailid", "emailaddress", "emailadress"],
    fuzzy: ["email"],
    abbrev: ["mail", "email"],
    notWords: ["office", "hr"],
    not: ["mailing", "mailinglist", "registrationn"],
    sure: ["emailid", "mailid", "emailaddress"],
    also: words(`${REACH_WORDS} gmail address`),
  },
  {
    key: "phone",
    exact: ["phone", "mobile", "whatsapp"],
    fuzzy: ["phone", "mobile", "telephone", "contact"],
    abbrev: ["ph", "tel", "mob", "cell", "phno", "mobno"],
    // Not the user's own number, or a detail about the phone.
    notWords: ["office", "hr", "extension", "ext", "type", "model", "brand"],
    not: ["phonecode", "countryphone", "phonecountrycode", "registrationn"],
    // Without one of these, "Mobile app development" and "Which phone do you
    // use?" are not about a number.
    sure: ["phonenumber", "mobilenumber", "contactnumber", "whatsappnumber"],
    also: words(`${REACH_WORDS} landline country code`),
  },
  /* Experience. Internship rules need "intern"; full-time ones are for a
     user with no full-time job, so past-employer boxes get "NA". */
  {
    key: "internshipDescription",
    exact: ["description", "describe", "responsibilit", "achievement", "workdone"],
    fuzzy: ["description"],
    abbrev: [],
    needs: ["intern"],
    not: [],
    also: words(`${INTERNSHIP_WORDS} brief briefly short responsibility responsibilities role work worked key achievements about`),
  },
  {
    key: "internshipDuration",
    exact: ["duration", "howlong", "period", "months"],
    fuzzy: ["duration"],
    abbrev: [],
    needs: ["intern"],
    not: ["fulltime"],
    also: words(`${INTERNSHIP_WORDS} month week weeks long total`),
  },
  {
    key: "internshipCompany",
    exact: ["company", "organization", "organisation", "employer", "firm"],
    fuzzy: ["company", "organization", "organisation"],
    abbrev: [],
    needs: ["intern"],
    not: ["fulltime"],
    also: words(`${INTERNSHIP_WORDS} name`),
  },
  {
    key: "internshipRole",
    exact: ["role", "jobprofile", "designation", "position", "jobtitle"],
    fuzzy: ["designation"],
    abbrev: [],
    needs: ["intern"],
    not: ["fulltime"],
    also: words(`${INTERNSHIP_WORDS} name job profile title`),
  },
  {
    key: "hasInternship",
    exact: ["haveyou", "didyou", "anyinternship", "priorinternship", "previousinternship"],
    fuzzy: [],
    abbrev: [],
    needs: ["intern"],
    not: ["fulltime"],
    also: words(`${INTERNSHIP_WORDS} ever undergone experience work worked`),
  },
  {
    key: "hasFullTimeExperience",
    exact: ["doyouhave", "haveyou", "anyprior", "anyfulltime"],
    fuzzy: [],
    abbrev: [],
    needs: ["fulltime"],
    not: [],
    also: words("full time work working worked experience job prior previous past"),
  },
  {
    key: "fullTimeExperience",
    exact: ["fulltimeexperience", "fulltimeworkexperience", "totalfulltime"],
    fuzzy: [],
    abbrev: [],
    not: [],
    also: words("total full time work experience years months"),
  },
  {
    // "Organization Name 1", "Designation 2", "Job Profile 3"...
    key: "pastEmployment",
    exact: [
      "organizationname", "organisationname", "employername", "designation",
      "jobprofile", "employmentduration", "previousemployer", "lastemployer",
      "employmenthistory",
    ],
    fuzzy: [],
    abbrev: [],
    not: ["intern"],
    also: words("organization organisation name employer employment job profile duration previous last past recent history company"),
  },
  {
    key: "gender",
    exact: ["gender"],
    fuzzy: ["gender"],
    abbrev: ["sex"],
    not: ["preferredpronoun"],
    also: words("identity identify male female other others"),
  },
  /* Permanent address: its own keys, so a "Permanent City" box stays blank
     unless the user saved a permanent address. Never falls back to the
     current one. These precede zip/college/state/city/address, and those
     rules veto "permanent" so nothing else can catch it. */
  {
    key: "permanentZip",
    exact: ["zipcode", "zip", "postalcode", "postcode", "pincode"],
    fuzzy: ["postal", "pincode"],
    abbrev: ["pin"],
    needs: ["permanent"],
    not: [],
    also: words("permanent zip postal post pin code area"),
  },
  {
    key: "permanentState",
    exact: ["state", "province"],
    fuzzy: ["province"],
    abbrev: [],
    needs: ["permanent"],
    // Whole words: "College State" squashes to "collegestate" ("estate").
    notWords: ["statement", "estate"],
    not: ["unitedstates"],
    also: words(`${PLACE_WORDS} union territory ut permanent`),
  },
  {
    key: "permanentCity",
    exact: ["city", "town", "district"],
    fuzzy: ["district"],
    abbrev: [],
    needs: ["permanent"],
    not: ["citizenship", "electricity", "capacity", "university", "univercity"],
    also: words(`${PLACE_WORDS} permanent`),
  },
  {
    key: "permanentAddress",
    exact: ["address", "addr", "street", "line1"],
    fuzzy: ["address"],
    abbrev: [],
    needs: ["permanent"],
    not: ["emailaddress", "line2", "address2", "line3", "address3"],
    also: words(`${ADDRESS_WORDS} permanent home`),
  },
  {
    key: "zip",
    exact: ["zipcode", "zip", "postalcode", "postcode", "pincode"],
    fuzzy: ["postal", "pincode"],
    abbrev: ["zip", "pin"],
    not: ["permanent"],
    also: words("zip postal post pin code area"),
  },
  {
    // Where the college is, not where the user lives. Precede "college",
    // which vetoes city/state words, and city/state, which veto "college".
    key: "collegeCity",
    exact: ["city", "town", "location", "district"],
    fuzzy: [],
    abbrev: [],
    needs: ["college", "university", "institut", "campus"],
    not: [],
    collegeOnly: true,
    also: words(`${COLLEGE_WORDS} place located`),
  },
  {
    key: "collegeState",
    exact: ["state"],
    fuzzy: [],
    abbrev: [],
    needs: ["college", "university", "institut", "campus"],
    // Whole words: "College State" squashes to "collegestate" ("estate").
    notWords: ["statement", "estate"],
    not: ["unitedstates"],
    collegeOnly: true,
    also: words(`${COLLEGE_WORDS} union territory ut`),
  },
  {
    // Ever had one, cleared or not. MUST precede "backlogs".
    key: "backlogHistory",
    exact: ["backlog", "arrear"],
    fuzzy: [],
    abbrev: [],
    needs: BACKLOG_HISTORY,
    not: ["numberof", "noof", "howmany"], // the answer is Yes or No
    also: words(`history past cleared previous ever had ${BACKLOG_WORDS}`),
  },
  {
    key: "backlogs",
    exact: ["backlog", "arrear"],
    fuzzy: [],
    abbrev: [],
    not: BACKLOG_HISTORY,
    also: words(BACKLOG_WORDS),
  },
  {
    // MUST precede "city". The common misspelling "univercity" ends in the
    // literal substring "city" (so do "capacity" and "electricity"), so the
    // city rule would otherwise steal it. Checking college first lets the
    // fuzzy match to "university" win, which is the correct reading.
    key: "college",
    exact: [
      "college", "university", "institute", "institution",
      "almamater", "campus", "collegename",
    ],
    fuzzy: ["college", "university", "institute", "institution"],
    abbrev: [],
    // "College City" / "College State" ask where the college is.
    notWords: ["city", "state", "location", "district", "country", "pincode"],
    not: ["address"],
    collegeOnly: true,
    also: words(`${COLLEGE_WORDS} name alma mater study studies studying pursuing enrolled go attend attending belong affiliated organization organisation company school highest qualification full form`),
  },
  {
    // "Indian", not "India": radio options say "Indian / Others".
    key: "nationality",
    exact: ["nationality", "citizenship"],
    fuzzy: ["nationality"],
    abbrev: [],
    not: [],
    also: words("country citizenship status"),
  },
  {
    key: "country",
    // "nation" only as a whole word: "designation" contains it.
    exact: ["country"],
    fuzzy: ["country"],
    abbrev: ["nation"],
    notWords: ["county"],
    not: ["countrycode", "countryphonecode"],
    also: words(`${PLACE_WORDS} region citizenship`),
  },
  {
    key: "state",
    exact: ["state", "province", "region"],
    fuzzy: ["province"],
    abbrev: [],
    // The user's state, not the college's.
    notWords: ["statement", "estate"],
    not: ["unitedstates", "permanent", "school", "college", "university", "institut", "campus"],
    also: words(`${PLACE_WORDS} union territory ut`),
  },
  {
    key: "city",
    exact: ["city", "town", "district"],
    fuzzy: ["district"],
    abbrev: ["city"],
    not: [
      "citizenship", "electricity", "capacity", "university", "univercity",
      "college", "institut", "campus", "permanent", "school",
    ],
    also: words(PLACE_WORDS),
  },
  {
    key: "addressLine2",
    exact: [
      "addressline2", "address2", "addr2", "line2",
      "apartment", "suite", "landmark",
    ],
    fuzzy: ["apartment", "landmark"],
    abbrev: [],
    not: ["permanent"],
    also: words(`${ADDRESS_WORDS} address unit floor street near nearest nearby land mark`),
  },
  {
    key: "address",
    exact: [
      "address", "addressline1", "address1", "line1", "streetaddress",
      "street", "addr", "residentialaddress",
    ],
    fuzzy: ["address", "street"],
    abbrev: [],
    not: ["emailaddress", "ipaddress", "webaddress", "walletaddress", "permanent", "line2", "address2", "line3", "address3"],
    also: words(ADDRESS_WORDS),
  },
  {
    // One box asking for both. MUST precede "degree" and "major". The value
    // is built from those two in content.js expandProfile().
    key: "degreeMajor",
    exact: ["degree", "qualification", "programme", "program", "course"],
    fuzzy: ["degree", "qualification"],
    abbrev: [],
    // "Course of study" may mean either, so it gets both.
    needs: [
      "speciali", "branch", "major", "stream", "discipline",
      "courseofstudy", "programofstudy", "programmeofstudy", "studyprogram",
    ],
    not: [],
    collegeOnly: true,
    also: words(`${DEGREE_WORDS} ${MAJOR_WORDS}`),
  },
  {
    key: "degree",
    exact: ["degree", "qualification", "programme", "program", "course"],
    fuzzy: ["degree", "qualification"],
    abbrev: [],
    not: ["coursename", "coursetitle", "programming"],
    collegeOnly: true,
    also: words(DEGREE_WORDS),
  },
  {
    key: "major",
    exact: [
      "major", "branch", "specialization", "specialisation",
      "stream", "discipline", "department",
    ],
    fuzzy: ["specialization", "specialisation", "department"],
    abbrev: [],
    not: [],
    collegeOnly: true,
    also: words(MAJOR_WORDS),
  },
  {
    key: "yearOfStudy",
    exact: [
      "yearofstudy", "currentyear", "studyyear", "academicyear",
      "yearofstudying", "year",
    ],
    fuzzy: [],
    abbrev: ["year"],
    not: ["graduation", "passout", "passing", "birth", "experience"],
    collegeOnly: true,
    also: words("study studies studying academic course degree program programme college university engineering btech tech ug ii iii iv"),
  },
  {
    // "Ms.". Typed, a "Title" may also be a job's or a project's.
    key: "salutation",
    exact: [...SALUTATION, "title"],
    fuzzy: ["title"],
    abbrev: [],
    not: [],
    needs: [...SALUTATION, "mrms"],
    orChoice: true,
    also: words(`${TITLE_WORDS} courtesy preferred certificate initial initials master other others`),
  },
  {
    // "Ms. Asha Rao" for "Name (Mr./Ms.)": see expandProfile in content.js.
    key: "titledName",
    exact: [...SALUTATION, "mrms"],
    fuzzy: [],
    abbrev: [],
    not: [...OTHER_NAMES, "firstname", "lastname", "surname", "givenname", "middlename"],
    needs: ["name"],
    also: words(`name ${NAME_WORDS} ${TITLE_WORDS} other others`),
  },
  {
    key: "firstName",
    // "fname"/"lname" are deliberately NOT here: they are checked as whole
    // tokens only. As substrings they collide ("fullname" contains "lname").
    exact: ["firstname", "givenname", "forename"],
    fuzzy: ["firstname", "givenname"],
    abbrev: ["fname"],
    not: [],
    also: words("first name given legal preferred"),
  },
  {
    key: "lastName",
    exact: ["lastname", "surname", "familyname"],
    fuzzy: ["lastname", "surname", "familyname"],
    abbrev: ["lname"],
    not: [],
    also: words("last name family legal initial"),
  },
  {
    key: "fullName",
    exact: [
      "fullname", "yourname", "applicantname", "candidatename",
      "studentname", "participantname", "name",
    ],
    fuzzy: ["fullname", "name"],
    abbrev: ["name"],
    not: OTHER_NAMES,
    also: words(NAME_WORDS),
    sure: ["yourname", "yourfullname"],
  },
];

/* Elements we never touch, matched against the signature. */
const NEVER_FILL = [
  "password", "captcha", "recaptcha", "onetimecode",
  "verificationcode", "securitycode", "cardnumber",
  "creditcard", "debitcard", "expiry", "expiration", "coupon", "promo",
  "discountcode", "search", "query", "aadhaar", "aadhar", "pannumber",
  "passportnumber", "socialsecurity", "bankaccount",
];
/* Too short to look for across words: "not personal" is not an "otp". */
const NEVER_FILL_CODES = ["otp", "cvv", "cvc", "ssn", "ifsc", "upi"];

/* ---------- Normalisation ---------- */

/* "Mr./Ms.", "Prof/Dr/Mr/Mrs": which title. Not "Prof./Dr.", which no student is. */
const TITLE = "(?:mrs?|ms|miss|mx|dr|prof|professor|er|shri|smt|kum|kumari)";
const MR_MS = [
  new RegExp(`\\b${TITLE}\\b(?:[\\s.,/|&()-]*(?:\\b(?:or|and)\\s+)?\\b${TITLE}\\b)+`, "gi"),
  (all) => (/\b(mrs?|ms|miss|shri|smt)\b/i.test(all) ? " mrms " : all),
];

/* Phrases that would be misread one word at a time. */
const PHRASES = [
  MR_MS,
  [/^\W*(prefix\b|mrms\W*$)|\bname (prefix|title)\b/g, "title"], // "Mr./Ms." alone may want a name
  [/\b(\w)\.(?=\w\b)/g, "$1"], // "O.T.P.", "D.O.B."
  [/\b(state|type) (your|the)\b/g, " $2 "], // "State your reasons"
  [/%/g, " percent "],
  [/(\b10\s*)?\+\s*2\b|\bplus (two|2)\b/g, " 12th "],
  [/\b(\d+) (st|nd|rd|th)\b/g, "$1$2"], // 10<sup>th</sup>
  [/\bph\.?\s?d\b/g, " phd "], // "ph" alone is a phone
  [/\bunder[\s-]graduat(ion|e)\b/g, " undergraduate "],
  [/\bb\.?\s?tech\b/g, " btech "],
  [/\bm\.?\s?tech\b/g, " masters "], // one letter from "btech"
  [/\b(ug|btech|engineering)(\s*(\/|,|or)\s*(pg|masters|phd|mba|mca|m\.?sc|bca|b\.?sc)\b)+/g, " $1 "], // "UG/PG"
  [/\bmarks?[\s-]?(sheet|card|memo)s?\b/g, " transcript "], // a document, not marks
  [/\bintern(al|at|et)\w*/g, " global "], // not an internship
  [/\bteam (leader|lead|captain)\b/g, " leader "],
  [/\b(home ?town|(home|native) (city|town|place))\b/g, " permanent city "],
  [/\b(home|native) (state|address)\b/g, " permanent $2 "],
  [/\b(city|town|state) are you from\b/g, " permanent $1 "],
  [/\bname\s*(and|&|with)\s*surname\b/g, " full name "],
  [/\b(city|district|state) name\b/g, "$1"],
  // One part of an address: "Address: City", "Pin code (permanent address)".
  [/\baddress[\s:_-]+(city|state|country|zip|pin)/g, " $1"],
  [/\b(city|state|country|district|zip|code|pincode)[\s(:-]+(of |in )?(your |the )?(current |present |permanent |local )?address\b/g, "$1 $4 "],
  [/\b(ug|undergraduate) (course|program|programme) name\b/g, "$1 $2"],
];

function normalise(raw) {
  let lower = (raw || "").toLowerCase();
  for (const [pattern, plain] of PHRASES) lower = lower.replace(pattern, plain);
  // Replace anything that isn't a letter or digit with a space.
  const spaced = lower.replace(/[^a-z0-9]+/g, " ").trim();
  return {
    tokens: spaced ? spaced.split(" ") : [],
    squashed: spaced.replace(/ /g, ""),
  };
}

function hasAny(squashed, list) {
  return list.some((needle) => squashed.includes(needle));
}

/* Every single word that is an exact keyword or abbreviation of ANY rule.
   A token in this set is a real, intended word — it must never fuzzy-match a
   different field. Without this, "name" (1 edit from "lname") hijacks
   "full name" into lastName before the fullName rule is ever reached. */
const RESERVED_WORDS = new Set(FIELD_RULES.flatMap((rule) => [...rule.exact, ...rule.abbrev]));
const KEYWORDS = new Set([...RESERVED_WORDS, ...FIELD_RULES.flatMap((rule) => rule.fuzzy)]);

function fuzzyHit(tokens, keywords) {
  for (const token of tokens) {
    if (token.length < 3) continue;
    if (RESERVED_WORDS.has(token)) continue;
    for (const keyword of keywords) {
      const tol = fuzzyTolerance(keyword.length);
      if (tol === 0) {
        if (token === keyword) return true;
        continue;
      }
      // A short token never gets the 2-edit allowance of a long keyword:
      // "provide" is 2 edits from "province".
      const tol2 = token.length >= 8 ? tol : Math.min(tol, 1);
      // Skip pairs too far apart in length to possibly be within tolerance.
      if (Math.abs(token.length - keyword.length) > tol2) continue;
      if (editDistance(token, keyword) <= tol2) return true;
    }
  }
  return false;
}

function abbrevHit(tokens, abbrevs) {
  return tokens.some((t) => abbrevs.includes(t));
}

/* "3.", "Q1)", "Question 2:" */
const NUMBERING = /^\W*(?:q\w{0,7}\W*)?\d{1,3}\s*[.):]\s*/i;

const countWords = (text) => (text.match(/[a-z0-9]+/gi) || []).length;

/* "(year of passing)" and "(with pincode)" are part of a question; "(as in your
   ID card)", "(out of 10)" and "(without title)" only explain it. */
function withoutNotes(text) {
  const explains = (note) =>
    /^\s*(not?|out of|without\s+(title|prefix|salutation|mrms))\b/i.test(note) || (countWords(note) > 3 && !/^\s*(with|incl|and)/i.test(note));
  return text.replace(/[([{]([^)\]}]*)[)\]}]?/g, (all, note) => (explains(note) ? " " : ` ${note} `));
}

/* " with pincode" in "Address with pincode": one box for the whole address. */
function addressParts(text) {
  const [, rest = ""] = text.match(/\baddress\b(.*)/i) || [];
  const isPart = (word) => /^(along|with|inc\w*|and|city|town|district|state|country|pin|zip|postal|code|pincode|zipcode)$/.test(word);
  return /\b(pin|zip|postal)/i.test(rest) && rest.toLowerCase().match(/[a-z]+/g).every(isPart) ? rest : "";
}

/* The question itself, without anything that only explains it: a longer note
   in brackets or after a colon, a second sentence, "as per ...", "till ..." or
   an example. Microsoft Forms puts "Single line text" between a question and
   its description. */
function coreOf(question) {
  const plain = question
    .replace(...MR_MS)
    .split(/\b(?:single|multi)[ -]line text\b|\b(?:single|multiple) choice\b/i)[0]
    .replace(/^\W*(hi|hello|hey|thanks|thank you|great|awesome)\b[^.,!?]*[.,!]\s*/i, "");
  const core = withoutNotes(plain)
    .replace(/:(.*)$/, (all, note) => (countWords(note) > 2 ? "" : all))
    .split(
      /[?!](?!\s*if\b)|(?<=\w{4})\.(?=(?:\s+\S+){3})|\bas (?:per|in|on|of|it|you|mentioned|given|shown|printed|stated|written)\b|\baccording to\b|\b(?:till|until|upto|up to|such as|example|e\.?g)\b/i
    )[0];
  return core.slice(0, core.length - addressParts(core).length);
}

/* `all` is everything written about the box, `asked` only the question. A note
   may mention a coordinator ("... will call you"), so ROLES skips notes. */
function aboutSomeoneElse(all, asked) {
  return (
    // "other" is one letter from "mother", "preference" from "reference".
    fuzzyHit(all.filter((t) => !/^(other$|prefer)/.test(t)), RELATIVES) ||
    all.some((t) => RELATIVES.some((word) => word.length > 4 && t.includes(word) && !t.startsWith("prefer"))) || // name="txtFatherName"
    fuzzyHit(asked, ROLES) ||
    ANOTHER_PERSON.test(asked.join(" "))
  );
}

/* True if the question has a word this rule can't account for. When a `sure`
   phrase settles it, only another rule's keyword or an owner counts: "camper's
   phone number", "hostel phone number". */
function hasOtherWords(asked, rule) {
  const known = [...FILLER, ...rule.exact, ...rule.fuzzy, ...rule.abbrev, ...rule.also];
  const sure = rule.sure || [];
  const settled = hasAny(asked.join(""), sure);
  const isOwner = (i) => {
    const rest = asked.slice(i + 1);
    return rest[0] === "s" || sure.some((phrase) => !phrase.startsWith("your") && rest.join("").startsWith(phrase));
  };
  return asked.some(
    (t, i) =>
      t.length > 1 && !/^\d/.test(t) && !known.includes(t) && !fuzzyHit([t], known) &&
      (!settled || KEYWORDS.has(t) || isOwner(i))
  );
}

/* "Department and college name", "10th and 12th percentage": one answer would be
   only half of it. A full name, an address or a degree has several parts anyway. */
function asksForTwo(core, key) {
  if (/^(fullName|titledName|address|permanentAddress|degreeMajor)$/.test(key)) return false;
  const split = (separator, read) => [...new Set(core.split(separator).map(read).filter(Boolean))];
  const levelOf = (part) => schoolLevel(normalise(part).tokens, normalise(part).squashed);
  const keyOf = (part) => part !== core && (matchField(part) || {}).key;

  if (/^class1/.test(key) && split(/\band\b|[&,/]/i, levelOf).length > 1) return true;
  // "College / Organisation" is one thing in other words, "Degree / University" is not.
  const either = split("/", keyOf).filter((other) => !/^(schoolName|pastEmployment)$/.test(other));
  if (either.length > 1 && either.includes("college")) return true;
  // "School, college or university" asks for one of them.
  return !/\bor\b/i.test(core) && split(/\band\b|[&,]/i, keyOf).length > 1;
}

/* ---------- Public API ---------- */

/** Returns true if this signature describes something we must never autofill. */
function isBlocked(signature) {
  // "research" contains "search".
  const tokens = normalise(signature).tokens.filter((t) => !t.startsWith("research"));
  const squashed = tokens.join("");
  const hits = NEVER_FILL.filter((word) => squashed.includes(word))
    .concat(NEVER_FILL_CODES.filter((code) => tokens.some((t) => t.includes(code))));
  return hits.length > 0 && !isAadhaarLast4(squashed, hits);
}

/* "Last 4 digits of Aadhaar" is allowed through, but only when Aadhaar is the
   sole blocked word ("last 4 of card number" stays blocked). */
function isAadhaarLast4(squashed, hits) {
  return hasAny(squashed, ["last4", "lastfour"]) && hits.every((w) => w === "aadhaar" || w === "aadhar");
}

function readBox(question, attributes, notes) {
  const text = question.replace(NUMBERING, "");
  const core = coreOf(text);
  return {
    core,
    asked: normalise(core).tokens,
    own: normalise(`${core} ${attributes}`),
    all: normalise(`${text} ${notes} ${attributes}`),
  };
}

/** True if a box must stay empty: it is sensitive, or about another person. */
function isOffLimits(question, attributes = "", notes = "") {
  const { asked, all } = readBox(question, attributes, notes);
  return isBlocked(`${question} ${attributes}`) || aboutSomeoneElse(all.tokens, asked);
}

/**
 * Map a box to a profile key, or null.
 * @param {string} question - the words a person reads as its label
 * @param {string} [attributes] - what the page's code calls it: name, id, ...
 * @param {string} [notes] - any description beside the question
 * @param {boolean} [isChoice] - a list or round buttons, not a box to type in
 * @returns {{key: string, confidence: string} | null}
 */
function matchField(question, attributes = "", notes = "", isChoice = false) {
  if (isOffLimits(question, attributes, notes)) return null;
  const { core, asked, own, all } = readBox(question, attributes, notes);
  const level = schoolLevel(all.tokens, all.squashed);
  const isSchool =
    level !== null ||
    (hasAny(all.squashed, SCHOOL_CONTEXT) && !hasAny(all.squashed, ["college", "university", "institut"]));

  for (const rule of FIELD_RULES) {
    const [keywordsFrom, needsFrom] = rule.keywordsInNotes ? [all, own] : [own, all];
    if (hasAny(own.squashed, rule.not)) continue;
    if (rule.notWords && abbrevHit(own.tokens, rule.notWords)) continue;
    if (rule.needs && !(rule.orChoice && isChoice) && !hasAny(needsFrom.squashed, rule.needs)) continue;
    if (rule.level && rule.level !== level) continue;
    if (rule.collegeOnly && isSchool) continue;
    if (rule.schoolOnly && !isSchool) continue;

    const exact = hasAny(keywordsFrom.squashed, rule.exact) || abbrevHit(keywordsFrom.tokens, rule.abbrev);
    if (!exact && !fuzzyHit(keywordsFrom.tokens, rule.fuzzy)) continue;
    if (rule.also && hasOtherWords(asked, rule)) continue;
    if (asksForTwo(core, rule.key)) return null;
    return { key: rule.key, confidence: exact ? "exact" : "fuzzy" };
  }
  return null;
}

/* ---------- Questions that depend on the rest of the form ----------
   Long forms ask "City" or "Percentage" several times. Such a plain question
   belongs to the one before it ("Permanent address", "10th school name") or to
   the heading above it ("Parent details"). */

const PLACE_KEYS = ["addressLine2", "city", "state", "zip", "country"];
const COURSE_KEYS = ["college", "cgpa", "degree", "major", "degreeMajor", "graduationYear", "yearOfStudy"];

const OWN_PLACE = /\b(your|current|currently|present|presently|local|mailing|communication|correspondence|resid\w*|live|living|stay|staying)\b/;
const OWN_COURSE = /(?<!\bpost )\bgraduat(e|ion)\b|\b(undergraduate|ug|btech|bachelors?)\b/;
const OTHER_COURSE = /\b(post ?graduat\w*|pg|masters?|mba|mca|phd|doctora\w*|diploma|polytechnic)\b|\bother (\w+ ){0,2}(degree|course|training|qualification|certificat|college|universit|institut)/;
const PAST_JOB = /\b(work|job|employment|professional|industry) (experience|history)\b|\bemployment details?\b|\b(previous|past|last|current) (compan|job|organi[sz]ation)|\b(employment|experience|work)$/;
const USER = /\b(student|candidate|applicant|participant|your)\b(?! s\b)|\bpersonal\b(?!$)/;

// What a past job may be asked beside the employer's own details.
const JOB_KEYS = /^(pastEmployment|linkedin|github|portfolio)$|internship|fulltime/i;
// Words of a question that says no more than what it wants.
const PLAIN = words(`name first last surname phone mobile telephone tel cell contact email mail id address
  street city town district state pin pincode zip code postal country gender sex date birth dob nationality
  department ${TITLE_WORDS}`);

/* "Name *", "2. Your name", but not "Full name" or "Name on certificate". */
function justName(question) {
  const { tokens } = normalise(coreOf(question));
  const rest = tokens.filter((t) => !/^\d/.test(t) && !FILLER.includes(t));
  return rest.join(" ") === "name" && !tokens.includes("full");
}

/* "School name" with no class given. */
function justSchool(question) {
  const { tokens, squashed } = normalise(question);
  return schoolLevel(tokens, squashed) === null;
}

/* "Name of employer", but not a sentence like "How did you hear of our company?" */
function asksForEmployer(text) {
  return /\b(employer|company|organi[sz]ation)\b/.test(text) && !/\bour\b/.test(text) && text.split(" ").length < 9;
}

/* "Alternate mobile number", "Any other email". */
function wantsAnother(question) {
  return /\b(alternat\w*|secondary|another|other|additional)\b/i.test(question);
}

/* The course a text names: "class 10", "class 12", "other" for a diploma or a
   master's, "" for the one Fillip knows, or null if it names none. */
function courseOf({ tokens, squashed }) {
  const text = tokens.join(" ");
  if (/\b(10|10th|x|xth|ssc|sslc)\b.*\b(12|12th|xii|xiith|hsc|puc)\b/.test(text)) return null; // both
  const level = schoolLevel(tokens, squashed);
  if (level) return `class ${level}`;
  if (OWN_COURSE.test(text)) return "";
  return OTHER_COURSE.test(text) ? "other" : null;
}

/* Whose details follow a heading: "someone else", a course (see above),
   "permanent" (address), "college", "job", "" for the user, or null if it
   doesn't say. */
function ownerOf(heading) {
  const { tokens, squashed } = normalise(withoutNotes(heading));
  const text = tokens.join(" ");
  if (tokens.length > 10) return null; // an instruction

  const others = /\b(refer(ence|ee)s?|relatives?|employers?|alternat\w* contacts?)\b/;
  if (ANOTHER_PERSON.test(text) || others.test(text)) return "someone else";
  if (USER.test(text)) return "";
  const [, role] = text.match(/\b(\w+) (?:\d+|details?|info|information)\b/) || [];
  if (
    fuzzyHit(tokens.filter((t) => !/^(others?$|prefer)/.test(t)), RELATIVES) ||
    fuzzyHit(role ? [role] : [], ROLES) || role === "family"
  ) return "someone else";

  if (PAST_JOB.test(text) && !/\b(academic|education\w*|qualification)/.test(text)) return "job";
  if (/\bpermanent\b/.test(text)) return OWN_PLACE.test(text) ? null : "permanent";
  if (OWN_PLACE.test(text)) return "";
  if (/\b(college|universit\w*|institut\w*) (address|details?|info|information)\b/.test(text)) return "college";
  if (others.test(normalise(heading).tokens.join(" "))) return "someone else"; // "Personal (no relatives)"
  // "MBA admission form" is what the form is for, not a degree the user has.
  return /\b(form|application|admission|registration|apply|register|program|programme)\b/.test(text)
    ? null
    : courseOf({ tokens, squashed });
}

/**
 * Map all the boxes of a form.
 * @param {{question: string, attributes?: string, notes?: string, isChoice?: boolean,
 *   isHeading?: boolean, level?: number}[]} items - boxes and section headings, in
 *   page order. Level 0 is no heading, only the start of a new part
 * @returns {(string|null)[]} for each item its profile key, null if nothing is
 *   known about it, or "" if it must stay blank
 */
function matchForm(items) {
  const keys = items.map(({ isHeading, question, attributes, notes, isChoice }) => {
    const hit = isHeading ? null : matchField(question, attributes, notes, isChoice);
    return hit && hit.key;
  });
  const texts = items.map((item) => (item.isHeading ? "" : normalise(coreOf(item.question.replace(NUMBERING, ""))).tokens.join(" ")));
  const found = matchBlocks(items, keys, texts);
  const theirs = findTheirs(items, found, texts);
  const mine = found.map((key, i) => (theirs[i] ? "" : key));

  // "Scored marks" beside "Percentage" is something else, so is "Percentage"
  // beside "CGPA", and "Alternate number" beside "Phone number".
  const isExact = {
    class10Percentage: (text) => /percent|%/i.test(text),
    class12Percentage: (text) => /percent|%/i.test(text),
    cgpa: (text) => /gpa|\bcpi\b/i.test(text),
    phone: (text) => !wantsAnother(text),
    email: (text) => !wantsAnother(text),
    collegeEmail: (text) => !wantsAnother(text),
  };
  const isBeaten = (i) => {
    const fits = isExact[mine[i]];
    return fits && !fits(items[i].question) && items.some((item, j) => mine[j] === mine[i] && fits(item.question));
  };
  const namesApart = mine.includes("lastName") && !mine.includes("firstName");
  return mine.map((key, i) => {
    if (isBeaten(i) || (key === "titledName" && namesApart)) return "";
    // "Name" next to a separate "Surname" box means the first name.
    return key === "fullName" && namesApart && justName(items[i].question) ? "firstName" : key;
  });
}

/* Which questions look like the user's own, but belong to an employer or a
   person that the form asks about. */
function findTheirs(items, found, texts) {
  const isPlain = (text) => text.split(" ").every((t) => /^\d/.test(t) || FILLER.includes(t) || PLAIN.includes(t));
  let owner = "";
  const owners = items.map(({ isHeading, question, attributes, notes }, i) => {
    if (isHeading) return (owner = "");
    const { asked, all } = readBox(question, attributes || "", notes || "");
    const isUsers = found[i] && found[i] !== "pastEmployment"; // "College / Company"
    if (!isUsers && asksForEmployer(texts[i])) owner = "employer";
    else if (aboutSomeoneElse(all.tokens, asked)) owner = "person";
    // "Permanent address", "Roll number", "Name as per 10th certificate"
    else if (isUsers && (!isPlain(texts[i]) || USER.test(texts[i]) || /\bas (per|in|on)\b/i.test(question))) owner = "";
    return owner;
  });

  const asked = found.map((key, i) => `${key} ${texts[i].replace(/[\d\s]/g, "")}`);
  return found.map((key, i) => {
    if (!key) return false;
    if (key === "salutation") {
      // It belongs to the name beside it, first of all to the next one.
      const isUsers = /^(full|first|last|titled)Name$/.test(found[i + 1]);
      return found.indexOf(key) < i || (!isUsers && [owners[i], owners[i + 1]].includes("person"));
    }
    if (owners[i] === "employer" && /\bdepartment\b/.test(texts[i])) return true;
    // "Contact number" after "Emergency contact name" is theirs, if the user's
    // own was asked before. The email box that Google puts first doesn't count.
    if (owners[i] && found.indexOf(key, key === "email" ? 1 : 0) < i) return true;
    // The same question three times is about three others: past jobs, members.
    const same = owners.filter((other, j) => asked[j] === asked[i]);
    return same.length > 2 && (owners[i] !== "" || same.filter((other) => !other).length > 1);
  });
}

/* The keys of a form after each plain question is read together with the one
   before it or the heading above it. */
function matchBlocks(items, keys, texts) {
  const isRepeated = (key) => keys.indexOf(key) !== keys.lastIndexOf(key);

  // Reads "City" as "Permanent City", or "Percentage" as "Class 10 Percentage".
  const readAs = (owner, { question, attributes, notes }, key) => {
    if (!owner) return key;
    if (owner === "other") return "";
    if (owner === "college" && key === "country") return key; // a student lives there
    const hit = matchField(`${owner} ${question}`, attributes, notes);
    return hit ? hit.key : "";
  };

  let heading = { owner: null, level: 0 };
  let place = null; // whose place the questions before are about
  let course = null; // which course they are about

  return items.map((item, i) => {
    const key = keys[i];
    const text = texts[i];
    if (item.isHeading) {
      const owner = ownerOf(item.question);
      // One right below another is a part of it: "References", "Professional".
      const isPart = item.level > 0 && i > 0 && items[i - 1].isHeading;
      if (owner !== null || (item.level <= heading.level && !isPart)) heading = { owner, level: item.level };
      place = course = null;
      return null;
    }
    if (heading.owner === "someone else" || (heading.owner === "job" && !JOB_KEYS.test(key))) return "";

    if (PLACE_KEYS.includes(key)) {
      if (OWN_PLACE.test(text)) place = "";
      return readAs(place === null ? heading.owner : place, item, key);
    }

    const named = courseOf({ tokens: text.split(" "), squashed: text.replace(/ /g, "") });
    const section = /^(other|class)/.test(heading.owner) ? heading.owner : null;
    let answer = key;
    if (key === "address") {
      const isOwn = OWN_PLACE.test(text);
      const isEmployers = !isOwn && i > 0 && !keys[i - 1] && asksForEmployer(texts[i - 1]) && !/organi/.test(texts[i - 1]);
      answer = isEmployers ? "" : readAs(isOwn ? null : heading.owner, item, key);
    } else if (key === "fullName" && justName(item.question)) {
      if (heading.owner === "college") answer = "";
    } else if (key === "schoolName" && justSchool(item.question)) {
      // It may mean a university, unless the form also asks for that.
      if (!/^class/.test(section) && !keys.includes("college")) answer = "";
    } else if (key === "yearOfStudy" && i > 0 && !keys[i - 1] && /\b(date|month|day)\b/.test(texts[i - 1])) {
      answer = ""; // the rest of a date
    } else if (COURSE_KEYS.includes(key) && named === null) {
      // Asked once, "Year of passing" after "12th %" is about the college.
      if (course && (course.isSure || isRepeated(key))) {
        answer = readAs(course.name, item, key) || (course.name === "other" ? "" : key);
      } else {
        answer = readAs(section, item, key);
      }
    }

    // What the next questions are about.
    if (named !== null) {
      // "Diploma college" starts a block of questions, "Diploma %" is just one.
      const isSure = !key && /\b(degree|course|college|universit|institut|qualification|program)/.test(text) && !/\b(percent|cgpa|marks|year)/.test(text);
      course = { name: named, isSure };
    } else if (COURSE_KEYS.includes(key)) {
      if (answer === key) course = { name: "" };
    } else if (key && key !== "schoolName") {
      course = null;
    }

    if (/^permanent/.test(answer)) place = "permanent";
    else if (key === "address") place = answer ? "" : "other";
    else if (/^college(City|State)?$/.test(key)) place = answer ? "college" : "other";
    else if (key === "schoolName") place = "other";
    else if (key) place = /^class|^pastEmployment/.test(key) ? place : null;
    else if (/\b(address|school|college|universit|institut|employer)/.test(text) && !/mail\b|\bline\b/.test(text)) {
      const isOwn = named === "" || (named === null && section === null && !(course && course.isSure));
      place = isOwn && /\b(college|universit|institut)/.test(text) ? "college" : "other";
    }
    return answer === null && section === "other" ? "" : answer;
  });
}

/* ---------- Choosing from a list of answers ---------- */

/* Other ways to write a word in an answer. "CE" is Civil in every list of
   branches, so it is not Computer Engineering. */
const SHORT_FORMS = new Map(Object.entries({
  i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8",
  first: "1", second: "2", third: "3", fourth: "4", fifth: "5",
  engg: "engineering", engr: "engineering", tech: "technology", comp: "computer",
  sci: "science", info: "information", mech: "mechanical",
  ce: "civil", me: "mechanical", ee: "electrical",
  man: "male", woman: "female", indian: "india",
}));
const DEGREES = { technology: "btech", engineering: "be", science: "bsc" };

/* The words that carry meaning: "III Year" and "3rd year" are both "3 year". */
function answerWords(text) {
  const plain = text
    .toLowerCase()
    .replace(/(?<!\S)\(?\+(1|\d{2,4})\b/g, " ") // "India (+91)"
    // Years from-to mean the last one: "2024-2028", "2024-28".
    .replace(/(?<![\d\/-])20\d\d\s*[-–\/]\s*(?:20)?(\d\d)(?![\d\/-])/g, "20$1")
    .replace(/\bbachelor'?s? (?:of|in) (technology|engineering|science)\b/g, (all, field) => DEGREES[field])
    .replace(/\bb[.\s-]*tech\b/g, "btech")
    .replace(/\b([bm])[.\s-]*(sc|com|ca)\b/g, "$1$2")
    .replace(/\bvellore institute of technology\b|\bvit university\b/g, "vit");
  return normalise(plain).tokens
    .map((t) => SHORT_FORMS.get(t) || t.replace(/^(\d+)(st|nd|rd|th)$/, "$1"))
    .filter((t) => !/^(and|of|in|the|batch|pass|passed|passing|passout|out|core|nct|ut)$/.test(t));
}

/* "B.Tech (CSE)", "B.Tech - CSE" and "B.Tech CSE" each have two parts. */
function answerParts(text) {
  return text
    .replace(/^\W*(?:(?:bachelor'?s? (?:of|in) (?:technology|engineering|science)|[bm][.\s-]*(?:tech|e|sc?|ca|com|b?a)\b\.?)[\s\/,&]*)+/i, "$& - ")
    .split(/[()[\]{}:]|\s[-–—|]\s/)
    .filter((part) => answerWords(part).length);
}

/* Compares words, and initials: "CSE", "TN". `loose` lets either side leave out
   "Engineering", so "CS", "CSE" and "Computer Science" are the same. */
function sameAnswer(a, b, loose) {
  const read = (text) => {
    const all = answerWords(text);
    const isBranch = all.length > 1 && all[all.length - 1] === "engineering" && !/\bof\s+engineering\W*$/i.test(text);
    const subject = isBranch ? all.slice(0, -1) : all;
    const used = loose ? subject : all;
    const joined = used.join("");
    return {
      sorted: [...used].sort().join(" "),
      joined: loose ? joined.replace(/^([a-z]{2,3})e$/, "$1") : joined,
      // Two words at least: "AE" alone could be several branches.
      initials: subject.length > 1 && /^[a-z]+$/.test(joined) ? used.map((w) => w[0]).join("") : "",
    };
  };
  const [x, y] = [read(a), read(b)];
  const same = (one, two) => one !== "" && one === two;
  return same(x.sorted, y.sorted) || same(x.joined, y.joined) || same(x.joined, y.initials) || same(x.initials, y.joined);
}

/* "IN" beside "India", "F" beside "Female". Only for one long word: "CSE (CS)"
   is Cyber Security. */
function isCodeFor(part, value) {
  const code = part.trim().toLowerCase();
  return (
    /^[a-z]{1,3}$/.test(code) && /^\W*[a-z]{4,}\W*$/i.test(value) &&
    new RegExp(`^\\W*${[...code].join(".*")}`).test(value.toLowerCase())
  );
}

/* Every part of the answer must say what the saved value says. `either` accepts
   one side of "CS/IT". */
function saysAll(answer, value, loose, either) {
  const parts = answerParts(answer);
  const wanted = answerParts(value);
  const says = (part, want) =>
    (either ? part.split(/[\/,|]|\bor\b/i) : [part]).some((one) => sameAnswer(one, want, loose));

  if (parts.length === wanted.length) return parts.length > 0 && parts.every((part, i) => says(part, wanted[i]));
  // "Computer Science and Engineering (CSE)", "Tamil Nadu (TN)", "India (IN)"
  return (
    !loose && wanted.length === 1 && parts.some((part) => says(part, value)) &&
    parts.every((part) => says(part, value) || isCodeFor(part, value))
  );
}

/* The first or the last words of the value: "Vellore" for "VIT Vellore", "3" for
   "3rd year". Not "Computer Engineering" for "Computer Science and Engineering",
   "Noida" for "Greater Noida", or a month out of a date. */
function saysPart(answer, value) {
  const said = answerWords(answer);
  const has = answerWords(value);
  if (!said.length || said.length >= has.length) return false;
  if (/^(navi|greater|north|south|east|west|engineering)$/.test(has[0])) return false;
  if (!/[a-z]/i.test(value) && !/^\d{4}$/.test(answer.trim())) return false;
  const isRun = (some) => some.join(" ") === said.join(" ");
  return (
    isRun(has.slice(0, said.length)) ||
    (isRun(has.slice(-said.length)) && !/^(science|technology)$/.test(said.join(" ")))
  );
}

/* "UG" or "Bachelor's degree" for a B.Tech, "PG" for an MCA. Not "Graduate",
   which may mean that the degree is finished. */
function saysLevel(answer, value) {
  const degree = answerWords(value).join("");
  const isLevel = (part) => {
    const said = answerWords(part).filter((w) => !/^(s|degree|level|program|programme|course|student)$/.test(w)).join("");
    return (
      (/^(bachelors?|undergraduate|ug)$/.test(said) && /^b(tech|e|sc|ca|com|ba|a|s|arch|des|pharm|ed)$/.test(degree)) ||
      (/^(masters?|postgraduate|pg)$/.test(said) && /^(masters|m(sc|ca|com|ba|a|s|arch|des|pharm|ed))$/.test(degree))
    );
  };
  const parts = answerParts(answer);
  return parts.some(isLevel) && parts.every((part) => isLevel(part) || saysAll(part, value, false, true));
}

/* The place of the one answer that fits, or -1. The strictest step that fits
   anything decides. */
function pickOne(answers, steps) {
  for (const fits of steps) {
    const hits = answers.flatMap((text, i) => (fits(text, i) ? [i] : []));
    if (hits.length) return hits.length === 1 ? hits[0] : -1;
  }
  return -1;
}

/* "Mr", "Ms", "Dr", not a list of degrees: beside "BS", "MS" is one. */
function offersTitles(answers) {
  return answers.some((text) => /\b(mrs?|miss|mister|shri|smt)\b/i.test(text));
}

/* The answer with the same title: "Mr" or "Shri" for "Mr.". Never by initials: a
   list of jobs may offer "Medical Representative". */
function pickTitle(answers, title) {
  if (!offersTitles(answers)) return -1;
  const plain = (text) => (text.toLowerCase().match(/[a-z]+/g) || []).join(" ");
  const same = { mister: "mr", shri: "mr", sri: "mr", smt: "mrs", shrimati: "mrs", kumari: "miss", kum: "miss", doctor: "dr", professor: "prof" };
  const read = (text) => same[plain(text)] || plain(text);
  return !plain(title) ? -1 : pickOne(answers, [
    (text) => plain(text) === plain(title),
    (text) => read(text) === read(title),
    (text) => text.split(/[/,|()]|\bor\b/i).some((part) => read(part) === read(title)), // "Ms./Mrs."
  ]);
}

/**
 * The one answer that says the same as a saved value.
 * @param {string[]} answers - the texts on offer
 * @param {string[]} values - saved values, tried in turn
 * @returns {number} its place in the list, or -1: nothing fits, or several do
 */
function pickAnswer(answers, values) {
  const plain = answers.map((text) => normalise(text));
  for (const raw of values) {
    const value = String(raw).trim();
    const { squashed } = normalise(value);
    // One digit on a Yes/No question: 0 backlogs is No, more is Yes.
    if (/^\d$/.test(value)) {
      const yesNo = value === "0" ? /^(0|no|none|nil|zero)\b/ : /^yes\b/;
      const index = pickOne(answers, [(text, i) => yesNo.test(plain[i].tokens.join(" "))]);
      if (index >= 0) return index;
    }
    const steps = /^\d+\.\d+$/.test(value)
      ? [(text) => Number(text) === Number(value)] // 8.90 is 8.9, but not 8
      : [
          (text, i) => text.trim().toLowerCase() === value.toLowerCase() || (squashed !== "" && plain[i].squashed === squashed),
          (text) => saysAll(text, value, false, false),
          (text) => saysAll(text, value, false, true),
          (text) => saysAll(text, value, true, false),
          (text) => saysAll(text, value, true, true),
          (text) => saysPart(text, value),
          (text) => saysLevel(text, value),
        ];
    const index = pickOne(answers, steps);
    if (index >= 0) return index;
  }
  return -1;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { matchField, matchForm, isBlocked, pickAnswer, pickTitle, editDistance };
}
