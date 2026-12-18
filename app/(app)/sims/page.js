import PageHead from '@/components/PageHead';
import SimsClient from '@/components/SimsClient';
import { SIMS } from '@/lib/sims/manifest';

export const metadata = { title: 'المحاكيات — أُفُق' };

export default function SimsPage() {
  return (
    <>
      <PageHead title="المحاكيات" sub={`${SIMS.length} محاكاة تفاعلية لدروس المنهج — بتشتغل أوفلاين، ومن غير أي خصم`} />
      <SimsClient />
    </>
  );
}
