// Duffle Chrome Extension - Service Worker Background Script

const API_BASE = 'http://localhost:8080/api';

// Create Context Menu on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-link-to-duffle',
    title: 'Save Link to Duffle',
    contexts: ['link', 'page']
  });
  console.log('Duffle Context Menu registered.');
});

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'save-link-to-duffle') {
    const urlToSave = info.linkUrl || info.pageUrl || tab?.url;
    if (urlToSave) {
      await savePostFromExtension(urlToSave);
    }
  }
});

// Handle Messages from Popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'SAVE_URL') {
    (async () => {
      const result = await savePostFromExtension(message.url);
      sendResponse(result);
    })();
    return true; // keeps channel open for async response
  }
});

// Core Save Post function
async function savePostFromExtension(url) {
  try {
    const { duffle_token: token } = await chrome.storage.local.get('duffle_token');

    if (!token) {
      flashBadge('LOGIN', '#f59e0b');
      showNotification('Duffle Authentication Required', 'Please open the extension popup and log in to save posts.');
      return { success: false, error: 'Unauthenticated' };
    }

    const response = await fetch(`${API_BASE}/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ url })
    });

    if (response.ok) {
      const savedPost = await response.json();
      flashBadge('SAVED', '#10b981');
      showNotification('Saved to Duffle!', `Successfully saved: ${savedPost.title}`);
      return { success: true, post: savedPost };
    } else {
      const err = await response.json();
      flashBadge('ERR', '#ef4444');
      showNotification('Save Failed', err.error || 'Failed to save post to Duffle.');
      return { success: false, error: err.error };
    }
  } catch (err) {
    console.error('Error saving post from extension:', err);
    flashBadge('ERR', '#ef4444');
    showNotification('Network Error', 'Cannot connect to Duffle backend service.');
    return { success: false, error: err.message };
  }
}

// Badge Flash Helper
async function flashBadge(text, color) {
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({ color });
  setTimeout(async () => {
    await chrome.action.setBadgeText({ text: '' });
  }, 3000);
}

// Notification Helper
function showNotification(title, message) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon-128.png',
    title: title,
    message: message
  });
}
