export type JobLinkMetadata = {
  title?: string;
  description?: string;
  siteName?: string;
  canEmbed: boolean;
};

export function publicJobPreviewUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.username || url.password) return;
    // Only fetch public posting paths on supported recruitment sites.
    if (url.origin === 'https://zighang.com' && /^\/recruitment\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\/?$/i.test(url.pathname)) {
      return url.origin + url.pathname;
    }
    if (url.origin === 'https://www.jobkorea.co.kr' && /^\/Recruit\/GI_Read\/\d{1,12}\/?$/i.test(url.pathname)) {
      return url.origin + url.pathname;
    }
  } catch {
    return;
  }
}
