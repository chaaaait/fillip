/* background.js — runs once when Fillip is installed or updated. */

chrome.runtime.onInstalled.addListener(({ reason }) => {
  // Until version 2.6 this could hold an API key.
  chrome.storage.local.remove("settings");
  // Nothing can be filled until the user has typed or imported their details.
  if (reason === "install") chrome.runtime.openOptionsPage();
});
