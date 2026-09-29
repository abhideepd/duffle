const API_BASE = (window.location.origin.includes('localhost:5500') || window.location.origin.includes('127.0.0.1:5500'))
  ? 'http://localhost:8080/api'
  : `${window.location.origin}/api`;

// State
let token = localStorage.getItem('duffle_token') || null;
let userEmail = localStorage.getItem('duffle_email') || null;
let posts = [];
let activeFilter = 'ALL';
let searchQuery = '';
let currentPreview = null;

// DOM Elements
const authSection = document.getElementById('authSection');
const dashboardSection = document.getElementById('dashboardSection');
const userPill = document.getElementById('userPill');
const userEmailLabel = document.getElementById('userEmailLabel');
const logoutBtn = document.getElementById('logoutBtn');
const offlineBadge = document.getElementById('offlineBadge');

const emailForm = document.getElementById('emailForm');
const emailInput = document.getElementById('emailInput');
const sendOtpBtn = document.getElementById('sendOtpBtn');

const otpForm = document.getElementById('otpForm');
const otpInput = document.getElementById('otpInput');
const verifyOtpBtn = document.getElementById('verifyOtpBtn');
const changeEmailBtn = document.getElementById('changeEmailBtn');
const devOtpNotice = document.getElementById('devOtpNotice');

const clipForm = document.getElementById('clipForm');
const urlInput = document.getElementById('urlInput');
const pasteBtn = document.getElementById('pasteBtn');
const savePostBtn = document.getElementById('savePostBtn');

const previewCard = document.getElementById('previewCard');
const previewPlatformBadge = document.getElementById('previewPlatformBadge');
const previewImage = document.getElementById('previewImage');
const previewTitle = document.getElementById('previewTitle');
const previewAuthor = document.getElementById('previewAuthor');
const previewDescription = document.getElementById('previewDescription');

const filterPills = document.querySelectorAll('.pill');
const searchInput = document.getElementById('searchInput');
const postsGrid = document.getElementById('postsGrid');
const emptyState = document.getElementById('emptyState');
const toastContainer = document.getElementById('toastContainer');

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  console.info('[Duffle Web App] Initializing application...');
  setupEventListeners();
  checkOnlineStatus();
  registerServiceWorker();

  if (token) {
    console.info(`[Duffle Web App] Session restored for user: ${userEmail}`);
    showDashboard();
  } else {
    console.info('[Duffle Web App] No active session token found. Displaying Auth view.');
    showAuth();
  }

  // Check for Web Share Target query parameters (e.g. ?url=https://reddit.com/r/...)
  handleShareTarget();
});

// Service Worker & PWA Registration
let deferredInstallPrompt = null;

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('js/sw.js')
      .then(() => console.log('[ServiceWorker] Registered Successfully'))
      .catch((err) => console.warn('[ServiceWorker] Registration failed:', err));
  }

  // Handle native PWA Install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const installBtn = document.getElementById('installPwaBtn');
    if (installBtn) {
      installBtn.classList.remove('hidden');
      installBtn.addEventListener('click', async () => {
        installBtn.classList.add('hidden');
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          const { outcome } = await deferredInstallPrompt.userChoice;
          console.log(`[PWA] Install prompt outcome: ${outcome}`);
          deferredInstallPrompt = null;
        }
      });
    }
  });

  window.addEventListener('appinstalled', () => {
    console.log('[PWA] Duffle app was installed successfully');
    const installBtn = document.getElementById('installPwaBtn');
    if (installBtn) installBtn.classList.add('hidden');
    showToast('Duffle PWA installed successfully!', 'success');
  });
}

// Online / Offline Status Detection
function checkOnlineStatus() {
  const isOnline = navigator.onLine;
  if (!isOnline) {
    offlineBadge.classList.remove('hidden');
    showToast('Offline Mode: Showing cached 50 recent posts', 'error');
  } else {
    offlineBadge.classList.add('hidden');
  }
}

window.addEventListener('online', () => {
  offlineBadge.classList.add('hidden');
  showToast('Back online! Syncing latest posts...', 'success');
  if (token) fetchPosts();
});

window.addEventListener('offline', () => {
  offlineBadge.classList.remove('hidden');
  showToast('Connection lost. Working offline.', 'error');
  if (token) renderOfflinePosts();
});

// Event Listeners Setup
function setupEventListeners() {
  // Auth Form Handlers
  emailForm.addEventListener('submit', handleRequestOtp);
  otpForm.addEventListener('submit', handleVerifyOtp);
  changeEmailBtn.addEventListener('click', resetAuthView);
  logoutBtn.addEventListener('click', handleLogout);

  // Clip Form Handlers
  clipForm.addEventListener('submit', handleSavePost);
  pasteBtn.addEventListener('click', handleClipboardPaste);
  urlInput.addEventListener('paste', handleAutoSaveOnPaste);
  urlInput.addEventListener('input', debounce(handleUrlInput, 500));

  // Filters & Search
  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeFilter = pill.dataset.filter;
      renderPosts();
    });
  });

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    renderPosts();
  });
}

// Auth Handlers
async function handleRequestOtp(e) {
  e.preventDefault();
  const email = emailInput.value.trim();
  if (!email) return;

  console.info(`[Auth] Requesting OTP code for email: ${email}`);
  sendOtpBtn.disabled = true;
  sendOtpBtn.innerHTML = '<span>Sending...</span>';

  try {
    const res = await fetch(`${API_BASE}/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();

    if (res.ok) {
      console.info(`[Auth] OTP request successful for email: ${email}`);
      showToast('OTP sent to your email!', 'success');
      emailForm.classList.add('hidden');
      otpForm.classList.remove('hidden');

      if (data.devOtp) {
        console.info(`[Auth Dev Mode] Received OTP code: ${data.devOtp}`);
        devOtpNotice.textContent = `[Dev Mode] Your OTP code is: ${data.devOtp}`;
        devOtpNotice.classList.remove('hidden');
      }
    } else {
      console.warn(`[Auth] OTP request failed: ${data.error}`);
      showToast(data.error || 'Failed to send OTP', 'error');
    }
  } catch (err) {
    console.error('[Auth] Network error requesting OTP:', err);
    showToast('Network error. Check backend connection.', 'error');
  } finally {
    sendOtpBtn.disabled = false;
    sendOtpBtn.innerHTML = '<span>Send OTP Code</span>';
  }
}

async function handleVerifyOtp(e) {
  e.preventDefault();
  const email = emailInput.value.trim();
  const code = otpInput.value.trim();
  if (!email || !code) return;

  console.info(`[Auth] Verifying OTP code for email: ${email}`);
  verifyOtpBtn.disabled = true;
  verifyOtpBtn.innerHTML = '<span>Verifying...</span>';

  try {
    const res = await fetch(`${API_BASE}/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });
    const data = await res.json();

    if (res.ok && data.token) {
      token = data.token;
      userEmail = data.email;
      localStorage.setItem('duffle_token', token);
      localStorage.setItem('duffle_email', userEmail);

      console.info(`[Auth] User verified & logged in: ${userEmail}`);
      showToast('Authenticated successfully!', 'success');
      showDashboard();
    } else {
      console.warn(`[Auth] Verification failed for email: ${email}: ${data.error}`);
      showToast(data.error || 'Invalid OTP code', 'error');
    }
  } catch (err) {
    console.error('[Auth] Network error verifying OTP:', err);
    showToast('Network error verifying OTP.', 'error');
  } finally {
    verifyOtpBtn.disabled = false;
    verifyOtpBtn.innerHTML = '<span>Verify & Continue</span>';
  }
}

function resetAuthView() {
  emailForm.classList.remove('hidden');
  otpForm.classList.add('hidden');
  otpInput.value = '';
  devOtpNotice.classList.add('hidden');
}

function handleLogout() {
  console.info(`[Auth] Logging out user: ${userEmail}`);
  token = null;
  userEmail = null;
  localStorage.removeItem('duffle_token');
  localStorage.removeItem('duffle_email');
  posts = [];
  showAuth();
  showToast('Logged out', 'success');
}

// Show Views
function showAuth() {
  authSection.classList.remove('hidden');
  dashboardSection.classList.add('hidden');
  userPill.classList.add('hidden');
  resetAuthView();
}

function showDashboard() {
  authSection.classList.add('hidden');
  dashboardSection.classList.remove('hidden');
  userPill.classList.remove('hidden');
  userEmailLabel.textContent = userEmail || 'Authenticated User';
  fetchPosts();

  const pendingUrl = sessionStorage.getItem('duffle_pending_shared_url');
  if (pendingUrl) {
    sessionStorage.removeItem('duffle_pending_shared_url');
    urlInput.value = pendingUrl;
    showToast('Saving pending shared link...', 'info');
    savePostFromUrl(pendingUrl);
  }
}

// Fetch Posts (Online API / Offline Cache)
async function fetchPosts() {
  if (!navigator.onLine) {
    console.info('[Posts] Browser is offline. Loading cached posts from IndexedDB.');
    renderOfflinePosts();
    return;
  }

  try {
    console.info('[Posts] Fetching user posts from backend API...');
    const res = await fetch(`${API_BASE}/posts`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (res.ok) {
      posts = await res.json();
      console.info(`[Posts] Successfully retrieved ${posts.length} posts from server.`);
      renderPosts();
      // Cache top 50 recent posts into IndexedDB for offline access
      if (window.DuffleDB) {
        window.DuffleDB.savePostsToCache(posts);
      }
    } else if (res.status === 401) {
      console.warn('[Posts] 401 Unauthorized token. Logging out...');
      handleLogout();
    } else {
      console.warn(`[Posts] Unexpected API response code: ${res.status}`);
    }
  } catch (err) {
    console.warn('[Posts] API network error, falling back to local cache:', err);
    renderOfflinePosts();
  }
}

async function renderOfflinePosts() {
  if (window.DuffleDB) {
    posts = await window.DuffleDB.getCachedPosts();
    renderPosts();
  }
}

// Render Gallery Grid
function renderPosts() {
  let filtered = posts.filter(post => {
    const matchesFilter = activeFilter === 'ALL' || post.platform === activeFilter;
    const matchesSearch = !searchQuery || 
      post.title.toLowerCase().includes(searchQuery) ||
      (post.author && post.author.toLowerCase().includes(searchQuery)) ||
      (post.description && post.description.toLowerCase().includes(searchQuery));
    return matchesFilter && matchesSearch;
  });

  if (filtered.length === 0) {
    postsGrid.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  postsGrid.innerHTML = filtered.map(post => createPostCardHTML(post)).join('');

  // Attach delete button handlers
  document.querySelectorAll('.delete-post-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.id;
      deletePost(id);
    });
  });
}

function createPostCardHTML(post) {
  const dateStr = new Date(post.createdAt).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric'
  });

  let mediaHTML = '';
  if (post.platform === 'YOUTUBE' && post.contentHtml) {
    mediaHTML = post.contentHtml;
  } else if (post.thumbnailUrl) {
    mediaHTML = `<img src="${escapeHtml(post.thumbnailUrl)}" alt="${escapeHtml(post.title)}" loading="lazy" onerror="this.src='https://via.placeholder.com/400x200?text=No+Preview'">`;
  } else {
    mediaHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#6b7280;font-size:0.9rem;">No Image Preview</div>`;
  }

  return `
    <div class="post-card" id="post-card-${post.id}">
      <div class="card-media">
        <span class="platform-tag ${post.platform}">${post.platform}</span>
        ${mediaHTML}
      </div>
      <div class="card-body">
        <h4 class="card-title">${escapeHtml(post.title)}</h4>
        <div class="card-author">${escapeHtml(post.author || post.platform)}</div>
        <p class="card-desc">${escapeHtml(post.description || '')}</p>
        <div class="card-footer">
          <span class="card-date">${dateStr}</span>
          <div class="card-actions">
            <a href="${escapeHtml(post.url)}" target="_blank" rel="noopener" class="action-btn">
              <span>Open</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
            </a>
            <button class="action-btn delete delete-post-btn" data-id="${post.id}" title="Delete">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

// Live URL Input Preview
async function handleUrlInput() {
  const url = urlInput.value.trim();
  if (!url || !isValidUrl(url)) {
    previewCard.classList.add('hidden');
    currentPreview = null;
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/posts/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });

    if (res.ok) {
      currentPreview = await res.json();
      previewPlatformBadge.textContent = currentPreview.platform;
      previewPlatformBadge.className = `preview-badge platform-tag ${currentPreview.platform}`;
      previewImage.src = currentPreview.thumbnailUrl || 'https://via.placeholder.com/90x60?text=Preview';
      previewTitle.textContent = currentPreview.title;
      previewAuthor.textContent = currentPreview.author || currentPreview.platform;
      previewDescription.textContent = currentPreview.description || '';
      previewCard.classList.remove('hidden');
    }
  } catch (err) {
    console.warn('Metadata preview error:', err);
  }
}

// Core Save Post Logic
async function savePostFromUrl(url) {
  if (!url || !isValidUrl(url)) {
    showToast('Please enter a valid HTTP/HTTPS URL', 'error');
    return;
  }

  if (!token) {
    showToast('Please authenticate first', 'error');
    return;
  }

  savePostBtn.disabled = true;
  savePostBtn.innerHTML = '<span>Saving...</span>';

  try {
    const res = await fetch(`${API_BASE}/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ url })
    });

    if (res.ok) {
      const newPost = await res.json();
      showToast('Post clipped & saved!', 'success');
      urlInput.value = '';
      previewCard.classList.add('hidden');
      currentPreview = null;

      // Add to start of array and update cache
      posts.unshift(newPost);
      renderPosts();
      if (window.DuffleDB) {
        window.DuffleDB.saveSinglePostToCache(newPost);
      }
    } else {
      const errData = await res.json();
      showToast(errData.error || 'Failed to save post', 'error');
    }
  } catch (err) {
    showToast('Failed to connect to backend service', 'error');
  } finally {
    savePostBtn.disabled = false;
    savePostBtn.innerHTML = '<span>Save Post</span>';
  }
}

// Save Post Form Event Handler
async function handleSavePost(e) {
  if (e) e.preventDefault();
  const url = urlInput.value.trim();
  await savePostFromUrl(url);
}

// Auto-Save when a URL is pasted into the input box
function handleAutoSaveOnPaste(e) {
  const pastedText = (e.clipboardData || window.clipboardData)?.getData('text');
  if (pastedText) {
    const url = pastedText.trim();
    if (isValidUrl(url)) {
      urlInput.value = url;
      setTimeout(() => {
        savePostFromUrl(url);
      }, 50);
    }
  }
}

// Delete Post
async function deletePost(id) {
  if (!confirm('Are you sure you want to delete this saved post?')) return;

  try {
    const res = await fetch(`${API_BASE}/posts/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (res.ok) {
      posts = posts.filter(p => p.id != id);
      renderPosts();
      if (window.DuffleDB) {
        window.DuffleDB.deletePostFromCache(Number(id));
      }
      showToast('Post deleted', 'success');
    }
  } catch (err) {
    showToast('Failed to delete post', 'error');
  }
}

// Clipboard Paste Helper Button
async function handleClipboardPaste() {
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      const url = text.trim();
      urlInput.value = url;
      if (isValidUrl(url)) {
        showToast('Pasted URL from clipboard. Saving...', 'info');
        await savePostFromUrl(url);
      } else {
        handleUrlInput();
        showToast('Pasted content from clipboard', 'info');
      }
    }
  } catch (err) {
    showToast('Permission denied to read clipboard', 'error');
  }
}

// Web Share Target Handler
function handleShareTarget() {
  const params = new URLSearchParams(window.location.search);
  const sharedUrl = params.get('url') || params.get('text') || params.get('title');

  if (sharedUrl) {
    // Extract valid URL from shared text string
    const match = sharedUrl.match(/(https?:\/\/[^\s]+)/g);
    const validUrl = match ? match[0] : sharedUrl;

    if (isValidUrl(validUrl)) {
      if (token) {
        urlInput.value = validUrl;
        showToast('Shared link captured! Saving...', 'info');
        savePostFromUrl(validUrl);
      } else {
        sessionStorage.setItem('duffle_pending_shared_url', validUrl);
        showToast('Shared link received! Please log in to save.', 'info');
      }

      // Clean up URL search params without reloading
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }
}

// Toast Notifications
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4000);
}

// Utility Functions
function isValidUrl(string) {
  try {
    const u = new URL(string);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, (m) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
  });
}

function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}
