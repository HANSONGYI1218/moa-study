import { BriefcaseBusiness } from 'lucide-react';
import SiteIcon from '@/components/site-icon';
import { safeUrl, type Entry } from '@/lib/model';

const ringnet = 'https://ringnet.co.kr/';
const megazoneCloud = 'https://www.megazonecloud.com/';
const companySites = new Map([
  ['링네트', ringnet],
  ['ringnet', ringnet],
  ['메가존클라우드', megazoneCloud],
  ['megazonecloud', megazoneCloud],
]);

export default function JobCompanyIcon({ job, size = 24 }: { job: Entry; size?: number }) {
  const company = job.data.company?.normalize('NFKC').toLowerCase().replace(/\(주\)|주식회사|\s/g, '');
  const site = safeUrl(job.data.companySite) ?? companySites.get(company ?? '');
  const domain = site && new URL(site).hostname.replace(/^www\./, '');
  // Ringnet declares a 16px favicon which the generic lookup replaces with a globe.
  const favicon = domain === 'ringnet.co.kr' ? 'https://ringnet.co.kr/upload/favicon.ico' : undefined;

  return <SiteIcon url={site ?? ''} favicon={favicon} size={size} className="job-company-icon"
    fallback={<BriefcaseBusiness size={Math.min(size, 19)} />} />;
}
