import { Injectable } from '@angular/core';
import { PostItem } from '../../models/duffle.models';

const DB_NAME = 'DuffleDB';
const DB_VERSION = 1;
const STORE_NAME = 'posts';
const MAX_OFFLINE_POSTS = 50;

@Injectable({
  providedIn: 'root'
})
export class IndexedDbService {
  private openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async savePostsToCache(posts: PostItem[]): Promise<PostItem[]> {
    try {
      const db = await this.openDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      await new Promise<void>((res) => {
        const clearReq = store.clear();
        clearReq.onsuccess = () => res();
        clearReq.onerror = () => res();
      });

      const topPosts = posts.slice(0, MAX_OFFLINE_POSTS);
      for (const post of topPosts) {
        store.put(post);
      }

      return new Promise((resolve) => {
        tx.oncomplete = () => resolve(topPosts);
        tx.onerror = () => resolve(topPosts);
      });
    } catch (err) {
      console.error('IndexedDB savePostsToCache error:', err);
      return [];
    }
  }

  async saveSinglePostToCache(post: PostItem): Promise<void> {
    try {
      const db = await this.openDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(post);

      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = (getAllReq.result as PostItem[]) || [];
        if (all.length > MAX_OFFLINE_POSTS) {
          all.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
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

  async getCachedPosts(): Promise<PostItem[]> {
    try {
      const db = await this.openDB();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      return new Promise((resolve) => {
        request.onsuccess = () => {
          const posts = (request.result as PostItem[]) || [];
          posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          resolve(posts);
        };
        request.onerror = () => resolve([]);
      });
    } catch (err) {
      console.error('IndexedDB getCachedPosts error:', err);
      return [];
    }
  }

  async deletePostFromCache(id: number): Promise<void> {
    try {
      const db = await this.openDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
    } catch (err) {
      console.error('IndexedDB deletePostFromCache error:', err);
    }
  }
}

