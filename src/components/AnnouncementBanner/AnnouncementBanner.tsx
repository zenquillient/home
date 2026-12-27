'use client';

import { useState, useEffect } from 'react';
import styles from './AnnouncementBanner.module.css';
import { X } from 'lucide-react';
import { fetchSiteContentDoc } from '@/lib/cms';

interface AnnouncementConfig {
  text: string;
  link: string;
  status: string;
}

export default function AnnouncementBanner() {
  const [isVisible, setIsVisible] = useState(false);
  const [config, setConfig] = useState<AnnouncementConfig | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchSiteContentDoc('announcement')
      .then(parsed => {
        if (cancelled || !parsed) return;
        const cfg = parsed as unknown as AnnouncementConfig;
        if (cfg.status === 'active' && cfg.text) {
          setConfig(cfg);
          setIsVisible(true);
        }
      })
      .catch(() => {
        // No announcement saved yet — stay hidden
      });
    return () => {
      cancelled = true;
    };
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
