import { getPageData, getDynamicPage, getVerticalNames, getGlobalSettings } from '@/lib/cms';
import { VERTICALS } from '@/lib/config';
import PageLayout from '@/components/PageLayout/PageLayout';
import Link from 'next/link';
import blogStyles from '../blog/blog.module.css';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function GenericPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const isKnownVertical = VERTICALS.some(v => v.id === slug);

  // Skip the dynamic `pages` query for known verticals and fetch everything in parallel
  if (isKnownVertical) {
    const [pageData, verticals, globalSettings] = await Promise.all([
      getPageData(slug),
      getVerticalNames({ includeImages: false }),
      getGlobalSettings(),
    ]);
    return <PageLayout pageData={pageData} verticals={verticals} globalSettings={globalSettings} />;
  }

  // Otherwise check if this is a standalone dynamic page (e.g. Legal, About Me)
  const dynamicPage = await getDynamicPage(slug);

  if (dynamicPage) {
    return (
      <article className={blogStyles.articlePage}>
        <div className={blogStyles.articleHero} style={{ position: 'relative', overflow: 'hidden', aspectRatio: '4/1', padding: 0 }}>
          {dynamicPage.image && dynamicPage.image !== 'null' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={dynamicPage.image} alt={dynamicPage.title} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', zIndex: 0 }} />
          )}
          <div style={{ position: 'absolute', zIndex: 2, top: '1rem', left: '1rem', right: '1rem', bottom: '1rem', pointerEvents: 'none' }}>
            <div style={{ pointerEvents: 'auto' }}>
              <Link href="/" className={blogStyles.backLink} style={{ margin: 0 }}>
                <ArrowLeft size={16} /> Back to Home
              </Link>
            </div>
            <div className={blogStyles.heroText} style={{ position: 'absolute', bottom: 0, left: 0, margin: 0, padding: 0 }}>
              <h1 className={blogStyles.articleTitle} style={{ margin: 0 }}>{dynamicPage.title}</h1>
            </div>
          </div>
        </div>

        <div className={`container ${blogStyles.articleContainer}`}>
          <div className={blogStyles.contentBody}>
            <div style={{ whiteSpace: 'pre-wrap', color: '#FFFFFF', lineHeight: '1.8', fontSize: '1.1rem' }}>
              {dynamicPage.content}
            </div>
          </div>
        </div>
      </article>
    );
  }

  // Fallback: treat unknown slug as a vertical layout
  const [pageData, verticals, globalSettings] = await Promise.all([
    getPageData(slug),
    getVerticalNames({ includeImages: false }),
    getGlobalSettings(),
  ]);

  return (
    <PageLayout pageData={pageData} verticals={verticals} globalSettings={globalSettings} />
  );
}
