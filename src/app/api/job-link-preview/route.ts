import { Parser } from 'htmlparser2';
import { publicJobPreviewUrl, type JobLinkMetadata } from '@/lib/job-link-preview';

async function readHead(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let remaining = 64 * 1024;
  let html = '';

  try {
    while (remaining > 0 && !/<\/head\s*>/i.test(html)) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, remaining);
      remaining -= chunk.byteLength;
      html += decoder.decode(chunk, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return (html + decoder.decode()).split(/<\/head\s*>/i)[0];
}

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
    if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/html')) {
      await response.body?.cancel().catch(() => {});
      return Response.json(null, { status: 502 });
    }

    const tags = new Map<string, string>();
    new Parser({
      onopentag(tag, attributes) {
        if (tag !== 'meta') return;
        const name = (attributes.property || attributes.name)?.toLowerCase();
        const content = attributes.content?.replace(/\s+/g, ' ').trim();
        if (name && content && !tags.has(name)) tags.set(name, content);
      },
    }).end(await readHead(response.body));

    const framePolicy = response.headers.get('content-security-policy') ?? '';
    const metadata: JobLinkMetadata = {
      title: tags.get('og:title')?.slice(0, 180),
      description: (tags.get('og:description') ?? tags.get('description'))?.slice(0, 250),
      siteName: tags.get('og:site_name')?.slice(0, 45),
      canEmbed: !response.headers.has('x-frame-options') && !/(?:^|[;,])\s*frame-ancestors\b/i.test(framePolicy),
    };
    return Response.json(metadata, {
      headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=86400' },
    });
  } catch {
    return Response.json(null, { status: 502 });
  }
}
