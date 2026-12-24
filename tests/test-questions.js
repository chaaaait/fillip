/* Questions as real forms word them, under the detail each one should get. The
   ones under "blank" must stay empty. Questions are separated by " | ". */
const { matchField } = require("../matcher.js");

const QUESTIONS = `
salutation:
  Salutation | SALUTATION * | Salutation (Prof/Dr/Mr/Ms/Mrs) | Salutaion | Your salutation | Title / Salutation
  Title (Mr/Ms) | 1.1. Title (Mr./Mrs./Ms./Dr.) * | Title: Mr./Ms. | Title [Mr, Mrs or Ms] | Title - Mr/Mrs/Miss
  Tittle (Mr/Ms) | Preferred title (Mr/Ms/Mx) | Prefix (Mr./Ms.) | Name prefix (Mr/Ms)
  Title (Shri/Smt/Kum.) | Honorific | Salutation (for certificate) | Title (Mr/Ms/Other) | Title (Dr/Mr/Mrs/Ms/etc.)
titledName:
  Name (Mr./Ms.) | Full Name (Mr./Mrs./Ms./Dr.) * | Name of the participant (Prof./Dr./Mr./Ms.) | Name Mr/Ms
  Name with salutation | Full name with title (Mr/Ms) | Mr./Ms. Name | Name of the student (Shri/Smt)
  Name (with Mr/Ms) | Title and name (Mr/Ms) | Salutation and full name | Participant's Name (Mr. / Ms. / Dr.)
fullName:
  Full Name (do not prefix Mr/Ms) | Name (without Mr/Ms) | Name (no Mr/Ms) | Full name (without title)
  Name (as on your ID card, without Mr/Ms)
  Name of alumni | Name of the Alumnus
  Name with surname | First and last name | First Name / Last Name | Name of the Student | Preferred name
  Name of the Participant | Participant's Full Name | Full Name (IN CAPITALS) | Enter your name
  Your Name (as you want it to appear on the certificate) | Name : | Student Name | Name of Student
  Name of the applicant | Full name of the candidate | Team leader's full name | Leader Name
  Participant 1 Name | Name of team leader | Your full name please | Name (as per college ID card)
  Q1. What is your name? | Question 2: Full Name | Name (block letters only)
  Full Name as per Class 10 certificate | Name of the Intern | Attendee name | Name & Surname | Name in full
  Full Name (do not prefix Mr/Ms) | Full name✱ | Full Name with initials
  Name of the candidate (as per certificate)
schoolName:
  10+2 School Name | 10th school name | Name of school | School name (12th)
class12Percentage:
  +2 marks | 12th / Diploma percentage | Class XII percentage | 12th marks (%) | HSC %
  12th/Diploma percentage | XIIth percentage | Intermediate percentage | Percentage in class 12
  12th board percentage | PUC percentage | 10. 12th percentage
major:
  Which stream did you specialize in? | Which branch did you specialise in?
  What is your branch in B.E./B.Tech/M.Sc?
  UG Branch | Branch | Branch & Specialization | Stream | Discipline | Your branch | Branch/Department
  Department name | Branch of study | Branch of Engineering | Major | Specialization (if any)
  Engineering branch | Department/Branch
graduationYear:
  What is your intended graduation year? | Year of passing ( Engineering/MCA) | Year of Passing ( If Student )
  UG Year of Passing | Batch (year of passing) | Year of Graduation | Graduation Year | Passing Year
  Expected year of graduation | Passout batch | Graduating batch | Year of passing out
  Year of Passing (Graduation) | Expected Graduation Date/Year | Passout Year | Graduating Year
yearOfStudy:
  Academic year | Year of Study | Current Year | Which year are you in? | Year (1st/2nd/3rd/4th)
  Study Year | Academic Year | Year of study (2nd/3rd) | Current year of study | College Year
  Which year are you currently studying in? | 12. Year
degree:
  UG Course Name
  Program Name and Course | Programme | Course | Degree Program | Current Degree | Degree pursuing
  Which degree are you pursuing? | Highest qualification | Educational Qualification | Program
phone:
  Contact | Contact details | Alternate mobile number | WhatsApp number | Phone Number | Mobile No.
  Contact No | WhatsApp Number | Whatsapp no. (active) | Contact Number (WhatsApp preferred)
  Phone no. (10 digits) | Mobile Number with country code | Phone with country code | Phone | Mobile
  WhatsApp | Phone number where we can reach you | Mobile number on which you use WhatsApp
  Active phone number | Your contact number | Primary phone | Team leader phone number | Ph. No.
  Phone / Mobile | Mobile number to be added to the group | Contact Number for the event | Tel. No.
  Phone number (WhatsApp preference) | Phone✱ | Phone number where you can be reached | Home Phone
  Mobile number used for registration | Contact number of the applicant
  WhatsApp number to be added to the group
firstName:
  First Name | Given Name | Legal First Name | Preferred First Name | First Name (as per ID proof)
  Given Name(s)* | First Name*
lastName:
  Last Name / Surname | Surname | Family name | Legal Last Name | Last Name (write NA if not applicable)
  Family Name*
collegeEmail:
  VIT mail id | Official VIT Email | VIT Student Mail ID | College mail id | University Email Address
  Institute email id | Email ID (VIT mail only) | Email (use your college email) | Official Email ID
  Student email | College mail id (do not provide gmail) | Email ID provided by the college
email:
  Your email ID for MS Teams
  Validate email address
  Please enter an email address here through which we can contact you | Kindly drop your email id
  E-mail | Mail ID | Email id (preferably gmail) | Gmail ID | Email Address * | Confirm your email address
  Your email (the meeting link will be sent here) | Alternate email id | Best email to reach you
  Email address for communication | 3. Email | Confirm your email | Confirm email | Re-enter your email
  Email✱ | Contact email address | Email ID of the participant
registrationNumber:
  Registration Number | Reg. No. | VIT Reg. No. | Registration No. (eg: 23ABC0000) | Roll No.
  University Registration Number | Student ID | Enrollment number | Enrolment No
  REGISTRATION NUMBER (CAPITAL LETTERS) | Registration number of the student
  Team Leader Registration Number | College Roll Number | Your registration number | Student ID Number
  Registration Number (do not put spaces) | Register Number | Reg. No. / Roll No.
college:
  College or University | Name of the School, College or University
  College Name | Name of your college | Name of the Institution | College/University | Institute
  University Name | Which college do you study in? | Current College | College name (full form) | College
  School or University | University/College name (highest qualification) | Name of College / Institute
  Name of the college you are studying in | Your College/University Name | College Name with campus
  Institution Name (in full) | Institute name | School/University
collegeCity:
  City of your college | College location
collegeState:
  College State | State of the college
degreeMajor:
  Degree and branch | Course & Branch
  Course of study | Programme and Branch | Program/Branch | Degree & Branch | Course and branch
  Degree/Branch | Degree with specialization | Course specialization
cgpa:
  Current CGPA | Overall CGPA | CGPA as of now | Cumulative GPA | B.Tech CGPA | Aggregate CGPA
  UG Percentage/CGPA | Latest CGPA | CGPA till last semester | Your current CGPA | Overall Result (GPA)
  CGPA (till last sem) | Graduation Percentage | College CGPA | 10. Percentage | 12. Marks (%) | 10.CGPA
class10Percentage:
  10th Percentage/CGPA
  Class X Percentage | 10th CGPA/Percentage | 10th marks in percentage | Xth percentage | X percentage
  10th standard percentage | Class 10th aggregate percentage | 10th Grade Percentage
  12. Percentage in class 10
class10Year:
  10th year of passing | 10th passing year | Year of completion of class 10
class12Year:
  Year of passing 12th | Class 12 passing year | 12th Passed out year
dateOfBirth:
  Date of Birth | D.O.B | Birth Date | Date of birth (DD/MM/YYYY) | Your date of birth
gender:
  Gender (M/F)
address:
  Address with pincode | Address (with pincode) | Full Address with Pin Code | Postal Address with PIN
  Correspondence Address with pincode * | Address and pincode | Address including pincode
  Address, city, state and pin | Address (with city, state & pin code) | Full address with city and pincode
  Address (including city, state and pincode)
  Address | Current Address | Residential address | Address Line 1 | Mailing Address
  Complete postal address | Postal address | Local address | Full address | Present Address | Street Address
  State your address | State your current address | Address Line 1*
addressLine2:
  Address line 2 | Address Line 2 (optional) | Address 2 | Apartment | Apartment, suite, etc. | Landmark
  Apartment, suite, unit, building, floor, etc. | Apt / Suite | Nearest landmark | Landmark (if any)
  Street address line 2 | Landmark near your house | Land Mark * | Address (line -2)
permanentAddress:
  PERMANENT HOME ADRESS * | Home (Permanent) Street Address
  Permanent address with pincode | Permanent Address (with PIN code)
  Permanent residential address | Home Address
city:
  District name (Student Residential District) | Current Location (Name of City)
  City/Town | City you currently live in | Location (City)*
state:
  Select your state (Student Residential State) | In which State? | Current Location( State)
  State | State of residence | State/Province | State/Territory
zip:
  Pin Code (Students Residential Pin Code)
  Pincode | PIN Code | Zip/Postal Code | Pin code of current address | Pincode (Current address)
  Postal Code*
country:
  Country of residence | Country/Territory | Country*
permanentCity:
  Native city | Home town | City (Permanent Address)
linkedin:
  LinkedIn Profile | LinkedIn URL | Linkedin profile link | LinkedIn / GitHub
  Link to your LinkedIn profile | LinkedIn ID | Share your LinkedIn profile
  Do you have a LinkedIn profile? If yes, share the link | LinkedIn URL✱ | LinkedIn Profile*
github:
  GitHub | Github Profile Link | GitHub/Portfolio link | Github URL (if any) | GitHub ID | GitHub URL
portfolio:
  Portfolio | Portfolio link (if any) | Personal website | Portfolio/Website | Portfolio URL | Website
backlogs:
  Number of active backlogs | Current backlogs | Any standing arrears? | No. of backlogs
  Do you have any active backlogs? | Do you have any backlogs? If yes, how many? | Standing arrears
  Total number of active backlogs (as of today) | Backlogs, if any | No of current arrears | Live backlogs
  Number of pending backlogs in B.Tech | Active backlogs count | Do you currently have any standing backlogs?
backlogHistory:
  History of arrears | Have you ever had a backlog? | History of arrears (Yes/No) | Cleared backlogs
  Any history of backlogs? | Past arrears, if any
hasInternship:
  Have you done any internships before? | Any prior internship experience?
  Have you completed any internship?
internshipCompany:
  Internship company name | Company name (previous internship)
internshipDuration:
  Internship duration | Duration of internship
internshipRole:
  Internship role | Role in your previous internship
internshipDescription:
  Describe your internship work | Any prior internship experience? If yes, please describe
permanentZip:
  Pincode (Permanent address)
permanentState:
  State (Permanent address)
aadhaarLast4:
  Last 4 digits of Aadhaar | Last four digits of your Aadhaar | Aadhaar (last 4 digits) | Aadhaar number (last four digits only)
blank:
  Title | Title * | Your title | Prefix | Mr./Ms. | Mr/Mrs/Ms * | I, Mr./Ms. | Job Title | Current job title | Your last job title & duties | Course title
  Title of the paper | Title of your project | Inquiry Title | Professional Designation / Title | Title/Position
  Name and title | Name with title | Title and organisation (Mr/Ms) | Name of Prof./Dr. | Dr./Prof. | Valuation
  Father's title (Mr/Ms) | Father's name (Mr/Shri) | Name of the guide (Dr./Mr./Ms.) | HOD Name (Dr/Mr/Ms)
  First name (Mr/Ms) | Name of event (Mr/Ms) | College Representative: Title | Company name (Mr/Ms)
  Undergraduate Degree/University | Department/College name | College/Department | PG Course Name
  Department and college name | College and department | College name & department | Department, College name
  Degree and year | Course and college | University and degree | College and city | Your college and your branch
  10th and 12th percentage | Percentage in 10th and 12th | 10th / 12th percentage | School and college name
  LinkedIn and GitHub links | Name, Email | Address (city & state) | College address with pincode
  Georgia Southern email address | Hostel phone number | Your intended graduation month
  Participant 2 Name | HOD Name | Member 2 Email | Reporting manager email | Parents mobile no
  Contact person | Friend's phone number | Name of the project | Certificate name | Sem 3 SGPA | PG Degree
  M.Tech Specialization | Year of Joining | Year of admission | Gap year | No. of years of gap
  Rate your programming skills | Courses completed | Course applied for | Preferred course
  State the problem | College website
  Year of joining college | Campus ambassador code | College fest you attended | Registration type
  Company registration number | Name & Reg No | Year & Branch | Email and phone | Preferred contact method
  Mode of contact | Company email | Mother's name | Faculty name | Referral name | Parent's phone number
  Father's mobile no | Emergency contact number | Coordinator phone number | Guardian email
  Referred by (email) | Phone number (OTP will not be asked) | Team Name | Project Title | Project Name
  Name of the event you are registering for | Workshop name | Club/Chapter name | Position applying for
  Preferred domain | Domain of interest | Why do you want to join this club? | Skills
  Programming languages known | Which programming language are you comfortable with?
  Have you participated in any hackathon before? | T-shirt size | Transaction ID | UPI ID | UTR number
  Amount paid | How did you hear about us? | Any queries? Email us at hello@example.com | Suggestions
  Hostel block and room number | Room number | Hostel name | Are you a hosteller or day scholar?
  Blood group | Caste category | Father's occupation | Mother's mobile number | Annual family income
  Guardian's contact | Local guardian's address | Emergency contact | Emergency phone
  Relationship with emergency contact | Name of team members | No. of team members | Member 2 Reg no
  Members' email ids | Teammate's name | Faculty advisor name | Class Advisor Name | Class advisor email
  Proctor's email | HOD email | Placement officer contact number | TPO email | Principal's email id
  Referral code | Country code | Previous company name | Current company | Years of experience
  Total years of work experience | Notice period | Are you willing to relocate? | Preferred location
  Preferred work location | Date | Today's date | Event date | College ID card | Is your college autonomous?
  College contact number | WhatsApp group link | Have you joined the WhatsApp group?
  Have you followed us on LinkedIn? | LinkedIn post link | Link of your LinkedIn post | GitHub repo link
  GitHub link of your project | Project GitHub Link | Experience in mobile app development
  Mobile App Development | Which phone do you use? | State whether you are a hosteller
  Country you want to visit | City where the event should be held | Address your concerns here
  Major achievements | Major project title | Minor specialization | Branch change required?
  Stream of interest | Course feedback | Course code | Course instructor | Program you are interested in
  Year of birth | Year in which you joined VIT | Semester and year | Class Number | Degree certificate
  Marks obtained in JEE | JEE percentile | Percentile | Attendance percentage | Mother tongue
  Languages known | Hobbies | Resume link | Drive link of resume
  Coding profile links (LeetCode, CodeChef etc.) | LeetCode profile | Discord username | Instagram ID
  Website of your startup | Name of your startup | Account holder name | Name on card
  Name and signature of the student | Place and date | Place of birth | City, State | City, State, Country
  Are you legally authorized to work in the country? | County | Country Phone Code | Phone Device Type
  Phone Extension | Name of participant 2 | 2nd participant name | Name (Member 2) | Member 2: Name
  Second team member's phone number | Name of your friend | Friend's registration number
  What is your degree of satisfaction? | What is the name of the first computer?
  Which country won the 2011 World Cup? | State the capital of India | Rate the course content
  Year of establishment of your company | School contact number
  Have you done any internship? If yes, mention the company name and duration | Internship preference
  Duration of internship you are looking for | Company you want to intern at
  Have you received the confirmation email? | Passport number | PAN Number
  Enter the OTP sent to your mobile number | Bank account number | Password | Search | Coupon code
  Roommate's name | Roommate registration number | Name of the hostel | College fest name
  Name of the degree awarding university in which you got admission | Department in charge
  Head of department | Name of Head of the Department | OTP | Enter O.T.P.
  Enter OTP sent to your phone number | O.T.P. sent to mobile number | otpCode | txtOtp | U.P.I. number
  upiId | SSN | CVV | C.V.V. | IFSC code | Card number | Security code | Aadhaar number | Aadhar card no
  PAN number | College name (with city) | College name and city | College name, city
  Mobile number / Email ID | Pincode and address | Search for a college | Confirm password
  Name and phone number | Name & Contact Number | Phone number / Email address | Email ID and Mobile Number
  Name, Reg No, Email ID and phone number | Name, Reg No, Phone number of all team members
  Email address and Registration Number | Address and phone number | Full Name with Registration Number
  Name (Registration Number) | Name/Reg. No. | College name and location | Department and Year of Study
  Other website | Twitter URL | Current location | Company contact number | Office phone number
  Phone number of your school | Email ID of the department | Course Duration
  Team details: Name, Reg no, phone of all members | Introduce yourself (name, branch, year)
  Tell us about yourself | Describe your project | What is your email subject line?
  Do you feel comfortable operating a corporate owned sprinter van 5 days a week to travel to different apartments in New York City?
  Address line 2 of your employer's office | How many apartments have you managed? | Your favourite landmark | Experience with Microsoft Office Suite
  Which test suite do you use? | Do you prefer a suite or a double room? | Name of the apartment owner
  Have you managed a product backlog? | Describe how you prioritise a product backlog | Reason for backlogs
  Number of backlogs cleared | How many backlogs have you had in the past? | Why do you have backlogs? | Names of the subjects with a backlog | Backlog grooming experience
  When do you expect to clear your backlogs? | Previous experience with backlog grooming
  Aadhaar linked mobile number (last 4 digits) | Aadhaar of your father (last 4 digits)
`;

let want;
let total = 0;
const fails = [];
for (const line of QUESTIONS.trim().split("\n")) {
  if (/^\w+:$/.test(line)) {
    want = line.slice(0, -1);
    continue;
  }
  for (const question of line.trim().split(" | ")) {
    const hit = matchField(question);
    const got = hit ? hit.key : "blank";
    total++;
    if (got !== want) fails.push(`  "${question}" expected ${want}, got ${got}`);
  }
}
console.log(`${total - fails.length}/${total} passed`);
if (fails.length) {
  console.log(fails.join("\n"));
  process.exit(1);
}
