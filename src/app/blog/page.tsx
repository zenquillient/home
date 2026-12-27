'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import styles from './blog.module.css';
import { ArrowRight } from 'lucide-react';
import { collection, getDocs, type Timestamp } from 'firebase/firestore';
import { db, COL_BLOGS, resolveImageUrl } from '@/lib/firebase';

interface Blog {
  id: string;
  title: string;
  content: string;
  date: string;
  image?: string;
  createdAtMs: number;
}

function getCreatedAtMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof (value as Timestamp).toMillis === 'function') {
    return (value as Timestamp).toMillis();
  }
  return 0;
}

export default function BlogListing() {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(Boolean(db));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!db) return;

    getDocs(collection(db, COL_BLOGS))
      .then(async snap => {
        const items: Blog[] = await Promise.all(
          snap.docs.map(async docSnap => {
            const d = docSnap.data();
            const createdAtMs = getCreatedAtMs(d.createdAt);
            return {
              id: docSnap.id,
              title: d.title || '',
              content: d.content || '',
              date:
                d.date ||
                (createdAtMs
                  ? new Date(createdAtMs).toLocaleDateString('en-IN', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })
                  : ''),
              image: d.image ? await resolveImageUrl(d.image) : undefined,
              createdAtMs,
            };
          })
        );
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setBlogs(items);
      })
      .catch(() => setError('Could not load blog posts. Please check Firestore rules and configuration.'))
      .finally(() => setLoading(false));
  }, []);

  const gradients = [
    'linear-gradient(135deg, rgba(49,82,62,0.1), rgba(107,142,35,0.1))',
    'linear-gradient(135deg, rgba(212,163,115,0.1), rgba(205,133,63,0.1))',
    'linear-gradient(135deg, rgba(218,165,32,0.1), rgba(49,82,62,0.1))',
    'linear-gradient(135deg, rgba(107,142,35,0.1), rgba(210,180,140,0.1))',
  ];

  return (
    <div className={`container ${styles.page}`}>
      <div className={styles.header}>
        <h1 className="title-gradient">Zenquillient Blog</h1>
        <p>Insights, stories, and guidance on your journey to inner peace.</p>
      </div>

      {loading ? (
        <div className={styles.loading}>Loading articles...</div>
      ) : error ? (
        <div className={styles.loading} style={{ color: '#ef4444' }}>{error}</div>
      ) : blogs.length === 0 ? (
        <div className={styles.loading}>No blog posts yet. Add some from the Admin Panel!</div>
      ) : (
        <div className={styles.blogGrid}>
          {blogs.map((blog, idx) => (
            <div key={blog.id} className={`glass ${styles.blogCard}`}>
              <div
                className={styles.cardImage}
                style={{
                  background: gradients[idx % gradients.length],
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {blog.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={blog.image}
                    alt={blog.title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )}
              </div>
              <div className={styles.cardContent}>
                <span className={styles.date}>{blog.date}</span>
                <h3>{blog.title}</h3>
                <Link href={`/blog/${blog.id}`} className={styles.readMore}>
                  Read Article <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
