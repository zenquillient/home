'use client';

import { useState, useEffect, useId, type CSSProperties, type ReactNode } from 'react';
import { UploadCloud, CheckCircle2, Trash2 } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  db,
  COL_SITE_IMAGES,
  FIRESTORE_IMAGE_PREFIX,
  cacheResolvedImage,
  resolveImageUrl,
  isFirestoreImageRef,
} from '@/lib/firebase';
import { compressImage, formatBytes } from '@/lib/imageCompression';

interface FirestoreImageFieldProps {
  label?: ReactNode;
  value: string;
  onChange: (nextValue: string) => void;
  scopeKey: string;
  status?: string;
  error?: string;
  onStatusChange?: (scopeKey: string, next: { status: string; error: string }) => void;
  maxWidth?: number;
  placeholder?: string;
  previewStyle?: CSSProperties;
}

export default function FirestoreImageField({
  label,
  value,
  onChange,
  scopeKey,
  status: controlledStatus,
  error: controlledError,
  onStatusChange,
  maxWidth,
  placeholder = 'https://... (optional fallback URL)',
  previewStyle,
}: FirestoreImageFieldProps) {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [localStatus, setLocalStatus] = useState('');
  const [localError, setLocalError] = useState('');
  const [previewSrc, setPreviewSrc] = useState('');

  const status = controlledStatus !== undefined ? controlledStatus : localStatus;
  const error = controlledError !== undefined ? controlledError : localError;

  const updateFeedback = (nextStatus: string, nextError: string) => {
    if (onStatusChange) {
      onStatusChange(scopeKey, { status: nextStatus, error: nextError });
    } else {
      setLocalStatus(nextStatus);
      setLocalError(nextError);
    }
  };

  useEffect(() => {
    let cancelled = false;
    if (!value) {
      return;
    }
    resolveImageUrl(value).then(resolved => {
      if (!cancelled) setPreviewSrc(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [value]);

  const effectivePreview = value ? previewSrc : '';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!db) {
      updateFeedback('', 'Firebase is not configured.');
      return;
    }

    updateFeedback('Compressing...', '');
    setUploading(true);

    try {
      const compressed = await compressImage(file, maxWidth ? { maxWidth } : undefined);

      if (compressed.exceedsLimit) {
        setPreviewSrc(compressed.dataUrl);
        updateFeedback(
          '',
          `Warning: Even after aggressive compression (360px / 0.25 quality), this image is ${formatBytes(compressed.compressedBytes)} (target <= 512 KB). Please choose a smaller image or paste an external URL.`
        );
        return;
      }

      updateFeedback('Uploading to Firebase...', '');

      const docRef = await addDoc(collection(db, COL_SITE_IMAGES), {
        dataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
        width: compressed.width,
        height: compressed.height,
        updatedAt: serverTimestamp(),
      });

      cacheResolvedImage(docRef.id, compressed.dataUrl);
      setPreviewSrc(compressed.dataUrl);
      onChange(`${FIRESTORE_IMAGE_PREFIX}${docRef.id}`);
      if (compressed.compressed) {
        updateFeedback(
          `Compressed from ${formatBytes(compressed.originalBytes)} → ${formatBytes(compressed.compressedBytes)} (target <= 512 KB)`,
          ''
        );
      } else {
        updateFeedback(
          `Skipped (already < 512 KB) — ${formatBytes(compressed.originalBytes)}`,
          ''
        );
      }
    } catch (err) {
      updateFeedback('', err instanceof Error ? err.message : 'Failed to compress or upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleClear = () => {
    updateFeedback('', '');
    setPreviewSrc('');
    onChange('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      {label && <label>{label}</label>}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          alignItems: 'center',
          padding: '0.75rem',
          borderRadius: '8px',
          border: '1px solid var(--card-border)',
          background: 'var(--background-alt)',
        }}
      >
        {effectivePreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={effectivePreview}
            alt="Preview"
            style={{
              width: '88px',
              height: '52px',
              borderRadius: '6px',
              objectFit: 'cover',
              border: '1px solid var(--card-border)',
              flexShrink: 0,
              ...previewStyle,
            }}
          />
        ) : (
          <div
            style={{
              width: '88px',
              height: '52px',
              borderRadius: '6px',
              border: '1px dashed var(--card-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.72rem',
              color: '#64748b',
              flexShrink: 0,
              ...previewStyle,
            }}
          >
            No image
          </div>
        )}

        <div style={{ flex: 1, minWidth: '210px', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              id={inputId}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              disabled={uploading}
              style={{ display: 'none' }}
            />
            <label
              htmlFor={inputId}
              className="btn btn-accent"
              style={{
                cursor: uploading ? 'not-allowed' : 'pointer',
                opacity: uploading ? 0.6 : 1,
                padding: '0.4rem 0.75rem',
                fontSize: '0.84rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                margin: 0,
              }}
            >
              <UploadCloud size={15} />
              {uploading ? 'Processing...' : 'Compress & Upload to Firebase'}
            </label>

            {value && (
              <button
                type="button"
                onClick={handleClear}
                className="btn btn-accent"
                style={{
                  padding: '0.4rem 0.65rem',
                  fontSize: '0.82rem',
                  color: '#ef4444',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <Trash2 size={14} /> Remove
              </button>
            )}
          </div>

          {status && (
            <div
              style={{
                fontSize: '0.78rem',
                color: '#16a34a',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontWeight: 500,
              }}
            >
              <CheckCircle2 size={13} /> {status}
            </div>
          )}

          {error && (
            <div style={{ fontSize: '0.78rem', color: '#ef4444' }}>{error}</div>
          )}

          <input
            type="text"
            value={isFirestoreImageRef(value) ? '' : value}
            onChange={e => {
              updateFeedback('', '');
              onChange(e.target.value);
            }}
            placeholder={
              isFirestoreImageRef(value)
                ? 'Stored in Firestore (paste URL here to override)'
                : placeholder
            }
            style={{ fontSize: '0.82rem', padding: '0.4rem 0.6rem' }}
          />
        </div>
      </div>
    </div>
  );
}
