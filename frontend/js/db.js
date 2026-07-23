// Duffle Local Storage & IndexedDB Manager (Max 50 Posts Cache)

const DB_NAME = 'DuffleDB';
const DB_VERSION = 1;
const STORE_NAME = 'posts';
const MAX_OFFLINE_POSTS = 50;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

// Cache list of posts (keep only 50 most recent)
async function savePostsToCache(posts) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    // Clear existing
    await new Promise((res) => {
      const clearReq = store.clear();
      clearReq.onsuccess = res;
    });

    // Keep top 50 recent posts
    const topPosts = posts.slice(0, MAX_OFFLINE_POSTS);

    for (const post of topPosts) {
      store.put(post);
    }

    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(topPosts);
    });
  } catch (err) {
    console.error('IndexedDB savePostsToCache error:', err);
    return [];
  }
}

// Save or update a single post in cache
async function saveSinglePostToCache(post) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(post);

    // Ensure size does not exceed 50
    const getAllReq = store.getAll();
    getAllReq.onsuccess = () => {
      const all = getAllReq.result;
      if (all.length > MAX_OFFLINE_POSTS) {
        // sort oldest first and remove excess
        all.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        const excessCount = all.length - MAX_OFFLINE_POSTS;
        for (let i = 0; i < excessCount; i++) {
          store.delete(all[i].id);
        }
      }
    };
  } catch (err) {
    console.error('IndexedDB saveSinglePostToCache error:', err);
  }
}

// Get all cached posts for offline display
async function getCachedPosts() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();

    return new Promise((resolve) => {
      request.onsuccess = () => {
        const posts = request.result || [];
        // Sort descending by date
        posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        resolve(posts);
      };
      request.onerror = () => resolve([]);
    });
  } catch (err) {
    console.error('IndexedDB getCachedPosts error:', err);
    return [];
  }
}

// Remove post from cache
async function deletePostFromCache(id) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
  } catch (err) {
    console.error('IndexedDB deletePostFromCache error:', err);
  }
}

window.DuffleDB = {
  savePostsToCache,
  saveSinglePostToCache,
  getCachedPosts,
  deletePostFromCache
};
