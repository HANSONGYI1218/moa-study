import { publicJobPreviewUrl } from '@/lib/job-link-preview';

export async function GET(request: Request) {
  const publicUrl = publicJobPreviewUrl(new URL(request.url).searchParams.get('url') ?? '');
  if (!publicUrl) return Response.json(null, { status: 400 });

  try {
    const response = await fetch(publicUrl, {
      headers: { Accept: 'text/html' },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    await response.body?.cancel().catch(() => {});
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
      return Response.json(null, { status: 502 });
    }

    const framePolicy = response.headers.get('content-security-policy') ?? '';
    const canEmbed = !response.headers.has('x-frame-options') && !/(?:^|[;,])\s*frame-ancestors\b/i.test(framePolicy);
    return Response.json({ canEmbed }, {
      headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=86400' },
    });
  } catch {
    return Response.json(null, { status: 502 });
  }
}
