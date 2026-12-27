import styles from './RouteSkeleton.module.css';

interface RouteSkeletonProps {
  variant?: 'page' | 'blogList' | 'article';
}

export default function RouteSkeleton({ variant = 'page' }: RouteSkeletonProps) {
  if (variant === 'blogList') {
    return (
      <div className={`container ${styles.contentSection}`} aria-busy="true" aria-label="Loading blog posts">
        <div className={`${styles.shimmer} ${styles.titleLine}`} style={{ margin: '0 auto 0.75rem' }} />
        <div className={`${styles.shimmer} ${styles.subtitleLine}`} style={{ margin: '0 auto' }} />
        <div className={styles.grid}>
          {[0, 1, 2].map(i => (
            <div key={i} className={`glass ${styles.blogCard}`}>
              <div className={`${styles.shimmer} ${styles.blogImage}`} style={{ borderRadius: 0 }} />
              <div className={styles.blogBody}>
                <div className={`${styles.shimmer} ${styles.textLineShort}`} style={{ width: '40%' }} />
                <div className={`${styles.shimmer} ${styles.textLine}`} />
                <div className={`${styles.shimmer} ${styles.textLineShort}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'article') {
    return (
      <div className={styles.page} aria-busy="true" aria-label="Loading article">
        <div className={`${styles.shimmer}`} style={{ width: '100%', aspectRatio: '4 / 1', minHeight: '180px', borderRadius: 0 }} />
        <div className={`container ${styles.contentSection}`}>
          <div className={`glass ${styles.card}`}>
            <div className={`${styles.shimmer} ${styles.titleLine}`} />
            <div className={`${styles.shimmer} ${styles.textLine}`} />
            <div className={`${styles.shimmer} ${styles.textLine}`} />
            <div className={`${styles.shimmer} ${styles.textLineShort}`} />
            <div className={`${styles.shimmer} ${styles.textLine}`} />
            <div className={`${styles.shimmer} ${styles.textLineShort}`} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page} aria-busy="true" aria-label="Loading page">
      <div className={`${styles.shimmer} ${styles.hero}`} style={{ borderRadius: 0 }} />
      <div className={`container ${styles.contentSection}`}>
        <div className={`glass ${styles.card}`}>
          <div className={`${styles.shimmer} ${styles.titleLine}`} style={{ margin: '0 auto' }} />
          <div className={`${styles.shimmer} ${styles.textLine}`} />
          <div className={`${styles.shimmer} ${styles.textLine}`} />
          <div className={`${styles.shimmer} ${styles.textLineShort}`} />
        </div>
      </div>
    </div>
  );
}
