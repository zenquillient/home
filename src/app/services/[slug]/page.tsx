import { getPageData, getVerticalNames, getGlobalSettings } from '@/lib/cms';
import PageLayout from '@/components/PageLayout/PageLayout';

export const dynamic = 'force-dynamic';

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const [pageData, verticals, globalSettings] = await Promise.all([
    getPageData(slug),
    getVerticalNames({ includeImages: false }),
    getGlobalSettings(),
  ]);

  return (
    <>
      <PageLayout pageData={pageData} verticals={verticals} globalSettings={globalSettings} />
    </>
  );
}
