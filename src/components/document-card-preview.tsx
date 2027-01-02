'use client';

import { markdownToHTML } from '@blocknote/core';

function documentPreview(markdown: string | undefined) {
  if (!markdown?.trim()) return '내용 없음';

  // Keep the parsed markup inert and display only its text in the card.
  const template = document.createElement('template');
  template.innerHTML = markdownToHTML(markdown);
  const content = template.content;
  content.querySelectorAll('script, style').forEach(element => element.remove());
  content.querySelectorAll('br').forEach(element => element.replaceWith(' '));

  function firstText(selector: string) {
    for (const element of content.querySelectorAll(selector)) {
      const text = element.textContent?.replace(/\s+/g, ' ').trim();
      if (text) return text;
    }
    return '';
  }

  const text = firstText('p, pre, th, td') || firstText('h1, h2, h3, h4, h5, h6');
  if (!text) return '미리 볼 텍스트 없음';

  const preview = [...text].slice(0, 160).join('');
  return preview.length < text.length ? `${preview.trimEnd()}…` : preview;
}

export default function DocumentCardPreview({ markdown }: { markdown?: string }) {
  return <small className="document-card-excerpt">{documentPreview(markdown)}</small>;
}
