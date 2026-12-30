'use client';

import { useId, useRef } from 'react';
import { Users, X } from 'lucide-react';
import { ProfileAvatar } from './profile-form';

export type Member = {
  id: string;
  name: string;
  avatarUrl?: string;
};

const visibleLimit = 3;

export default function MemberStack({ members, currentUserId, onOpen }: {
  members: Member[];
  currentUserId?: string;
  onOpen?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const visibleMembers = members.slice(0, visibleLimit);
  const remaining = members.length - visibleMembers.length;

  return (
    <>
      <button type="button" className="member-stack"
        aria-label={`스터디 멤버 ${members.length}명 보기`}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          onOpen?.();
        }}
      >
        {visibleMembers.length ? visibleMembers.map(member =>
          <span className="member-stack-item" key={member.id} title={member.name}>
            <ProfileAvatar name={member.name} src={member.avatarUrl} />
          </span>
        ) : <Users size={18} aria-hidden="true" />}
        {remaining > 0 && <span className="member-overflow" aria-hidden="true">+{remaining}</span>}
      </button>

      <dialog className="modal members-dialog" ref={dialog} aria-labelledby={titleId}>
        <div className="panel-head">
          <h2 id={titleId}>스터디 멤버 <span className="count">{members.length}</span></h2>
          <button type="button" className="icon-button" aria-label="닫기" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        {members.length ? <ul className="member-list">
          {members.map(member => <li key={member.id}>
            <ProfileAvatar name={member.name} src={member.avatarUrl} />
            <strong>{member.name}</strong>
            {member.id === currentUserId && <span className="pill">나</span>}
          </li>)}
        </ul> : <p className="panel-description">멤버 정보를 불러오고 있어요.</p>}
      </dialog>
    </>
  );
}
