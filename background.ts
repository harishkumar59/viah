// VIAH Background Service Worker

// Listen for extension installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('VIAH extension installed');
  } else if (details.reason === 'update') {
    console.log('VIAH extension updated');
  }
});

// Handle messages if needed (currently content script communicates directly with popup)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Future: Handle background tasks here if needed
  return true;
});

