'use client';

const DATABASE_NAME = 'fieldwork-photo-preview';
const DATABASE_VERSION = 1;
const STORE_NAME = 'photos';

function openPhotoDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('当前浏览器不支持 IndexedDB'));
      return;
    }
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('无法打开照片预览缓存'));
    request.onblocked = () => reject(new Error('照片预览缓存被其他页面占用'));
  });
}

async function withPhotoStore<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openPhotoDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = operation(transaction.objectStore(STORE_NAME));
    const close = () => database.close();
    transaction.oncomplete = () => {
      close();
      resolve(request.result);
    };
    transaction.onerror = () => {
      close();
      reject(transaction.error || request.error || new Error('照片预览缓存操作失败'));
    };
    transaction.onabort = () => {
      close();
      reject(transaction.error || new Error('照片预览缓存操作已中止'));
    };
  });
}

export async function cachePhoto(fileId: string, file: Blob): Promise<void> {
  await withPhotoStore('readwrite', store => store.put(file, fileId));
}

export async function readCachedPhoto(fileId: string): Promise<Blob | null> {
  const result = await withPhotoStore('readonly', store => store.get(fileId));
  return result instanceof Blob ? result : null;
}

export async function removeCachedPhoto(fileId: string): Promise<void> {
  await withPhotoStore('readwrite', store => store.delete(fileId));
}
