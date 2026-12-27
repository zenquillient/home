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

const resolvedImageCache = new Map<string, string>();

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
 * into a renderable src string for <img>. Immutable doc IDs are cached in memory.
 */
export async function resolveImageUrl(value?: string): Promise<string> {
  const normalized = normalizeImageUrl(value);
  if (!normalized || !isFirestoreImageRef(normalized)) {
    return normalized;
  }
  const imageId = getFirestoreImageId(normalized);
  if (!imageId || !db) return '';

  const cached = resolvedImageCache.get(imageId);
  if (cached) return cached;

  try {
    const snap = await getDoc(doc(db, COL_SITE_IMAGES, imageId));
    if (!snap.exists()) return '';
    const dataUrl = snap.data().dataUrl;
    if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
      resolvedImageCache.set(imageId, dataUrl);
      return dataUrl;
    }
  } catch {
    /* ignore broken reference */
  }
  return '';
}

export function cacheResolvedImage(imageId: string, dataUrl: string): void {
  if (imageId && dataUrl.startsWith('data:image/')) {
    resolvedImageCache.set(imageId, dataUrl);
  }
}

export function isRenderableImageSrc(src?: string): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  return trimmed.startsWith('http') || trimmed.startsWith('data:image/');
}
