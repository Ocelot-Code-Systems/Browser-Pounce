// content.js
// Core logic for selection mode: overlay, hover, click capture, XPath generation

const ON_MESSAGE = "ACTIVATE_SELECTION";

console.log("Pounce content.js loaded");

// Global state
let state = {
  active: false,
  overlayContainer: null,
  backgroundOverlay: null,
  highlightBox: null,
  sheet: null,
  lastHighlightedElement: null,
};

// Initialize content script
function init() {
  console.log("Pounce: init() called");

  // Listen for activation message
  chrome.runtime.onMessage.addListener((msg, _, sendResponse) => {
    console.log("Pounce: Message received, type:", msg.type);

    if (msg.type !== ON_MESSAGE) {
      console.log("Pounce: Message type mismatch, ignoring");
      return;
    }

    console.log("Pounce: Message type matches, current state.active:", state.active);

    if (!state.active) {
      console.log("Pounce: Entering selection mode");
      enterSelectionMode();
    } else {
      // Toggle off if already active
      console.log("Pounce: Exiting selection mode");
      exitSelectionMode();
    }
    return Promise.resolve();
  });

  console.log("Pounce: Listener registered");
}

// Get candidate element at coordinates, accounting for overlay
function getCandidateAt(x, y) {
  if (!state.overlayContainer) {
    return null;
  }

  // Temporarily hide the entire overlay container to hit-test underlying elements
  state.overlayContainer.style.visibility = "hidden";

  const elementAtPoint = document.elementFromPoint(x, y);

  console.log("elementAtPoint:", elementAtPoint, "tag:", elementAtPoint?.tagName);

  // Restore overlay visibility immediately
  state.overlayContainer.style.visibility = "visible";

  // Now find the closest element with data-testid
  const foundCandidate = elementAtPoint?.closest("[data-testid]");

  console.log("getCandidateAt called at", x, y, "found:", foundCandidate?.getAttribute("data-testid"));

  return foundCandidate;
}

// Enter selection mode
function enterSelectionMode() {
  console.log("Pounce: enterSelectionMode() - setting active to true");
  state.active = true;
  state.lastHighlightedElement = null;

  console.log("Pounce: Removing existing overlay");
  // Remove any existing overlay to prevent duplicates
  removeOverlay();

  console.log("Pounce: Creating overlays");
  // Create overlay elements
  createOverlays();

  console.log("Pounce: Injecting stylesheet");
  // Inject stylesheet
  injectStylesheet();

  console.log("Pounce: Setting up hover tracking");
  // Set up hover tracking
  state.backgroundOverlay.addEventListener("mousemove", onHover);

  console.log("Pounce: Setting up click interception");
  // Intercept clicks
  state.backgroundOverlay.addEventListener("click", onClick);

  console.log("Pounce: enterSelectionMode() complete");
}

// Exit selection mode
function exitSelectionMode() {
  if (!state.active) {
    console.log("Pounce: exitSelectionMode() - already inactive");
    return;
  }
  console.log("Pounce: exitSelectionMode() - setting active to false");
  state.active = false;
  console.log("Pounce: calling cleanup()");
  cleanup();
}

// Create overlay elements (background dim and highlight box)
function createOverlays() {
  // Remove existing
  removeOverlay();

  // Create container for all overlay elements
  const container = document.createElement("div");
  container.id = "pounce-overlay-container";
  container.style.position = "fixed";
  container.style.top = "0";
  container.style.left = "0";
  container.style.width = "100%";
  container.style.height = "100%";
  container.style.zIndex = "2147483646";
  container.style.pointerEvents = "auto";
  container.style.cursor = "crosshair";

  // Background overlay (semi-transparent dim)
  const backgroundOverlay = document.createElement("div");
  backgroundOverlay.id = "pounce-background-overlay";
  backgroundOverlay.style.position = "fixed";
  backgroundOverlay.style.top = "0";
  backgroundOverlay.style.left = "0";
  backgroundOverlay.style.right = "0";
  backgroundOverlay.style.bottom = "0";
  backgroundOverlay.style.background = "rgba(0, 0, 0, 0.3)";
  backgroundOverlay.style.pointerEvents = "auto";
  backgroundOverlay.style.zIndex = "2147483646";

  // Highlight box (for showing selection border)
  const highlightBox = document.createElement("div");
  highlightBox.id = "pounce-highlight-box";
  highlightBox.style.position = "fixed";
  highlightBox.style.border = "3px solid #fb712b";
  highlightBox.style.backgroundColor = "rgba(251, 113, 43, 0.08)";
  highlightBox.style.pointerEvents = "none";
  highlightBox.style.zIndex = "2147483647";
  highlightBox.style.display = "none";
  highlightBox.style.boxSizing = "border-box";

  container.appendChild(backgroundOverlay);
  container.appendChild(highlightBox);
  document.body.appendChild(container);

  state.overlayContainer = container;
  state.backgroundOverlay = backgroundOverlay;
  state.highlightBox = highlightBox;
}

// Inject stylesheet for additional styles
function injectStylesheet() {
  if (!state.sheet) {
    const style = document.createElement("style");
    style.id = "pounce-highlight-styles";
    style.textContent = `
      #pounce-highlight-box {
        box-shadow: 0 0 0 2px #fb712b inset;
      }
    `;
    document.head.appendChild(style);
    state.sheet = style;
  }
}

// Remove overlays
function removeOverlay() {
  if (state.overlayContainer) {
    state.overlayContainer.remove();
    state.overlayContainer = null;
  }
  state.backgroundOverlay = null;
  state.highlightBox = null;
}

function cleanupStylesheet() {
  if (state.sheet) {
    state.sheet.remove();
    state.sheet = null;
  }
}

// Handle hover events
function onHover(e) {
  if (!state.active) {
    return;
  }

  console.log("onHover fired at", e.clientX, e.clientY);

  const candidate = getCandidateAt(e.clientX, e.clientY);

  if (candidate === state.lastHighlightedElement) {
    return;
  }

  removeHighlight();

  if (!candidate) {
    console.log("No candidate found");
    return;
  }

  // Highlight the candidate element
  const rect = candidate.getBoundingClientRect();

  console.log("Highlighting element at rect:", rect);

  state.highlightBox.style.left = `${rect.left}px`;
  state.highlightBox.style.top = `${rect.top}px`;
  state.highlightBox.style.width = `${rect.width}px`;
  state.highlightBox.style.height = `${rect.height}px`;
  state.highlightBox.style.display = "block";

  state.lastHighlightedElement = candidate;
}

// Handle click events
function onClick(e) {
  if (!state.active) {
    return;
  }

  console.log("onClick fired at", e.clientX, e.clientY);

  e.preventDefault();
  e.stopPropagation();

  const candidate = getCandidateAt(e.clientX, e.clientY);

  console.log("onClick - candidate:", candidate?.getAttribute("data-testid"));

  if (!candidate) {
    console.log("No candidate found, exiting selection mode");
    exitSelectionMode();
    return;
  }

  // Generate XPath and copy to clipboard
  const xpath = generateXPath(candidate);
  console.log("Generated XPath:", xpath);
  copyToClipboard(xpath);

  // Cleanup
  exitSelectionMode();
}

// Generate XPath from element
function generateXPath(element) {
  // Simple XPath: //*[@data-testid="VALUE"]
  const testId = element.getAttribute("data-testid");
  if (!testId) {
    return "//*[@data-testid='undefined']";
  }

  // Escape special characters for XPath string
  const escaped = testId.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

  return `//*[@data-testid="${escaped}"]`;
}

// Copy to clipboard
function copyToClipboard(text) {
  if (!text) {
    text = "";
  }

  navigator.clipboard
      .writeText(text)
      .then(() => {
        // Success
      })
      .catch((err) => {
        console.error("Pounce: Clipboard write failed", err);

        // Fallback: create textarea for older browsers
        try {
          const textarea = document.createElement("textarea");
          textarea.value = text;
          textarea.style.position = "fixed";
          textarea.style.left = "-999999px";
          textarea.style.top = "-999999px";
          document.body.appendChild(textarea);

          textarea.select();
          document.execCommand("copy");
          document.body.removeChild(textarea);
        } catch (fallbackErr) {
          console.error("Pounce: Fallback clipboard failed", fallbackErr);
        }
      });
}

// Remove highlight
function removeHighlight() {
  if (!state.lastHighlightedElement || !state.highlightBox) {
    return;
  }

  state.highlightBox.style.display = "none";
  state.lastHighlightedElement = null;
}

// Cleanup all state
function cleanup() {
  console.log("Pounce: cleanup() - removing overlays");
  // Remove overlay
  removeOverlay();

  console.log("Pounce: cleanup() - removing stylesheet");
  // Remove stylesheet
  cleanupStylesheet();

  console.log("Pounce: cleanup() - removing highlight");
  // Remove highlight
  removeHighlight();

  console.log("Pounce: cleanup() - resetting state");
  // Reset state
  state.lastHighlightedElement = null;
  state.active = false;

  console.log("Pounce: cleanup() complete");
}

// Initialize on load
init();

console.log("Pounce content.js initialized");