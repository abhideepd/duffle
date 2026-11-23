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
const userAvatar = document.getElementById('userAvatar');
const userNameLabel = document.getElementById('userNameLabel');
const userEmailLabel = document.getElementById('userEmailLabel');
const welcomeUsername = document.getElementById('welcomeUsername');
const logoutBtn = document.getElementById('logoutBtn');
const offlineBadge = document.getElementById('offlineBadge');

// Helper to extract username from email (everything before @)
function extractUsername(email) {
  if (!email) return 'user';
  const clean = email.trim();
  const atIdx = clean.indexOf('@');
  return atIdx > 0 ? clean.substring(0, atIdx) : clean;
}

const emailForm = document.getElementById('emailForm');
const emailInput = document.getElementById('emailInput');
const sendOtpBtn = document.getElementById('sendOtpBtn');

const otpForm = document.getElementById('otpForm');
const otpInput = document.getElementById('otpInput');
const verifyOtpBtn = document.getElementById('verifyOtpBtn');
const changeEmailBtn = document.getElementById('changeEmailBtn');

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
  console.info('[rel8 Web App] Initializing application...');
  setupEventListeners();
  checkOnlineStatus();
  registerServiceWorker();

  if (token) {
    console.info(`[rel8 Web App] Session restored for user: ${userEmail}`);
    showDashboard();
  } else {
    console.info('[rel8 Web App] No active session token found. Displaying Auth view.');
    showAuth();
  }

  // Check for Web Share Target query parameters (e.g. ?url=https://reddit.com/r/...)
  handleShareTarget();
});

// Service Worker & PWA Registration
let deferredInstallPrompt = null;

function isRunningInPWA() {
  return window.matchMedia('(display-mode: standalone)').matches ||
         window.matchMedia('(display-mode: fullscreen)').matches ||
         window.matchMedia('(display-mode: minimal-ui)').matches ||
         (window.navigator.standalone === true) ||
         (document.referrer && document.referrer.includes('android-app://'));
}

function detectUserPlatform() {
  const ua = navigator.userAgent || navigator.vendor || window.opera || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  if (isIOS) return 'ios';
  if (isAndroid) return 'android';
  return 'desktop';
}

function showPwaInstallModal(tab) {
  const modal = document.getElementById('pwaInstallModal');
  if (!modal) return;
  switchInstallTab(tab || detectUserPlatform());
  modal.classList.remove('hidden');
}

function closePwaInstallModal() {
  const modal = document.getElementById('pwaInstallModal');
  if (modal) modal.classList.add('hidden');
}

function switchInstallTab(tabKey) {
  document.querySelectorAll('.install-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabKey);
  });

  const iosContent = document.getElementById('tabContentIos');
  const androidContent = document.getElementById('tabContentAndroid');
  const desktopContent = document.getElementById('tabContentDesktop');

  if (iosContent) iosContent.classList.toggle('hidden', tabKey !== 'ios');
  if (androidContent) androidContent.classList.toggle('hidden', tabKey !== 'android');
  if (desktopContent) desktopContent.classList.toggle('hidden', tabKey !== 'desktop');
}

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
    console.log('[PWA] beforeinstallprompt event captured');
    const installBtn = document.getElementById('installPwaBtn');
    if (installBtn && !isRunningInPWA()) {
      installBtn.classList.remove('hidden');
    }
  });

  window.addEventListener('appinstalled', () => {
    console.log('[PWA] rel8 app was installed successfully');
    const installBtn = document.getElementById('installPwaBtn');
    if (installBtn) installBtn.classList.add('hidden');
    closePwaInstallModal();
    showToast('rel8 PWA installed successfully!', 'success');
  });

  // Ensure button visibility reflects current display mode
  const installBtn = document.getElementById('installPwaBtn');
  if (installBtn) {
    if (isRunningInPWA()) {
      installBtn.classList.add('hidden');
    } else {
      installBtn.classList.remove('hidden');
    }
  }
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
  // Header Actions
  const installExtBtn = document.getElementById('installExtBtn');
  if (installExtBtn) {
    installExtBtn.addEventListener('click', () => {
      showToast('Chrome Extension: Load unpacked from your /extension folder in chrome://extensions', 'info');
    });
  }

  // PWA Install Button Handler
  const installPwaBtn = document.getElementById('installPwaBtn');
  if (installPwaBtn) {
    installPwaBtn.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        try {
          deferredInstallPrompt.prompt();
          const { outcome } = await deferredInstallPrompt.userChoice;
          console.log(`[PWA] Install prompt outcome: ${outcome}`);
          if (outcome === 'accepted') {
            installPwaBtn.classList.add('hidden');
          }
        } catch (err) {
          console.warn('[PWA] Error launching prompt:', err);
          showPwaInstallModal();
        }
        deferredInstallPrompt = null;
      } else {
        // Fallback for iOS Safari, Mac Safari, or browsers without active prompt
        showPwaInstallModal();
      }
    });
  }

  // PWA Install Modal Controls
  const closeInstallModalBtn = document.getElementById('closeInstallModalBtn');
  const dismissInstallModalBtn = document.getElementById('dismissInstallModalBtn');
  const pwaInstallModal = document.getElementById('pwaInstallModal');

  if (closeInstallModalBtn) closeInstallModalBtn.addEventListener('click', closePwaInstallModal);
  if (dismissInstallModalBtn) dismissInstallModalBtn.addEventListener('click', closePwaInstallModal);

  if (pwaInstallModal) {
    pwaInstallModal.addEventListener('click', (e) => {
      if (e.target === pwaInstallModal) closePwaInstallModal();
    });
  }

  document.querySelectorAll('.install-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchInstallTab(btn.dataset.tab));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePwaInstallModal();
  });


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

  // Quick Share Target Overlay Controls
  const shareDoneBtn = document.getElementById('shareDoneBtn');
  if (shareDoneBtn) {
    shareDoneBtn.addEventListener('click', () => {
      closeShareWindow();
      setTimeout(() => {
        const shareOverlay = document.getElementById('shareTargetOverlay');
        if (shareOverlay) shareOverlay.classList.add('hidden');
        window.history.replaceState({}, document.title, window.location.pathname);
      }, 300);
    });
  }

  const shareDismissBtn = document.getElementById('shareDismissBtn');
  if (shareDismissBtn) {
    shareDismissBtn.addEventListener('click', () => {
      closeShareWindow();
      setTimeout(() => {
        const shareOverlay = document.getElementById('shareTargetOverlay');
        if (shareOverlay) shareOverlay.classList.add('hidden');
        window.history.replaceState({}, document.title, window.location.pathname);
      }, 300);
    });
  }

  const shareRetryBtn = document.getElementById('shareRetryBtn');
  if (shareRetryBtn) {
    shareRetryBtn.addEventListener('click', () => {
      handleShareTarget();
    });
  }

  const shareOpenAppBtn = document.getElementById('shareOpenAppBtn');
  if (shareOpenAppBtn) {
    shareOpenAppBtn.addEventListener('click', () => {
      const shareOverlay = document.getElementById('shareTargetOverlay');
      if (shareOverlay) shareOverlay.classList.add('hidden');
      window.history.replaceState({}, document.title, window.location.pathname);
      if (token) fetchPosts();
    });
  }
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

  const username = extractUsername(userEmail);
  const initial = username ? username.charAt(0).toUpperCase() : 'U';

  if (userNameLabel) userNameLabel.textContent = `@${username}`;
  if (userEmailLabel) {
    userEmailLabel.textContent = userEmail || '';
    if (isRunningInPWA()) {
      userEmailLabel.style.display = 'none';
    }
  }
  if (userAvatar) userAvatar.textContent = initial;
  if (welcomeUsername) welcomeUsername.textContent = `@${username}`;
  if (userPill) userPill.title = userEmail ? `Logged in as ${userEmail}` : 'Account profile';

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

// Web Share Target Handler (Quick-Save Background Mode)
let pendingShareUrl = null;

async function handleShareTarget() {
  const params = new URLSearchParams(window.location.search);
  const sharedUrl = params.get('url') || params.get('text') || params.get('title');

  if (!sharedUrl) return;

  const match = sharedUrl.match(/(https?:\/\/[^\s]+)/g);
  const validUrl = match ? match[0] : sharedUrl;

  if (!isValidUrl(validUrl)) return;
  pendingShareUrl = validUrl;

  const shareOverlay = document.getElementById('shareTargetOverlay');
  const shareSavingState = document.getElementById('shareSavingState');
  const shareSuccessState = document.getElementById('shareSuccessState');
  const shareErrorState = document.getElementById('shareErrorState');
  const shareTargetUrl = document.getElementById('shareTargetUrl');
  const shareSavedTitle = document.getElementById('shareSavedTitle');
  const shareErrorMsg = document.getElementById('shareErrorMsg');
  const shareErrorTitle = document.getElementById('shareErrorTitle');

  // Activate Quick-Share Overlay immediately (keeps the full dashboard hidden)
  if (shareOverlay) {
    shareOverlay.classList.remove('hidden');
    if (shareSavingState) shareSavingState.classList.remove('hidden');
    if (shareSuccessState) shareSuccessState.classList.add('hidden');
    if (shareErrorState) shareErrorState.classList.add('hidden');
    if (shareTargetUrl) shareTargetUrl.textContent = validUrl;
  }

  // If unauthenticated
  if (!token) {
    sessionStorage.setItem('duffle_pending_shared_url', validUrl);
    if (shareSavingState) shareSavingState.classList.add('hidden');
    if (shareErrorState) {
      shareErrorState.classList.remove('hidden');
      if (shareErrorTitle) shareErrorTitle.textContent = 'Login Required';
      if (shareErrorMsg) shareErrorMsg.textContent = 'Please log in to rel8 to save shared posts.';
    }
    return;
  }

  try {
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ url: validUrl })
    });

    if (res.ok) {
      const saved = await res.json();
      console.info('[Duffle Share] Successfully saved:', saved.title);

      if (window.duffleDB) {
        await window.duffleDB.savePost(saved);
      }

      if (shareSavingState) shareSavingState.classList.add('hidden');
      if (shareSuccessState) {
        shareSuccessState.classList.remove('hidden');
        if (shareSavedTitle) shareSavedTitle.textContent = saved.title;
      }

      // Auto-disappear / return to Facebook/Reddit after 900ms
      setTimeout(() => {
        closeShareWindow();
      }, 900);

    } else {
      let errText = 'Failed to save post.';
      try {
        const errJson = await res.json();
        errText = errJson.error || errJson.message || errText;
      } catch (_) {}

      if (shareSavingState) shareSavingState.classList.add('hidden');
      if (shareErrorState) {
        shareErrorState.classList.remove('hidden');
        if (shareErrorTitle) shareErrorTitle.textContent = 'Save Failed';
        if (shareErrorMsg) shareErrorMsg.textContent = errText;
      }
    }
  } catch (err) {
    console.error('[rel8 Share] Network error:', err);
    if (shareSavingState) shareSavingState.classList.add('hidden');
    if (shareErrorState) {
      shareErrorState.classList.remove('hidden');
      if (shareErrorTitle) shareErrorTitle.textContent = 'Network Error';
      if (shareErrorMsg) shareErrorMsg.textContent = 'Could not connect to rel8 server.';
    }
  }
}

function closeShareWindow() {
  // 1. Attempt window.close() (works for Android intent/WebAPK windows)
  window.close();

  // 2. Attempt history.back() (returns to calling app)
  history.back();

  // 3. Fallback: clean URL query params if browser requires manual tap
  setTimeout(() => {
    window.history.replaceState({}, document.title, window.location.pathname);
  }, 400);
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
