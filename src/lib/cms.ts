import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import {
  db,
  COL_SITE_CONTENT,
  COL_PAGES,
  COL_SOCIALS,
  isFirestoreImageRef,
  resolveImageUrl,
} from './firebase';
import { cachedFetch, DEFAULT_CMS_TTL_MS } from './firestoreCache';
import { VERTICALS } from './config';

export interface NavVertical {
  id: string;
  name: string;
  subtitle?: string;
  href: string;
  img?: string;
  buttonText?: string;
  buttonLink?: string;
}

export interface Review {
  text: string;
  author: string;
  source?: string;
  img?: string;
}

export interface PageContent {
  title: string;
  heading: string;
  paragraph: string;
  videoLink?: string;
  images: { title: string; subtitle: string; img: string; href?: string; buttonText?: string; buttonLink?: string }[];
  reviews: { text: string; author: string; img?: string }[];
  faqs?: { question: string; answer: string }[];
  subtitle?: string;
  buttonText?: string;
  buttonLink?: string;
  logoUrl?: string;
}

export interface DynamicPage {
  slug: string;
  title: string;
  content: string;
  image?: string;
}

export function parseSiteContent(raw: Record<string, unknown> | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw.content === 'string') {
    const trimmed = raw.content.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        // Plain-text `content` field (e.g. popup_settings description) — return doc as-is
      }
    }
  }
  return raw;
}

export async function fetchSiteContentDoc(docId: string): Promise<Record<string, unknown> | null> {
  if (!db) return null;
  return cachedFetch(
    `site_content:${docId}`,
    async () => {
      const snap = await getDoc(doc(db!, COL_SITE_CONTENT, docId));
      if (!snap.exists()) return null;
      return parseSiteContent(snap.data() as Record<string, unknown>);
    },
    { ttlMs: DEFAULT_CMS_TTL_MS, useSessionStorage: true }
  );
}

export const getVerticalNames = async (
  options: { includeImages?: boolean } = {}
): Promise<NavVertical[]> => {
  const includeImages = options.includeImages ?? true;
  return Promise.all(
    VERTICALS.map(async v => {
      try {
        const parsed = await fetchSiteContentDoc(v.id);
        if (parsed) {
          const images = Array.isArray(parsed.images) ? (parsed.images as { img?: string }[]) : [];
          const resolvedImg = includeImages ? await resolveImageUrl(images[0]?.img || '') : '';
          return {
            id: v.id,
            name: (parsed.title as string) || v.name,
            subtitle: (parsed.subtitle as string) || '',
            href: v.href,
            img: resolvedImg,
            buttonText: (parsed.buttonText as string) || '',
            buttonLink: (parsed.buttonLink as string) || '',
          };
        }
      } catch {
        /* not saved yet, use default */
      }
      return { id: v.id, name: v.name, href: v.href, img: '' };
    })
  );
};

export const getAllReviews = async (): Promise<Review[]> => {
  const groups = await Promise.all(
    VERTICALS.map(async v => {
      try {
        const parsed = await fetchSiteContentDoc(v.id);
        if (parsed && Array.isArray(parsed.reviews)) {
          const verticalName = (parsed.title as string) || v.name;
          return Promise.all(
            (parsed.reviews as { text?: string; author?: string; img?: string }[])
              .filter(r => r.text && r.author)
              .map(async r => ({
                text: r.text as string,
                author: r.author as string,
                source: verticalName,
                img: r.img ? await resolveImageUrl(r.img) : undefined,
              }))
          );
        }
      } catch {
        /* vertical not saved yet */
      }
      return [] as Review[];
    })
  );
  return groups.flat();
};

export const getDynamicPage = async (slug: string): Promise<DynamicPage | null> => {
  if (!db) return null;
  try {
    const rawPage = await cachedFetch<DynamicPage | null>(
      `page:${slug}`,
      async () => {
        const q = query(collection(db!, COL_PAGES), where('slug', '==', slug));
        const snap = await getDocs(q);
        if (snap.empty) return null;
        const data = snap.docs[0].data();
        return {
          slug: data.slug || slug,
          title: data.title || '',
          content: data.content || '',
          image: data.image || undefined,
        };
      },
      { ttlMs: DEFAULT_CMS_TTL_MS, useSessionStorage: true }
    );
    if (!rawPage) return null;
    return {
      ...rawPage,
      image: rawPage.image ? await resolveImageUrl(rawPage.image) : undefined,
    };
  } catch (error) {
    console.warn('Dynamic page fetch error:', error);
  }
  return null;
};

export const getPageData = async (slug: string): Promise<PageContent> => {
  try {
    const parsed = await fetchSiteContentDoc(slug);
    if (parsed) {
      const verticalIndex = VERTICALS.findIndex(v => v.id === slug);
      const fallbackSubtitles = [
        "Guided mindfulness practices tailored for you.",
        "Transform your team's mental health.",
        "1-on-1 guidance to navigate life's challenges.",
        "Embrace a balanced lifestyle.",
      ];
      const rawImages = Array.isArray(parsed.images)
        ? (parsed.images as { title?: string; subtitle?: string; img?: string; href?: string; buttonText?: string; buttonLink?: string }[])
        : [];
      const rawReviews = Array.isArray(parsed.reviews)
        ? (parsed.reviews as { text: string; author: string; img?: string }[])
        : [];

      const [images, reviews, logoUrl] = await Promise.all([
        Promise.all(
          rawImages.map(async imgObj => {
            const rawImg = imgObj.img || '';
            const shouldResolve =
              rawImg.startsWith('http') ||
              rawImg.startsWith('data:image/') ||
              isFirestoreImageRef(rawImg);
            const resolvedImg = shouldResolve ? await resolveImageUrl(rawImg) : rawImg;
            return {
              title: (parsed.title as string) || imgObj.title || '',
              subtitle:
                verticalIndex !== -1 && imgObj.subtitle === undefined
                  ? fallbackSubtitles[verticalIndex]
                  : imgObj.subtitle || '',
              img: resolvedImg,
              href: imgObj.href,
              buttonText: (parsed.buttonText as string) || imgObj.buttonText,
              buttonLink: (parsed.buttonLink as string) || imgObj.buttonLink,
            };
          })
        ),
        Promise.all(
          rawReviews.map(async r => ({
            ...r,
            img: r.img ? await resolveImageUrl(r.img) : undefined,
          }))
        ),
        parsed.logoUrl ? resolveImageUrl(parsed.logoUrl as string) : Promise.resolve(undefined),
      ]);

      return {
        title: (parsed.title as string) || '',
        heading: (parsed.heading as string) || '',
        paragraph: (parsed.paragraph as string) || '',
        videoLink: (parsed.videoLink as string) || '',
        images,
        reviews,
        faqs: Array.isArray(parsed.faqs)
          ? (parsed.faqs as { question: string; answer: string }[])
          : [],
        subtitle: (parsed.subtitle as string) || '',
        buttonText: (parsed.buttonText as string) || '',
        buttonLink: (parsed.buttonLink as string) || '',
        logoUrl,
      };
    }
  } catch {
    console.warn(`CMS Fetch Error for ${slug}, using fallback data.`);
  }

  // Fallbacks
  const isHome = slug === 'home';
  const vertical = VERTICALS.find(v => v.id === slug);
  const verticalIndex = VERTICALS.findIndex(v => v.id === slug);
  const displayTitle = isHome
    ? 'Zenquillient'
    : vertical?.name ||
      slug
        .split('-')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

  const fallbackSubtitles = [
    "Guided mindfulness practices tailored for you.",
    "Transform your team's mental health.",
    "1-on-1 guidance to navigate life's challenges.",
    "Embrace a balanced lifestyle.",
  ];
  const verticalSubtitle = verticalIndex !== -1 ? fallbackSubtitles[verticalIndex] : 'Discover our specialized paths.';

  return {
    title: displayTitle,
    heading: isHome ? 'A Holistic Approach to Mind Wellness' : `Welcome to ${displayTitle}`,
    paragraph:
      "In today's fast-paced world, finding a moment of clarity can be challenging. Our suite of mindfulness paths—from guided meditation retreats to personalized cognitive coaching—is designed to help you reconnect with your authentic self. We blend ancient wisdom with modern psychological insights.",
    images:
      isHome && VERTICALS.length >= 4
        ? [
            { title: VERTICALS[0].name, subtitle: fallbackSubtitles[0], img: 'linear-gradient(135deg, rgba(15,23,42,0.8), rgba(59,130,246,0.3))', href: VERTICALS[0].href },
            { title: VERTICALS[1].name, subtitle: fallbackSubtitles[1], img: 'linear-gradient(135deg, rgba(15,23,42,0.8), rgba(139,92,246,0.3))', href: VERTICALS[1].href },
            { title: VERTICALS[2].name, subtitle: fallbackSubtitles[2], img: 'linear-gradient(135deg, rgba(15,23,42,0.8), rgba(16,185,129,0.3))', href: VERTICALS[2].href },
            { title: VERTICALS[3].name, subtitle: fallbackSubtitles[3], img: 'linear-gradient(135deg, rgba(15,23,42,0.8), rgba(245,158,11,0.3))', href: VERTICALS[3].href },
          ]
        : [{ title: displayTitle, subtitle: verticalSubtitle, img: 'linear-gradient(135deg, rgba(15,23,42,0.8), rgba(59,130,246,0.3))' }],
    videoLink: '',
    reviews: [],
    faqs: [],
  };
};

export const getNavigationLinks = async () => {
  let legalLinks: { name: string; href: string }[] = [];

  if (db) {
    try {
      legalLinks = await cachedFetch(
        'pages:nav',
        async () => {
          const snap = await getDocs(collection(db!, COL_PAGES));
          if (snap.empty) return [];
          return snap.docs.map(d => {
            const p = d.data();
            return {
              name: p.title,
              href: `/${p.slug}`,
            };
          });
        },
        { ttlMs: DEFAULT_CMS_TTL_MS, useSessionStorage: true }
      );
    } catch {
      console.warn('Navigation Fetch Error fallback invoked');
    }
  }

  return {
    quickLinks: [], // Obsolete
    legal: legalLinks,
  };
};

export const getSocialLinks = async () => {
  if (db) {
    try {
      const socials = await cachedFetch(
        'socials:list',
        async () => {
          const snap = await getDocs(collection(db!, COL_SOCIALS));
          if (snap.empty) return [];
          const order = ['facebook', 'linkedin', 'twitter', 'instagram', 'youtube', 'google'];
          const docs = snap.docs.map(d => {
            const data = d.data();
            return {
              id: d.id,
              platform: (data.platform as string) || d.id,
              url: (data.url as string) || '',
              abbreviation: (data.abbreviation as string) || '',
            };
          });
          return docs.sort((a, b) => {
            let ia = order.indexOf(a.id);
            let ib = order.indexOf(b.id);
            if (ia === -1) ia = 999;
            if (ib === -1) ib = 999;
            return ia - ib;
          });
        },
        { ttlMs: DEFAULT_CMS_TTL_MS, useSessionStorage: true }
      );
      if (socials.length > 0) return socials;
    } catch {
      console.warn('Socials Fetch Error fallback invoked');
    }
  }

  return [
    { platform: 'Facebook', url: '#', abbreviation: 'FB' },
    { platform: 'Twitter', url: '#', abbreviation: 'TW' },
    { platform: 'Instagram', url: '#', abbreviation: 'IG' },
    { platform: 'LinkedIn', url: '#', abbreviation: 'IN' },
    { platform: 'YouTube', url: '#', abbreviation: 'YT' },
    { platform: 'Google', url: '#', abbreviation: 'GO' },
  ];
};

export const getSiteConfig = async () => {
  try {
    const parsed = await fetchSiteContentDoc('home');
    if (parsed) {
      return { logoUrl: parsed.logoUrl ? await resolveImageUrl(parsed.logoUrl as string) : null };
    }
  } catch {
    /* fallback */
  }
  return { logoUrl: null };
};

export const getGlobalSettings = async () => {
  try {
    const p = await fetchSiteContentDoc('popup_settings');
    if (p) {
      const legacyDefault =
        typeof p.showCarouselTitles === 'boolean' ? p.showCarouselTitles : true;
      return {
        showCarouselNames:
          typeof p.showCarouselNames === 'boolean' ? p.showCarouselNames : legacyDefault,
        showCarouselButtons:
          typeof p.showCarouselButtons === 'boolean' ? p.showCarouselButtons : legacyDefault,
      };
    }
  } catch (err) {
    console.warn('Global settings fetch error:', err);
  }
  return { showCarouselNames: true, showCarouselButtons: true };
};
