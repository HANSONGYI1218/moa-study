'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PartialBlock } from '@blocknote/core';
import { ko } from '@blocknote/core/locales';
import { BlockNoteView } from '@blocknote/mantine';
import { useCreateBlockNote } from '@blocknote/react';
import { ArrowUp, Check } from 'lucide-react';
import '@blocknote/mantine/style.css';
import { resourceCategories, resourceCategory } from '@/lib/resource-categories';
import { documentRootId, documentVersion, safeUrl, uid, type Entry } from '@/lib/model';
import { supabase } from '@/lib/supabase';

export type DocumentDraft = {
  id: string;
  version: number;
  title: string;
  subject: string;
  content: string;
  blocks: string;
};

function readDraft(key: string): DocumentDraft | undefined {
  try {
    const draft = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (draft && typeof draft.id === 'string' && Number.isSafeInteger(draft.version) && draft.version > 0 && typeof draft.title === 'string' &&
      typeof draft.subject === 'string' && typeof draft.blocks === 'string' && typeof draft.content === 'string') return draft;
  } catch { /* The saved document can still be edited without browser storage. */ }
}

const storedFilePrefix = 'moa-file:';
const editDate = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' });
const documentFileTypes = new Set([
  'application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'text/markdown',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export default function DocumentEditor({
  source, latestVersion, workspaceId, userId, busy, canEdit, editableByMembers, savingAccess,
  onAccessChange, contributors, lastEditedBy, lastEditedAt, onSave, onNotice,
}: {
  source: Entry;
  latestVersion: number;
  workspaceId?: string;
  userId?: string;
  busy: boolean;
  canEdit: boolean;
  editableByMembers: boolean;
  savingAccess: boolean;
  onAccessChange?: (allowEditing: boolean) => Promise<void>;
  contributors: ReactNode;
  lastEditedBy: string;
  lastEditedAt: string;
  onSave: (draft: DocumentDraft) => Promise<void>;
  onNotice: (message: string) => void;
}) {
  const draftKey = `moa-document-draft:${userId ?? 'demo'}:${source.workspace_id}:${documentRootId(source)}`;
  const [restoredDraft] = useState(() => canEdit ? readDraft(draftKey) : undefined);
  const [title, setTitle] = useState(restoredDraft?.title ?? (source.data.untitled === 'true' ? '' : source.title));
  const [subject, setSubject] = useState(resourceCategory(restoredDraft?.subject ?? source.data.subject));
  const [version, setVersion] = useState(restoredDraft?.version ?? documentVersion(source));
  const [promoting, setPromoting] = useState(false);
  const [ready, setReady] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const fileStorage = supabase?.storage.from('study-files');
  const [saveStatus, setSaveStatus] = useState('');
  const pending = useRef(restoredDraft);
  const saving = useRef<Promise<boolean> | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = useRef(onSave);
  useEffect(() => { save.current = onSave; }, [onSave]);

  const savePending = useCallback(function flush(): Promise<boolean> {
    clearTimeout(timer.current);
    if (saving.current) return saving.current;
    const draft = pending.current;
    if (!draft) return Promise.resolve(true);
    setSaveStatus('저장 중…');
    async function persist(draft: DocumentDraft) {
      try {
        await save.current(draft);
        if (pending.current === draft) {
          pending.current = undefined;
          try {
            if (readDraft(draftKey)?.id === draft.id) localStorage.removeItem(draftKey);
          } catch { /* Browser storage may be unavailable. */ }
          setSaveStatus('저장됨');
        }
        return true;
      } catch (error) {
        if (pending.current === draft) setSaveStatus(error instanceof Error ? error.message : '자동 저장하지 못했어요.');
        return false;
      }
    }
    saving.current = persist(draft).finally(() => {
      saving.current = undefined;
      if (pending.current && pending.current !== draft) void flush();
    });
    return saving.current;
  }, [draftKey]);

  useEffect(() => {
    const flush = () => { void savePending(); };
    // Browser storage already holds the draft when a full page reload cancels the save.
    if (supabase) window.addEventListener('pagehide', flush);
    window.addEventListener('online', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('online', flush);
      flush();
    };
  }, [savePending]);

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
    uploadFile: canEdit && fileStorage && workspaceId && userId ? async file => {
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
    if (!canEdit) {
      setTitle(source.data.untitled === 'true' ? '' : source.title);
      setSubject(resourceCategory(source.data.subject));
    }
    function showMarkdown() {
      const markdown = restoredDraft?.content ?? source.data.content ?? '';
      if (!markdown) return;
      try {
        editor.replaceBlocks(editor.document, editor.tryParseMarkdownToBlocks(markdown));
      } catch {
        editor.replaceBlocks(editor.document, [{ type: 'paragraph', content: markdown }]);
      }
    }

    try {
      const blocks: unknown = JSON.parse(restoredDraft?.blocks ?? source.data.blocks ?? 'null');
      if (Array.isArray(blocks) && blocks.length) {
        editor.replaceBlocks(editor.document, blocks as PartialBlock[]);
      } else {
        showMarkdown();
      }
    } catch {
      showMarkdown();
    }
    setReady(true);
  }, [canEdit, editor, restoredDraft, source]);

  useEffect(() => {
    if (ready && restoredDraft) void savePending();
  }, [ready, restoredDraft, savePending]);

  function queueSave(nextTitle = title, nextSubject = subject, nextVersion = version) {
    if (!canEdit || !ready || busy) return;
    const draft = {
      id: uid(), version: nextVersion, title: nextTitle.trim(), subject: nextSubject,
      content: editor.blocksToMarkdownLossy(), blocks: JSON.stringify(editor.document),
    };
    pending.current = draft;
    try { localStorage.setItem(draftKey, JSON.stringify(draft)); } catch { /* Save directly if browser storage is unavailable. */ }
    clearTimeout(timer.current);
    setSaveStatus('저장 중…');
    timer.current = setTimeout(() => void savePending(), 600);
  }

  const nextVersion = Math.max(version, latestVersion) + 1;
  async function promoteVersion() {
    if (!canEdit || !ready || busy || promoting || uploads) return;
    setPromoting(true);
    try {
      while (pending.current) {
        if (!await savePending()) return;
      }
      queueSave(title, subject, nextVersion);
      if (await savePending()) setVersion(nextVersion);
    } finally {
      setPromoting(false);
    }
  }

  return <section className="editor document-page" aria-label="문서 편집">
    <div className="document-page-content">
      <input className="doc-title" aria-label="문서 제목" placeholder="제목 입력" value={title} onChange={event => {
        setTitle(event.target.value);
        queueSave(event.target.value);
      }}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing || !ready) return;
          event.preventDefault();
          editor.focus();
        }}
        autoFocus={canEdit && source.data.untitled === 'true'} readOnly={!canEdit || !ready || busy || promoting} maxLength={200} />
      <div className="editor-meta">
        <label>문서 구분<select value={subject} onChange={event => {
          const next = resourceCategory(event.target.value);
          setSubject(next);
          queueSave(title, next);
        }} disabled={!canEdit || !ready || busy || promoting}>
          {resourceCategories.map(category => <option key={category}>{category}</option>)}
        </select></label>
        <span className="pill" aria-label="현재 버전">v{canEdit ? version : latestVersion}</span>
        {canEdit ? <button type="button" className="button secondary compact" onClick={() => void promoteVersion()}
          aria-label={`v${nextVersion}로 올리기`} disabled={!ready || busy || promoting || uploads > 0}>
          v{nextVersion} <ArrowUp size={13} aria-hidden="true" />
        </button> : <span className="pill">보기 전용</span>}
        {contributors}
        {onAccessChange && <label className="document-access">편집 권한
          <select aria-label="문서 편집 권한" value={editableByMembers ? 'shared' : 'default'}
            disabled={savingAccess} onChange={event => void onAccessChange(event.target.value === 'shared')}>
            <option value="default">기본</option>
            <option value="shared">편집 허용</option>
          </select>
        </label>}
      </div>
      <div className="document-block-editor">
        <div className="document-last-edit">
          <p>{lastEditedBy} · <time dateTime={lastEditedAt}>{editDate.format(new Date(lastEditedAt))}</time> 편집</p>
          {canEdit && <small className="document-save-status" role="status">
            {!uploads && saveStatus === '저장됨' && <Check size={14} aria-hidden="true" />}
            {uploads ? '파일 올리는 중…' : saveStatus}
          </small>}
        </div>
        <BlockNoteView editor={editor} theme={theme} editable={canEdit && ready && !busy && !promoting} onChange={() => {
          if (!promoting) queueSave();
        }} />
      </div>
    </div>
  </section>;
}
