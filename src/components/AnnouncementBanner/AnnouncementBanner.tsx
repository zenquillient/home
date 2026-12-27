'use client';

import { useState, useEffect } from 'react';
import styles from './AnnouncementBanner.module.css';
import { X } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db, COL_SITE_CONTENT } from '@/lib/firebase';

interface AnnouncementConfig {
  text: string;
  link: string;
  status: string;
}

export default function AnnouncementBanner() {
  const [isVisible, setIsVisible] = useState(false);
  const [config, setConfig] = useState<AnnouncementConfig | null>(null);

  useEffect(() => {
    if (!db) return;
    getDoc(doc(db, COL_SITE_CONTENT, 'announcement'))
      .then(snap => {
        if (!snap.exists()) return;
        const data = snap.data();
        const parsed: AnnouncementConfig =
          typeof data.content === 'string' ? JSON.parse(data.content) : (data as AnnouncementConfig);
        if (parsed.status === 'active' && parsed.text) {
          setConfig(parsed);
          setIsVisible(true);
        }
      })
      .catch(() => {
        // No announcement saved yet — stay hidden
      });
  }, []);

  if (!isVisible || !config) return null;

  const hasLink = config.link && config.link.startsWith('http');

  return (
    <div className={styles.banner}>
      {hasLink ? (
        <a
          href={config.link}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.text}
          style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: '3px' }}
        >
          {config.text}
        </a>
      ) : (
        <p className={styles.text}>{config.text}</p>
      )}
      <button
        className={styles.closeBtn}
        onClick={() => setIsVisible(false)}
        aria-label="Close Announcement"
      >
        <X size={16} />
      </button>
    </div>
  );
}
