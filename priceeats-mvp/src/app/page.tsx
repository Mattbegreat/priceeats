import { App } from '@/components/App';

import { SITE_URL } from '@/lib/site';

export const metadata = { alternates: { canonical: SITE_URL + '/' } };

export default function Page() {
  return <App />;
}
