/* Whole forms, in page order: a plain "City" or "Percentage" belongs to the
   question before it or to the heading above it.
   "#" is a section heading ("##" one inside it), "[v]" a list or round buttons,
   "-> -" must stay blank. */
const { matchForm } = require("../matcher.js");

const FORMS = {
  "A fellowship form": `
    # Section 1: Personal Information and contact details
    1.2. First Name * -> firstName
    1.4. Last Name -> lastName
    1.5. Email Address * -> email
    # Date of Birth
    1.6. Day * -> -
    1.6.1. Month * -> -
    1.6.2. Year * -> -
    1.7. Citizenship * -> nationality
    1.8. Permanent Address * -> permanentAddress
    1.8.1. City * -> permanentCity
    1.8.2. State -> permanentState
    1.8.3. Pin Code * -> permanentZip
    1.8.4. Country * -> -
    1.9. Communication Address * -> address
    1.9.1. City * -> city
    1.9.2. State -> state
    1.9.3. Pin Code * -> zip
    1.10. Mobile Number * -> phone
    1.11. Alternate Contact Number * -> -
    # Section 2: Academic Qualification: Bachelor's Degree
    2.1. Bachelors Degree * -> degree
    2.2. Academic Discipline * -> major
    2.3. Date Started * -> -
    2.3.1. Year * -> -
    2.5. Name of the Institution * -> college
    2.5.1. Country * -> country
    2.5.2. City * -> collegeCity
    2.5.3. State -> collegeState
    2.6. Percentage/CGPA obtained * -> cgpa
    2.6.1. Enter maximum Percentage/CGPA * -> -
    # Section 3: Academic Qualification: Postgraduate Degree
    3.1. Post-graduate Degree (if applicable) -> -
    3.2. Academic Discipline -> -
    3.4. Date Ended/Expected -> -
    3.4.1. Year -> -
    3.5. Name of the Institution -> -
    3.5.1. Country -> -
    3.5.2. City -> -
    3.5.3. State -> -
    3.6. Enter Percentage/CGPA obtained -> -
    # Section 4: Academic Qualification: Other Degrees / Courses
    4.1. Any other Degree / Course (if applicable) -> -
    4.5. Name of the Institution -> -
    4.5.2. City -> -
    4.6. Percentage/CGPA obtained -> -
    # Section 5: Work Experience (excluding internships)
    5.4. Designation -> pastEmployment`,

  "The same without headings": `
    2.1. Bachelors Degree * -> degree
    2.5. Name of the Institution * -> college
    2.5.2. City * -> collegeCity
    2.6. Percentage/CGPA obtained * -> cgpa
    3.1. Post-graduate Degree (if applicable) -> -
    3.2. Academic Discipline -> -
    3.5. Name of the Institution -> -
    3.5.1. Country -> -
    3.5.2. City -> -
    3.6. Enter Percentage/CGPA obtained -> -
    4.1. Any other Degree / Course (if applicable) -> -
    4.5. Name of the Institution -> -
    4.5.3. State -> -
    4.6. Percentage/CGPA obtained -> -
    Email -> email
    LinkedIn -> linkedin`,

  "An on-boarding form": `
    Native State * -> permanentState
    Latest Mobile Number * -> phone
    Alternate Mobile Number * -> -
    # Family And Address Details
    Father's Name * -> -
    Current Local Address (Complete) * -> address
    Full Permanent Address * -> permanentAddress
    Pincode * -> permanentZip
    District * -> permanentCity
    State * -> permanentState
    Passport Number * -> -
    Surname as per Passport * -> lastName
    # Academic Qualifications And Work Experience
    10th Class Pass Percentage * -> class10Percentage
    10th Class - Scored Marks * -> -
    10th Class - Maximum Marks * -> -
    10th - Mathematics Percentage Mark/Score * -> -
    10th Class Year of Passing * -> class10Year
    10th Board Name * -> -
    10th School Name * -> schoolName
    District Name * -> -
    State * -> -
    12th Class Pass Percentage * -> class12Percentage
    12th Class - Scored Marks * -> -
    12th School Name * -> schoolName
    District Name * -> -
    State * -> -
    Diploma Pass Percentage * -> -
    Diploma - Branch Name * -> -
    Diploma College Name * -> -
    District * -> -
    State * -> -
    Graduation - Pass Percentage * -> cgpa
    Graduation Year of Passing * -> graduationYear
    Graduation - Program Name * -> degree
    Graduation - Branch Name * -> major
    Graduation - College Name * -> college
    Graduation - College Address * -> -
    District * -> collegeCity
    State * -> collegeState
    Post-Graduation - College Name * -> -
    Post-Graduation - College Address * -> -
    District * -> -
    State * -> -`,

  "One section for each class and course": `
    # Class X Details
    Name of School -> schoolName
    Board -> -
    Percentage -> class10Percentage
    Year of Passing -> class10Year
    City -> -
    # Class XII / Diploma
    School Name -> schoolName
    Percentage -> class12Percentage
    Year of Passing -> class12Year
    # Graduation Details
    College Name -> college
    Percentage -> cgpa
    Year of Passing -> graduationYear
    # Post Graduation (if any)
    College Name -> -
    Specialization -> -
    Percentage -> -
    Year of Passing -> -`,

  "The same questions again, without headings": `
    10th School Name -> schoolName
    Percentage -> class10Percentage
    Year of Passing -> class10Year
    12th School Name -> schoolName
    Percentage -> class12Percentage
    Year of Passing -> class12Year
    College Name -> college
    Percentage -> cgpa
    Year of Passing -> graduationYear
    PG % (if applicable) -> -
    Year of Passing -> -`,

  "A placement form": `
    Name -> fullName
    Personal Email -> email
    College Name -> college
    10th Percentage -> class10Percentage
    12th Percentage -> class12Percentage
    CGPA -> cgpa
    Branch -> major
    City -> city
    State -> state`,

  "The year of passing after school marks, asked once": `
    10th % -> class10Percentage
    12th % -> class12Percentage
    Year of Passing -> graduationYear`,

  "A diploma percentage says nothing about the college": `
    12th % -> class12Percentage
    Diploma % (if applicable) -> -
    College Name -> college
    Branch -> major
    CGPA -> cgpa`,

  "Whose city": `
    College Name -> college
    District Name -> collegeCity
    College Name -> college
    City -> collegeCity
    State -> collegeState
    Email -> email
    City -> city
    School Name (Class 12) -> schoolName
    City -> -`,

  "Your city": `
    College Name -> college
    Your City -> city`,

  "A village address": `
    Permanent Address -> permanentAddress
    Village / Post Office -> -
    Taluka -> -
    District -> permanentCity
    State -> permanentState
    PIN -> permanentZip
    Current Address -> address
    Taluka -> -
    District -> city`,

  "Other people": `
    # Student Details
    Name -> fullName
    Mobile Number -> phone
    # Parent / Guardian Details
    Name -> -
    Mobile Number -> -
    Email ID -> -
    Address -> -
    Gender -> -
    # Academic Details
    College Name -> college
    # Emergency Contact
    Name -> -
    Phone -> -
    # Team Member 2
    Name -> -
    Registration Number -> -
    # Declaration
    Name -> fullName`,

  "The user and someone else in one section": `
    # Student & Parent Details
    Name -> fullName
    Father's Name -> -
    Mobile Number -> phone`,

  "A heading inside a section": `
    # Guardian Details
    Name -> -
    ## Address
    Street Address -> -
    City -> -
    # Education
    College -> college
    City -> collegeCity`,

  "Addresses with headings": `
    # Permanent Address
    Address -> permanentAddress
    City -> permanentCity
    State -> permanentState
    Pincode -> permanentZip
    # Present Address
    Address -> address
    City -> city
    State -> state
    Pincode -> zip`,

  "Past jobs": `
    # Work Experience
    Company -> -
    City -> -
    Designation -> pastEmployment
    # Links
    LinkedIn -> linkedin`,

  "An employment application": `
    Phone Number * -> phone
    Physical Address * -> address
    Mailing Address if different -> -
    Diploma? * -> -
    Name of School -> -
    City/State * -> -
    Other Special Training (i.e., CRMA, CPR/First Aid, DSP) Course -> -
    Degree/Certificate Earned -> -
    Course -> -
    # EMPLOYMENT (List most recent employer first, including U.S. Military service)
    Employer -> -
    Address -> -
    Telephone -> -
    Position -> -
    Supervisor -> -
    Department -> -
    LinkedIn -> linkedin
    # REFERENCES
    # Professional
    Name -> -
    Address -> -
    Telephone -> -
    # Personal (non-relative or employer)
    Name -> -
    Telephone -> -
    # Applicant Certification
    Name -> fullName`,

  "The same boxes again and again": `
    Mobile -> phone
    Employer -> -
    Address -> -
    Telephone -> -
    Department -> -
    Employer -> -
    Address -> -
    Telephone -> -
    Department -> -
    Employer -> -
    Address -> -
    Telephone -> -
    Department -> -
    Name -> -
    Phone1 -> -
    Name -> -
    Phone2 -> -
    Name -> -
    Phone3 -> -`,

  "Own details first, then three employers in the same words": `
    Name * -> fullName
    Phone number * -> phone
    Present Address * -> address
    Name of employer * -> -
    Address -> -
    Phone Number -> -
    Name of employer * -> -
    Address -> -
    Phone Number -> -
    Name of employer * -> -
    Address -> -
    Phone Number -> -`,

  "An alumni form": `
    If employed, Name of present Employer/Department -> -
    Designation -> pastEmployment
    Town/City -> -
    State -> -
    Contact No. -> phone`,

  "A sentence about the company": `
    If selected, are you willing to relocate to Karur where our company is located? -> -
    Address -> address
    Phone -> phone
    How did you learn about our company? -> -
    Current address -> address
    Mobile -> phone
    Department -> major`,

  "One employer": `
    Email -> email
    Name of the company -> -
    Address -> -
    Telephone -> phone
    Department -> -
    Branch -> major`,

  "Company or college": `
    Name -> fullName
    Email -> email
    College / Company -> college
    Department -> major
    Email -> email`,

  "Someone else in between": `
    Your email -> email
    Full Name -> fullName
    Mobile Number -> phone
    Address -> address
    City -> city
    Emergency Contact Name -> -
    Relationship -> -
    Contact Number -> -
    Address -> -
    City -> -
    Billing address -> address
    Father's Name -> -
    Email ID -> email
    Student's roll number -> registrationNumber
    Contact number -> phone
    Mother's Name (as per Aadhaar) -> -
    Full Name as per 10th Class * -> fullName`,

  "A research job": `
    # Contact Details - Present Address
    Line 1 * -> address
    Line 2 -> addressLine2
    Line 3 -> -
    District * -> city
    State/Union Territory * -> state
    # Contact Details - Permanent Address
    Line 1 (Permanent Address) * -> permanentAddress
    Address (line-3) -> -
    City/Town * -> permanentCity
    State/Union Territory * -> permanentState
    # Academic Details
    # Class XII/Diploma
    Board * -> -
    Year of Passing * -> class12Year
    Percentage -> class12Percentage
    CGPA/CPI -> -
    # Under Graduate
    Degree(UG) * -> degree
    Specialization(UG) * -> major
    Institute Name(UG) * -> college
    Year of Passing(UG) * -> graduationYear
    Percentage of Marks(UG) [Aggregate of all semesters] -> -
    CGPA/CPI (UG) [Aggregate of all semesters] -> cgpa
    CGPA in last semester -> -
    # Post Graduate
    Degree(PG) -> -
    Institute Name(PG) -> -
    Year of Passing(PG) * -> -`,

  "A job application": `
    # Apply for this Job
    First Name -> firstName
    Location (City) -> city
    Degree -> degree
    # Submit your application
    Phone -> phone`,

  "Marks and percentage, CGPA and percentage": `
    Marks obtained in 10th -> -
    Percentage in 10th -> class10Percentage
    12th Marks -> class12Percentage
    CGPA -> cgpa
    Percentage -> -`,

  "A title from a list": `
    [v] Title * -> salutation
    First Name * -> firstName
    Last Name * -> lastName
    # Parent details
    [v] Title -> -
    # Work experience
    [v] Title -> -
    # Contact
    Phone -> phone`,

  "People beside the user": `
    # Applicant details
    Name -> fullName
    Phone -> phone
    # Co-applicant details
    [v] Title -> -
    Name -> -
    Phone -> -
    # Details of the co-author
    Name -> -
    Email -> -
    # Joint applicant
    Name -> -
    # Other participants
    Name -> -
    # Partner details
    Name -> -
    City -> -
    # Alternate contact
    Name -> -
    Phone -> -
    # Co-curricular activities
    Email -> email`,

  "A title that is a job": `
    First Name * -> firstName
    Last Name * -> lastName
    Organization Name * -> pastEmployment
    Title * -> -
    Affiliation * -> -`,

  "A title asked for twice": `
    [v] Prefix -> salutation
    Name -> fullName
    Email -> email
    [v] Prefix -> -
    Name of the co-author -> -`,

  "The title of the person named next": `
    Name of the student -> fullName
    [v] Title -> -
    Name of your guide -> -`,

  "The title of the person named before": `
    Full name -> fullName
    Father's name -> -
    [v] Title -> -
    Occupation -> -`,

  "The user's title after someone else": `
    Father's name -> -
    [v] Title -> salutation
    First name -> firstName`,

  "The title of someone at a company": `
    Company name -> -
    [v] Title -> salutation
    First name -> firstName
    Last name -> lastName`,

  "A list that only says Mr./Ms.": `
    [v] Mr./Ms./Mrs. * -> salutation
    Name -> fullName`,

  "One box for title and name": `
    Name (Mr./Ms.) -> titledName
    Father's name (Mr./Shri) -> -
    Phone -> phone`,

  "One box for title and first name": `
    Name (Mr./Ms.) -> -
    Surname -> lastName`,

  "Questions that depend on another box": `
    Name -> firstName
    Surname -> lastName
    School -> -
    Contact number -> phone
    Alternate contact number -> -`,
};

let run = 0;
let failed = 0;
for (const [name, text] of Object.entries(FORMS)) {
  const lines = text.trim().split("\n").map((line) => line.trim());
  const items = lines.map((line) => {
    const heading = line.match(/^(#+) (.*)/);
    return heading
      ? { isHeading: true, level: heading[1].length + 1, question: heading[2] }
      : { question: line.split(" -> ")[0].replace("[v] ", ""), attributes: "", notes: "", isChoice: line.startsWith("[v]") };
  });
  const keys = matchForm(items);
  lines.forEach((line, i) => {
    if (items[i].isHeading) return;
    run++;
    const expected = line.split(" -> ")[1];
    if ((keys[i] || "-") === expected) return;
    failed++;
    console.log(`FAIL  ${name}, line ${i + 1}: "${items[i].question}" expected ${expected}, got ${keys[i] || "-"}`);
  });
}
console.log(`${run - failed}/${run} passed`);
process.exit(failed ? 1 : 0);
