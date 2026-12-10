const DEFAULT_API_BASE = 'http://localhost:8080/api';

async function getApiBase() {
  const { duffle_server_url } = await chrome.storage.local.get('duffle_server_url');
  let host = duffle_server_url && duffle_server_url.trim() ? duffle_server_url.trim() : 'http://localhost:8080';
  if (!/^https?:\/\//i.test(host)) {
    host = 'https://' + host;
  }
  host = host.replace(/\/+$/, '');
  if (!host.endsWith('/api')) {
    host += '/api';
  }
  return host;
}

// Create Context Menu on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-link-to-rel8',
    title: 'Save Link to rel8',
    contexts: ['link', 'page']
  });
  console.info('[rel8 Extension] Service Worker installed. Context Menu registered.');
});

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'save-link-to-rel8' || info.menuItemId === 'save-link-to-duffle') {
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
      const result = await savePostFromExtension(message.url, message.tags);
      sendResponse(result);
    })();
    return true; // keeps channel open for async response
  }
});

// Core Save Post function
async function savePostFromExtension(url, tags) {
  console.info('[Duffle Extension] Attempting to save URL via backend:', url);
  try {
    const { duffle_token: token } = await chrome.storage.local.get('duffle_token');

    if (!token) {
      console.warn('[Duffle Extension] Unauthenticated save attempt. Missing token.');
      flashBadge('LOGIN', '#f59e0b');
      showNotification('Duffle Authentication Required', 'Please open the extension popup and log in to save posts.');
      return { success: false, error: 'Please log in first' };
    }

    const bodyPayload = Array.isArray(tags) && tags.length > 0 ? { url, tags } : { url };
    const apiBase = await getApiBase();
    console.info('[Duffle Extension] Sending POST to:', `${apiBase}/posts`);
    const response = await fetch(`${apiBase}/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(bodyPayload)
    });

    if (response.ok) {
      const savedPost = await response.json();
      console.info('[Duffle Extension] Post successfully saved:', savedPost.title);
      flashBadge('SAVED', '#10b981');
      showNotification('Saved to Duffle!', `Successfully saved: ${savedPost.title}`);
      return { success: true, post: savedPost };
    } else if (response.status === 401 || response.status === 403) {
      console.warn('[Duffle Extension] Session expired or invalid token.');
      await chrome.storage.local.remove(['duffle_token', 'duffle_email']);
      flashBadge('LOGIN', '#f59e0b');
      showNotification('Session Expired', 'Please open the extension and log in again.');
      return { success: false, error: 'Session expired. Please log in again.' };
    } else {
      let errorMsg = 'Failed to save post to Duffle.';
      try {
        const err = await response.json();
        errorMsg = err.error || err.message || errorMsg;
      } catch (_) {}
      console.warn('[Duffle Extension] Backend rejected post save:', errorMsg);
      flashBadge('ERR', '#ef4444');
      showNotification('Save Failed', errorMsg);
      return { success: false, error: errorMsg };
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

