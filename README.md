<img src="icons/fillip.svg" width="72" height="72" alt="">

# Fillip

**Fillip fills in web forms for you, and your details stay on your own computer.**

It is a Chrome extension. Save your details once, open a form, and press a button.

It is made for the forms students fill in again and again: Google Forms, Microsoft Forms and company application pages. It was built with VIT students in mind, but works for any college.

## Your details stay on your computer

This is the main reason Fillip exists: to fill in forms without handing your details to a company that stores them.

- **Stored locally.** Chrome keeps your details on your computer. There is no account and no server, and they are not synced.
- **Never sent by Fillip.** It has no code that goes online, and Chrome blocks its pages from connecting. There is no tracking, and the people who make Fillip can't see your details.
- **You choose what a form gets.** Fillip first lists which of your details a page asks for. Untick what it shouldn't get.
- **It waits for you.** Fillip can't see a page until you press its icon there, and it never submits a form.
- **You can check all this.** The code is here to read, and [a test](tests/test-safety.js) searches every file of the extension for ways to connect.

Two limits: a website can read the boxes once they are filled, just as if you had typed in them. And your saved details have no password, so don't use Fillip on a shared computer. [PRIVACY.md](PRIVACY.md) has the full story.

## What it looks like

![A sample internship form with 7 answers filled in. The Fillip popup beside it lists the 7 details that the form asked for, each with a tick, and says "Filled 7 boxes. Read them before you submit." The question "Why do you want to join us?" is still empty.](docs/fill.png)

Fillip copes with typos: labels like "Emial", "Phne number" and "Univercity" still match.

> [!IMPORTANT]
> Fillip can get answers wrong. Read every answer before you submit. See [Known problems](#known-problems).

## Install

You need Google Chrome on a computer. It takes no account and no coding.

1. Press **Code**, then **Download ZIP**, and unzip it into a folder that can stay where it is.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Press **Load unpacked** and choose the folder that has `manifest.json` directly inside it.
4. Fill in the profile page that opens and press **Save profile**.

**[SETUP.md](SETUP.md)** explains each step with a picture, and what to do if something goes wrong.

## Use

1. Open a form and press the Fillip icon. If you can't see the icon, press the puzzle piece next to the address bar and pin Fillip.
2. Read the list of details the page asks for, and untick what it shouldn't get.
3. Press **Fill this page**.
4. Read every answer, fill in the rest yourself, and submit.

If a form has several pages, do this on each page. **Fill, replacing existing text** also overwrites boxes that already have something in them.

**"Not in view right now"** in the list means the box is further down the page, or somewhere else you aren't looking. If the form has no reason to ask for that detail, untick it or find the box first.

**A form inside another site.** Some company pages show a form that belongs to a different site. Fillip can't see into it, so it offers to open that part in a new tab. Fill it there.

## What it can fill

| | |
|---|---|
| **About you** | Title (Mr/Ms), name, date of birth, gender, nationality, last 4 digits of Aadhaar |
| **Contact** | Email, college email, phone, current address, permanent address |
| **College** | College, degree, branch, year, registration number, CGPA, backlogs |
| **School** | School name, Class 10 and 12 percentage and year |
| **Work** | Internship, full-time experience |
| **Links** | LinkedIn, GitHub, portfolio |

It fills text boxes, date boxes, round buttons and drop-down lists, including the ones in Google Forms and Microsoft Forms. In a list, it picks an answer only when exactly one fits yours. If your graduation year isn't offered, for example, the list stays empty.

There is no place in Fillip to save passwords, OTPs, card or bank numbers, PAN, passport numbers or a full Aadhaar number.

Four things to know:

- **Two emails.** Put your personal address in "Email" and your college address in "College email". Boxes that mention college, university, student, official or VIT get the college one. All other email boxes get the personal one.
- **Title.** Fillip uses the title you saved, and never works it out from your gender. "Name (Mr./Ms.)" gets both, such as "Ms. Asha Rao". A text box that only says "Title" stays empty, because it may mean your job title.
- **Percentage.** If a form asks for your college percentage, Fillip enters your CGPA. Change it if the form wants it converted.
- **Permanent address.** These boxes stay empty unless you fill in that part of your profile. "Home address", "Hometown" and "Which city are you from?" count as permanent.

## Known problems

Fillip goes by the words in a question. If it isn't sure what a box wants, it leaves it empty, so expect gaps.

In tests on 54 public forms it had never been tried on, it filled 232 boxes. No detail was clearly wrong, counting your CGPA in a percentage box as right. Two answers were incomplete and one name was in the wrong order. All three are now fixed.

Just before that, one long job application got 22 wrong answers, because it asks for past employers and references in the same words. That is fixed too. Other long forms may still surprise it, so keep checking.

Three known problems:

- **Sections about someone else.** Under a heading such as "Parent details", a box that only says "Name" stays empty. But if that heading is a picture or plain bold text, Fillip can't tell, and the box gets your name.
- **One college course.** Fillip has room for one. If you are doing a master's, check the "Graduation" boxes: they get your current degree. "Post graduation" boxes stay empty.
- **Program name.** This gets your degree, even on a form for joining a different course.

It also skips any question with a blocked word in it, even a harmless one such as "Full name (as per Aadhaar)". And it skips boxes that you couldn't see or type in yourself, because a page can use those to collect details. If a cookie notice covers the form, close it first.

It can't fill checkboxes, file uploads, or the custom drop-down lists on many company sites.

Found another mistake? [Open an issue](../../issues) with the exact question and what Fillip did. Leave out your personal details.

## Update

Fillip doesn't update itself. [SETUP.md](SETUP.md#update-to-a-new-version) shows how to get a new version without losing your details.

Don't press **Remove** on the Fillip card. That deletes your saved details, and you would need a backup to bring them back.

## For developers

There is no build step, and the extension uses no code from anyone else.

| File | What it does |
|---|---|
| `popup.js` | Lists what the page asks for, and hands over the details left ticked |
| `matcher.js` | Works out what a question asks for |
| `visible.js` | Checks that the user can see a box |
| `content.js` | Finds the boxes and writes the answers |
| `profile.js` | The list of details that can be saved |
| `options.js` | The profile page |
| `background.js` | Opens the profile page after installing |

```
npm install
npm test
```

The tests need Node.js 22.13 or newer. To fix a wrong answer, add the question to `tests/extra-tests.js`, then change `matcher.js`. If the answer depends on the rest of the form, such as a heading, add the form to `tests/test-form.js` instead.

`tests/test-safety.js` fails if a change asks Chrome for more access, connects to the internet, or lets a hidden box get filled.

Use made-up details. Before you commit, `node tests/check-private.js` looks for real emails, phone numbers and ID numbers.

## Licence

[MIT](LICENSE)

Fillip is an independent project. It is not affiliated with, or endorsed by, VIT, Google or Microsoft.
