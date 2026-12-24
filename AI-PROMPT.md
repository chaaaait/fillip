# Fill in your profile with an AI chat

This is optional. You can also type your details straight into Fillip's profile page. That is the private way, because nothing leaves your computer.

With this prompt, ChatGPT, Claude, Gemini or a similar AI gives you a list of blanks to fill in, then turns your answers into a file that Fillip can import.

> [!WARNING]
> Whatever you type into an AI chat goes to the company that runs it, and it may be kept or used for training. That is why the prompt leaves out what someone could use to reach you or to pose as you: your email, phone, street address, PIN code, date of birth, registration number and Aadhaar. You type those on the profile page yourself, in step 3. Skip anything else you don't want to share.

## 1. Copy this prompt into the AI

```text
Help me make a profile file for Fillip, a browser extension that fills in forms.

STEP 1. Show me the list below as numbered fill-in-the-blanks, in one message, with the section headings. Show only the questions, not the code names in [brackets]. Tell me I can skip any line. Then wait for my answers.

STEP 2. After I answer, make one JSON object:
- Use the code names in [brackets] as the keys, spelled exactly as they are here.
- Make it flat: no sections or lists inside it. Put every value in "double quotes", numbers too.
- Use only what I tell you. Never guess, calculate or make up a value.
- Leave out every line I skipped.
- Keep my wording. Fix only obvious typing mistakes, and tell me what you fixed.
- If an answer is unclear, ask me before you make the file.

STEP 3. If you can create files, give it to me as a download named fillip-profile.json. If you can't, put only the JSON in one code block.

Don't ask me for anything that isn't in the list, such as my phone number, email, street address, date of birth, or any ID number. If I tell you one by mistake, leave it out.

ABOUT ME
[fullName] Full name
[firstName] First name
[lastName] Last name
[salutation] Title (Mr., Ms., Mrs., Dr.)
[gender] Gender
[nationality] Nationality

WHERE I LIVE
[city] Current city
[state] Current state
[country] Country
[permanentCity] Permanent city
[permanentState] Permanent state

COLLEGE
[college] College or university
[collegeCity] College city
[collegeState] College state
[degree] Degree (for example B.Tech)
[major] Branch or specialisation
[yearOfStudy] Current year of study (for example 3rd Year)
[graduationYear] Expected graduation year
[cgpa] CGPA
[backlogs] Number of active backlogs
[backlogHistory] Ever had a backlog? (Yes or No)

SCHOOL
[schoolName] School name
[class10Percentage] Class 10 percentage, without the % sign
[class10Year] Class 10 year of passing
[class12Percentage] Class 12 percentage, without the % sign
[class12Year] Class 12 year of passing

EXPERIENCE
[hasInternship] Completed an internship? (Yes or No)
[internshipCompany] Internship company
[internshipRole] Internship role
[internshipDuration] Internship duration (for example 2 months)
[internshipDescription] What you did in the internship
[hasFullTimeExperience] Any full-time work experience? (Yes or No)
[fullTimeExperience] Total full-time experience (0 if none)
[pastEmployment] Past employers (NA if none)

LINKS
[linkedin] LinkedIn link
[github] GitHub link
[portfolio] Portfolio or website link
```

## 2. Answer and get the file

Fill in the blanks and send them. If the AI gives you a file, download it.

If it gives you a block of text instead:

1. Copy the text, from the first `{` to the last `}`.
2. Paste it into Notepad and choose **File**, then **Save as**.
3. Set **Save as type** to **All files** and name it `fillip-profile.json`.

## 3. Import it

1. Press the Fillip icon, then **Edit profile**.
2. Press **Import** and choose the file. It should say something like "Imported 30 details."
3. **Read every box.** AI can make mistakes, and a wrong detail here goes into every form you fill.
4. Type in what the prompt left out: your emails, phone, address, date of birth and registration number. Then press **Save profile**.

If it says "No profile details found in that file", there is extra text around the JSON. Ask the AI for only the JSON and try again.

Afterwards, delete the chat if you don't want to keep your details there. Keep the file private too.
