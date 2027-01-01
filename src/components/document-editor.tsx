'use client';

import { useEffect, useState } from 'react';
import { SuggestionMenu } from '@blocknote/core/extensions';
import type { PartialBlock } from '@blocknote/core';
import { ko } from '@blocknote/core/locales';
import { BlockNoteView } from '@blocknote/mantine';
import { useCreateBlockNote } from '@blocknote/react';
import { ChevronLeft, History, Plus } from 'lucide-react';
import '@blocknote/mantine/style.css';
import { resourceCategories, resourceCategory } from '@/lib/resource-categories';
import { safeUrl, uid, type Entry } from '@/lib/model';
import { supabase } from '@/lib/supabase';

export type DocumentDraft = {
  title: string;
  subject: string;
  content: string;
  blocks: string;
};

const storedFilePrefix = 'moa-file:';
const documentFileTypes = new Set([
  'application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'text/markdown',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export default function DocumentEditor({ source, version, workspaceId, userId, busy, history, onBack, onToggleHistory, onSave, onNotice }: {
  source: Entry;
  version: string;
  workspaceId?: string;
  userId?: string;
  busy: boolean;
  history: boolean;
  onBack: () => void;
  onToggleHistory: () => void;
  onSave: (draft: DocumentDraft) => void;
  onNotice: (message: string) => void;
}) {
  const [title, setTitle] = useState(source.data.untitled === 'true' ? '' : source.title);
  const [subject, setSubject] = useState(resourceCategory(source.data.subject));
  const [ready, setReady] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const fileStorage = supabase?.storage.from('study-files');

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    sync();
    return () => observer.disconnect();
  }, []);

  const editor = useCreateBlockNote({
    dictionary: ko,
    domAttributes: { editor: { 'aria-label': '문서 내용', role: 'textbox', 'aria-multiline': 'true' } },
    tables: { headers: true },
    uploadFile: fileStorage && workspaceId && userId ? async file => {
      if (!file.size || file.size > 10 * 1024 * 1024 || !documentFileTypes.has(file.type)) {
        const message = '10MB 이하의 이미지(PNG·JPG)나 PDF·문서 파일을 올려 주세요.';
        onNotice(message);
        throw Error(message);
      }
      const path = `${workspaceId}/${userId}/${uid()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      setUploads(count => count + 1);
      try {
        const { error } = await fileStorage.upload(path, file);
        if (error) throw error;
        return { url: storedFilePrefix + path, name: file.name };
      } catch {
        const message = '파일을 올리지 못했어요. 다시 시도해 주세요.';
        onNotice(message);
        throw Error(message);
      } finally {
        setUploads(count => count - 1);
      }
    } : undefined,
    resolveFileUrl: async url => {
      if (!url.startsWith(storedFilePrefix)) return safeUrl(url) ?? '';
      const path = url.slice(storedFilePrefix.length);
      if (!fileStorage || !workspaceId || !path.startsWith(`${workspaceId}/`)) return '';
      const { data } = await fileStorage.createSignedUrl(path, 3600);
      return data?.signedUrl ?? '';
    },
  });

  useEffect(() => {
    function showMarkdown() {
      const markdown = source.data.content ?? '';
      if (!markdown) return;
      try {
        editor.replaceBlocks(editor.document, editor.tryParseMarkdownToBlocks(markdown));
      } catch {
        editor.replaceBlocks(editor.document, [{ type: 'paragraph', content: markdown }]);
      }
    }

    try {
      const blocks: unknown = JSON.parse(source.data.blocks ?? 'null');
      if (Array.isArray(blocks) && blocks.length) {
        editor.replaceBlocks(editor.document, blocks as PartialBlock[]);
      } else {
        showMarkdown();
      }
    } catch {
      showMarkdown();
    }
    setReady(true);
  }, [editor, source]);

  function save() {
    onSave({ title: title.trim(), subject, content: editor.blocksToMarkdownLossy(), blocks: JSON.stringify(editor.document) });
  }

  return <section className="panel editor" aria-label="문서 편집">
    <div className="panel-head">
      <button type="button" className="text-button" onClick={onBack}><ChevronLeft size={16} aria-hidden="true" />문서 목록</button>
      <div className="editor-actions">
        <button type="button" className="button secondary compact" aria-expanded={history} onClick={onToggleHistory}>
          <History size={16} aria-hidden="true" />버전 기록
        </button>
        <button type="button" className="button compact" onClick={save} disabled={!ready || busy || uploads > 0}>
          {uploads ? '파일 올리는 중…' : '새 버전 저장'}
        </button>
      </div>
    </div>
    <input className="doc-title" aria-label="문서 제목" placeholder="제목 입력" value={title} onChange={event => setTitle(event.target.value)}
      autoFocus={source.data.untitled === 'true'} disabled={busy} maxLength={200} />
    <div className="editor-meta">
      <label>문서 구분<select value={subject} onChange={event => setSubject(resourceCategory(event.target.value))} disabled={busy}>
        {resourceCategories.map(category => <option key={category}>{category}</option>)}
      </select></label>
      <span className="pill">v{version}</span>
      <button type="button" className="button secondary compact" disabled={!ready || busy} onClick={() => {
        editor.focus();
        editor.getExtension(SuggestionMenu)?.openSuggestionMenu('/', { ignoreQueryLength: true });
      }}><Plus size={15} aria-hidden="true" />블록 추가</button>
    </div>
    <div className="document-block-editor">
      <BlockNoteView editor={editor} theme={theme} editable={ready && !busy} />
    </div>
  </section>;
}
