chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["projectName", "palette"], (data) => {
    if (!data.projectName) {
      chrome.storage.local.set({
        projectName: "My Palette",
        palette: [],
        lastSelected: null
      });
    }
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "COLOR_SELECTED") {
    chrome.storage.local.set({ lastSelected: message.color }, () => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === "CAPTURE_PIXEL") {
    const windowId = sender.tab?.windowId;
    if (!windowId) {
      sendResponse({ error: "no_window" });
      return true;
    }

    chrome.tabs.captureVisibleTab(windowId, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError || !dataUrl) {
        sendResponse({ error: chrome.runtime.lastError?.message || "capture_failed" });
        return;
      }
      sendResponse({ dataUrl });
    });
    return true;
  }
});
