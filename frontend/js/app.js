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

// Social & Feed View State
let currentView = 'clips'; // 'clips' | 'discover'
let feedPosts = [];
let feedPage = 0;
let feedHasMore = true;
let feedLoading = false;
let feedObserver = null;
let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;
let touchSwiped = false;
let viewScrollPositions = { clips: 0, discover: 0 };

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

// Navigation Tabs & Viewport
const viewsViewport = document.getElementById('viewsViewport');
const viewsTrack = document.getElementById('viewsTrack');
const viewClipsTab = document.getElementById('viewClipsTab');
const viewDiscoverTab = document.getElementById('viewDiscoverTab');
const viewSwitchIndicator = document.getElementById('viewSwitchIndicator');
const myClipsBadge = document.getElementById('myClipsBadge');
const swipeHintPill = document.getElementById('swipeHintPill');

// Discover Feed Elements
const discoverFeedGrid = document.getElementById('discoverFeedGrid');
const feedLoadingSpinner = document.getElementById('feedLoadingSpinner');
const feedEndMarker = document.getElementById('feedEndMarker');
const feedSentinel = document.getElementById('feedSentinel');

// User Profile Modal Elements
const userProfileModal = document.getElementById('userProfileModal');
const closeProfileModalBtn = document.getElementById('closeProfileModalBtn');
const profileModalAvatar = document.getElementById('profileModalAvatar');
const profileModalUsername = document.getElementById('profileModalUsername');
const profileModalJoined = document.getElementById('profileModalJoined');
const profileModalTotal = document.getElementById('profileModalTotal');
const profilePostsGrid = document.getElementById('profilePostsGrid');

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
const previewSocialAlert = document.getElementById('previewSocialAlert');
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
  // Install Button Handler -> Open Multi-Platform Download Hub
  const installPwaBtn = document.getElementById('installPwaBtn');
  if (installPwaBtn) {
    installPwaBtn.addEventListener('click', () => {
      window.location.href = 'install.html';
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
    if (e.key === 'Escape') {
      closePwaInstallModal();
      closeUserProfileModal();
    }
  });

  // Navigation View Tabs
  if (viewClipsTab) {
    viewClipsTab.addEventListener('click', () => switchView('clips'));
  }
  if (viewDiscoverTab) {
    viewDiscoverTab.addEventListener('click', () => switchView('discover'));
  }

  // Interactive Swipe Hint Pill
  if (swipeHintPill) {
    swipeHintPill.addEventListener('click', () => {
      switchView(currentView === 'clips' ? 'discover' : 'clips');
    });
  }

  // Check if any modal is currently visible so swipes don't interfere
  function isAnyModalOpen() {
    return !!(
      document.querySelector('.modal.active, .modal-backdrop.active, #userProfileModal.active, #savedUsersModal.active') ||
      (authSection && !authSection.classList.contains('hidden'))
    );
  }

  // Touch Gesture Handling: Ultra-responsive, effortless swipe between My Clips and Discover
  const touchContainer = dashboardSection || viewsViewport;
  if (touchContainer) {
    touchContainer.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1 && !isAnyModalOpen()) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchStartTime = Date.now();
        touchSwiped = false;
      }
    }, { passive: true });

    touchContainer.addEventListener('touchmove', (e) => {
      if (touchSwiped || e.touches.length !== 1 || isAnyModalOpen()) return;

      const currentX = e.touches[0].clientX;
      const currentY = e.touches[0].clientY;
      const deltaX = currentX - touchStartX;
      const deltaY = currentY - touchStartY;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);

      // Ergonomic real-time detection during swipe movement:
      // When swiping back to My Clips (deltaX > 0, from Discover):
      // Natural thumb extension produces a downward/diagonal arc with significant deltaY.
      // We use an ultra-forgiving threshold (absX >= 30px, absX > absY * 0.62) so it fires effortlessly!
      // When swiping to Discover (deltaX < 0, from Clips):
      // Natural thumb contraction (absX >= 32px, absX > absY * 0.70).
      if (currentView === 'discover' && deltaX > 0 && absX >= 30 && absX > absY * 0.62) {
        touchSwiped = true;
        switchView('clips');
      } else if (currentView === 'clips' && deltaX < 0 && absX >= 32 && absX > absY * 0.70) {
        touchSwiped = true;
        switchView('discover');
      }
    }, { passive: true });

    touchContainer.addEventListener('touchend', (e) => {
      if (touchSwiped || isAnyModalOpen() || e.changedTouches.length !== 1) return;

      const touchEndX = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;
      const deltaX = touchEndX - touchStartX;
      const deltaY = touchEndY - touchStartY;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);
      const elapsedMs = Math.max(1, Date.now() - touchStartTime);
      const velocityX = absX / elapsedMs;

      // Fast flick detection: swift thumb flick of 20px+ in <250ms
      const isFlick = velocityX > 0.18 && absX >= 20;

      if (currentView === 'discover' && deltaX > 0) {
        // Going back to My Clips: extremely forgiving threshold and angle
        if ((isFlick && absX > absY * 0.52) || (absX >= 25 && absX > absY * 0.62)) {
          touchSwiped = true;
          switchView('clips');
        }
      } else if (currentView === 'clips' && deltaX < 0) {
        // Going to Discover Feed:
        if ((isFlick && absX > absY * 0.58) || (absX >= 28 && absX > absY * 0.70)) {
          touchSwiped = true;
          switchView('discover');
        }
      }
    }, { passive: true });

    touchContainer.addEventListener('touchcancel', () => {
      touchSwiped = false;
    }, { passive: true });
  }

  // User Profile Modal Controls
  if (closeProfileModalBtn) {
    closeProfileModalBtn.addEventListener('click', closeUserProfileModal);
  }
  if (userProfileModal) {
    userProfileModal.addEventListener('click', (e) => {
      if (e.target === userProfileModal) closeUserProfileModal();
    });
  }

  // Saved By Users Modal Controls
  const closeSavedModalBtn = document.getElementById('closeSavedUsersModalBtn');
  const savedUsersModal = document.getElementById('savedUsersModal');
  if (closeSavedModalBtn) {
    closeSavedModalBtn.addEventListener('click', closeSavedUsersModal);
  }
  if (savedUsersModal) {
    savedUsersModal.addEventListener('click', (e) => {
      if (e.target === savedUsersModal) closeSavedUsersModal();
    });
  }

  // Setup Endless Scroll Observer for Discover Feed
  setupFeedObserver();

  // Auth Form Handlers
  emailForm.addEventListener('submit', handleRequestOtp);
  otpForm.addEventListener('submit', handleVerifyOtp);
  changeEmailBtn.addEventListener('click', resetAuthView);
  logoutBtn.addEventListener('click', handleLogout);

  // Clip Form Handlers
  clipForm.addEventListener('submit', handleSavePost);
  pasteBtn.addEventListener('click', handleClipboardPaste);
  urlInput.addEventListener('paste', handleAutoSaveOnPaste);
  urlInput.addEventListener('input', debounce(handleUrlInput, 400));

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

// Switch between My Clips and Discover Feed
function switchView(viewName) {
  if (viewName === currentView) return;

  // Track scroll position of the view being left
  if (currentView === 'clips') {
    viewScrollPositions.clips = window.scrollY;
  } else if (currentView === 'discover') {
    viewScrollPositions.discover = window.scrollY;
  }

  currentView = viewName;

  const panelMyClips = document.getElementById('panelMyClips');
  const panelDiscover = document.getElementById('panelDiscover');
  const isMobile = window.innerWidth <= 768;

  if (viewName === 'discover') {
    if (viewClipsTab) viewClipsTab.classList.remove('active');
    if (viewDiscoverTab) viewDiscoverTab.classList.add('active');
    if (viewSwitchIndicator) viewSwitchIndicator.style.transform = 'translateX(100%)';

    if (panelMyClips) panelMyClips.classList.remove('active');
    if (panelDiscover) panelDiscover.classList.add('active');

    if (isMobile && viewsTrack) {
      viewsTrack.style.transform = 'translateX(-50%)';
    } else if (viewsTrack) {
      viewsTrack.style.transform = 'none';
    }

    if (swipeHintPill) swipeHintPill.innerHTML = '<span>← Slide right to My Clips</span>';
    if (feedPosts.length === 0) {
      loadDiscoverFeed(true);
    }
  } else {
    if (viewClipsTab) viewClipsTab.classList.add('active');
    if (viewDiscoverTab) viewDiscoverTab.classList.remove('active');
    if (viewSwitchIndicator) viewSwitchIndicator.style.transform = 'translateX(0)';

    if (panelMyClips) panelMyClips.classList.add('active');
    if (panelDiscover) panelDiscover.classList.remove('active');

    if (isMobile && viewsTrack) {
      viewsTrack.style.transform = 'translateX(0%)';
    } else if (viewsTrack) {
      viewsTrack.style.transform = 'none';
    }

    if (swipeHintPill) swipeHintPill.innerHTML = '<span>Slide left to Discover <strong>→</strong></span>';
  }

  // Mobile scroll adjustment: if returning to My Clips from a scrolled Discover feed,
  // ensure the user is not stranded looking at empty space below My Clips content
  if (isMobile && viewName === 'clips') {
    const clipsHeight = panelMyClips ? (panelMyClips.offsetTop + panelMyClips.offsetHeight) : 600;
    if (window.scrollY > clipsHeight - 80) {
      const targetScroll = Math.min(viewScrollPositions.clips, Math.max(0, clipsHeight - window.innerHeight));
      window.scrollTo({ top: targetScroll, behavior: 'smooth' });
    }
  }
}

// Window resize listener to sync layout across breakpoints
window.addEventListener('resize', () => {
  const isMobile = window.innerWidth <= 768;
  if (viewsTrack) {
    if (isMobile) {
      viewsTrack.style.transform = currentView === 'discover' ? 'translateX(-50%)' : 'translateX(0%)';
    } else {
      viewsTrack.style.transform = 'none';
    }
  }
});

// Endless Scroll Intersection Observer for Feed
function setupFeedObserver() {
  if (!window.IntersectionObserver || !feedSentinel) return;

  if (feedObserver) feedObserver.disconnect();

  feedObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && currentView === 'discover' && feedHasMore && !feedLoading) {
        loadDiscoverFeed(false);
      }
    });
  }, { rootMargin: '300px' });

  feedObserver.observe(feedSentinel);
}

// Fetch Paginated Discover Feed
async function loadDiscoverFeed(isReset = false) {
  if (feedLoading || (!isReset && !feedHasMore)) return;
  feedLoading = true;

  if (isReset) {
    feedPage = 0;
    feedHasMore = true;
    feedPosts = [];
    if (discoverFeedGrid) discoverFeedGrid.innerHTML = '';
    if (feedEndMarker) feedEndMarker.classList.add('hidden');
  }

  if (feedLoadingSpinner) feedLoadingSpinner.classList.remove('hidden');

  try {
    const res = await fetch(`${API_BASE}/posts/feed?page=${feedPage}&size=10`, {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });

    if (res.ok) {
      const data = await res.json();
      const newItems = Array.isArray(data) ? data : (data.content || []);
      feedPosts = feedPosts.concat(newItems);
      feedHasMore = Array.isArray(data) ? (newItems.length >= 10) : (!data.last && newItems.length > 0);
      feedPage++;

      renderDiscoverFeed(newItems, isReset);

      if (!feedHasMore && feedEndMarker) {
        feedEndMarker.classList.remove('hidden');
      }
    } else {
      console.warn('[Discover Feed] API returned error:', res.status);
    }
  } catch (err) {
    console.error('[Discover Feed] Network error loading feed:', err);
  } finally {
    feedLoading = false;
    if (feedLoadingSpinner) feedLoadingSpinner.classList.add('hidden');
  }
}

// Render Discover Feed Cards (Excludes current user's links)
function renderDiscoverFeed(newItems, isReset) {
  if (!discoverFeedGrid) return;

  const currentUsername = extractUsername(userEmail);

  // Filter out any link saved by the current user or already in the user's saved clips
  const communityItems = (newItems || []).filter(post => {
    const isMine = post.savedByCurrentUser || 
                   (post.savedByUsername && post.savedByUsername.toLowerCase() === currentUsername.toLowerCase()) ||
                   posts.some(p => p.url === post.url);
    return !isMine;
  });

  if (isReset && communityItems.length === 0) {
    discoverFeedGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🌐</div>
        <h4>No New Community Recommendations Yet</h4>
        <p>Links saved by other community members will appear here for you to discover.</p>
      </div>
    `;
    return;
  }

  const html = communityItems.map(post => createFeedCardHTML(post)).join('');
  if (isReset) {
    discoverFeedGrid.innerHTML = html;
  } else {
    discoverFeedGrid.insertAdjacentHTML('beforeend', html);
  }

  attachFeedActionHandlers();
}

// Create HTML for a Community Feed Post (Facebook-style card)
function createFeedCardHTML(post) {
  const username = post.savedByUsername || 'user';
  const initial = username.charAt(0).toUpperCase();
  const dateStr = formatRelativeTime(post.createdAt);

  let mediaHTML = '';
  if (post.platform === 'YOUTUBE' && post.contentHtml) {
    mediaHTML = `<div class="feed-media">${post.contentHtml}</div>`;
  } else if (post.thumbnailUrl) {
    mediaHTML = `
      <div class="feed-media">
        <img src="${escapeHtml(post.thumbnailUrl)}" alt="${escapeHtml(post.title)}" loading="lazy" onerror="this.src='https://via.placeholder.com/600x320?text=No+Preview'">
      </div>
    `;
  }

  const trendingBadge = (post.trending || post.savedCount > 1)
    ? `<span class="trending-badge">🔥 Popular (${post.savedCount} saves)</span>`
    : '';

  // Social proof text
  let socialText = `Saved by <a href="profile.html?u=${encodeURIComponent(username)}" target="_blank" rel="noopener" class="feed-social-author-link" onclick="event.stopPropagation()">@${escapeHtml(username)}</a>`;
  if (post.savedCount > 1) {
    const extra = post.savedCount - 1;
    socialText = `Saved by <a href="profile.html?u=${encodeURIComponent(username)}" target="_blank" rel="noopener" class="feed-social-author-link" onclick="event.stopPropagation()">@${escapeHtml(username)}</a> and <button type="button" class="feed-social-extra-btn" onclick="openSavedUsersModal('${escapeHtml(post.url)}', event)">${extra} other ${extra === 1 ? 'user' : 'users'}</button>`;
  }

  const isAlreadySaved = post.savedByCurrentUser || posts.some(p => p.url === post.url);

  return `
    <article class="feed-card" id="feed-card-${post.id}">
      <header class="feed-card-header feed-header">
        <div class="feed-user-meta feed-creator-info">
          <a href="profile.html?u=${encodeURIComponent(username)}" target="_blank" rel="noopener" class="feed-creator-link" title="View @${escapeHtml(username)}'s profile">
            <div class="feed-avatar">${initial}</div>
            <div class="feed-user-info">
              <span class="feed-username">@${escapeHtml(username)}</span>
              <span class="feed-time-text feed-timestamp">${dateStr}</span>
            </div>
          </a>
        </div>
        <div class="feed-header-badges feed-badges">
          <span class="platform-tag ${post.platform}">${post.platform}</span>
          ${trendingBadge}
        </div>
      </header>

      <div class="feed-card-body feed-body">
        <h4 class="feed-card-title feed-title">
          <a href="${escapeHtml(post.url)}" target="_blank" rel="noopener">${escapeHtml(post.title)}</a>
        </h4>
        ${post.author ? `<div class="feed-card-author feed-author-tag">via ${escapeHtml(post.author)}</div>` : ''}
        ${post.description ? `<p class="feed-card-desc feed-desc">${escapeHtml(post.description)}</p>` : ''}
        ${mediaHTML}
      </div>

      <div class="feed-social-bar clickable" onclick="openSavedUsersModal('${escapeHtml(post.url)}', event)" title="Click to view all who saved this">
        <span class="feed-social-icon">👥</span>
        <span class="feed-social-users">${socialText}</span>
      </div>

      <footer class="feed-action-bar">
        <a href="${escapeHtml(post.url)}" target="_blank" rel="noopener" class="feed-action-btn">
          <span>Open Link</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
            <polyline points="15 3 21 3 21 9"></polyline>
            <line x1="10" y1="14" x2="21" y2="3"></line>
          </svg>
        </a>

        <button type="button" 
                class="feed-action-btn feed-save-btn ${isAlreadySaved ? 'saved' : ''}" 
                data-url="${escapeHtml(post.url)}"
                ${isAlreadySaved ? 'disabled' : ''}>
          ${isAlreadySaved ? '<span>✓ Saved</span>' : '<span>+ Save to My Clips</span>'}
        </button>

        <button type="button" class="feed-action-btn feed-share-btn" data-url="${escapeHtml(post.url)}" data-title="${escapeHtml(post.title)}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="18" cy="5" r="3"></circle>
            <circle cx="6" cy="12" r="3"></circle>
            <circle cx="18" cy="19" r="3"></circle>
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
          </svg>
          <span>Share</span>
        </button>
      </footer>
    </article>
  `;
}

// Attach Event Handlers to Feed Action Buttons
function attachFeedActionHandlers() {
  document.querySelectorAll('.feed-save-btn:not([disabled])').forEach(btn => {
    btn.onclick = async (e) => {
      const url = e.currentTarget.dataset.url;
      if (!url) return;
      btn.disabled = true;
      btn.innerHTML = '<span>Saving...</span>';
      await savePostFromUrl(url);
      btn.classList.add('saved');
      btn.innerHTML = '<span>✓ Saved</span>';
    };
  });

  document.querySelectorAll('.feed-share-btn').forEach(btn => {
    btn.onclick = (e) => {
      const url = e.currentTarget.dataset.url;
      const title = e.currentTarget.dataset.title;
      if (navigator.share) {
        navigator.share({ title, url }).catch(() => {});
      } else {
        navigator.clipboard.writeText(url).then(() => {
          showToast('Link copied to clipboard!', 'success');
        });
      }
    };
  });
}

// Open Dedicated User Public Profile Page (Facebook-style view in a new page)
function openUserProfile(username) {
  if (!username) return;
  const cleanUsername = username.replace(/^@/, '').trim();
  window.open(`profile.html?u=${encodeURIComponent(cleanUsername)}`, '_blank');
}

function closeUserProfileModal() {
  if (userProfileModal) userProfileModal.classList.add('hidden');
}

// Open "People Who Saved This Link" Modal
async function openSavedUsersModal(targetUrl, e) {
  if (e && e.stopPropagation) e.stopPropagation();
  if (!targetUrl) return;

  const modal = document.getElementById('savedUsersModal');
  const subtitle = document.getElementById('savedUsersModalSubtitle');
  const tag = document.getElementById('savedUsersPlatformTag');
  const title = document.getElementById('savedUsersLinkTitle');
  const extLink = document.getElementById('savedUsersExternalLink');
  const listContainer = document.getElementById('savedUsersList');

  if (!modal || !listContainer) return;

  const cleanTarget = targetUrl.replace(/&amp;/g, '&');

  // Find post in memory if available
  const match = posts.find(p => p.url === targetUrl || p.url === cleanTarget) ||
                discoverPosts.find(p => p.url === targetUrl || p.url === cleanTarget) ||
                (currentPreview && (currentPreview.url === targetUrl || currentPreview.url === cleanTarget) ? currentPreview : null);

  const postTitle = (match && match.title) ? match.title : cleanTarget;
  const platform = (match && match.platform) ? match.platform : 'LINK';

  if (tag) {
    tag.textContent = platform;
    tag.className = `platform-tag ${platform}`;
  }
  if (title) title.textContent = postTitle;
  if (extLink) extLink.href = cleanTarget;

  // Initial immediate render with local data if available
  const initialUsers = (match && match.savedByUsers && match.savedByUsers.length > 0)
    ? match.savedByUsers
    : [];

  const initialCount = (match && match.savedCount) ? match.savedCount : (initialUsers.length || 1);
  if (subtitle) {
    subtitle.textContent = `Saved by ${initialCount} ${initialCount === 1 ? 'community member' : 'community members'}`;
  }

  const currentUsername = userEmail ? extractUsername(userEmail) : '';

  if (initialUsers.length > 0) {
    listContainer.innerHTML = initialUsers.map(uname => renderSavedUserSkeletonRow(uname, currentUsername)).join('');
  } else {
    listContainer.innerHTML = `
      <div style="padding: 28px; text-align: center; color: var(--text-muted); font-size: 0.9rem;">
        <div class="feed-spinner-ring" style="margin: 0 auto 12px;"></div>
        <span>Loading community members...</span>
      </div>
    `;
  }

  modal.classList.remove('hidden');

  // Fetch enriched details from backend
  try {
    const res = await fetch(`${API_BASE}/posts/savers?url=${encodeURIComponent(cleanTarget)}`, {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });

    if (res.ok) {
      const savers = await res.json();
      if (Array.isArray(savers) && savers.length > 0) {
        if (subtitle) {
          subtitle.textContent = `Saved by ${savers.length} ${savers.length === 1 ? 'community member' : 'community members'}`;
        }
        listContainer.innerHTML = savers.map(saver => renderSavedUserDetailRow(saver, currentUsername)).join('');
      } else if (initialUsers.length === 0) {
        listContainer.innerHTML = `<div style="padding: 24px; text-align: center; color: var(--text-muted);">No savers found for this link.</div>`;
      }
    }
  } catch (err) {
    console.warn('[rel8] Could not fetch enriched savers details:', err);
  }
}

function renderSavedUserSkeletonRow(username, currentUsername) {
  const isMe = currentUsername && username.toLowerCase() === currentUsername.toLowerCase();
  const initial = username.charAt(0).toUpperCase();

  return `
    <div class="saved-user-row">
      <div class="saved-user-info-side">
        <div class="saved-user-avatar">${initial}</div>
        <div class="saved-user-text">
          <div class="saved-user-name-row">
            <a href="profile.html?u=${encodeURIComponent(username)}" target="_blank" rel="noopener" class="saved-user-name">@${escapeHtml(username)}</a>
            ${isMe ? '<span class="saved-user-you-tag">You</span>' : ''}
          </div>
          <span class="saved-user-subtext">Community Member</span>
        </div>
      </div>
      <a href="profile.html?u=${encodeURIComponent(username)}" target="_blank" rel="noopener" class="saved-user-action-btn">
        <span>View Profile</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
          <polyline points="15 3 21 3 21 9"></polyline>
          <line x1="10" y1="14" x2="21" y2="3"></line>
        </svg>
      </a>
    </div>
  `;
}

function renderSavedUserDetailRow(saver, currentUsername) {
  const username = saver.username || 'user';
  const isMe = saver.isCurrentUser || (currentUsername && username.toLowerCase() === currentUsername.toLowerCase());
  const initial = username.charAt(0).toUpperCase();
  const joinedDate = saver.memberSince ? new Date(saver.memberSince).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '';
  const totalClips = saver.totalSaved !== undefined ? `${saver.totalSaved} ${saver.totalSaved === 1 ? 'clip' : 'clips'}` : '';

  let subtext = 'Community Member';
  if (joinedDate && totalClips) {
    subtext = `Joined ${joinedDate} • ${totalClips}`;
  } else if (joinedDate) {
    subtext = `Member since ${joinedDate}`;
  }

  return `
    <div class="saved-user-row">
      <div class="saved-user-info-side">
        <div class="saved-user-avatar">${initial}</div>
        <div class="saved-user-text">
          <div class="saved-user-name-row">
            <a href="profile.html?u=${encodeURIComponent(username)}" target="_blank" rel="noopener" class="saved-user-name">@${escapeHtml(username)}</a>
            ${isMe ? '<span class="saved-user-you-tag">You</span>' : ''}
          </div>
          <span class="saved-user-subtext">${escapeHtml(subtext)}</span>
        </div>
      </div>
      <a href="profile.html?u=${encodeURIComponent(username)}" target="_blank" rel="noopener" class="saved-user-action-btn">
        <span>View Profile</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
          <polyline points="15 3 21 3 21 9"></polyline>
          <line x1="10" y1="14" x2="21" y2="3"></line>
        </svg>
      </a>
    </div>
  `;
}

function closeSavedUsersModal() {
  const modal = document.getElementById('savedUsersModal');
  if (modal) modal.classList.add('hidden');
}

// Relative Time Formatting Utility
function formatRelativeTime(dateInput) {
  if (!dateInput) return 'Recently';
  const date = new Date(dateInput);
  const now = new Date();
  const diffSec = Math.floor((now - date) / 1000);

  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// Highlight Existing Post on Duplicate Attempt
function highlightExistingPost(existingPostId) {
  if (!existingPostId) return;

  // Make sure we are in My Clips view
  switchView('clips');

  // Reset filters & search so the card is guaranteed to be rendered in the DOM
  if (activeFilter !== 'ALL' || searchQuery !== '') {
    activeFilter = 'ALL';
    searchQuery = '';
    filterPills.forEach(p => p.classList.toggle('active', p.dataset.filter === 'ALL'));
    if (searchInput) searchInput.value = '';
    renderPosts();
  }

  setTimeout(() => {
    const card = document.getElementById(`post-card-${existingPostId}`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.remove('highlight-glow');
      void card.offsetWidth; // Force CSS reflow to re-trigger animation
      card.classList.add('highlight-glow');

      setTimeout(() => {
        card.classList.remove('highlight-glow');
      }, 3000);
    }
  }, 120);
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
  if (myClipsBadge) {
    myClipsBadge.textContent = posts.length;
  }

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

  // Social badge if other users have saved it
  let socialBadgeHTML = '';
  if (post.savedCount && post.savedCount > 1 && post.savedByUsers && post.savedByUsers.length > 1) {
    const currentUsername = extractUsername(userEmail);
    const others = post.savedByUsers.filter(u => u !== currentUsername);
    if (others.length > 0) {
      const firstUser = others[0];
      const remainingOthers = others.length - 1;
      socialBadgeHTML = `
        <div class="card-social-badge clickable" onclick="openSavedUsersModal('${escapeHtml(post.url)}', event)" title="Click to view all ${post.savedCount} users who saved this">
          <span>👥 Saved by ${post.savedCount} users (incl. <a href="profile.html?u=${encodeURIComponent(firstUser)}" target="_blank" rel="noopener" class="feed-social-author-link" onclick="event.stopPropagation()">@${escapeHtml(firstUser)}</a>${remainingOthers > 0 ? ` <span class="social-extra-pill">+${remainingOthers} more</span>` : ''})</span>
        </div>
      `;
    }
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
        ${socialBadgeHTML}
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

// Live URL Input Preview with Social Awareness
async function handleUrlInput() {
  const url = extractUrlFromText(urlInput.value);
  if (!url || !isValidUrl(url)) {
    if (previewCard) previewCard.classList.add('hidden');
    if (previewSocialAlert) previewSocialAlert.classList.add('hidden');
    currentPreview = null;
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/posts/parse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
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

      // Live Social Proof Alert
      if (previewSocialAlert) {
        if (currentPreview.alreadySavedByYou) {
          previewSocialAlert.className = 'preview-social-alert already-saved';
          previewSocialAlert.innerHTML = '⚠️ <strong>Already saved by you</strong> (Cannot save twice)';
          previewSocialAlert.classList.remove('hidden');
        } else if (currentPreview.savedCount > 0 && currentPreview.savedByUsers && currentPreview.savedByUsers.length > 0) {
          const names = currentPreview.savedByUsers.slice(0, 2).map(u => `@${escapeHtml(u)}`).join(', ');
          const extra = currentPreview.savedCount - currentPreview.savedByUsers.slice(0, 2).length;
          const extraText = extra > 0 ? ` +${extra} more` : '';
          previewSocialAlert.className = 'preview-social-alert community-saved';
          previewSocialAlert.innerHTML = `
            <span>👥 Also saved by <strong>${names}</strong>${extraText}</span>
            <button type="button" class="preview-social-view-btn" onclick="openSavedUsersModal('${escapeHtml(url)}', event)">View List (${currentPreview.savedCount})</button>
          `;
          previewSocialAlert.classList.remove('hidden');
        } else {
          previewSocialAlert.classList.add('hidden');
        }
      }

      previewCard.classList.remove('hidden');
    }
  } catch (err) {
    console.warn('Metadata preview error:', err);
  }
}

// Core Save Post Logic (Duplicate prevention & highlight)
async function savePostFromUrl(rawUrl) {
  const url = extractUrlFromText(rawUrl);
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
    const payloadUrl = (rawUrl && rawUrl.includes('http')) ? rawUrl : url;
    const res = await fetch(`${API_BASE}/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ url: payloadUrl })
    });

    if (res.ok) {
      const newPost = await res.json();
      showToast('Post clipped & saved!', 'success');
      urlInput.value = '';
      if (previewCard) previewCard.classList.add('hidden');
      if (previewSocialAlert) previewSocialAlert.classList.add('hidden');
      currentPreview = null;

      // Add to start of array and update cache
      posts.unshift(newPost);
      renderPosts();
      if (window.DuffleDB) {
        window.DuffleDB.saveSinglePostToCache(newPost);
      }
    } else if (res.status === 409) {
      // Duplicate post blocked!
      const errData = await res.json();
      console.warn('[Posts] Duplicate link blocked:', errData);
      showToast(errData.error || 'You already saved this link! Showing existing clip.', 'error');
      urlInput.value = '';
      if (previewCard) previewCard.classList.add('hidden');
      if (previewSocialAlert) previewSocialAlert.classList.add('hidden');
      currentPreview = null;

      if (errData.existingPostId) {
        highlightExistingPost(errData.existingPostId);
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
    const url = extractUrlFromText(pastedText);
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
      const url = extractUrlFromText(text);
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
  const rawUrl = params.get('url') || '';
  const rawText = params.get('text') || '';
  const rawTitle = params.get('title') || '';

  let validUrl = extractUrlFromText(rawUrl);
  if (!isValidUrl(validUrl)) validUrl = extractUrlFromText(rawText);
  if (!isValidUrl(validUrl)) validUrl = extractUrlFromText(rawTitle);
  if (!isValidUrl(validUrl)) {
    validUrl = extractUrlFromText(decodeURIComponent(window.location.search));
  }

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
    const payloadUrl = (rawText && rawText.includes('http')) ? rawText : validUrl;
    const res = await fetch(`${API_BASE}/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ url: payloadUrl })
    });

    if (res.ok) {
      const saved = await res.json();
      console.info('[rel8 Share] Successfully saved:', saved.title);

      if (window.duffleDB) {
        await window.duffleDB.savePost(saved);
      }

      if (shareSavingState) shareSavingState.classList.add('hidden');
      if (shareSuccessState) {
        shareSuccessState.classList.remove('hidden');
        if (shareSavedTitle) shareSavedTitle.textContent = saved.title;
      }

      // Auto-disappear / return to calling app after 900ms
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
function extractUrlFromText(text) {
  if (!text) return '';
  const match = text.match(/(https?:\/\/[^\s]+)/i);
  return match ? match[0].replace(/[\)\]\.,]+$/, '').trim() : text.trim();
}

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

// Global window exposure for inline onclick handlers
window.openUserProfile = openUserProfile;
window.switchView = switchView;
window.openSavedUsersModal = openSavedUsersModal;
window.closeSavedUsersModal = closeSavedUsersModal;
