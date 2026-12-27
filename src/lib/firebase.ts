import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { doc, getDoc, getFirestore, type Firestore } from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
}

export { app, db, auth };

// Firestore collection names (Spark plan — no Cloud Storage / Cloud Functions)
export const COL_SITE_CONTENT = 'site_content';
export const COL_SITE_IMAGES = 'site_images';
export const COL_BLOGS = 'blogs';
export const COL_PAGES = 'pages';
export const COL_SOCIALS = 'socials';
export const COL_LEADS = 'leads';

export const FIRESTORE_IMAGE_PREFIX = 'firestore-image://';

const IMAGE_CACHE_TTL_MS = 5 * 60_000; // 5 minutes for immutable image doc IDs
const MAX_IMAGE_CACHE_ENTRIES = 80;
const resolvedImageCache = new Map<string, { dataUrl: string; expiresAt: number }>();
const pendingImageRequests = new Map<string, Promise<string>>();

export function isFirestoreImageRef(url?: string): boolean {
  return Boolean(url && url.trim().startsWith(FIRESTORE_IMAGE_PREFIX));
}

export function getFirestoreImageId(url: string): string {
  return url.trim().slice(FIRESTORE_IMAGE_PREFIX.length);
}

/**
 * Supports standard https:// URLs, data:image/...;base64,... strings, and
 * firestore-image://<id> references. Converts Google Drive share URLs to direct links.
 */
export function normalizeImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('data:image/') || isFirestoreImageRef(trimmed)) {
    return trimmed;
  }
  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
  if (driveFileMatch?.[1]) {
    return `https://drive.google.com/uc?export=view&id=${driveFileMatch[1]}`;
  }
  return trimmed;
}

/**
 * Resolves a stored image value (https URL, data URL, or firestore-image://<id>)
 * into a renderable src string for <img>. Fetches only the needed site_images doc
 * by ID, with in-memory TTL caching and in-flight request deduplication.
 */
export async function resolveImageUrl(value?: string): Promise<string> {
  const normalized = normalizeImageUrl(value);
  if (!normalized || !isFirestoreImageRef(normalized)) {
    return normalized;
  }
  const imageId = getFirestoreImageId(normalized);
  if (!imageId || !db) return '';

  const cached = resolvedImageCache.get(imageId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.dataUrl;
  }

  const pending = pendingImageRequests.get(imageId);
  if (pending) {
    return pending;
  }

  const request = getDoc(doc(db, COL_SITE_IMAGES, imageId))
    .then(snap => {
      if (!snap.exists()) return '';
      const dataUrl = snap.data().dataUrl;
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        cacheResolvedImage(imageId, dataUrl);
        return dataUrl;
      }
      return '';
    })
    .catch(() => '')
    .finally(() => {
      pendingImageRequests.delete(imageId);
    });

  pendingImageRequests.set(imageId, request);
  return request;
}

export function cacheResolvedImage(imageId: string, dataUrl: string): void {
  if (imageId && dataUrl.startsWith('data:image/')) {
    if (resolvedImageCache.size >= MAX_IMAGE_CACHE_ENTRIES && !resolvedImageCache.has(imageId)) {
      const oldestKey = resolvedImageCache.keys().next().value;
      if (oldestKey) resolvedImageCache.delete(oldestKey);
    }
    resolvedImageCache.set(imageId, {
      dataUrl,
      expiresAt: Date.now() + IMAGE_CACHE_TTL_MS,
    });
  }
}

export function isRenderableImageSrc(src?: string): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  return trimmed.startsWith('http') || trimmed.startsWith('data:image/');
}
