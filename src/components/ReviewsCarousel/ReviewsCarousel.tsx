'use client';

import { useState, useEffect, useCallback, useRef, useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import styles from './ReviewsCarousel.module.css';
import type { Review } from '@/lib/cms';

interface Props {
  reviews: Review[];
}

const MAX_PREVIEW_CHARS = 250;

function truncateReview(text: string, maxChars = MAX_PREVIEW_CHARS): { truncated: boolean; preview: string } {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) {
    return { truncated: false, preview: trimmed };
  }

  let slice = trimmed.slice(0, maxChars);

  // Back up to the last whitespace at or before index maxChars so words are never cut
  const lastSpaceMatch = slice.search(/\s\S*$/);
  if (lastSpaceMatch > 0) {
    slice = slice.slice(0, lastSpaceMatch);
  }

  // Trim trailing whitespace and punctuation before the ellipsis
  slice = slice.replace(/[\s,;:.!?…—-]+$/, '');
  return { truncated: true, preview: `${slice}…` };
}

export default function ReviewsCarousel({ reviews }: Props) {
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);

  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);
  const modalTitleId = useId();

  const go = useCallback((idx: number) => {
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current);
    }
    setAnimating(true);
    fadeTimerRef.current = setTimeout(() => {
      setCurrent(idx);
      setAnimating(false);
      fadeTimerRef.current = null;
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  // Auto-advance every 4 seconds; pause when modal is open or user hovers/focuses
  useEffect(() => {
    if (reviews.length <= 1 || selectedReview || isPaused) return;
    const timer = setInterval(() => {
      go((current + 1) % reviews.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [current, reviews.length, go, selectedReview, isPaused]);

  // Accessible modal behavior: Escape key, body scroll lock, focus management
  const closeModal = useCallback(() => {
    setSelectedReview(null);
    const trigger = triggerBtnRef.current;
    if (trigger) {
      setTimeout(() => trigger.focus(), 0);
    }
  }, []);

  useEffect(() => {
    if (!selectedReview) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    closeBtnRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedReview, closeModal]);

  if (!reviews.length) return null;

  const safeIndex = current % reviews.length;
  const review = reviews[safeIndex];
  const { truncated, preview } = truncateReview(review.text, MAX_PREVIEW_CHARS);

  const openModal = (target: Review) => {
    setSelectedReview(target);
  };

  return (
    <div
      className={styles.wrapper}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
    >
      <div className={`glass ${styles.card} ${animating ? styles.fade : ''}`}>
        <div className={styles.body}>
          <p className={styles.text}>
            &ldquo;{preview}
            {truncated && (
              <>
                <span className={styles.inlineSeparator} aria-hidden="true">—</span>
                <button
                  ref={triggerBtnRef}
                  type="button"
                  className={styles.readMoreBtn}
                  onClick={() => openModal(review)}
                  aria-haspopup="dialog"
                >
                  Read more
                </button>
              </>
            )}
            &rdquo;
          </p>
        </div>

        <div className={styles.author}>
          {review.img && (
            <div className={styles.avatarWrap}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={review.img} alt={review.author} className={styles.avatarImg} />
            </div>
          )}
          <div className={styles.authorMeta}>
            <span className={styles.name}>— {review.author}</span>
            {review.source && <span className={styles.source}>{review.source}</span>}
          </div>
        </div>
      </div>

      {/* Dot indicators */}
      {reviews.length > 1 && (
        <div className={styles.dots}>
          {reviews.map((_, i) => (
            <button
              key={i}
              type="button"
              className={`${styles.dot} ${i === safeIndex ? styles.activeDot : ''}`}
              onClick={() => go(i)}
              aria-label={`Review ${i + 1}`}
            />
          ))}
        </div>
      )}

      {/* Full-review accessible modal */}
      {selectedReview &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={styles.modalOverlay}
            onClick={e => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <div
              className={styles.modalDialog}
              role="dialog"
              aria-modal="true"
              aria-labelledby={modalTitleId}
            >
              <button
                ref={closeBtnRef}
                type="button"
                className={styles.modalCloseBtn}
                onClick={closeModal}
                aria-label="Close full review"
              >
                <X size={20} />
              </button>

              <div className={styles.modalHeader}>
                {selectedReview.img && (
                  <div className={styles.avatarWrap}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedReview.img}
                      alt={selectedReview.author}
                      className={styles.avatarImg}
                    />
                  </div>
                )}
                <div className={styles.authorMeta}>
                  <h3 id={modalTitleId} className={styles.modalTitle}>
                    {selectedReview.author}
                  </h3>
                  {selectedReview.source && (
                    <span className={styles.source}>{selectedReview.source}</span>
                  )}
                </div>
              </div>

              <p className={styles.modalText}>&ldquo;{selectedReview.text.trim()}&rdquo;</p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
