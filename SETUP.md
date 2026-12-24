# Set up Fillip on your computer

You need Google Chrome on a computer, version 121 or newer. Fillip doesn't work on phones. You don't need an account or any coding.

Fillip is not in the Chrome Web Store, so you add it by hand. You only do this once.

## 1. Download it

Get Fillip only from its GitHub page. Someone could change a copy so that it sends your details away.

1. On Fillip's main GitHub page, press the green **Code** button, then **Download ZIP**.
2. Unzip the file. On Windows, right-click it and choose **Extract All**. On a Mac, double-click it.
3. Move the unzipped folder somewhere it can stay, such as Documents.

**Don't move, rename or delete this folder later.** Chrome runs Fillip from it. If it moves, you have to install Fillip again and your saved details are gone.

## 2. Add it to Chrome

1. Type `chrome://extensions` in Chrome's address bar and press Enter.
2. Turn on **Developer mode** at the top right, and leave it on. With it off, Chrome lists Fillip as an extension that "may be unsafe", because it can't verify where it came from.
3. Press **Load unpacked**.
4. Choose the folder that has `manifest.json` directly inside it. After unzipping, that is often a folder inside another folder.

![Chrome's Extensions page with "Developer mode" and "Load unpacked" circled, and the Fillip card below them.](docs/install.png)

## 3. Save your details

Your profile page opens by itself. If it doesn't, press the Fillip icon, then **Edit profile**.

1. Fill in what you need. Empty boxes are yellow, and Fillip skips anything you leave empty.
2. Press **Save profile**.
3. Press **Export** to keep a backup file. It holds your personal details, so keep it private.

Too much typing? [AI-PROMPT.md](AI-PROMPT.md) lets an AI chat make a file with most of your details, and you load it with **Import**. The AI company then sees what you type, so read the warning there first.

Your details stay in Chrome on your computer. They have no password on them, so don't use Fillip on a shared computer. See [PRIVACY.md](PRIVACY.md).

## 4. Pin the icon

Press the puzzle piece next to Chrome's address bar, then the pin beside Fillip.

## 5. Try it

1. Make a small Google Form of your own with the questions "Full name", "Email" and "Phone number".
2. Open its preview and press the Fillip icon. It should list three details: Full name, Email and Phone.
3. Press **Fill this page**, and check that the three answers are right.

On a real form, read every answer before you submit. Fillip can get answers wrong.

## If something goes wrong

| Problem | What to do |
|---|---|
| Chrome says the manifest file is missing | You chose the wrong folder. Open it and choose the one that has `manifest.json` directly inside. |
| "Fillip can't work on this page" | Chrome blocks extensions on some pages, such as its own settings and new tabs. Open a form first. |
| "asks for nothing that you have saved" | Check that you pressed **Save profile**. If the form needs a sign-in, sign in first. |
| "has something in front of its form" | Close the cookie notice or other window that covers the form. Then open Fillip again. |
| "Fillip can't see into it" | The form belongs to another site. Press **Open that part in a new tab** and fill it there. |
| "This page isn't secure (http)" | Others on the same Wi-Fi may be able to read what you send. Look for the same page with `https`, or don't fill it. |
| "The page has changed" | The form moved on while Fillip was open. Press the icon again. |
| Only some boxes are filled | That is normal. Fillip leaves a box empty when it isn't sure, when you can't see the box, or when you haven't saved that detail. |
| Fillip is missing in an Incognito window | On `chrome://extensions`, press **Details** on the Fillip card and turn on **Allow in Incognito**. |
| Fillip disappeared | Check that the folder is still in the same place and that **Developer mode** is on. |

Still stuck? [Open an issue](../../issues). Issues are public, so leave out your personal details.

## Update to a new version

Fillip doesn't update itself. Your details are saved in Chrome, not in the folder, so they survive an update.

1. On your profile page, press **Export** to keep a backup.
2. Download the new ZIP and replace the files inside the same folder.
3. On `chrome://extensions`, press the round arrow on the Fillip card.

## Remove it

Press **Remove** on the Fillip card, then delete the folder. This also deletes your saved details from Chrome. To keep them, press **Export** first. You can bring them back later with **Import**.
