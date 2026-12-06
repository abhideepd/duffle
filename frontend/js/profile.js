const API_BASE = (window.location.origin.includes('localhost:5500') || window.location.origin.includes('127.0.0.1:5500') || window.location.origin === 'null' || window.location.protocol === 'file:')
  ? 'http://localhost:8080/api'
  : `${window.location.origin}/api`;

// State
let token = localStorage.getItem('duffle_token') || null;
let viewerEmail = localStorage.getItem('duffle_email') || null;
let profileUsername = '';
let profilePosts = [];
let mySavedUrls = new Set();
let activeFilter = 'ALL';
let searchQuery = '';

// DOM Elements
const profilePageAvatar = document.getElementById('profilePageAvatar');
const profilePageUsername = document.getElementById('profilePageUsername');
const profileBioName = document.getElementById('profileBioName');
const profileNoticeName = document.getElementById('profileNoticeName');
const profileTabCount = document.getElementById('profileTabCount');
const profilePageJoined = document.getElementById('profilePageJoined');
const profilePageTotalSaved = document.getElementById('profilePageTotalSaved');
const filterPills = document.querySelectorAll('.pill');
const searchInput = document.getElementById('profileSearchInput');
const profilePostsGrid = document.getElementById('profilePostsGrid');
const profileLoading = document.getElementById('profileLoading');
const profileEmptyState = document.getElementById('profileEmptyState');
const toastContainer = document.getElementById('toastContainer');
const userPill = document.getElementById('userPill');
const userAvatar = document.getElementById('userAvatar');
const userNameLabel = document.getElementById('userNameLabel');

document.addEventListener('DOMContentLoaded', async () => {
  console.info('[Profile Page] Initializing user profile view...');
  
  // Extract target username from query param (e.g. ?u=alice or ?user=bob)
  const params = new URLSearchParams(window.location.search);
  profileUsername = params.get('u') || params.get('user') || '';
  profileUsername = profileUsername.replace(/^@/, '').trim();

  if (!profileUsername) {
    console.warn('[Profile Page] No username specified in query params. Redirecting to home.');
    window.location.href = 'index.html';
    return;
  }

  document.title = 'rel8';

  // Display current viewer session if logged in
  if (token && viewerEmail) {
    const viewerUsername = extractUsername(viewerEmail);
    if (userPill) userPill.classList.remove('hidden');
    if (userNameLabel) userNameLabel.textContent = `@${viewerUsername}`;
    if (userAvatar) userAvatar.textContent = viewerUsername.charAt(0).toUpperCase();

    // Fetch viewer's own posts to mark which links are already saved
    fetchViewerSavedUrls();
  }

  setupEventListeners();
  await fetchUserProfile(profileUsername);
});

function setupEventListeners() {
  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeFilter = pill.dataset.filter;
      renderProfilePosts();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.toLowerCase().trim();
      renderProfilePosts();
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
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSavedUsersModal();
  });
}

// Fetch viewer's own posts to check for already saved links
async function fetchViewerSavedUrls() {
  try {
    const res = await fetch(`${API_BASE}/posts`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      const viewerPosts = await res.json();
      mySavedUrls = new Set(viewerPosts.map(p => p.url));
      // Re-render in case posts loaded before this response
      renderProfilePosts();
    }
  } catch (err) {
    console.warn('[Profile Page] Could not fetch viewer saved links:', err);
  }
}

// Fetch target user's public profile and saved links
async function fetchUserProfile(username) {
  if (profileLoading) profileLoading.classList.remove('hidden');
  if (profileEmptyState) profileEmptyState.classList.add('hidden');

  try {
    const res = await fetch(`${API_BASE}/posts/user/${encodeURIComponent(username)}`, {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });

    if (res.ok) {
      const data = await res.json();
      profilePosts = data.posts || [];

      const displayName = data.username || username;
      const count = data.totalSaved !== undefined ? data.totalSaved : profilePosts.length;

      // Update Profile Hero Header
      if (profilePageAvatar) profilePageAvatar.textContent = displayName.charAt(0).toUpperCase();
      if (profilePageUsername) profilePageUsername.textContent = `@${displayName}`;
      if (profileBioName) profileBioName.textContent = `@${displayName}`;
      if (profileNoticeName) profileNoticeName.textContent = `@${displayName}`;
      if (profilePageTotalSaved) profilePageTotalSaved.textContent = count;
      if (profileTabCount) profileTabCount.textContent = count;
      if (profilePageJoined) {
        profilePageJoined.textContent = `Member since ${formatDate(data.memberSince)}`;
      }

      renderProfilePosts();
    } else {
      console.warn('[Profile Page] Profile not found or error:', res.status);
      showNotFoundState();
    }
  } catch (err) {
    console.error('[Profile Page] Network error loading profile:', err);
    showNotFoundState();
  } finally {
    if (profileLoading) profileLoading.classList.add('hidden');
  }
}

function showNotFoundState() {
  if (profilePageUsername) profilePageUsername.textContent = `@${profileUsername}`;
  if (profileBioName) profileBioName.textContent = `@${profileUsername}`;
  if (profileNoticeName) profileNoticeName.textContent = `@${profileUsername}`;
  if (profilePostsGrid) profilePostsGrid.innerHTML = '';
  if (profileEmptyState) {
    profileEmptyState.classList.remove('hidden');
    const desc = document.getElementById('profileEmptyDesc');
    if (desc) desc.textContent = `User @${profileUsername} does not exist or has no public profile.`;
  }
}

// Render filtered collection cards
function renderProfilePosts() {
  if (!profilePostsGrid) return;

  const filtered = profilePosts.filter(post => {
    const matchesFilter = activeFilter === 'ALL' || post.platform === activeFilter;
    const matchesSearch = !searchQuery || 
      post.title.toLowerCase().includes(searchQuery) ||
      (post.author && post.author.toLowerCase().includes(searchQuery)) ||
      (post.description && post.description.toLowerCase().includes(searchQuery));
    return matchesFilter && matchesSearch;
  });

  if (filtered.length === 0) {
    profilePostsGrid.innerHTML = '';
    if (profileEmptyState) profileEmptyState.classList.remove('hidden');
    return;
  }

  if (profileEmptyState) profileEmptyState.classList.add('hidden');
  profilePostsGrid.innerHTML = filtered.map(post => createProfileCardHTML(post)).join('');

  attachCardActionHandlers();
}

function createProfileCardHTML(post) {
  const dateStr = formatDate(post.createdAt);
  const isAlreadySaved = mySavedUrls.has(post.url) || post.savedByCurrentUser;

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
    const firstUser = post.savedByUsers[0];
    const extraCount = post.savedCount - 1;
    socialBadgeHTML = `
      <div class="card-social-badge clickable" onclick="openSavedUsersModal('${escapeHtml(post.url)}', event)" title="Click to view all ${post.savedCount} users who saved this">
        <span>👥 Saved by ${post.savedCount} users (incl. <a href="profile.html?u=${encodeURIComponent(firstUser)}" target="_blank" rel="noopener" class="feed-social-author-link" onclick="event.stopPropagation()">@${escapeHtml(firstUser)}</a>${extraCount > 1 ? ` <span class="social-extra-pill">+${extraCount - 1} more</span>` : ''})</span>
      </div>
    `;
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

            <button type="button" 
                    class="action-btn feed-save-btn ${isAlreadySaved ? 'saved' : ''}" 
                    data-url="${escapeHtml(post.url)}"
                    ${isAlreadySaved ? 'disabled' : ''}>
              ${isAlreadySaved ? '<span>✓ Saved</span>' : '<span>+ Save to My Clips</span>'}
            </button>

            <button type="button" class="action-btn share-post-btn" data-url="${escapeHtml(post.url)}" data-title="${escapeHtml(post.title)}" title="Share link">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="18" cy="5" r="3"></circle>
                <circle cx="6" cy="12" r="3"></circle>
                <circle cx="18" cy="19" r="3"></circle>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function attachCardActionHandlers() {
  document.querySelectorAll('.feed-save-btn:not([disabled])').forEach(btn => {
    btn.onclick = async (e) => {
      const url = e.currentTarget.dataset.url;
      if (!url) return;

      if (!token) {
        showToast('Please log in to save links to your clips', 'error');
        return;
      }

      btn.disabled = true;
      btn.innerHTML = '<span>Saving...</span>';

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
          mySavedUrls.add(url);
          btn.classList.add('saved');
          btn.innerHTML = '<span>✓ Saved</span>';
          showToast('Saved to your clips!', 'success');
        } else if (res.status === 409) {
          mySavedUrls.add(url);
          btn.classList.add('saved');
          btn.innerHTML = '<span>✓ Saved</span>';
          showToast('Already saved in your clips!', 'info');
        } else {
          btn.disabled = false;
          btn.innerHTML = '<span>+ Save to My Clips</span>';
          showToast('Failed to save link', 'error');
        }
      } catch (err) {
        btn.disabled = false;
        btn.innerHTML = '<span>+ Save to My Clips</span>';
        showToast('Connection error saving link', 'error');
      }
    };
  });

  document.querySelectorAll('.share-post-btn').forEach(btn => {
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

function extractUsername(email) {
  if (!email) return 'user';
  const clean = email.trim();
  const atIdx = clean.indexOf('@');
  return atIdx > 0 ? clean.substring(0, atIdx) : clean;
}

function formatDate(dateInput) {
  if (!dateInput) return 'Recently';
  const d = new Date(dateInput);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, (m) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
  });
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4000);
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

  const match = profilePosts.find(p => p.url === targetUrl);
  const postTitle = (match && match.title) ? match.title : targetUrl;
  const platform = (match && match.platform) ? match.platform : 'LINK';

  if (tag) {
    tag.textContent = platform;
    tag.className = `platform-tag ${platform}`;
  }
  if (title) title.textContent = postTitle;
  if (extLink) extLink.href = targetUrl;

  const initialUsers = (match && match.savedByUsers && match.savedByUsers.length > 0)
    ? match.savedByUsers
    : [];

  const initialCount = initialUsers.length || (match ? match.savedCount : 1);
  if (subtitle) {
    subtitle.textContent = `Saved by ${initialCount} ${initialCount === 1 ? 'community member' : 'community members'}`;
  }

  const currentUsername = viewerEmail ? extractUsername(viewerEmail) : '';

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

  try {
    const res = await fetch(`${API_BASE}/posts/savers?url=${encodeURIComponent(targetUrl)}`, {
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

window.openSavedUsersModal = openSavedUsersModal;
window.closeSavedUsersModal = closeSavedUsersModal;
