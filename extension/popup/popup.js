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

// DOM Elements
const userStatus = document.getElementById('userStatus');
const authView = document.getElementById('authView');
const mainView = document.getElementById('mainView');

const popEmailForm = document.getElementById('popEmailForm');
const popEmailInput = document.getElementById('popEmailInput');
const popSendOtpBtn = document.getElementById('popSendOtpBtn');

const popOtpForm = document.getElementById('popOtpForm');
const popOtpInput = document.getElementById('popOtpInput');
const popVerifyOtpBtn = document.getElementById('popVerifyOtpBtn');
const popOtpTargetDesc = document.getElementById('popOtpTargetDesc');
const popChangeEmailBtn = document.getElementById('popChangeEmailBtn');

const saveTabBtn = document.getElementById('saveTabBtn');
const popClipForm = document.getElementById('popClipForm');
const popUrlInput = document.getElementById('popUrlInput');
const popLogoutBtn = document.getElementById('popLogoutBtn');
const recentList = document.getElementById('recentList');
const statusMsg = document.getElementById('popStatusMsg');
const popTagsList = document.getElementById('popTagsList');
const popNewTagInput = document.getElementById('popNewTagInput');
const popAddTagBtn = document.getElementById('popAddTagBtn');

let availableTags = ['general', 'private'];
let defaultTag = 'general';
let selectedTags = new Set([defaultTag]);

document.addEventListener('DOMContentLoaded', async () => {
  console.info('[Duffle Extension Popup] Initializing extension popup...');
  const { duffle_token: token, duffle_email: email, duffle_pending_email: pendingEmail } = 
    await chrome.storage.local.get(['duffle_token', 'duffle_email', 'duffle_pending_email']);

  if (token) {
    console.info(`[Duffle Extension Popup] Restored session for ${email}`);
    showMainView(email);
  } else if (pendingEmail) {
    console.info(`[Duffle Extension Popup] Restoring pending OTP verification for ${pendingEmail}`);
    showOtpView(pendingEmail);
  } else {
    console.info('[Duffle Extension Popup] Unauthenticated popup view.');
    showAuthView();
  }

  setupEventListeners();
  initServerConfig();
});

async function initServerConfig() {
  const serverUrlInput = document.getElementById('serverUrlInput');
  const saveServerUrlBtn = document.getElementById('saveServerUrlBtn');

  if (serverUrlInput && saveServerUrlBtn) {
    const { duffle_server_url } = await chrome.storage.local.get('duffle_server_url');
    if (duffle_server_url) {
      serverUrlInput.value = duffle_server_url;
    }

    saveServerUrlBtn.addEventListener('click', async () => {
      let val = serverUrlInput.value.trim();
      if (val && !/^https?:\/\//i.test(val)) {
        val = 'https://' + val;
        serverUrlInput.value = val;
      }
      await chrome.storage.local.set({ duffle_server_url: val });
      // When server URL changes, clear session so user logs into the new server
      await chrome.storage.local.remove(['duffle_token', 'duffle_email', 'duffle_pending_email']);
      showAuthView();
      showStatus(val ? 'Server updated! Please log in.' : 'Reset to default. Please log in.', 'success');
    });
  }
}

function setupEventListeners() {
  popEmailForm.addEventListener('submit', handleSendOtp);
  popOtpForm.addEventListener('submit', handleVerifyOtp);
  if (popChangeEmailBtn) {
    popChangeEmailBtn.addEventListener('click', handleChangeEmail);
  }
  saveTabBtn.addEventListener('click', handleSaveCurrentTab);
  popClipForm.addEventListener('submit', handleSaveUrl);
  popLogoutBtn.addEventListener('click', handleLogout);
  if (popAddTagBtn) {
    popAddTagBtn.addEventListener('click', handleCreateTag);
  }
  if (popNewTagInput) {
    popNewTagInput.addEventListener('keydown', (e) => {
      if (e.key === ' ') {
        e.preventDefault();
        return;
      }
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        handleCreateTag();
      }
    });
  }
}

async function handleSendOtp(e) {
  e.preventDefault();
  const email = popEmailInput.value.trim();
  if (!email) return;

  console.info(`[Duffle Extension Popup] Requesting OTP for email: ${email}`);
  popSendOtpBtn.disabled = true;
  popSendOtpBtn.textContent = 'Sending...';

  try {
    const apiBase = await getApiBase();
    const res = await fetch(`${apiBase}/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();

    if (res.ok) {
      console.info(`[Duffle Extension Popup] OTP request successful for email: ${email}`);
      await chrome.storage.local.set({ duffle_pending_email: email });
      showOtpView(email);
      showStatus('OTP sent to email', 'success');
    } else {
      console.warn(`[Duffle Extension Popup] OTP request failed: ${data.error}`);
      showStatus(data.error || 'Failed to send OTP', 'error');
    }
  } catch (err) {
    console.error('[Duffle Extension Popup] Backend server unreachable during OTP request:', err);
    showStatus('Backend server unreachable', 'error');
  } finally {
    popSendOtpBtn.disabled = false;
    popSendOtpBtn.textContent = 'Send OTP';
  }
}

async function handleChangeEmail() {
  await chrome.storage.local.remove('duffle_pending_email');
  showAuthView();
  popEmailInput.focus();
}

async function handleVerifyOtp(e) {
  e.preventDefault();
  let email = popEmailInput.value.trim();
  if (!email) {
    const { duffle_pending_email } = await chrome.storage.local.get('duffle_pending_email');
    email = duffle_pending_email;
  }
  const code = popOtpInput.value.trim();
  if (!email || !code) return;

  console.info(`[Duffle Extension Popup] Verifying OTP for email: ${email}`);
  popVerifyOtpBtn.disabled = true;
  popVerifyOtpBtn.textContent = 'Verifying...';

  try {
    const apiBase = await getApiBase();
    const res = await fetch(`${apiBase}/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });
    const data = await res.json();

    if (res.ok && data.token) {
      console.info(`[Duffle Extension Popup] OTP verification successful for email: ${email}`);
      await chrome.storage.local.remove('duffle_pending_email');
      await chrome.storage.local.set({ duffle_token: data.token, duffle_email: data.email });
      showStatus('Logged in successfully!', 'success');
      showMainView(data.email);
    } else {
      console.warn(`[Duffle Extension Popup] OTP verification failed: ${data.error}`);
      showStatus(data.error || 'Invalid OTP', 'error');
    }
  } catch (err) {
    console.error('[Duffle Extension Popup] Verification error:', err);
    showStatus('Verification error', 'error');
  } finally {
    popVerifyOtpBtn.disabled = false;
    popVerifyOtpBtn.textContent = 'Verify Code';
  }
}

async function handleSaveCurrentTab() {
  saveTabBtn.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      showStatus('No active URL found', 'error');
      return;
    }

    if (tab.url.startsWith('chrome://') || tab.url.startsWith('edge://') || tab.url.startsWith('about:') || tab.url.startsWith('chrome-extension://')) {
      showStatus('Cannot save browser internal pages', 'error');
      return;
    }

    const tagsToSave = selectedTags.size > 0 ? Array.from(selectedTags) : [defaultTag];
    const response = await chrome.runtime.sendMessage({
      action: 'SAVE_URL',
      url: tab.url,
      tags: tagsToSave
    });

    if (response && response.success) {
      showStatus('Current tab saved!', 'success');
      selectedTags = new Set([defaultTag]);
      renderTagChips();
      fetchRecentPosts();
    } else {
      showStatus(response?.error || 'Failed to save tab', 'error');
    }
  } catch (err) {
    showStatus('Error saving tab', 'error');
  } finally {
    saveTabBtn.disabled = false;
  }
}

async function handleSaveUrl(e) {
  e.preventDefault();
  const url = popUrlInput.value.trim();
  if (!url) return;

  try {
    const tagsToSave = selectedTags.size > 0 ? Array.from(selectedTags) : [defaultTag];
    const response = await chrome.runtime.sendMessage({
      action: 'SAVE_URL',
      url: url,
      tags: tagsToSave
    });

    if (response && response.success) {
      showStatus('Link saved!', 'success');
      popUrlInput.value = '';
      selectedTags = new Set([defaultTag]);
      renderTagChips();
      fetchRecentPosts();
    } else {
      showStatus(response?.error || 'Failed to save link', 'error');
    }
  } catch (err) {
    showStatus('Error saving link', 'error');
  }
}

async function fetchRecentPosts() {
  const { duffle_token: token } = await chrome.storage.local.get('duffle_token');
  if (!token) return;

  try {
    const apiBase = await getApiBase();
    const res = await fetch(`${apiBase}/posts`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (res.ok) {
      const posts = await res.json();
      renderRecentList(posts.slice(0, 4)); // Show top 4 recent
    }
  } catch (err) {
    console.warn('Failed to load recent posts:', err);
  }
}

function renderRecentList(posts) {
  if (!posts || posts.length === 0) {
    recentList.innerHTML = '<div style="font-size:0.75rem;color:#64748b;">No saved posts yet.</div>';
    return;
  }

  recentList.innerHTML = posts.map(post => {
    const tags = Array.isArray(post.tags) && post.tags.length > 0 ? post.tags : ['general'];
    const tagStr = tags.map(t => `#${escapeHtml(t)}`).join(' ');
    return `
      <div class="recent-item">
        <div class="recent-item-title">${escapeHtml(post.title)}</div>
        <div class="recent-item-tag">${post.platform} · ${tagStr}</div>
      </div>
    `;
  }).join('');
}

async function fetchUserTags() {
  const { duffle_token: token } = await chrome.storage.local.get('duffle_token');
  if (!token) return;

  try {
    const apiBase = await getApiBase();
    const [tagsRes, settingsRes] = await Promise.all([
      fetch(`${apiBase}/tags`, { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch(`${apiBase}/settings`, { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    if (settingsRes.ok) {
      const settingsData = await settingsRes.json();
      if (settingsData?.defaultTag === 'private' || settingsData?.defaultTag === 'general') {
        defaultTag = settingsData.defaultTag;
        selectedTags = new Set([defaultTag]);
        const hintEl = document.querySelector('.pop-tags-hint');
        if (hintEl) hintEl.textContent = `Defaults to #${defaultTag}`;
      }
    }
    if (tagsRes.ok) {
      const tags = await tagsRes.json();
      const names = tags.map(t => t.name).filter(Boolean);
      availableTags = names.length > 0 ? names : ['general', 'private'];
      if (!availableTags.includes('private')) {
        availableTags.splice(1, 0, 'private');
      }
      renderTagChips();
    }
  } catch (err) {
    console.warn('Failed to load tags:', err);
  }
}

function renderTagChips() {
  if (!popTagsList) return;
  popTagsList.innerHTML = availableTags.map(name => `
    <button type="button" class="pop-tag-chip ${selectedTags.has(name) ? 'active' : ''}" data-tag="${escapeHtml(name)}">
      #${escapeHtml(name)}
    </button>
  `).join('');

  popTagsList.querySelectorAll('.pop-tag-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const tag = btn.getAttribute('data-tag');
      if (!tag) return;
      if (selectedTags.has(tag)) {
        selectedTags.delete(tag);
      } else {
        selectedTags.add(tag);
      }
      renderTagChips();
    });
  });
}

async function handleCreateTag() {
  if (!popNewTagInput) return;
  const inputVal = popNewTagInput.value;
  if (/\s/.test(inputVal)) {
    showStatus('Tags cannot contain spaces', 'error');
    return;
  }
  const raw = inputVal.trim().replace(/^#+/, '').trim().toLowerCase();
  if (!raw) return;
  if (/\s/.test(raw)) {
    showStatus('Tags cannot contain spaces', 'error');
    return;
  }

  const { duffle_token: token } = await chrome.storage.local.get('duffle_token');
  if (!token) return;

  try {
    const apiBase = await getApiBase();
    const res = await fetch(`${apiBase}/tags`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ name: raw })
    });
    const data = await res.json();
    const tagName = data?.name || data?.tag?.name || raw;
    if (!availableTags.includes(tagName)) {
      availableTags.push(tagName);
    }
    selectedTags.add(tagName);
    popNewTagInput.value = '';
    renderTagChips();
    showStatus(res.ok ? `Tag #${tagName} added` : `Selected #${tagName}`, 'success');
  } catch (err) {
    showStatus('Could not add tag', 'error');
  }
}

async function handleLogout() {
  await chrome.storage.local.remove(['duffle_token', 'duffle_email', 'duffle_pending_email']);
  availableTags = ['general', 'private'];
  defaultTag = 'general';
  selectedTags = new Set(['general']);
  showAuthView();
  showStatus('Logged out', 'success');
}

function showAuthView() {
  authView.classList.remove('hidden');
  mainView.classList.add('hidden');
  userStatus.textContent = 'Not Logged In';
  popEmailForm.classList.remove('hidden');
  popOtpForm.classList.add('hidden');
  popOtpInput.value = '';
}

function showOtpView(email) {
  authView.classList.remove('hidden');
  mainView.classList.add('hidden');
  userStatus.textContent = 'Awaiting OTP';
  popEmailForm.classList.add('hidden');
  popOtpForm.classList.remove('hidden');
  popEmailInput.value = email || '';
  if (popOtpTargetDesc) {
    popOtpTargetDesc.textContent = email ? `OTP sent to ${email}` : 'Enter OTP sent to your email';
  }
  setTimeout(() => popOtpInput.focus(), 50);
}

function showMainView(email) {
  authView.classList.add('hidden');
  mainView.classList.remove('hidden');
  userStatus.textContent = email || 'Logged In';
  renderTagChips();
  fetchUserTags();
  fetchRecentPosts();
}

function showStatus(msg, type) {
  statusMsg.textContent = msg;
  statusMsg.className = `status-msg ${type}`;
  statusMsg.classList.remove('hidden');
  setTimeout(() => {
    statusMsg.classList.add('hidden');
  }, 3000);
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}
