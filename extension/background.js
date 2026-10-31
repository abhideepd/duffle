const DEFAULT_API_BASE = 'http://localhost:8080/api';

async function getApiBase() {
  const { duffle_server_url } = await chrome.storage.local.get('duffle_server_url');
  const host = duffle_server_url && duffle_server_url.trim() ? duffle_server_url.trim() : 'http://localhost:8080';
  return host.replace(/\/+$/, '') + '/api';
}

// Create Context Menu on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-link-to-duffle',
    title: 'Save Link to Duffle',
    contexts: ['link', 'page']
  });
  console.info('[Duffle Extension] Service Worker installed. Context Menu registered.');
});

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'save-link-to-duffle') {
    const urlToSave = info.linkUrl || info.pageUrl || tab?.url;
    console.info('[Duffle Extension] Context Menu item clicked. Target URL:', urlToSave);
    if (urlToSave) {
      await savePostFromExtension(urlToSave);
    } else {
      console.warn('[Duffle Extension] Context Menu clicked but no valid URL detected.');
    }
  }
});

// Handle Messages from Popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.info('[Duffle Extension] Background script received message:', message.action);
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
  console.info('[Duffle Extension] Attempting to save URL via backend:', url);
  try {
    const { duffle_token: token } = await chrome.storage.local.get('duffle_token');

    if (!token) {
      console.warn('[Duffle Extension] Unauthenticated save attempt. Missing token.');
      flashBadge('LOGIN', '#f59e0b');
      showNotification('Duffle Authentication Required', 'Please open the extension popup and log in to save posts.');
      return { success: false, error: 'Unauthenticated' };
    }

    const apiBase = await getApiBase();
    const response = await fetch(`${apiBase}/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ url })
    });

    if (response.ok) {
      const savedPost = await response.json();
      console.info('[Duffle Extension] Post successfully saved:', savedPost.title);
      flashBadge('SAVED', '#10b981');
      showNotification('Saved to Duffle!', `Successfully saved: ${savedPost.title}`);
      return { success: true, post: savedPost };
    } else {
      const err = await response.json();
      console.warn('[Duffle Extension] Backend rejected post save:', err.error);
      flashBadge('ERR', '#ef4444');
      showNotification('Save Failed', err.error || 'Failed to save post to Duffle.');
      return { success: false, error: err.error };
    }
  } catch (err) {
    console.error('[Duffle Extension] Network error during post save:', err);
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

