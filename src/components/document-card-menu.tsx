'use client';

import { AlertDialog } from '@base-ui/react/alert-dialog';
import { ContextMenu } from '@base-ui/react/context-menu';
import { Trash2 } from 'lucide-react';
import { useRef, useState, type ReactElement } from 'react';

export default function DocumentCardMenu({ card, title, onDelete }: {
  card: ReactElement;
  title: string;
  onDelete: () => Promise<boolean>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const cancelButton = useRef<HTMLButtonElement>(null);

  async function confirmDeletion() {
    if (deleting) return;
    setDeleting(true);
    try {
      if (await onDelete()) setConfirming(false);
    } finally {
      setDeleting(false);
    }
  }

  return <>
    <ContextMenu.Root>
      <ContextMenu.Trigger render={card} />
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="action-menu-positioner">
          <ContextMenu.Popup className="action-menu" aria-label="문서 메뉴">
            <ContextMenu.Item className="action-menu-item action-menu-danger" onClick={() => setConfirming(true)}>
              <Trash2 size={16} aria-hidden="true" />삭제하기
            </ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
    <AlertDialog.Root open={confirming} onOpenChange={open => { if (!deleting) setConfirming(open); }}>
      <AlertDialog.Portal>
        <AlertDialog.Viewport className="modal-overlay">
          <AlertDialog.Popup className="modal" initialFocus={cancelButton}>
            <div className="panel-head"><AlertDialog.Title>문서 삭제</AlertDialog.Title></div>
            <AlertDialog.Description className="document-delete-description">
              ‘{title}’ 문서를 삭제할까요? 모든 버전이 삭제되고 공고와의 연결도 해제돼요. 삭제한 문서는 복구할 수 없어요.
            </AlertDialog.Description>
            <div className="confirmation-actions">
              <AlertDialog.Close ref={cancelButton} className="button secondary" disabled={deleting}>취소</AlertDialog.Close>
              <button type="button" className="button danger" onClick={confirmDeletion} disabled={deleting}>
                {deleting ? '삭제 중…' : '삭제하기'}
              </button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </>;
}
