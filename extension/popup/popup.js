// Duffle Chrome Extension - Popup Logic

const API_BASE = 'http://localhost:8080/api';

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
const popDevNotice = document.getElementById('popDevNotice');

const saveTabBtn = document.getElementById('saveTabBtn');
const popClipForm = document.getElementById('popClipForm');
const popUrlInput = document.getElementById('popUrlInput');
const popLogoutBtn = document.getElementById('popLogoutBtn');
const recentList = document.getElementById('recentList');
const statusMsg = document.getElementById('popStatusMsg');

document.addEventListener('DOMContentLoaded', async () => {
  console.info('[Duffle Extension Popup] Initializing extension popup...');
  const { duffle_token: token, duffle_email: email } = await chrome.storage.local.get(['duffle_token', 'duffle_email']);

  if (token) {
    console.info(`[Duffle Extension Popup] Restored session for ${email}`);
    showMainView(email);
  } else {
    console.info('[Duffle Extension Popup] Unauthenticated popup view.');
    showAuthView();
  }

  setupEventListeners();
});

function setupEventListeners() {
  popEmailForm.addEventListener('submit', handleSendOtp);
  popOtpForm.addEventListener('submit', handleVerifyOtp);
  saveTabBtn.addEventListener('click', handleSaveCurrentTab);
  popClipForm.addEventListener('submit', handleSaveUrl);
  popLogoutBtn.addEventListener('click', handleLogout);
}

async function handleSendOtp(e) {
  e.preventDefault();
  const email = popEmailInput.value.trim();
  if (!email) return;

  console.info(`[Duffle Extension Popup] Requesting OTP for email: ${email}`);
  popSendOtpBtn.disabled = true;
  popSendOtpBtn.textContent = 'Sending...';

  try {
    const res = await fetch(`${API_BASE}/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();

    if (res.ok) {
      console.info(`[Duffle Extension Popup] OTP request successful for email: ${email}`);
      popEmailForm.classList.add('hidden');
      popOtpForm.classList.remove('hidden');
      if (data.devOtp) {
        console.info(`[Duffle Extension Popup Dev Mode] Dev OTP: ${data.devOtp}`);
        popDevNotice.textContent = `Dev OTP: ${data.devOtp}`;
        popDevNotice.classList.remove('hidden');
      }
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

async function handleVerifyOtp(e) {
  e.preventDefault();
  const email = popEmailInput.value.trim();
  const code = popOtpInput.value.trim();
  if (!email || !code) return;

  console.info(`[Duffle Extension Popup] Verifying OTP for email: ${email}`);
  popVerifyOtpBtn.disabled = true;
  popVerifyOtpBtn.textContent = 'Verifying...';

  try {
    const res = await fetch(`${API_BASE}/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });
    const data = await res.json();

    if (res.ok && data.token) {
      console.info(`[Duffle Extension Popup] OTP verification successful for email: ${email}`);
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

    const response = await chrome.runtime.sendMessage({
      action: 'SAVE_URL',
      url: tab.url
    });

    if (response && response.success) {
      showStatus('Current tab saved!', 'success');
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
    const response = await chrome.runtime.sendMessage({
      action: 'SAVE_URL',
      url: url
    });

    if (response && response.success) {
      showStatus('Link saved!', 'success');
      popUrlInput.value = '';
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
    const res = await fetch(`${API_BASE}/posts`, {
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

  recentList.innerHTML = posts.map(post => `
    <div class="recent-item">
      <div class="recent-item-title">${escapeHtml(post.title)}</div>
      <div class="recent-item-tag">${post.platform}</div>
    </div>
  `).join('');
}

async function handleLogout() {
  await chrome.storage.local.remove(['duffle_token', 'duffle_email']);
  showAuthView();
  showStatus('Logged out', 'success');
}

function showAuthView() {
  authView.classList.remove('hidden');
  mainView.classList.add('hidden');
  userStatus.textContent = 'Not Logged In';
  popEmailForm.classList.remove('hidden');
  popOtpForm.classList.add('hidden');
}

function showMainView(email) {
  authView.classList.add('hidden');
  mainView.classList.remove('hidden');
  userStatus.textContent = email || 'Logged In';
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
