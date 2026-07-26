// background.js
// Minimal background script: listens for toolbar icon clicks

const ON_MESSAGE = "ACTIVATE_SELECTION";

console.log("Pounce background.js loaded");

chrome.action.onClicked.addListener((tab) => {
  console.log("Pounce: Toolbar icon clicked, tab.id:", tab.id);
  console.log("Pounce: tab.windowId:", tab.windowId);
  
  chrome.tabs.sendMessage(tab.id, { type: ON_MESSAGE })
    .then(msg => {
      console.log("Pounce: Message sent successfully, response:", msg);
    })
    .catch((err) => {
      console.warn("Pounce: Content script not loaded", err);
    });
});
