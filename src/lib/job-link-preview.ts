export function embeddedJobUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.username || url.password) return;
    // Automatically embed supported public posting pages.
    if (url.origin === 'https://www.jobkorea.co.kr' && /^\/Recruit\/GI_Read\/\d{1,12}\/?$/i.test(url.pathname)) {
      return url.origin + url.pathname;
    }
    const postingId = url.searchParams.get('rec_idx');
    if (url.origin === 'https://m.saramin.co.kr' && url.pathname === '/job-search/view' && postingId && /^\d{1,12}$/.test(postingId)) {
      return `${url.origin}${url.pathname}?rec_idx=${postingId}`;
    }
  } catch {
    return;
  }
}
