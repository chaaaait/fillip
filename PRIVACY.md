# Privacy

Last updated 29 December 2026, for Fillip 3.0.

**In short:** your details stay in Chrome on your own computer. A website gets a detail only when you press a fill button, and only if you left it ticked. Fillip has no account, no server and no tracking. The people who make it can't see anything you type.

## What Fillip saves

Only the details you enter on your profile page. Chrome keeps them on this computer. They are not synced to your Google account, and Chrome deletes them when you remove Fillip.

There is no place in Fillip to save passwords, OTPs, card or bank numbers, PAN, passport numbers or a full Aadhaar number.

## What Fillip can see

Nothing, until you press its icon. Then Chrome gives it access to the page in that tab, and takes that away again when you close the tab or go to another site.

Fillip reads the questions on that page to work out what they ask for. It keeps no record of the pages you visit or the forms you fill.

## What a website gets

When you press the icon, Fillip lists which of your details the page asks for. The page gets nothing yet. When you press a fill button, it gets the ones you left ticked, and no others.

Fillip leaves these empty:

- **Boxes you couldn't see or type in yourself.** A page can use hidden boxes to collect details.
- **Forms from another site** that are shown inside the page.
- **Boxes for a password, OTP, card number or other blocked detail**, and boxes about other people, such as a parent.

Once a box is filled, that website can read it, even before you press Submit. It is the same as typing it yourself.

## What goes anywhere else

Nothing. Fillip has no code that connects to the internet, and Chrome blocks its own pages from connecting. The **Open that part in a new tab** button only opens an address, and adds nothing to it.

You can check this yourself. The block is `connect-src 'none'` in [`manifest.json`](manifest.json), and [`tests/test-safety.js`](tests/test-safety.js) looks for connections in every file of the extension.

## What Fillip can't protect you from

- **A dishonest form.** Fillip can't tell whether a form deserves your details. A page can also make a box look like something else, and no check catches every trick. Read the list before you press the button.
- **Someone at your computer.** Your details have no password on them. Anyone who can use your Chrome can open your profile page and read them, so don't use Fillip on a shared computer.
- **Other software.** Another extension that can read all sites also sees what is in your forms, and a virus can read the files on your computer.
- **Chrome itself.** After you fill in a form, Chrome may offer to save your address, and can sync it to your Google account. You can turn that off in Chrome's settings, under "Autofill and passwords".
- **A changed copy of Fillip.** Someone could offer one that does send your details away. Get Fillip only from this project's page on GitHub.

## Exported files

**Export** saves your profile as `fillip-profile.json`. That file has no password on it either. Don't send it to anyone, upload it, or keep it in a folder that is backed up online.

## The AI prompt

[AI-PROMPT.md](AI-PROMPT.md) is optional and not part of the extension. If you use it, the company that runs the AI chat gets what you type there. That is why it doesn't ask for your email, phone, street address, date of birth or any ID number.

## Questions

[Open an issue](../../issues). Issues are public, so leave out your personal details.

If you find a way to get at someone's details, [report it privately](../../security/advisories/new) instead. Only the people who make Fillip can read that.
