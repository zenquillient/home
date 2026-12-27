'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import styles from '../blog.module.css';
import { ArrowLeft, Tag } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { doc, getDoc, type Timestamp } from 'firebase/firestore';
import { db, COL_BLOGS, resolveImageUrl } from '@/lib/firebase';
import { cachedFetch, DEFAULT_CMS_TTL_MS } from '@/lib/firestoreCache';

interface BlogMeta {
  title: string;
  content: string;
  date: string;
  imageRef?: string;
  tags: string;
}

interface BlogArticle extends BlogMeta {
  image?: string;
}

function formatDate(d: Record<string, unknown>): string {
  if (typeof d.date === 'string' && d.date) return d.date;
  const createdAt = d.createdAt as Timestamp | undefined;
  if (createdAt && typeof createdAt.toDate === 'function') {
    return createdAt.toDate().toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
  return '';
}

export default function BlogPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [blog, setBlog] = useState<BlogArticle | null>(null);
  const [loading, setLoading] = useState(Boolean(db));
  const [error, setError] = useState(db ? '' : 'Article not found or Firebase is not configured.');

  useEffect(() => {
    if (!db) return;
    let cancelled = false;

    cachedFetch<BlogMeta | null>(
      `blog:${slug}`,
      async () => {
        const snap = await getDoc(doc(db!, COL_BLOGS, slug));
        if (!snap.exists()) return null;
        const d = snap.data() as Record<string, unknown>;
        return {
          title: (d.title as string) || '',
          content: (d.content as string) || '',
          date: formatDate(d),
          imageRef: typeof d.image === 'string' && d.image ? d.image : undefined,
          tags: (d.tags as string) || '',
        };
      },
      { ttlMs: DEFAULT_CMS_TTL_MS, useSessionStorage: true }
    )
      .then(async meta => {
        if (!meta) {
          if (!cancelled) {
            setError('Article not found.');
            setLoading(false);
          }
          return;
        }
        // Show article content right away while resolving the hero image by ID
        if (!cancelled) {
          setBlog(meta);
          setLoading(false);
        }
        if (meta.imageRef) {
          const resolved = await resolveImageUrl(meta.imageRef);
          if (!cancelled && resolved) {
            setBlog({ ...meta, image: resolved });
          }
        }
      })
      .catch(err => {
        console.error('Failed to load blog', err);
        if (!cancelled) {
          setError('Article not found or could not be loaded.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className={`container ${styles.page}`}>
        <div className={styles.loading}>Loading article...</div>
      </div>
    );
  }

  if (error || !blog) {
    return (
      <div className={`container ${styles.page}`}>
        <h1>{error || 'Article not found'}</h1>
      </div>
    );
  }

  return (
    <article className={styles.articlePage}>
      <div className={styles.articleHero} style={{ position: 'relative', overflow: 'hidden', aspectRatio: '4/1', padding: 0 }}>
        {blog.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={blog.image} alt={blog.title} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', zIndex: 0 }} />
        )}
        <div style={{ position: 'absolute', zIndex: 2, top: '1rem', left: '1rem', right: '1rem', bottom: '1rem', pointerEvents: 'none' }}>
          <div style={{ pointerEvents: 'auto' }}>
            <Link href="/blog" className={styles.backLink} style={{ margin: 0 }}>
              <ArrowLeft size={16} /> Back to Blog
            </Link>
          </div>
          <div className={styles.heroText} style={{ position: 'absolute', bottom: 0, left: 0, margin: 0, padding: 0 }}>
            <span className={styles.date} style={{ display: 'block', marginBottom: '0.25rem' }}>{blog.date}</span>
            <h1 className={styles.articleTitle} style={{ margin: 0 }}>{blog.title}</h1>
          </div>
        </div>
      </div>

      <div className={`container ${styles.articleContainer}`}>
        <div className={styles.contentBody}>
          <ReactMarkdown>{blog.content}</ReactMarkdown>
        </div>

        {/* Tags Section */}
        {blog.tags && (
          <div style={{ marginTop: '3rem', padding: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Tag size={16} style={{ color: '#FFFFFF', marginRight: '0.5rem', alignSelf: 'center' }} />
            {blog.tags.split(',').map((tag: string, i: number) => (
              <span key={i} style={{ background: 'rgba(255,255,255,0.15)', color: '#FFFFFF', padding: '0.2rem 0.8rem', borderRadius: '16px', fontSize: '0.85rem' }}>
                #{tag.trim()}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
