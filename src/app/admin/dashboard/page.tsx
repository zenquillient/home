'use client';

import { useState, useEffect, useCallback } from 'react';
import styles from '../admin.module.css';
import { FileText, Megaphone, LogOut, Settings, Plus, Edit, Trash, MessageSquare, Save, Database, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { VERTICALS } from '@/lib/config';
import {
  auth,
  db,
  COL_SITE_CONTENT,
  COL_BLOGS,
  COL_PAGES,
  COL_SOCIALS,
  COL_LEADS,
  normalizeImageUrl,
} from '@/lib/firebase';
import {
  SEED_SITE_CONTENT,
  SEED_BLOGS,
  SEED_PAGES,
  SEED_SOCIALS,
} from '@/lib/seedData';
import { invalidateCmsCache } from '@/lib/firestoreCache';
import FirestoreImageField from '@/components/FirestoreImageField/FirestoreImageField';

// Interfaces
interface Blog {
  id?: string;
  title: string;
  content: string;
  date: string;
  image?: string;
  tags?: string;
}

interface Review {
  text: string;
  author: string;
  img?: string;
}

interface VerticalForm {
  name: string;
  subtitle?: string;
  heading: string;
  paragraph: string;
  covers: string[];
  reviews: Review[];
  faqs?: { question: string; answer: string }[];
  videoLink?: string;
  buttonText?: string;
  buttonLink?: string;
}

interface DynamicPage {
  id?: string;
  slug: string;
  title: string;
  content: string;
  image?: string;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'An unexpected error occurred.';
}

function parseDoc(raw: Record<string, unknown> | undefined): Record<string, unknown> | null {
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

function formatDate(d: Record<string, unknown>): string {
  if (typeof d.date === 'string' && d.date) return d.date;
  const createdAt = d.createdAt as Timestamp | undefined;
  if (createdAt && typeof createdAt.toDate === 'function') {
    return createdAt.toDate().toLocaleDateString();
  }
  return new Date().toLocaleDateString();
}

export default function AdminDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('siteSetup');
  const [authChecked, setAuthChecked] = useState(false);

  // Blog State
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [editingBlog, setEditingBlog] = useState<Blog | null>(null);

  // Vertical CMS State
  const [selectedVertical, setSelectedVertical] = useState(VERTICALS[0]);
  const [verticalData, setVerticalData] = useState<VerticalForm>({
    name: selectedVertical.name,
    subtitle: 'Guided mindfulness practices tailored for you.',
    heading: `Welcome to ${selectedVertical.name}`,
    paragraph: "In today's fast-paced world...",
    covers: ['', '', ''],
    reviews: [],
    faqs: [],
    videoLink: '',
    buttonText: '',
    buttonLink: '',
  });

  // Homepage Content State
  const [homeHeading, setHomeHeading] = useState('A Holistic Approach to Mind Wellness');
  const [homeParagraph, setHomeParagraph] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [homeVideoLink, setHomeVideoLink] = useState('');

  // Automations State
  const [greetingPrefix, setGreetingPrefix] = useState('Hey');
  const [contactAutoMessage, setContactAutoMessage] = useState(
    'Thank you for reaching out. A team member will be in touch with you shortly.'
  );

  // Popup Setting State
  const [testTitle, setTestTitle] = useState('Discover Your Zenquillient Score');
  const [testContent, setTestContent] = useState(
    'Take our free comprehensive Popup Setting on Google Forms to find the perfect guided path customized for your results.'
  );
  const [testBtnText, setTestBtnText] = useState('Take the Test Now');
  const [testLink, setTestLink] = useState('');
  const [popupImage, setPopupImage] = useState('');
  const [showCarouselNames, setShowCarouselNames] = useState(true);
  const [showCarouselButtons, setShowCarouselButtons] = useState(true);
  const [carouselToggleStatus, setCarouselToggleStatus] = useState('');
  const [carouselToggleError, setCarouselToggleError] = useState('');

  // Announcement State
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementLink, setAnnouncementLink] = useState('');
  const [announcementStatus, setAnnouncementStatus] = useState('active');

  // Social Links State
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({
    facebook: '',
    linkedin: '',
    twitter: '',
    instagram: '',
    youtube: '',
    google: '',
  });

  // Pages State
  const [pages, setPages] = useState<DynamicPage[]>([]);
  const [editingPage, setEditingPage] = useState<DynamicPage | null>(null);

  // Temporary Database Seed & Test Lead State
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');
  const [testingLead, setTestingLead] = useState(false);
  const [testLeadMessage, setTestLeadMessage] = useState('');

  // Scoped image compression/upload status keyed by `${scope}:${fieldKey}`
  const [imageFeedbackMap, setImageFeedbackMap] = useState<
    Record<string, { status: string; error: string }>
  >({});

  const handleImageFeedbackChange = useCallback(
    (scopeKey: string, next: { status: string; error: string }) => {
      setImageFeedbackMap(prev => ({ ...prev, [scopeKey]: next }));
    },
    []
  );

  const handleLogout = async () => {
    try {
      if (auth) await signOut(auth);
    } catch {
      /* ignore sign-out errors */
    }
    router.push('/admin');
  };

  // Auth Guard — redirect to login if not authenticated
  useEffect(() => {
    if (!auth) {
      router.replace('/admin');
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, user => {
      if (!user) {
        router.replace('/admin');
      } else {
        setAuthChecked(true);
      }
    });
    return () => unsubscribe();
  }, [router]);

  const fetchBlogs = useCallback(async () => {
    if (!db) return;
    try {
      const snap = await getDocs(collection(db, COL_BLOGS));
      setBlogs(
        snap.docs.map(docSnap => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            title: (d.title as string) || '',
            content: (d.content as string) || '',
            date: formatDate(d),
            image: (d.image as string) || '',
            tags: (d.tags as string) || '',
          };
        })
      );
    } catch (err) {
      console.error('Failed to fetch blogs:', err);
      alert('Failed to fetch blogs: ' + getErrorMessage(err));
    }
  }, []);

  const loadVerticalData = useCallback(async (slug: string, defaultName: string) => {
    if (!db) return;
    try {
      const snap = await getDoc(doc(db, COL_SITE_CONTENT, slug));
      const parsed = snap.exists() ? parseDoc(snap.data() as Record<string, unknown>) : null;
      if (parsed) {
        const rawImages = Array.isArray(parsed.images) ? (parsed.images as { img?: string }[]) : [];
        const extracted = rawImages
          .map(img => img.img || '')
          .filter(v => v.startsWith('http') || v.startsWith('data:image/') || v.startsWith('firestore-image://'));
        const paddedCovers = [extracted[0] || '', extracted[1] || '', extracted[2] || ''];
        setVerticalData({
          name: (parsed.title as string) || defaultName,
          subtitle: (parsed.subtitle as string) || '',
          heading: (parsed.heading as string) || `Welcome to ${defaultName}`,
          paragraph: (parsed.paragraph as string) || '',
          covers: paddedCovers,
          reviews: Array.isArray(parsed.reviews) ? (parsed.reviews as Review[]) : [],
          faqs: Array.isArray(parsed.faqs)
            ? (parsed.faqs as { question: string; answer: string }[])
            : [],
          videoLink: (parsed.videoLink as string) || '',
          buttonText: (parsed.buttonText as string) || '',
          buttonLink: (parsed.buttonLink as string) || '',
        });
        return;
      }
    } catch {
      /* fallback below */
    }
    setVerticalData({
      name: defaultName,
      subtitle: 'Guided mindfulness practices tailored for you.',
      heading: `Welcome to ${defaultName}`,
      paragraph: 'Connect with your authentic self...',
      covers: ['', '', ''],
      reviews: [],
      faqs: [],
      videoLink: '',
      buttonText: '',
      buttonLink: '',
    });
  }, []);

  const loadHomeContent = useCallback(async () => {
    if (!db) return;
    try {
      const snap = await getDoc(doc(db, COL_SITE_CONTENT, 'home'));
      const parsed = snap.exists() ? parseDoc(snap.data() as Record<string, unknown>) : null;
      if (parsed) {
        setHomeHeading((parsed.heading as string) || 'A Holistic Approach to Mind Wellness');
        setHomeParagraph((parsed.paragraph as string) || '');
        setLogoUrl((parsed.logoUrl as string) || '');
        setHomeVideoLink((parsed.videoLink as string) || '');
      }
    } catch {
      /* not saved yet */
    }
  }, []);

  const loadPages = useCallback(async () => {
    if (!db) return;
    try {
      const snap = await getDocs(collection(db, COL_PAGES));
      setPages(
        snap.docs.map(docSnap => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            slug: (d.slug as string) || '',
            title: (d.title as string) || '',
            content: (d.content as string) || '',
            image: (d.image as string) || '',
          };
        })
      );
    } catch {
      /* not saved yet */
    }
  }, []);

  const loadAutomationConfigs = useCallback(async () => {
    if (!db) return;
    try {
      const snap = await getDoc(doc(db, COL_SITE_CONTENT, 'automations'));
      const parsed = snap.exists() ? parseDoc(snap.data() as Record<string, unknown>) : null;
      if (parsed) {
        if (typeof parsed.greetingPrefix === 'string') setGreetingPrefix(parsed.greetingPrefix);
        if (typeof parsed.contactAutoMessage === 'string') {
          setContactAutoMessage(parsed.contactAutoMessage);
        }
      }
    } catch {
      /* no config yet */
    }
  }, []);

  const loadPopupConfig = useCallback(async () => {
    if (!db) return;
    try {
      const snap = await getDoc(doc(db, COL_SITE_CONTENT, 'popup_settings'));
      const p = snap.exists() ? parseDoc(snap.data() as Record<string, unknown>) : null;
      if (p) {
        if (typeof p.title === 'string') setTestTitle(p.title);
        if (typeof p.content === 'string') setTestContent(p.content);
        if (typeof p.btnText === 'string') setTestBtnText(p.btnText);
        const legacyDefault =
          typeof p.showCarouselTitles === 'boolean' ? p.showCarouselTitles : true;
        setShowCarouselNames(
          typeof p.showCarouselNames === 'boolean' ? p.showCarouselNames : legacyDefault
        );
        setShowCarouselButtons(
          typeof p.showCarouselButtons === 'boolean' ? p.showCarouselButtons : legacyDefault
        );
        if (typeof p.link === 'string') setTestLink(p.link);
        if (typeof p.image === 'string') setPopupImage(p.image);
      }
    } catch (err) {
      console.error('Failed to load popup/carousel settings:', err);
      setCarouselToggleError('Failed to load saved toggle settings: ' + getErrorMessage(err));
    }
  }, []);

  const loadAnnouncementConfig = useCallback(async () => {
    if (!db) return;
    try {
      const snap = await getDoc(doc(db, COL_SITE_CONTENT, 'announcement'));
      const parsed = snap.exists() ? parseDoc(snap.data() as Record<string, unknown>) : null;
      if (parsed) {
        setAnnouncementText((parsed.text as string) || '');
        setAnnouncementLink((parsed.link as string) || '');
        setAnnouncementStatus((parsed.status as string) || 'active');
      }
    } catch {
      /* no announcement saved yet */
    }
  }, []);

  const loadSocialLinks = useCallback(async () => {
    if (!db) return;
    try {
      const snap = await getDocs(collection(db, COL_SOCIALS));
      const map: Record<string, string> = {
        facebook: '',
        linkedin: '',
        twitter: '',
        instagram: '',
        youtube: '',
        google: '',
      };
      snap.docs.forEach(docSnap => {
        const d = docSnap.data();
        const key = (d.platform as string)?.toLowerCase() || docSnap.id.toLowerCase();
        if (key in map) map[key] = (d.url as string) || '';
      });
      setSocialLinks(map);
    } catch {
      /* no socials yet */
    }
  }, []);

  // Loaders after auth check succeeds
  useEffect(() => {
    if (!authChecked) return;
    const loadAll = async () => {
      await Promise.all([
        fetchBlogs(),
        loadAutomationConfigs(),
        loadAnnouncementConfig(),
        loadPopupConfig(),
        loadSocialLinks(),
        loadPages(),
        loadHomeContent(),
      ]);
    };
    void Promise.resolve().then(loadAll);
  }, [
    authChecked,
    fetchBlogs,
    loadAutomationConfigs,
    loadAnnouncementConfig,
    loadPopupConfig,
    loadSocialLinks,
    loadPages,
    loadHomeContent,
  ]);

  useEffect(() => {
    if (!authChecked) return;
    void Promise.resolve().then(() => loadVerticalData(selectedVertical.id, selectedVertical.name));
  }, [authChecked, selectedVertical, loadVerticalData]);

  // Clear compression/upload status messages when switching verticals or tabs
  useEffect(() => {
    void Promise.resolve().then(() => setImageFeedbackMap({}));
  }, [selectedVertical.id, activeTab]);

  const handleToggleCarouselSettings = async (field: 'names' | 'buttons', checked: boolean) => {
    if (!db) {
      setCarouselToggleStatus('');
      setCarouselToggleError('Firebase is not configured — toggle was not saved.');
      return;
    }

    const fieldKey = field === 'names' ? 'showCarouselNames' : 'showCarouselButtons';
    const prevValue = field === 'names' ? showCarouselNames : showCarouselButtons;

    setCarouselToggleError('');
    setCarouselToggleStatus('Saving...');
    if (field === 'names') {
      setShowCarouselNames(checked);
    } else {
      setShowCarouselButtons(checked);
    }

    try {
      await setDoc(
        doc(db, COL_SITE_CONTENT, 'popup_settings'),
        { [fieldKey]: checked },
        { merge: true }
      );
      invalidateCmsCache('site_content:popup_settings');
      setCarouselToggleStatus(
        `Saved: ${field === 'names' ? 'Vertical names & sublines' : '"Learn More" buttons'} ${checked ? 'shown' : 'hidden'}.`
      );
    } catch (err) {
      // Revert optimistic UI update if the Firestore write fails
      if (field === 'names') {
        setShowCarouselNames(prevValue);
      } else {
        setShowCarouselButtons(prevValue);
      }
      setCarouselToggleStatus('');
      const msg = 'Failed to save toggle: ' + getErrorMessage(err);
      setCarouselToggleError(msg);
      console.error(msg, err);
    }
  };

  const savePopupConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    try {
      const cleanImage = normalizeImageUrl(popupImage);
      await setDoc(
        doc(db, COL_SITE_CONTENT, 'popup_settings'),
        {
          title: testTitle,
          content: testContent,
          btnText: testBtnText,
          link: testLink,
          image: cleanImage,
          showCarouselNames,
          showCarouselButtons,
        },
        { merge: true }
      );
      setPopupImage(cleanImage);
      invalidateCmsCache('site_content:popup_settings');
      alert('Popup Setting configuration saved.');
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  const saveVertical = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    try {
      const normalizedCovers = verticalData.covers.map(c => normalizeImageUrl(c)).filter(Boolean);
      const payload = {
        title: verticalData.name,
        subtitle: verticalData.subtitle || '',
        heading: verticalData.heading,
        paragraph: verticalData.paragraph,
        videoLink: verticalData.videoLink || '',
        images: normalizedCovers.map(c => ({
          title: verticalData.name,
          subtitle: verticalData.subtitle || '',
          img: c,
        })),
        reviews: verticalData.reviews.map(r => ({
          ...r,
          img: r.img ? normalizeImageUrl(r.img) : '',
        })),
        faqs: verticalData.faqs || [],
        buttonText: verticalData.buttonText || '',
        buttonLink: verticalData.buttonLink || '',
      };

      await setDoc(doc(db, COL_SITE_CONTENT, selectedVertical.id), payload);
      invalidateCmsCache(`site_content:${selectedVertical.id}`);
      alert('Vertical Layout successfully saved!');
    } catch (err) {
      alert(`Error: ${getErrorMessage(err)}`);
    }
  };

  const addReview = () =>
    setVerticalData(prev => ({ ...prev, reviews: [...prev.reviews, { text: '', author: '', img: '' }] }));
  const updateReview = (index: number, key: 'text' | 'author' | 'img', value: string) => {
    const newReviews = [...verticalData.reviews];
    newReviews[index] = { ...newReviews[index], [key]: value };
    setVerticalData({ ...verticalData, reviews: newReviews });
  };
  const removeReview = (index: number) => {
    setVerticalData(prev => ({ ...prev, reviews: prev.reviews.filter((_, i) => i !== index) }));
  };

  const saveAutomations = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    try {
      await setDoc(
        doc(db, COL_SITE_CONTENT, 'automations'),
        { greetingPrefix, contactAutoMessage },
        { merge: true }
      );
      alert('Form automation settings saved.');
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  const saveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !editingBlog) return;
    try {
      const cleanImage = normalizeImageUrl(editingBlog.image);
      if (editingBlog.id === 'new') {
        await addDoc(collection(db, COL_BLOGS), {
          title: editingBlog.title,
          content: editingBlog.content,
          date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' }),
          image: cleanImage,
          tags: editingBlog.tags || '',
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, COL_BLOGS, editingBlog.id as string), {
          title: editingBlog.title,
          content: editingBlog.content,
          image: cleanImage,
          tags: editingBlog.tags || '',
          updatedAt: serverTimestamp(),
        });
      }
      await fetchBlogs();
      invalidateCmsCache('blog');
      setEditingBlog(null);
    } catch (err) {
      alert('Failed to save Blog! ' + getErrorMessage(err));
    }
  };

  const savePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !editingPage) return;
    try {
      const payload = {
        slug: editingPage.slug,
        title: editingPage.title,
        content: editingPage.content,
        image: normalizeImageUrl(editingPage.image),
      };
      if (editingPage.id && editingPage.id !== 'new') {
        await updateDoc(doc(db, COL_PAGES, editingPage.id), payload);
      } else {
        await addDoc(collection(db, COL_PAGES), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setEditingPage(null);
      invalidateCmsCache('page');
      loadPages();
      alert('Page saved successfully!');
    } catch (err) {
      alert('Error: ' + getErrorMessage(err));
    }
  };

  const deletePage = async (id: string) => {
    if (!db || !confirm('Are you sure you want to delete this page?')) return;
    try {
      await deleteDoc(doc(db, COL_PAGES, id));
      invalidateCmsCache('page');
      setPages(prev => prev.filter(p => p.id !== id));
    } catch (err) {
      alert('Error: ' + getErrorMessage(err));
    }
  };

  const deleteBlog = async (id: string) => {
    if (!db || !confirm('Delete blog?')) return;
    try {
      await deleteDoc(doc(db, COL_BLOGS, id));
      invalidateCmsCache('blog');
      await fetchBlogs();
    } catch (err) {
      console.error('Failed to delete blog:', err);
      alert('Failed to delete blog: ' + getErrorMessage(err));
    }
  };

  // Temporary one-click initializer: creates missing Firestore docs without overwriting existing edits
  const handleSeedDatabase = async () => {
    if (!db) {
      setSeedMessage('Error: Firebase is not configured.');
      return;
    }
    setSeeding(true);
    setSeedMessage('Initializing Firestore collections...');
    let created = 0;
    let skipped = 0;

    try {
      const seedGroup = async (
        colName: string,
        entries: Record<string, Record<string, unknown>>,
        addTimestamp = false
      ) => {
        for (const [docId, data] of Object.entries(entries)) {
          const ref = doc(db!, colName, docId);
          const existing = await getDoc(ref);
          if (existing.exists()) {
            skipped += 1;
            continue;
          }
          await setDoc(
            ref,
            addTimestamp ? { ...data, createdAt: serverTimestamp() } : data,
            { merge: true }
          );
          created += 1;
        }
      };

      await seedGroup(COL_SITE_CONTENT, SEED_SITE_CONTENT);
      await seedGroup(COL_BLOGS, SEED_BLOGS, true);
      await seedGroup(COL_PAGES, SEED_PAGES, true);
      await seedGroup(COL_SOCIALS, SEED_SOCIALS);
      invalidateCmsCache();

      await Promise.all([
        fetchBlogs(),
        loadAutomationConfigs(),
        loadAnnouncementConfig(),
        loadPopupConfig(),
        loadSocialLinks(),
        loadPages(),
        loadHomeContent(),
        loadVerticalData(selectedVertical.id, selectedVertical.name),
      ]);

      setSeedMessage(
        `Done! Created ${created} document(s), skipped ${skipped} existing document(s).`
      );
    } catch (err) {
      console.error('Seed failed:', err);
      setSeedMessage('Seed failed: ' + getErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  // Temporary test lead button to verify Firestore `leads` collection + Google Sheets webhook
  const handleSendTestLead = async () => {
    setTestingLead(true);
    setTestLeadMessage('Sending test lead...');

    const payload = {
      name: 'Test Lead (Admin)',
      email: 'test@example.com',
      phone: '+1 000 000 0000',
      enquiry_for: 'myself',
      enquiry_type: 'services',
      user_message: 'Automated test lead from /admin/dashboard to verify Firestore and Google Sheets.',
      submitted_at: new Date().toISOString(),
    };

    const results: string[] = [];

    if (db) {
      try {
        await addDoc(collection(db, COL_LEADS), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        results.push('Firestore `leads`: OK');
      } catch (err) {
        results.push(`Firestore \`leads\`: FAILED (${getErrorMessage(err)})`);
      }
    } else {
      results.push('Firestore `leads`: skipped (Firebase not configured)');
    }

    const webhookUrl = process.env.NEXT_PUBLIC_GOOGLE_SHEETS_WEBHOOK_URL;
    if (webhookUrl && !webhookUrl.includes('YOUR_SCRIPT_ID')) {
      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        results.push('Google Sheets webhook: OK');
      } catch (err) {
        results.push(`Google Sheets webhook: FAILED (${getErrorMessage(err)})`);
      }
    } else {
      results.push('Google Sheets webhook: skipped (set NEXT_PUBLIC_GOOGLE_SHEETS_WEBHOOK_URL in .env.local)');
    }

    setTestLeadMessage(results.join(' • '));
    setTestingLead(false);
  };

  if (!authChecked) {
    return (
      <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
        <p>Checking authentication...</p>
      </div>
    );
  }

  return (
    <div className={`container ${styles.dashboard}`}>
      <div className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <h3>Admin Panel</h3>
        </div>
        <nav className={styles.sidebarNav}>
          <button
            className={`${styles.navItem} ${activeTab === 'siteSetup' ? styles.activeNav : ''}`}
            onClick={() => setActiveTab('siteSetup')}
          >
            <Settings size={18} /> Vertical Formats
          </button>
          <button
            className={`${styles.navItem} ${activeTab === 'automations' ? styles.activeNav : ''}`}
            onClick={() => setActiveTab('automations')}
          >
            <MessageSquare size={18} /> Automations
          </button>
          <button
            className={`${styles.navItem} ${activeTab === 'pages' ? styles.activeNav : ''}`}
            onClick={() => setActiveTab('pages')}
          >
            <FileText size={18} /> Legal Pages
          </button>
          <button
            className={`${styles.navItem} ${activeTab === 'socials' ? styles.activeNav : ''}`}
            onClick={() => setActiveTab('socials')}
          >
            <MessageSquare size={18} /> Social Links
          </button>
          <button
            className={`${styles.navItem} ${activeTab === 'blogs' ? styles.activeNav : ''}`}
            onClick={() => setActiveTab('blogs')}
          >
            <FileText size={18} /> Manage Blogs
          </button>
          <button
            className={`${styles.navItem} ${activeTab === 'announcements' ? styles.activeNav : ''}`}
            onClick={() => setActiveTab('announcements')}
          >
            <Megaphone size={18} /> Announcements
          </button>
          <button
            className={`${styles.navItem} ${activeTab === 'mindfulness' ? styles.activeNav : ''}`}
            onClick={() => setActiveTab('mindfulness')}
          >
            <FileText size={18} /> Popup Setting
          </button>
        </nav>
        <button className={styles.logoutBtn} onClick={handleLogout}>
          <LogOut size={18} /> Logout
        </button>
      </div>

      <div className={styles.mainContent}>
        {/* Temporary Setup Utilities Card (safe to remove after initial setup) */}
        <div
          className={`glass ${styles.formCard}`}
          style={{
            marginBottom: '1.5rem',
            border: '1px dashed var(--accent)',
            padding: '1rem 1.25rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <strong style={{ display: 'block', fontSize: '0.95rem' }}>
                Temporary Setup Tools
              </strong>
              <span style={{ fontSize: '0.85rem', opacity: 0.85 }}>
                Creates missing starter docs using <code>merge: true</code> (skips existing docs so edits are never overwritten).
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSeedDatabase}
                disabled={seeding}
              >
                <Database size={16} /> {seeding ? 'Seeding...' : 'Initialize / Seed Database'}
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={handleSendTestLead}
                disabled={testingLead}
              >
                <Send size={16} /> {testingLead ? 'Sending...' : 'Send Test Lead'}
              </button>
            </div>
          </div>
          {seedMessage && (
            <p style={{ marginTop: '0.75rem', fontSize: '0.85rem', fontWeight: 500 }}>
              {seedMessage}
            </p>
          )}
          {testLeadMessage && (
            <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', fontWeight: 500 }}>
              {testLeadMessage}
            </p>
          )}
        </div>

        {/* 1. CMS VERTICAL SETUP TAB */}
        {activeTab === 'siteSetup' && (
          <div className={styles.tabContent}>
            <h2 className="title-gradient">Manage Vertical Layouts</h2>
            <p style={{ color: 'var(--foreground)', marginBottom: '2rem' }}>
              Control the individualized structure of your 4 unique mind paths.
            </p>

            {/* Homepage Content Editor */}
            <div className={`glass ${styles.formCard}`}>
              <h3 style={{ marginBottom: '1.5rem' }}>Global &amp; Homepage Settings</h3>

              <div
                className={styles.formGroup}
                style={{
                  flexDirection: 'column',
                  gap: '1rem',
                  marginBottom: '1.5rem',
                  padding: '1rem',
                  background: 'rgba(255,255,255,0.05)',
                  borderRadius: '8px',
                  borderBottom: '1px solid var(--card-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    id="showCarouselNames"
                    checked={showCarouselNames}
                    onChange={e => handleToggleCarouselSettings('names', e.target.checked)}
                    style={{ width: '1.2rem', height: '1.2rem' }}
                  />
                  <label htmlFor="showCarouselNames" style={{ margin: 0, cursor: 'pointer' }}>
                    Show vertical names &amp; sublines
                  </label>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    id="showCarouselButtons"
                    checked={showCarouselButtons}
                    onChange={e => handleToggleCarouselSettings('buttons', e.target.checked)}
                    style={{ width: '1.2rem', height: '1.2rem' }}
                  />
                  <label htmlFor="showCarouselButtons" style={{ margin: 0, cursor: 'pointer' }}>
                    Show &quot;Learn More&quot; buttons
                  </label>
                </div>
                {carouselToggleStatus && (
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#16a34a', fontWeight: 500 }}>
                    {carouselToggleStatus}
                  </p>
                )}
                {carouselToggleError && (
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#ef4444', fontWeight: 500 }}>
                    {carouselToggleError}
                  </p>
                )}
              </div>

              <form
                className={styles.form}
                onSubmit={async e => {
                  e.preventDefault();
                  if (!db) return;
                  try {
                    const cleanLogo = normalizeImageUrl(logoUrl);
                    await setDoc(
                      doc(db, COL_SITE_CONTENT, 'home'),
                      {
                        heading: homeHeading,
                        paragraph: homeParagraph,
                        logoUrl: cleanLogo,
                        videoLink: homeVideoLink,
                      },
                      { merge: true }
                    );
                    setLogoUrl(cleanLogo);
                    invalidateCmsCache('site_content:home');
                    alert('Homepage content saved!');
                  } catch (err) {
                    alert('Error: ' + getErrorMessage(err));
                  }
                }}
              >
                <div className={styles.formGroup}>
                  <FirestoreImageField
                    key="home:logo"
                    scopeKey="home:logo"
                    status={imageFeedbackMap['home:logo']?.status}
                    error={imageFeedbackMap['home:logo']?.error}
                    onStatusChange={handleImageFeedbackChange}
                    label="Site Logo (Top Left Navbar — auto-compressed for Firestore)"
                    value={logoUrl}
                    onChange={setLogoUrl}
                    placeholder="https://... (fallback URL)"
                    previewStyle={{ objectFit: 'contain', background: 'rgba(255,255,255,0.06)' }}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Section Heading (Optional)</label>
                  <input type="text" value={homeHeading} onChange={e => setHomeHeading(e.target.value)} />
                </div>
                <div className={styles.formGroup}>
                  <label>Body Paragraph (Optional)</label>
                  <textarea
                    rows={5}
                    value={homeParagraph}
                    onChange={e => setHomeParagraph(e.target.value)}
                    placeholder="Describe your mission and services..."
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>YouTube Video Link (Optional)</label>
                  <input
                    type="url"
                    value={homeVideoLink}
                    onChange={e => setHomeVideoLink(e.target.value)}
                    placeholder="https://youtube.com/watch?v=..."
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                  Save Homepage Content
                </button>
              </form>
            </div>

            <div className={`glass ${styles.formCard}`} style={{ marginTop: '2rem' }}>
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
                {VERTICALS.map(v => (
                  <button
                    key={v.id}
                    type="button"
                    className={`btn ${selectedVertical.id === v.id ? 'btn-primary' : 'btn-accent'}`}
                    onClick={() => setSelectedVertical(v)}
                  >
                    {v.name}
                  </button>
                ))}
              </div>

              <form className={styles.form} onSubmit={saveVertical}>
                <div className={styles.formGroup}>
                  <label>Vertical Name</label>
                  <input
                    type="text"
                    value={verticalData.name}
                    onChange={e => setVerticalData({ ...verticalData, name: e.target.value })}
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Homepage Card Subline (Optional)</label>
                  <input
                    type="text"
                    value={verticalData.subtitle || ''}
                    onChange={e => setVerticalData({ ...verticalData, subtitle: e.target.value })}
                    placeholder="Guided mindfulness practices tailored for you..."
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Action Button Text (Optional)</label>
                  <input
                    type="text"
                    value={verticalData.buttonText || ''}
                    onChange={e => setVerticalData({ ...verticalData, buttonText: e.target.value })}
                    placeholder="e.g. Book a Session"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Action Button Link (Optional)</label>
                  <input
                    type="url"
                    value={verticalData.buttonLink || ''}
                    onChange={e => setVerticalData({ ...verticalData, buttonLink: e.target.value })}
                    placeholder="https://calendly.com/..."
                  />
                </div>
                <hr style={{ borderColor: 'var(--card-border)', margin: '2rem 0' }} />
                <div className={styles.formGroup}>
                  <label>Hero Heading</label>
                  <input
                    type="text"
                    value={verticalData.heading}
                    onChange={e => setVerticalData({ ...verticalData, heading: e.target.value })}
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Content Paragraph</label>
                  <textarea
                    rows={4}
                    value={verticalData.paragraph}
                    onChange={e => setVerticalData({ ...verticalData, paragraph: e.target.value })}
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>YouTube Video Link (Optional)</label>
                  <input
                    type="url"
                    value={verticalData.videoLink || ''}
                    onChange={e => setVerticalData({ ...verticalData, videoLink: e.target.value })}
                    placeholder="https://youtube.com/watch?v=..."
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>
                    Cover Images{' '}
                    <span style={{ fontSize: '0.8rem', color: 'var(--foreground)', fontWeight: 400 }}>
                      (Recommended ratio 2.63:1, e.g. 1200×456 — compressed &amp; stored in Firestore)
                    </span>
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {[0, 1, 2].map(idx => {
                      const scopeKey = `${selectedVertical.id}:cover-${idx}`;
                      return (
                        <FirestoreImageField
                          key={scopeKey}
                          scopeKey={scopeKey}
                          status={imageFeedbackMap[scopeKey]?.status}
                          error={imageFeedbackMap[scopeKey]?.error}
                          onStatusChange={handleImageFeedbackChange}
                          label={`Cover Image ${idx + 1}`}
                          value={verticalData.covers[idx] || ''}
                          onChange={val =>
                            setVerticalData(prev => {
                              const next = [...prev.covers];
                              next[idx] = val;
                              return { ...prev, covers: next };
                            })
                          }
                          placeholder={`Cover Image ${idx + 1} fallback URL (https://...)`}
                        />
                      );
                    })}
                  </div>
                </div>

                <h4
                  style={{
                    marginTop: '2rem',
                    marginBottom: '1rem',
                    borderBottom: '1px solid var(--card-border)',
                    paddingBottom: '0.5rem',
                  }}
                >
                  Featured Reviews
                </h4>
                {verticalData.reviews.map((r, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem',
                      marginBottom: '1.5rem',
                      padding: '1rem',
                      background: 'var(--background-alt)',
                      border: '1px solid var(--card-border)',
                      borderRadius: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                      <textarea
                        rows={2}
                        style={{ flex: 2 }}
                        value={r.text}
                        onChange={e => updateReview(i, 'text', e.target.value)}
                        placeholder="Review Text..."
                        required
                      />
                      <input
                        type="text"
                        style={{ flex: 1 }}
                        value={r.author}
                        onChange={e => updateReview(i, 'author', e.target.value)}
                        placeholder="Author"
                        required
                      />
                      <button
                        type="button"
                        className="btn btn-accent"
                        onClick={() => removeReview(i)}
                        style={{ color: '#ef4444' }}
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                    <FirestoreImageField
                      key={`${selectedVertical.id}:review-${i}`}
                      scopeKey={`${selectedVertical.id}:review-${i}`}
                      status={imageFeedbackMap[`${selectedVertical.id}:review-${i}`]?.status}
                      error={imageFeedbackMap[`${selectedVertical.id}:review-${i}`]?.error}
                      onStatusChange={handleImageFeedbackChange}
                      label="Reviewer Image (Optional)"
                      value={r.img || ''}
                      onChange={val => updateReview(i, 'img', val)}
                      placeholder="https://... (fallback URL)"
                      previewStyle={{ width: '48px', height: '48px', borderRadius: '50%' }}
                    />
                  </div>
                ))}
                <button type="button" className="btn btn-accent" onClick={addReview} style={{ marginBottom: '1rem' }}>
                  <Plus size={16} /> Add Review
                </button>

                <div style={{ marginTop: '1rem' }}>
                  <div style={{ marginTop: '2rem', marginBottom: '2rem' }}>
                    <h4 style={{ marginBottom: '1rem', color: 'var(--foreground)' }}>Frequently Asked Questions</h4>
                    {(verticalData.faqs || []).map((faq, i) => (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.5rem',
                          marginBottom: '1rem',
                          padding: '1rem',
                          background: 'var(--background-alt)',
                          border: '1px solid var(--card-border)',
                          borderRadius: '8px',
                        }}
                      >
                        <input
                          type="text"
                          placeholder="Question"
                          value={faq.question}
                          onChange={e => {
                            const f = [...(verticalData.faqs || [])];
                            f[i] = { ...f[i], question: e.target.value };
                            setVerticalData({ ...verticalData, faqs: f });
                          }}
                          style={{
                            background: 'transparent',
                            color: 'var(--foreground)',
                            padding: '0.5rem',
                            border: '1px solid var(--card-border)',
                            borderRadius: '4px',
                            width: '100%',
                          }}
                        />
                        <textarea
                          placeholder="Answer"
                          rows={2}
                          value={faq.answer}
                          onChange={e => {
                            const f = [...(verticalData.faqs || [])];
                            f[i] = { ...f[i], answer: e.target.value };
                            setVerticalData({ ...verticalData, faqs: f });
                          }}
                          style={{
                            background: 'transparent',
                            color: 'var(--foreground)',
                            padding: '0.5rem',
                            border: '1px solid var(--card-border)',
                            borderRadius: '4px',
                            width: '100%',
                            resize: 'vertical',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setVerticalData(prev => ({
                              ...prev,
                              faqs: (prev.faqs || []).filter((_, idx) => idx !== i),
                            }))
                          }
                          style={{
                            alignSelf: 'flex-start',
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            fontSize: '0.875rem',
                          }}
                        >
                          Remove FAQ
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn btn-accent"
                      onClick={() =>
                        setVerticalData(prev => ({
                          ...prev,
                          faqs: [...(prev.faqs || []), { question: '', answer: '' }],
                        }))
                      }
                    >
                      + Add FAQ
                    </button>
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Save Changes to {selectedVertical.name}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SOCIAL LINKS TAB */}
        {activeTab === 'socials' && (
          <div className={styles.tabContent}>
            <h2 className="title-gradient">Social Media &amp; Footer Links</h2>
            <div className={`glass ${styles.formCard}`} style={{ marginTop: '2rem' }}>
              <h3 style={{ marginBottom: '1rem' }}>Social Networks</h3>
              <p style={{ color: 'var(--foreground)', marginBottom: '2rem' }}>
                These icons appear on the right side of the main footer.
              </p>
              <form
                className={styles.form}
                onSubmit={async e => {
                  e.preventDefault();
                  if (!db) return;
                  const socials = ['Facebook', 'LinkedIn', 'Twitter', 'Instagram', 'YouTube', 'Google'];
                  const abbrs = ['FB', 'IN', 'TW', 'IG', 'YT', 'GO'];
                  const keys = ['facebook', 'linkedin', 'twitter', 'instagram', 'youtube', 'google'];
                  try {
                    for (let i = 0; i < socials.length; i++) {
                      const url = socialLinks[keys[i]];
                      if (!url || url.trim() === '') {
                        try {
                          await deleteDoc(doc(db, COL_SOCIALS, keys[i]));
                        } catch {
                          /* ignore if already deleted */
                        }
                        continue;
                      }
                      await setDoc(doc(db, COL_SOCIALS, keys[i]), {
                        platform: socials[i],
                        url,
                        abbreviation: abbrs[i],
                      });
                    }
                    alert('Social Links saved!');
                    invalidateCmsCache('socials:');
                  } catch (err) {
                    alert('Error: ' + getErrorMessage(err));
                  }
                }}
              >
                {[
                  ['Facebook', 'facebook'],
                  ['LinkedIn', 'linkedin'],
                  ['Twitter / X', 'twitter'],
                  ['Instagram', 'instagram'],
                  ['YouTube', 'youtube'],
                  ['Google', 'google'],
                ].map(([label, key]) => (
                  <div key={key} className={styles.formGroup}>
                    <label>{label} URL</label>
                    <input
                      type="url"
                      value={socialLinks[key] || ''}
                      onChange={e => setSocialLinks(prev => ({ ...prev, [key]: e.target.value }))}
                      placeholder={`https://${key === 'twitter' ? 'x' : key}.com/...`}
                    />
                  </div>
                ))}
                <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                  Save Social Links
                </button>
              </form>
            </div>
          </div>
        )}

        {/* AUTOMATIONS TAB */}
        {activeTab === 'automations' && (
          <div className={styles.tabContent}>
            <h2 className="title-gradient">Form Automations</h2>
            <p style={{ color: 'var(--foreground)', marginBottom: '2rem' }}>
              Configure the automated email copy referenced when leads are sent via Google Sheets.
            </p>

            <div className={`glass ${styles.formCard}`}>
              <form className={styles.form} onSubmit={saveAutomations}>
                <div className={styles.formGroup}>
                  <label>Global Greeting Prefix (e.g. Hey, Hello, Dear)</label>
                  <input
                    type="text"
                    value={greetingPrefix}
                    onChange={e => setGreetingPrefix(e.target.value)}
                    placeholder="Hey"
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Auto-Response: General Contact Leads</label>
                  <textarea
                    rows={4}
                    value={contactAutoMessage}
                    onChange={e => setContactAutoMessage(e.target.value)}
                    placeholder="Email response for contact form leads..."
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ marginTop: '1.5rem' }}>
                  Save Configuration
                </button>
              </form>
            </div>
          </div>
        )}

        {/* POPUP SETTING TAB */}
        {activeTab === 'mindfulness' && (
          <div className={styles.tabPane}>
            <div className={styles.header}>
              <h2>Popup Setting</h2>
              <p>Configure the Lead Generation Popup that appears on the homepage after 15 seconds.</p>
            </div>

            <div className={`glass ${styles.formCard}`}>
              <form className={styles.form} onSubmit={savePopupConfig}>
                <div className={styles.formGroup}>
                  <label>Popup Title</label>
                  <input type="text" value={testTitle} onChange={e => setTestTitle(e.target.value)} />
                </div>
                <div className={styles.formGroup}>
                  <label>Popup Description</label>
                  <textarea rows={4} value={testContent} onChange={e => setTestContent(e.target.value)} />
                </div>

                <div className={styles.formGroup}>
                  <FirestoreImageField
                    key="popup:image"
                    scopeKey="popup:image"
                    status={imageFeedbackMap['popup:image']?.status}
                    error={imageFeedbackMap['popup:image']?.error}
                    onStatusChange={handleImageFeedbackChange}
                    label={
                      <>
                        Popup Image (Optional){' '}
                        <span style={{ fontSize: '0.8rem', color: 'var(--foreground)', fontWeight: 400 }}>
                          (Recommended ratio 2:1, e.g. 800×400)
                        </span>
                      </>
                    }
                    value={popupImage}
                    onChange={setPopupImage}
                    placeholder="https://... (fallback URL)"
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Button Text</label>
                  <input type="text" value={testBtnText} onChange={e => setTestBtnText(e.target.value)} />
                </div>
                <div className={styles.formGroup}>
                  <label>Redirecting Link (Google Form, Typeform, etc.)</label>
                  <input
                    type="url"
                    value={testLink}
                    onChange={e => setTestLink(e.target.value)}
                    placeholder="https://forms.google.com/..."
                  />
                </div>

                <button type="submit" className="btn btn-accent" style={{ marginTop: '1rem' }}>
                  <Save size={18} /> Save Settings
                </button>
              </form>
            </div>
          </div>
        )}

        {/* BLOGS CRUD TAB */}
        {activeTab === 'blogs' && (
          <div className={styles.tabContent}>
            <div className={styles.tabHeader}>
              <h2 className="title-gradient">Blog Management</h2>
              {!editingBlog && (
                <button
                  className="btn btn-primary"
                  onClick={() => setEditingBlog({ id: 'new', title: '', content: '', date: '', image: '', tags: '' })}
                >
                  <Plus size={18} /> New Post
                </button>
              )}
            </div>

            {editingBlog ? (
              <div className={`glass ${styles.formCard}`}>
                <h3 style={{ marginBottom: '1.5rem' }}>{editingBlog.id === 'new' ? 'Draft New Post' : 'Edit Post'}</h3>
                <form className={styles.form} onSubmit={saveBlog}>
                  <div className={styles.formGroup}>
                    <label>Blog Title</label>
                    <input
                      type="text"
                      value={editingBlog.title}
                      onChange={e => setEditingBlog({ ...editingBlog, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <FirestoreImageField
                      key={`blog:${editingBlog.id ?? 'new'}:image`}
                      scopeKey={`blog:${editingBlog.id ?? 'new'}:image`}
                      status={imageFeedbackMap[`blog:${editingBlog.id ?? 'new'}:image`]?.status}
                      error={imageFeedbackMap[`blog:${editingBlog.id ?? 'new'}:image`]?.error}
                      onStatusChange={handleImageFeedbackChange}
                      label={
                        <>
                          Cover Image (Optional){' '}
                          <span style={{ fontSize: '0.8rem', color: 'var(--foreground)', fontWeight: 400 }}>
                            (Recommended ratio 4:1, e.g. 1200×300)
                          </span>
                        </>
                      }
                      value={editingBlog.image || ''}
                      onChange={val => setEditingBlog({ ...editingBlog, image: val })}
                      placeholder="https://... (fallback URL)"
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Tags (comma separated, e.g. mindfulness, health)</label>
                    <input
                      type="text"
                      value={editingBlog.tags || ''}
                      onChange={e => setEditingBlog({ ...editingBlog, tags: e.target.value })}
                      placeholder="therapy, wellness"
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Content</label>
                    <textarea
                      rows={8}
                      value={editingBlog.content}
                      onChange={e => setEditingBlog({ ...editingBlog, content: e.target.value })}
                      required
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                    <button type="submit" className="btn btn-primary">
                      Save Post
                    </button>
                    <button type="button" className="btn btn-accent" onClick={() => setEditingBlog(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className={`glass ${styles.dataList}`}>
                {blogs.map(blog => (
                  <div key={blog.id} className={styles.dataItem}>
                    <div>
                      <h4 style={{ fontSize: '1.1rem' }}>{blog.title}</h4>
                      <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginTop: '0.2rem' }}>
                        Published • {blog.date}
                      </p>
                    </div>
                    <div className={styles.itemActions} style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-accent" onClick={() => setEditingBlog(blog)}>
                        <Edit size={16} />
                      </button>
                      <button
                        className="btn btn-accent"
                        onClick={() => deleteBlog(blog.id as string)}
                        style={{ color: '#ef4444' }}
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ANNOUNCEMENTS TAB */}
        {activeTab === 'announcements' && (
          <div className={styles.tabContent}>
            <h2 className="title-gradient">Announcement Banner</h2>
            <div className={`glass ${styles.formCard}`} style={{ marginTop: '2rem' }}>
              <form
                className={styles.form}
                onSubmit={async e => {
                  e.preventDefault();
                  if (!db) return;
                  try {
                    await setDoc(doc(db, COL_SITE_CONTENT, 'announcement'), {
                      text: announcementText,
                      link: announcementLink,
                      status: announcementStatus,
                    });
                    invalidateCmsCache('site_content:announcement');
                    alert('Announcement saved successfully!');
                  } catch (err) {
                    alert('Error: ' + getErrorMessage(err));
                  }
                }}
              >
                <div className={styles.formGroup}>
                  <label>Announcement Text</label>
                  <textarea
                    rows={2}
                    value={announcementText}
                    onChange={e => setAnnouncementText(e.target.value)}
                    placeholder="e.g. Join our upcoming seminar this Friday!"
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Redirect Link (URL when clicked)</label>
                  <input
                    type="url"
                    value={announcementLink}
                    onChange={e => setAnnouncementLink(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Status</label>
                  <select
                    value={announcementStatus}
                    onChange={e => setAnnouncementStatus(e.target.value)}
                    style={{ backgroundColor: 'var(--primary)', color: '#FFFFFF', padding: '0.75rem', borderRadius: '8px' }}
                  >
                    <option value="active">Active (Visible)</option>
                    <option value="inactive">Inactive (Hidden)</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                  Save Announcement
                </button>
              </form>
            </div>
          </div>
        )}

        {/* LEGAL PAGES TAB */}
        {activeTab === 'pages' && (
          <div className={styles.tabContent}>
            <div className={styles.tabHeader}>
              <h2 className="title-gradient">Legal Pages</h2>
              {!editingPage && (
                <button
                  className="btn btn-primary"
                  onClick={() => setEditingPage({ id: 'new', slug: '', title: '', content: '', image: '' })}
                >
                  <Plus size={18} /> Add Page
                </button>
              )}
            </div>

            {editingPage ? (
              <div className={`glass ${styles.formCard}`}>
                <h3 style={{ marginBottom: '1.5rem' }}>{editingPage.id === 'new' ? 'Create New Page' : 'Edit Page'}</h3>
                <form className={styles.form} onSubmit={savePage}>
                  <div className={styles.formGroup}>
                    <label>Page Title (e.g. Terms of Service, About Us)</label>
                    <input
                      type="text"
                      value={editingPage.title}
                      onChange={e => setEditingPage({ ...editingPage, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>URL Slug (e.g. terms, about-us)</label>
                    <input
                      type="text"
                      value={editingPage.slug}
                      onChange={e => setEditingPage({ ...editingPage, slug: e.target.value })}
                      required
                      placeholder="lowercase, no spaces"
                      pattern="[a-z0-9\-]+"
                      title="Lowercase letters, numbers, and dashes only"
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <FirestoreImageField
                      key={`page:${editingPage.id ?? 'new'}:image`}
                      scopeKey={`page:${editingPage.id ?? 'new'}:image`}
                      status={imageFeedbackMap[`page:${editingPage.id ?? 'new'}:image`]?.status}
                      error={imageFeedbackMap[`page:${editingPage.id ?? 'new'}:image`]?.error}
                      onStatusChange={handleImageFeedbackChange}
                      label={
                        <>
                          Cover Image (Optional){' '}
                          <span style={{ fontSize: '0.8rem', color: 'var(--foreground)', fontWeight: 400 }}>
                            (Recommended ratio 4:1, e.g. 1200×300)
                          </span>
                        </>
                      }
                      value={editingPage.image && editingPage.image !== 'null' ? editingPage.image : ''}
                      onChange={val => setEditingPage({ ...editingPage, image: val })}
                      placeholder="https://... (fallback URL)"
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Content</label>
                    <textarea
                      rows={10}
                      value={editingPage.content}
                      onChange={e => setEditingPage({ ...editingPage, content: e.target.value })}
                      required
                      placeholder="Enter content here..."
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                    <button type="submit" className="btn btn-primary">
                      Save Page
                    </button>
                    <button type="button" className="btn btn-accent" onClick={() => setEditingPage(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className={`glass ${styles.dataList}`}>
                {pages.map(p => (
                  <div key={p.id} className={styles.dataItem}>
                    <div>
                      <h4 style={{ fontSize: '1.1rem' }}>{p.title}</h4>
                      <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginTop: '0.2rem' }}>url: /{p.slug}</p>
                    </div>
                    <div className={styles.itemActions} style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-accent" onClick={() => setEditingPage(p)}>
                        <Edit size={16} />
                      </button>
                      <button
                        className="btn btn-accent"
                        onClick={() => deletePage(p.id as string)}
                        style={{
                          color: '#ef4444',
                          opacity: p.slug === 'about-me' ? 0.3 : 1,
                          cursor: p.slug === 'about-me' ? 'not-allowed' : 'pointer',
                        }}
                        disabled={p.slug === 'about-me'}
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                  </div>
                ))}
                {pages.length === 0 && (
                  <p style={{ color: '#94a3b8', fontStyle: 'italic', padding: '1rem 0' }}>
                    No pages created yet. Click &quot;Add Page&quot; to get started.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
