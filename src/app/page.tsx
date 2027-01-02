'use client';
import { useEffect, useMemo, useRef, useState, useCallback, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import { LayoutDashboard, BriefcaseBusiness, CalendarDays, Library, FileText, MessagesSquare, Sparkles, Plus, ArrowUpRight, Check, X, Search, ChevronLeft, ChevronRight, ChevronDown, Users, UserRound, Settings, LogOut, CircleCheck, Menu, CheckSquare, Columns3, Upload, Inbox, Copy, Pencil, Trash2, EllipsisVertical } from 'lucide-react';
import { Menu as ActionMenu } from '@base-ui/react/menu';
import type { User } from '@supabase/supabase-js';
import Clover from '@/components/clover';
import MemberStack, { type Member } from '@/components/member-stack';
import ProfileForm, { ProfileAvatar } from '@/components/profile-form';
import { displayName, useWorkspaceProfiles } from '@/lib/workspace-profiles';
import { resourceCategories, resourceCategory } from '@/lib/resource-categories';
import ResourceBoard from '@/components/resource-board';
import DocumentCardMenu from '@/components/document-card-menu';
import type { DocumentDraft } from '@/components/document-editor';
import JobBoard, { JobForm } from '@/components/job-board';
import JobCompanyIcon from '@/components/job-company-icon';
import HomeDashboard from '@/components/home-dashboard';
import Chat, { ChatNotice, UnreadBadge } from '@/components/chat';
import { LOUNGE, type Room, isDeletedRoom, isMessage, isRoom, roomOf, upsert, usePageVisible, useUnread } from '@/lib/chat';
import ScheduleFields from '@/components/schedule-fields';
import ScrumBody, { ScrumFields } from '@/components/scrum-fields';
import { editedScrumData } from '@/lib/scrum';
import { jobDeadlineDateTime, jobRecruitmentStages, relatedDocumentIds } from '@/lib/job';
import { normalizeScheduleTime, scheduleCategory, scheduleCategoryTones, scheduleDates, scheduleEndDate, scheduleMemberIds, scheduleTone } from '@/lib/schedule';
import ThemeToggle from '@/components/theme-toggle';
import { supabase } from '@/lib/supabase';
import { attachmentAccept, type Entry, type Kind, uid, dateKey, demoEntries, documentDraftKey, documentRootId, documentVersion, safeUrl, untitledDocumentTitle } from '@/lib/model';
const DocumentEditor = dynamic(() => import('@/components/document-editor'), {
  ssr: false,
  loading: () => <section className="panel editor" role="status">편집기를 불러오는 중이에요…</section>,
});
const DocumentCardPreview = dynamic(() => import('@/components/document-card-preview'), { ssr: false });
const nav=[['home','대시보드',LayoutDashboard],['jobs','공고 보드',BriefcaseBusiness],['plan','플랜 & 스크럼',CircleCheck],['calendar','캘린더',CalendarDays],['resources','자료실',Library],['documents','문서',FileText],['chat','채팅',MessagesSquare],['agent','AI 메이트',Sparkles]] as const;
type Page=typeof nav[number][0];
type ViewParams = Partial<Record<'page' | 'item' | 'plan' | 'month' | 'room' | 'author' | 'space', string | null>>;
type Modal = Exclude<Kind, 'document'> | 'job-edit' | 'event-edit' | 'scrum-edit' | 'scrum-delete' | 'profile' | 'workspace' | 'invite' | 'connection';
type Workspace={id:string;name:string;invite_code:string;owner_id:string};
const labels:Record<string,string>={job:'공고',event:'일정',resource:'자료',document:'문서',scrum:'데일리 스크럼',task:'할 일'};
const subjectLabels: Partial<Record<Modal, string>> = { resource: '자료 구분', task: '분류' };
const modalLabels: Partial<Record<Modal, string>> = {
  job: '공고 추가', 'job-edit': '공고 수정', 'event-edit': '일정 수정', 'scrum-edit': '스크럼 수정', 'scrum-delete': '스크럼 삭제',
  profile: '프로필 수정', workspace: '스터디 전환', invite: '멤버 초대', connection: '연결 안내',
};
const taskStatuses = [
  { label: '할 일', tone: 'todo' },
  { label: '진행 중', tone: 'doing' },
  { label: '완료', tone: 'done' },
] as const;
const navGroups: { name: string; pages: Page[] }[] = [
  { name: '프로젝트', pages: ['home', 'jobs', 'plan', 'calendar'] },
  { name: '자료와 대화', pages: ['resources', 'documents', 'chat', 'agent'] },
];
const pageActions: Partial<Record<Page, { kind: Kind; label: string }>> = {
  home: { kind: 'task', label: '할 일 추가' },
  jobs: { kind: 'job', label: '공고 추가' },
  calendar: { kind: 'event', label: '일정 추가' },
  resources: { kind: 'resource', label: '링크 추가' },
  documents: { kind: 'document', label: '새 문서' },
};
const pageDescriptions: Record<Page, string> = {
  home: '스터디 진행 상황과 오늘 할 일을 확인하세요.',
  jobs: '관심 공고의 마감일과 지원 서류를 관리하세요.',
  plan: '스터디 할 일의 진행 상태를 확인하고 스크럼을 기록하세요.',
  calendar: '스터디 일정, 시험, 면접과 공고 마감을 확인하세요.',
  resources: '스터디에서 공유하는 링크와 파일을 찾아보세요.',
  documents: '공유 문서를 작성하고 이전 버전을 확인하세요.',
  chat: '스터디원과 질문과 진행 상황을 나누세요.',
  agent: '학습 계획, 노트 요약, 면접 준비를 도와줘요.',
};
const activityPages: Partial<Record<Kind, Page>> = {
  job: 'jobs', document: 'documents', resource: 'resources', task: 'plan', scrum: 'plan', message: 'chat',
};
const activityKinds = new Set(Object.keys(activityPages));
const agentTemplates = [
  { title: '주간 공부 계획', text: 'SAA와 CKA를 준비하는 이번 주 공부 계획을 세워줘.', Icon: CalendarDays },
  { title: '학습 노트 요약', text: '아래 학습 노트를 핵심 개념과 복습 문제로 정리해줘.', Icon: FileText },
  { title: '기술 면접 질문', text: '주니어 클라우드 엔지니어 면접 질문 5개를 내줘.', Icon: BriefcaseBusiness },
];
export default function Home(){
 const [items,setItems]=useState<Entry[]>([]),[user,setUser]=useState<User|null>(null),[workspaces,setWorkspaces]=useState<Workspace[]>([]),[ready,setReady]=useState(false),[modal,setModal]=useState<Modal | null>(null),[selected,setSelected]=useState<Entry|null>(null),[query,setQuery]=useState(''),[filter,setFilter]=useState('전체'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[prompt,setPrompt]=useState(''),[answer,setAnswer]=useState(''),[mobile,setMobile]=useState(false);
 const [search, setSearch] = useState('');
 const [loadedSpace, setLoadedSpace] = useState<string>();
 const [documentDraft, setDocumentDraft] = useState<{ entry: Entry; key: number }>();
 const [savingDocumentAccess, setSavingDocumentAccess] = useState(false);
 const [uploadOpen, setUploadOpen] = useState(false);
 const [signingOut, setSigningOut] = useState(false);
 const params = new URLSearchParams(search);
 const currentPage = nav.find(([id]) => id === params.get('page')) ?? nav[0];
 const page = currentPage[0];
 const activeItemId = params.get('item');
 const spaceId = params.get('space');
 const workspace = workspaces.find(space => space.id === spaceId) ?? workspaces[0] ?? null;
 const planView = params.get('plan') === 'scrum' ? 'scrum' : 'board';
 const chatRoom = params.get('room') || LOUNGE;
 const monthParam = params.get('month');
 const month = monthParam && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(monthParam) ? new Date(monthParam + '-01T00:00:00') : new Date();
 const updateView = useCallback((changes: ViewParams, replace = false) => {
   const url = new URL(window.location.href);
   for (const [key, value] of Object.entries(changes)) {
     if (value) url.searchParams.set(key, value);
     else url.searchParams.delete(key);
   }
   if (url.search === window.location.search) return;
   if (replace) window.history.replaceState(null, '', url);
   else window.history.pushState(null, '', url);
   setSearch(url.search);
 }, []);
 useEffect(() => {
   setSearch(window.location.search);
   function restoreView() {
     setSearch(window.location.search);
     setSelected(null);
     setModal(null);
     setQuery('');
     setFilter('전체');
     setMobile(false);
   }
   window.addEventListener('popstate', restoreView);
   return () => window.removeEventListener('popstate', restoreView);
 }, []);
 function setPlanView(view: 'board' | 'scrum') { updateView({ plan: view === 'scrum' ? view : null }); }
 function setChatRoom(room: string) { updateView({ room: room === LOUNGE ? null : room }); }
 function setMonth(date: Date) { updateView({ month: dateKey(date).slice(0, 7) }); }
 const modalBusy = busy || signingOut;
 const { profiles, refreshProfiles } = useWorkspaceProfiles(workspace?.id, page);
 const currentName = displayName(user);
 const currentAvatar = user ? profiles?.get(user.id)?.avatar_url : undefined;
 const demo=!supabase; const today=dateKey();
 const editingJob = modal === 'job-edit' && selected?.kind === 'job' ? selected : undefined;
 const editingEvent = modal === 'event-edit' && selected?.kind === 'event' ? selected : undefined;
 const editingScrum = modal === 'scrum-edit' && selected?.kind === 'scrum' ? selected : undefined;
 const newScrumDefaults = modal === 'scrum' && selected?.kind === 'scrum' ? {
   yesterday: selected.data.today ?? '', yesterdayChecked: selected.data.todayChecked ?? '[]',
 } : undefined;
 const isEditing = modal === 'job-edit' || modal === 'event-edit' || modal === 'scrum-edit';
 const editingEntry = editingJob ?? editingEvent ?? editingScrum;
 const say=(s:string)=>setNotice(s);
 const loadRequest = useRef(0);
 const arrivedWhileLoading = useRef<Entry[]>([]);
 const load = useCallback(async (wid: string) => {
   if (!supabase) return;
   const request = ++loadRequest.current;
   arrivedWhileLoading.current = [];
   // The API returns at most 1,000 rows per request, so read page by page.
   const size = 1000, rows: Entry[] = [];
   for (;;) {
     const { data, error } = await supabase.from('entries').select('*').eq('workspace_id', wid)
       .order('created_at', { ascending: true }).order('id').range(rows.length, rows.length + size - 1);
     if (request !== loadRequest.current) return;
     if (error) { setNotice(error.message); setLoadedSpace(wid); return; }
     rows.push(...data);
     if (data.length < size) break;
   }
   setItems(arrivedWhileLoading.current.reduce(upsert, rows));
   setLoadedSpace(wid);
 }, []);
 const addItem = useCallback((entry: Entry) => {
   arrivedWhileLoading.current.push(entry);
   setItems(prev => upsert(prev, entry));
 }, []);
 const loadSpaces=useCallback(async()=>{if(!supabase)return;const {data,error}=await supabase.from('workspaces').select('*');if(error){setNotice('DB 설정을 확인해 주세요: '+error.message);return;}setWorkspaces(data??[]);},[]);
 useEffect(()=>{if(!supabase){try{const raw=localStorage.getItem('moa-demo-v1');setItems(raw?JSON.parse(raw):demoEntries());}catch{setItems(demoEntries());}setLoadedSpace('demo');setReady(true);return;}supabase.auth.getSession().then(({data})=>{setUser(data.session?.user??null);setReady(true);});const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{setUser(session?.user??null);if(!session){setItems([]);setWorkspaces([]);setLoadedSpace(undefined);}});return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{if(demo&&ready)localStorage.setItem('moa-demo-v1',JSON.stringify(items));},[items,demo,ready]);
 useEffect(()=>{if(user)void loadSpaces();},[user,loadSpaces]);
 const [incoming, setIncoming] = useState<Entry | null>(null);
 const pageVisible = usePageVisible();
 const scope = workspace?.id ?? 'demo';
 const workspaceItems = useMemo(() => items.filter(entry => entry.workspace_id === scope), [items, scope]);
 const deletedRooms = useMemo(() => new Set(workspaceItems.filter(isDeletedRoom).map(entry => entry.id)), [workspaceItems]);
 const messages = useMemo(() => workspaceItems.filter(entry => isMessage(entry) && !deletedRooms.has(roomOf(entry))), [workspaceItems, deletedRooms]);
 const rooms = useMemo(() => [
   { id: LOUNGE, name: '스터디 라운지', mine: false },
   ...workspaceItems.filter(entry => isRoom(entry) && !isDeletedRoom(entry)).map(entry => ({ id: entry.id, name: entry.title, mine: entry.created_by === (user?.id ?? 'demo') })),
 ], [workspaceItems, user?.id]);
 const activeRoom = rooms.find(room => room.id === chatRoom) ?? rooms[0];
 const openRoom = page === 'chat' && pageVisible && (activeRoom.id === chatRoom || loadedSpace === scope) ? activeRoom.id : null;
 const unread = useUnread(messages, user?.id ?? (supabase ? undefined : 'demo'), workspace?.id ?? (supabase ? undefined : 'demo'), openRoom);
 const unreadTotal = Array.from(unread.values()).reduce((sum, count) => sum + count, 0);
 const [live, setLive] = useState(false);
 const drafts = useRef(new Map<string, string>());
 useEffect(() => {
   const base = document.title.replace(/^\(\d+\) /, '');
   document.title = unreadTotal ? `(${unreadTotal}) ${base}` : base;
 }, [unreadTotal]);
 const receive = useRef<(entry: Entry) => void>(() => {});
 useEffect(() => {
   receive.current = entry => {
     if (isMessage(entry) && entry.created_by !== user?.id && roomOf(entry) !== openRoom) setIncoming(entry);
   };
 });
 useEffect(() => { setIncoming(current => current && roomOf(current) === openRoom ? null : current); }, [openRoom]);
 useEffect(() => { setIncoming(null); }, [workspace?.id]);
 useEffect(() => {
   if (incoming && deletedRooms.has(roomOf(incoming))) setIncoming(null);
   if (!deletedRooms.has(chatRoom)) return;
   updateView({ room: null }, true);
   if (page === 'chat') setNotice('채팅방이 삭제되어 스터디 라운지로 이동했어요.');
 }, [deletedRooms, incoming, chatRoom, page, updateView]);
 const workspaceId = workspace?.id;
 useEffect(() => {
   const client = supabase;
   if (!workspaceId || !client) return;
   let active = true;
   void load(workspaceId);
   const channel = client.channel('entries-' + workspaceId)
     .on('postgres_changes', { event: '*', schema: 'public', table: 'entries', filter: `workspace_id=eq.${workspaceId}` }, change => {
       if (change.eventType !== 'INSERT') { void load(workspaceId); return; }
       const entry = change.new as Entry;
       addItem(entry);
       receive.current(entry);
     })
     .subscribe(status => {
       if (!active) return;
       setLive(status === 'SUBSCRIBED');
       // Catch up on anything sent while the connection was down.
       if (status === 'SUBSCRIBED') void load(workspaceId);
     });
   return () => { active = false; loadRequest.current++; setLive(false); void client.removeChannel(channel); };
 }, [workspaceId, load, addItem]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),7000);return()=>clearTimeout(t);},[notice]);
 async function add(kind: Kind, title: string, data: Record<string, string>, id: string = uid(), wid = workspace?.id) {
   const draft = { id, workspace_id: wid ?? 'demo', kind, title, data, created_by: user?.id ?? 'demo' };
   if (!supabase) {
     const entry: Entry = { ...draft, created_at: new Date().toISOString() };
     setItems(prev => prev.some(existing => existing.id === id) ? prev : [...prev, entry]);
     return entry;
   }
   if (!wid) throw Error('먼저 스터디를 만들어 주세요.');
   // The database sets created_at, so order does not depend on each member's clock.
   const { data: entry, error } = await supabase.from('entries').insert(draft).select().single<Entry>();
   if (error) throw error;
   addItem(entry);
   return entry;
 }
 async function saveEntryChanges(entry: Entry, changes: { data: Entry['data']; title?: string }) {
   const versionKey = entry.kind === 'scrum' ? 'scrumVersion' : entry.kind === 'job' ? 'jobVersion' : undefined;
   const patch = versionKey ? { ...changes, data: { ...changes.data, [versionKey]: uid() } } : changes;
   if (!supabase) {
     const saved = { ...entry, ...patch };
     addItem(saved);
     return saved;
   }
   const request = supabase.from('entries').update(patch).eq('id', entry.id).eq('workspace_id', entry.workspace_id);
   if (versionKey) {
     const version = entry.data[versionKey];
     if (version) request.eq(`data->>${versionKey}`, version);
     else request.is(`data->>${versionKey}`, null);
   }
   const { data: saved, error } = await request.select().single<Entry>();
   if (versionKey && error?.code === 'PGRST116') {
     if (workspace?.id === entry.workspace_id) await load(entry.workspace_id);
     throw Error(entry.kind === 'job' ? '공고가 변경됐어요. 다시 확인해 주세요.' : '스크럼이 변경됐어요. 항목을 다시 확인해 주세요.');
   }
   if (error) throw error;
   addItem(saved);
   return saved;
 }
 async function update(entry: Entry, data: Entry['data']) {
   try {
     await saveEntryChanges(entry, { data });
   } catch (error) {
     say((entry.kind === 'scrum' || entry.kind === 'job') && error instanceof Error
       ? error.message : '수정하지 못했어요. 본인이 작성한 항목인지 확인해 주세요.');
   }
 }
 const of=(kind:Kind)=>workspaceItems.filter(e=>e.kind===kind);
 const jobs = of('job'), tasks = of('task'), scrums = of('scrum');
 const events = [...of('event'), ...jobs.filter(job => job.data.deadline).map(job => ({
   ...job, data: { ...job.data, date: job.data.deadline, time: job.data.deadlineTime ?? '', category: '공고 마감' },
 }))];
 const upcoming = events.filter(event => event.data.date && scheduleEndDate(event) >= today)
   .sort((a, b) => a.data.date.localeCompare(b.data.date));
 const documentVersions = of('document');
 const latestDocuments = new Map<string, Entry>();
 const documentRoots = new Map<string, Entry>();
 const documentContributors = new Map<string, Map<string, Entry>>();
 for (const entry of documentVersions) {
   const rootId = documentRootId(entry);
   if (entry.id === rootId) documentRoots.set(rootId, entry);
   const contributors = documentContributors.get(rootId) ?? new Map<string, Entry>();
   contributors.set(entry.created_by, entry);
   documentContributors.set(rootId, contributors);
   const previous = latestDocuments.get(rootId);
   if (!previous || documentVersion(entry) >= documentVersion(previous)) latestDocuments.set(rootId, entry);
 }
 const docs = Array.from(latestDocuments.values());
 const activeDocument = page === 'documents' && activeItemId ? latestDocuments.get(activeItemId) : undefined;
 const activeRoot = activeDocument && documentRoots.get(documentRootId(activeDocument));
 const ownsDocument = !!activeRoot && ownsEntry(activeRoot);
 const allowsEditing = activeRoot?.data.editingAllowed === 'true';
 const canEditDocument = ownsDocument || allowsEditing;
 const openingDocument = page === 'documents' && !!activeItemId && loadedSpace !== scope;
 useEffect(() => {
   setDocumentDraft(previous => {
     if (!activeDocument) return undefined;
     if (previous && documentRootId(previous.entry) === documentRootId(activeDocument)
       && (canEditDocument || previous.entry.id === activeDocument.id)) return previous;
     return { entry: activeDocument, key: (previous?.key ?? 0) + 1 };
   });
 }, [activeDocument, canEditDocument]);

 function open(kind: Kind) {
   if (kind === 'document') { void createDocument(); return; }
   if (kind === 'scrum') {
     const startOfToday = new Date().setHours(0, 0, 0, 0);
     const previous = scrums.findLast(entry => ownsEntry(entry) && Date.parse(entry.created_at) < startOfToday);
     setSelected(previous ?? null);
   } else if (kind !== 'job' || page !== 'jobs') setSelected(null);
   setModal(kind);
 }
 function ownsEntry(entry: Entry) {
   return entry.workspace_id === (workspace?.id ?? 'demo')
     && entry.created_by === (user?.id ?? (demo ? 'demo' : undefined));
 }
 function canEditEvent(entry: Entry) {
   return entry.kind === 'event' && ownsEntry(entry);
 }
 async function changeDocumentLink(job: Entry, rootId: string, linked: boolean) {
   const current = jobs.find(entry => entry.id === job.id);
   if (busy || !current || !ownsEntry(current)) return false;
   if (linked && !latestDocuments.has(rootId)) {
     say('연결할 문서를 다시 선택해 주세요.');
     return false;
   }
   const ids = new Set(relatedDocumentIds(current));
   if (ids.has(rootId) === linked) return true;
   if (linked) ids.add(rootId);
   else ids.delete(rootId);
   setBusy(true);
   try {
     await saveEntryChanges(current, { data: { ...current.data, documentIds: JSON.stringify([...ids]) } });
     say(linked ? '공고에 문서를 연결했어요.' : '문서 연결을 해제했어요.');
     return true;
   } catch (error) {
     say(error instanceof Error ? error.message : '문서 연결을 변경하지 못했어요.');
     return false;
   } finally {
     setBusy(false);
   }
 }
 function openScrumAction(entry: Entry, action: 'scrum-edit' | 'scrum-delete') {
   if (entry.kind !== 'scrum' || !ownsEntry(entry)) return;
   setSelected(entry);
   setModal(action);
 }
 async function deleteScrum() {
   if (modalBusy || modal !== 'scrum-delete' || selected?.kind !== 'scrum' || !ownsEntry(selected)) return;
   const entry = selected;
   setBusy(true);
   try {
     if (supabase) {
       const { error } = await supabase.from('entries').delete().eq('id', entry.id)
         .eq('workspace_id', entry.workspace_id).eq('kind', 'scrum').select('id').single();
       if (error) throw error;
     }
     setItems(current => current.filter(item => item.id !== entry.id));
     if (workspace?.id === entry.workspace_id) void load(entry.workspace_id);
     setSelected(null);
     setModal(null);
     say('스크럼을 삭제했어요.');
   } catch {
     say('스크럼을 삭제하지 못했어요. 다시 시도해 주세요.');
   } finally {
     setBusy(false);
   }
 }
 async function submit(event: FormEvent<HTMLFormElement>) {
   event.preventDefault();
   if (busy || !modal || modal === 'scrum-delete' || modal === 'profile' || modal === 'workspace' || modal === 'invite' || modal === 'connection') return;

   const form = new FormData(event.currentTarget);
   const data: Record<string, string> = {};
   form.forEach((value, key) => {
     if (typeof value === 'string') data[key] = value.trim();
   });
   const { title } = data;
   delete data.title;
   if (!title) return;
   const kind = modal === 'job-edit' ? 'job' : modal === 'event-edit' ? 'event' : modal === 'scrum-edit' ? 'scrum' : modal;

   setBusy(true);
   try {
     const original = editingEntry && items.find(entry => entry.id === editingEntry.id && entry.kind === kind && ownsEntry(entry));
     if (isEditing && !original) throw Error('수정할 항목을 다시 열어 주세요.');
     if (editingScrum && original?.data.scrumVersion !== editingScrum.data.scrumVersion) {
       throw Error('스크럼이 변경됐어요. 수정 창을 다시 열어 주세요.');
     }
     if (!original) data.author = user ? currentName : '나';
     if (data.url && !safeUrl(data.url)) throw Error('http 또는 https 주소를 입력해 주세요.');
     if (kind === 'job') {
       if (data.companySite && !safeUrl(data.companySite)) throw Error('회사 홈페이지에 http 또는 https 주소를 입력해 주세요.');
       if (data.recruitmentSource && !safeUrl(data.recruitmentSource)) throw Error('채용 단계 출처에 http 또는 https 주소를 입력해 주세요.');
       data.recruitmentStages = jobRecruitmentStages(data.recruitmentStages).join('\n');
       if (data.recruitmentStages !== jobRecruitmentStages(original?.data.recruitmentStages).join('\n')) data.recruitmentStage = '';
       const time = normalizeScheduleTime(data.deadlineTime);
       if (data.deadlineTime && !time) throw Error('마감시간을 23:59처럼 입력해 주세요.');
       if (time && !data.deadline) throw Error('마감시간과 함께 마감일을 입력해 주세요.');
       data.deadlineTime = time ?? '';
     }
     if (kind === 'event') {
       if (!data.date || !data.endDate || data.endDate < data.date) {
         throw Error('시작일과 종료일을 확인해 주세요.');
       }
       const time = normalizeScheduleTime(data.time);
       const endTime = normalizeScheduleTime(data.endTime);
       if (data.time && !time) throw Error('시작 시간을 09:00처럼 입력해 주세요.');
       if (data.endTime && !endTime) throw Error('종료 시간을 10:00처럼 입력해 주세요.');
       data.time = time ?? '';
       data.endTime = endTime ?? '';
       if (data.date === data.endDate && data.time && data.endTime && data.endTime < data.time) {
         throw Error('종료 시간을 시작 시간과 같거나 이후로 설정해 주세요.');
       }
       if (!original || form.has('authorIds')) {
         const authorIds = scheduleMemberIds(data.authorIds);
         const authors = members.filter(member => authorIds.includes(member.id));
         if (!authors.length) throw Error('작성자를 한 명 이상 선택해 주세요.');
         data.authorIds = JSON.stringify(authors.map(member => member.id));
         data.author = authors.map(member => member.name).join(', ');
       }
       if (form.has('participantIds')) {
         const participantIds = scheduleMemberIds(data.participantIds);
         data.participantIds = JSON.stringify(members.filter(member => participantIds.includes(member.id)).map(member => member.id));
       }
       const category = scheduleCategory(data.category);
       data.category = category;
       data.color = scheduleCategoryTones[category];
     }
     if (subjectLabels[kind]) data.subject = resourceCategory(data.subject);
     if (kind === 'scrum') updateView({ plan: 'scrum' }, page !== 'plan');
     if (original) {
       const saved = await saveEntryChanges(original, {
         title, data: kind === 'scrum' ? editedScrumData(original.data, data) : { ...original.data, ...data },
       });
       setSelected(kind === 'event' ? saved : null);
       setModal(kind === 'event' ? 'event' : null);
     } else {
       const saved = await add(kind, title, newScrumDefaults ? editedScrumData(newScrumDefaults, data) : data);
       if (kind === 'job' && page === 'jobs') selectJob(saved);
     }
     if (kind === 'event' && page === 'calendar' && original?.data.date !== data.date) {
       const [year, monthNumber, day] = data.date.split('-').map(Number);
       setMonth(new Date(year, monthNumber - 1, day));
     }
     if (!original) setModal(null);
     say('저장했어요.');
   } catch (error) {
     say(error instanceof Error ? error.message : '저장하지 못했어요.');
   } finally {
     setBusy(false);
   }
 }
 async function copyInviteCode() {
   if (!workspace || busy) return;
   try {
     await navigator.clipboard.writeText(workspace.invite_code);
     say('초대 코드를 복사했어요.');
   } catch {
     say('초대 코드 입력란에서 직접 복사해 주세요.');
   }
 }
 async function rotateInviteCode() {
   if (!supabase || !workspace || workspace.owner_id !== user?.id || busy) return;
   setBusy(true);
   try {
     const { data, error } = await supabase.rpc('rotate_invite', { wid: workspace.id });
     if (error) throw new Error(error.message);
     if (typeof data !== 'string') throw new Error('새 초대 코드를 확인하지 못했어요.');
     const updated = { ...workspace, invite_code: data };
     setWorkspaces(current => current.map(space => space.id === updated.id ? updated : space));
     say('새 초대 코드를 만들었어요.');
   } catch (error) {
     say(error instanceof Error ? error.message : '초대 코드를 재발급하지 못했어요.');
   } finally {
     setBusy(false);
   }
 }
 async function signOut() {
   if (!supabase || modalBusy) return;
   setSigningOut(true);
   try {
     const { error } = await supabase.auth.signOut();
     if (error) throw error;
     setNotice('');
     setModal(null);
   } catch {
     say('로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.');
   } finally {
     setSigningOut(false);
   }
 }
 async function auth(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!supabase)return;setBusy(true);const f=new FormData(e.currentTarget);const {error}=await supabase.auth.signInWithOtp({email:String(f.get('email')),options:{emailRedirectTo:window.location.origin}});say(error?error.message:'이메일로 로그인 링크를 보냈어요. 메일함을 확인해 주세요.');setBusy(false);}
 async function study(e:FormEvent<HTMLFormElement>,join=false){e.preventDefault();if(!supabase)return;setBusy(true);try{const f=new FormData(e.currentTarget);const {error}=await supabase.rpc(join?'join_study':'create_study',join?{code:f.get('code')}:{study_name:f.get('name')});if(error)throw error;await loadSpaces();say(join?'스터디에 참여했어요.':'스터디를 만들었어요.');}catch(err){say(err instanceof Error?err.message:'스터디 설정을 확인해 주세요.');}finally{setBusy(false);}}
 async function upload(file: File, parent: string, category: string) {
   if (busy || !file.size) return;
   if (!supabase || !workspace || !user) {
     say('파일 업로드는 DB를 연결하고 로그인한 공유 모드에서 사용할 수 있어요.');
     return;
   }
   if (file.size > 10 * 1024 * 1024) {
     say('파일은 10MB 이하로 올려 주세요.');
     return;
   }
   const inLibrary = parent === 'library';
   if (!inLibrary && !items.some(entry => entry.id === parent && entry.kind === 'job' && entry.workspace_id === workspace.id)) {
     say('지원 서류를 올릴 공고를 다시 선택해 주세요.');
     return;
   }
   const priorVersions = of('attachment').filter(entry => entry.data.parent === parent && entry.created_by === user.id
     && (inLibrary ? resourceCategory(entry.data.category) : entry.data.category) === category);
   const storage = supabase.storage.from('study-files');
   const path = `${workspace.id}/${user.id}/${uid()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
   setBusy(true);
   try {
     const { error } = await storage.upload(path, file);
     if (error) throw error;
     await add('attachment', file.name, {
       path, original: file.name, parent, category, author: currentName,
       version: String(priorVersions.length + 1), size: String(file.size),
     });
     say('새 버전을 올렸어요. 이전 파일도 보관돼요.');
   } catch (error) {
     await storage.remove([path]);
     say(error instanceof Error ? error.message : '업로드하지 못했어요.');
   } finally {
     setBusy(false);
   }
 }
 async function download(e:Entry){if(!supabase)return;const {data,error}=await supabase.storage.from('study-files').createSignedUrl(e.data.path,60,{download:e.data.original});if(error){say(error.message);return;}window.open(data.signedUrl,'_blank','noopener,noreferrer');}
 async function send(text: string) {
   try {
     await add('message', text, { author: user ? currentName : '나', ...(activeRoom.id !== LOUNGE && { room: activeRoom.id }) });
     return true;
   } catch {
     say('메시지를 보내지 못했어요.');
     return false;
   }
 }
 function roomNameProblem(name: string, renaming?: string) {
   if (!name) return '채팅방 이름을 입력해 주세요.';
   if (rooms.some(room => room.id !== renaming && room.name.toLowerCase() === name.toLowerCase())) return '같은 이름의 채팅방이 있어요.';
 }
 async function saveRoom(id: string, change: (room: Entry) => Pick<Entry, 'title' | 'data'>) {
   const room = items.find(entry => entry.id === id);
   if (!room) throw Error('채팅방을 찾을 수 없어요.');
   const values = change(room);
   if (!supabase) { addItem({ ...room, ...values }); return; }
   const { data, error } = await supabase.from('entries').update(values).eq('id', id).select().single<Entry>();
   if (error) throw error;
   addItem(data);
 }
 async function renameRoom(room: Room, name: string) {
   const problem = roomNameProblem(name, room.id);
   if (problem) return problem;
   try {
     if (name !== room.name) await saveRoom(room.id, ({ data }) => ({ title: name, data }));
   } catch {
     return '이름을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.';
   }
 }
 async function deleteRoom(room: Room) {
   try {
     await saveRoom(room.id, ({ title, data }) => ({ title, data: { ...data, deleted: 'true' } }));
   } catch {
     return '채팅방을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.';
   }
 }
 async function createRoom(name: string) {
   const problem = roomNameProblem(name);
   if (problem) return problem;
   try {
     const room = await add('message', name, { type: 'room', author: user ? currentName : '나' });
     setChatRoom(room.id);
   } catch {
     return '채팅방을 만들지 못했어요. 잠시 후 다시 시도해 주세요.';
   }
 }
 async function createDocument() {
   if (busy) return;
   setBusy(true);
   try {
     const id = uid();
     const entry = await add('document', untitledDocumentTitle, {
       parent: id, version: '1', content: '', subject: '기타', untitled: 'true',
     }, id);
     openEntry(entry);
   } catch {
     say('새 문서를 만들지 못했어요.');
   } finally {
     setBusy(false);
   }
 }
 async function deleteDocument(root: Entry) {
   if (!ownsEntry(root)) return false;
   if (supabase) {
     const { error } = await supabase.rpc('delete_document', { wid: root.workspace_id, root_id: root.id });
     if (error) {
       say('문서를 삭제하지 못했어요. 다시 시도해 주세요.');
       return false;
     }
   }
   try { localStorage.removeItem(documentDraftKey(root, user?.id)); } catch { /* Browser storage can be unavailable. */ }
   setItems(current => current.flatMap(entry => {
     if (entry.workspace_id !== root.workspace_id) return [entry];
     if (entry.kind === 'document' && documentRootId(entry) === root.id) return [];
     if (entry.kind !== 'job') return [entry];
     const ids = relatedDocumentIds(entry);
     if (!ids.includes(root.id)) return [entry];
     return [{ ...entry, data: { ...entry.data, documentIds: JSON.stringify(ids.filter(id => id !== root.id)) } }];
   }));
   if (supabase) void load(root.workspace_id);
   say('문서를 삭제했어요.');
   return true;
 }
 async function saveDoc(document: Entry, draft: DocumentDraft) {
   const root = documentRootId(document);
   const rootDocument = documentRoots.get(root);
   if (!rootDocument || (!ownsEntry(rootDocument) && rootDocument.data.editingAllowed !== 'true')) {
     throw Error('이 문서의 편집이 제한되어 있어요.');
   }
   const data = {
     ...document.data,
     content: draft.content,
     blocks: draft.blocks,
     subject: draft.subject,
     parent: root,
     version: String(draft.version),
     untitled: draft.title ? '' : 'true',
   };
   if (new TextEncoder().encode(JSON.stringify(data)).length > 190_000) {
     throw Error('문서가 너무 길어요. 내용을 줄이면 자동으로 저장돼요.');
   }
   try {
     const saved = await add('document', draft.title || untitledDocumentTitle, data, draft.id, document.workspace_id);
     if (!supabase) {
       const stored: Entry[] = JSON.parse(localStorage.getItem('moa-demo-v1') ?? 'null') ?? items;
       if (!stored.some(entry => entry.id === saved.id)) {
         localStorage.setItem('moa-demo-v1', JSON.stringify(upsert(stored, saved)));
       }
     }
   } catch (error) {
     // A draft may already have reached Supabase when the previous page was closed.
     if (supabase && typeof error === 'object' && error && 'code' in error && error.code === '23505') {
       const { data: saved } = await supabase.from('entries').select('*').eq('id', draft.id)
         .eq('workspace_id', document.workspace_id).eq('kind', 'document').maybeSingle<Entry>();
       if (saved && documentRootId(saved) === root) {
         addItem(saved);
         return;
       }
     }
     if (typeof error === 'object' && error && 'code' in error && error.code === '42501') {
       void load(document.workspace_id);
       throw Error('이 문서의 편집이 제한되어 있어요.');
     }
     throw Error('자동 저장하지 못했어요.');
   }
 }
 async function changeDocumentEditing(allowEditing: boolean) {
   if (!activeRoot || !ownsDocument || savingDocumentAccess || allowEditing === allowsEditing) return;
   setSavingDocumentAccess(true);
   try {
     if (!supabase) {
       addItem({ ...activeRoot, data: { ...activeRoot.data, editingAllowed: String(allowEditing) } });
       return;
     }
     const { data, error } = await supabase.rpc('set_document_editing', {
       root_id: activeRoot.id, allow_editing: allowEditing,
     }).single<Entry>();
     if (error) throw error;
     addItem(data);
   } catch {
     say('문서 편집 권한을 변경하지 못했어요.');
   } finally {
     setSavingDocumentAccess(false);
   }
 }
 async function ask(){if(!prompt.trim()||busy)return;setBusy(true);setAnswer('');try{const session=await supabase?.auth.getSession();const res=await fetch('/api/agent',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session?.data.session?.access_token??''}`},body:JSON.stringify({prompt,workspaceId:workspace?.id})});const data=await res.json();if(!res.ok)throw Error(data.error);setAnswer(data.answer);}catch(err){say(err instanceof Error?err.message:'요청을 처리하지 못했어요.');}finally{setBusy(false);}}
 function loadDocDraft(entry: Entry) {
   setDocumentDraft(previous => ({ entry, key: (previous?.key ?? 0) + 1 }));
 }

 function docOpen(entry: Entry) {
   if (page !== 'documents') navigate('documents');
   navigate('documents', { item: documentRootId(entry) });
   loadDocDraft(entry);
   window.scrollTo({ top: 0 });
 }
 function authorName(entry: Entry) {
   if (user?.id === entry.created_by) return currentName;
   return profiles?.get(entry.created_by)?.display_name || entry.data.author || '스터디 멤버';
 }

 function entryAuthor(entry: Entry) {
   return { name: authorName(entry), avatarUrl: profiles?.get(entry.created_by)?.avatar_url };
 }
 function documentParticipants(entry: Entry): Member[] {
   return Array.from(documentContributors.get(documentRootId(entry))?.values() ?? [], contributor => ({
     id: contributor.created_by,
     ...entryAuthor(contributor),
   }));
 }

 function matchesLibrarySearch(entry: Entry, categoryFilter = '전체') {
   const originalCategory = entry.kind === 'attachment' ? entry.data.category : entry.data.subject;
   const category = resourceCategory(originalCategory);
   const text = [entry.title, entry.data.note, entry.data.content, category, originalCategory, authorName(entry)].join(' ').toLowerCase();
   return (categoryFilter === '전체' || category === categoryFilter) && text.includes(query.trim().toLowerCase());
 }

 function uploadLibraryFile(event: FormEvent<HTMLFormElement>) {
   event.preventDefault();
   const form = new FormData(event.currentTarget);
   const file = form.get('file');
   if (file instanceof File) void upload(file, 'library', resourceCategory(String(form.get('category') ?? '')));
 }

 const libraryUploadForm = <form className="upload" onSubmit={uploadLibraryFile}>
   <label>자료 구분<select name="category" defaultValue="기타" disabled={busy}>
     {resourceCategories.map(category => <option key={category}>{category}</option>)}
   </select></label>
   <label>파일 선택 · 최대 10MB<input name="file" type="file" required accept={attachmentAccept} disabled={busy} /></label>
   <button className="button" disabled={busy || demo}>새 버전 업로드</button>
   {demo && <small>파일 업로드는 공유 모드에서 사용할 수 있어요.</small>}
 </form>;
  const spaceName = workspace?.name ?? '커리어 성장 스터디';
  const readyDocument = activeDocument && documentDraft && documentRootId(documentDraft.entry) === activeItemId ? documentDraft : undefined;
  const documentPageName = activeDocument?.data.untitled === 'true' ? '새 문서' : activeDocument?.title;
  const members = Array.from(profiles ?? [])
    .filter(([id]) => id !== user?.id)
    .map(([id, profile]) => ({ id, name: profile.display_name, avatarUrl: profile.avatar_url }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  members.unshift({ id: user?.id ?? 'demo', name: currentName, avatarUrl: currentAvatar });
  const scrumColumns = new Map<string, { member: Member; entries: Entry[] }>();
  if (page === 'plan' && planView === 'scrum') {
    for (const member of members) scrumColumns.set(member.id, { member, entries: [] });
    for (const scrum of scrums.slice().reverse()) {
      const column = scrumColumns.get(scrum.created_by);
      if (column) column.entries.push(scrum);
      else scrumColumns.set(scrum.created_by, { member: { id: scrum.created_by, ...entryAuthor(scrum) }, entries: [scrum] });
    }
  }
  function scheduleAuthorNames(entry: Entry) {
    const names = scheduleMemberIds(entry.data.authorIds).map(id => members.find(member => member.id === id)?.name);
    if (names.length && names.every(Boolean)) return names.join(', ');
    return entry.data.author || members.find(member => member.id === entry.created_by)?.name;
  }
  function scheduleParticipants(entry: Entry) {
    return scheduleMemberIds(entry.data.participantIds).map(id => members.find(member => member.id === id) ?? { id, name: '스터디 멤버' });
  }
  const selectedEventAuthors = selected?.kind === 'event' ? scheduleAuthorNames(selected) : undefined;
  const jobOrderKey = `moa-job-order:${user?.id ?? 'demo'}:${workspace?.id ?? 'demo'}`;
  const action = pageActions[page];
  const libraryItems = workspaceItems.filter(entry => entry.kind === 'resource' || (entry.kind === 'attachment' && entry.data.parent === 'library'));
  const actionButton = action && <button className="button" onClick={() => open(action.kind)} disabled={busy && action.kind === 'document'}>
    <Plus size={17} aria-hidden="true" />{action.label}
  </button>;
  const visibleDocs = docs.filter(entry => matchesLibrarySearch(entry, filter));
  const jobsByDocument = new Map<string, Entry[]>();
  if (page === 'documents' && !activeDocument) {
    for (const job of jobs) {
      for (const rootId of relatedDocumentIds(job)) {
        const linkedJobs = jobsByDocument.get(rootId) ?? [];
        linkedJobs.push(job);
        jobsByDocument.set(rootId, linkedJobs);
      }
    }
  }
  const recent = workspaceItems.filter(item => activityKinds.has(item.kind) && !isRoom(item) && !deletedRooms.has(roomOf(item))).reverse().slice(0, 5);
  const monthFirst = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthLast = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const firstDay = dateKey(monthFirst);
  const lastDay = dateKey(monthLast);
  const leadingDays = monthFirst.getDay();
  const daysInGrid = leadingDays + monthLast.getDate() + 6 - monthLast.getDay();
  const monthEvents = events.filter(event => event.data.date && event.data.date <= lastDay && scheduleEndDate(event) >= firstDay)
    .sort((a, b) => (a.data.date + (a.data.time ?? '')).localeCompare(b.data.date + (b.data.time ?? '')));

  function navigate(next: Page, params: Omit<ViewParams, 'page' | 'space'> = {}) {
    if (next !== page) {
      setQuery('');
      setFilter('전체');
    }
    if (next !== page || next === 'documents') {
      setSelected(null);
    }
    updateView({
      page: next === 'home' ? null : next,
      space: workspace?.id ?? null,
      item: next !== page || next === 'documents' ? null : activeItemId,
      ...params,
    });
    setMobile(false);
  }

  function selectJob(job: Entry | null) {
    updateView({ item: job?.id ?? null, author: job?.created_by ?? params.get('author') });
  }

  function showEvent(event: Entry, edit = false) {
    if (event.kind === 'job') {
      navigate('jobs', { item: event.id, author: event.created_by });
    } else {
      setSelected(event);
      setModal(edit && canEditEvent(event) ? 'event-edit' : 'event');
    }
  }

  function openEntry(entry: Entry) {
    if (entry.kind === 'job' || entry.kind === 'event') showEvent(entry);
    else if (entry.kind === 'document') docOpen(entry);
    else if (entry.kind === 'scrum' || entry.kind === 'task') navigate('plan', { plan: entry.kind === 'scrum' ? 'scrum' : null });
    else if (entry.kind === 'message') navigate('chat', { room: roomOf(entry) });
    else navigate(activityPages[entry.kind] ?? 'home');
  }

  if (!ready) return <div className="loading"><Clover />스터디 공간을 불러오고 있어요…</div>;
  if (!demo && (!user || !workspace)) return (
    <main className="onboarding">
      <div className="onboard-visual">
        <Brand />
        <div>
          <h1>함께 준비하는<br />우리의 다음 커리어</h1>
          <p>채용 공고, 공부 계획, 스터디 자료를 한곳에서 관리하세요.</p>
        </div>
        <Clover className="onboard-clover" size={400} />
      </div>
      <div className="onboard-main">
        <div className="onboard-tools"><ThemeToggle /></div>
        <div className="onboard-card">
          <h2>{user ? '스터디 시작하기' : '모아에 로그인'}</h2>
          {!user ? <form onSubmit={auth}>
            <label>이메일<input type="email" name="email" placeholder="you@example.com" required /></label>
            <button className="button full" disabled={busy}>이메일로 로그인 링크 받기</button>
            <small>메일에 도착한 링크를 열면 로그인돼요.</small>
          </form> : <>
            <form onSubmit={event => void study(event)}>
              <label>새 스터디 이름<input name="name" placeholder="우리의 1월 스터디" required maxLength={100} /></label>
              <button className="button full" disabled={busy}>새 스터디 만들기</button>
            </form>
            <div className="divider">또는 초대 코드로 참여</div>
            <form onSubmit={event => void study(event, true)}>
              <label>초대 코드<input name="code" required placeholder="스터디장이 공유한 코드" /></label>
              <button className="button secondary full" disabled={busy}>스터디 참여하기</button>
            </form>
            <button className="text-button" onClick={signOut} disabled={modalBusy}>로그아웃</button>
          </>}
          {notice && <p className="notice-inline" role="status">{notice}</p>}
        </div>
      </div>
    </main>
  );

  return <div className="app">
    {mobile && <button className="nav-backdrop" aria-label="메뉴 닫기" onClick={() => setMobile(false)} />}
    <aside className={mobile ? 'sidebar expanded' : 'sidebar'}>
      <div className="sidebar-brand">
        <button className="brand-button" onClick={() => navigate('home')}><Brand /></button>
        <button className="icon-button mobile-toggle sidebar-close" aria-label="메뉴 닫기" onClick={() => setMobile(false)}><X size={20} /></button>
      </div>
      <div className="space-switch">
        <span className="space-avatar"><Clover size={21} /></span>
        {workspaces.length > 1 ? <button className="workspace-label" onClick={() => setModal('workspace')}>
          <strong>{spaceName}</strong><small>스터디 전환 <ChevronDown size={11} aria-hidden="true" /></small>
        </button> : <div className="workspace-label">
          <strong>{spaceName}</strong><small>{demo ? '데모 공간' : '스터디 워크스페이스'}</small>
        </div>}
      </div>
      {navGroups.map(({ name, pages }) => <nav className="nav-group" key={name} aria-label={name}>
        <div className="nav-label">{name}</div>
        {nav.filter(([id]) => pages.includes(id)).map(([id, label, Icon]) =>
          <button key={id} className="nav-item" aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}>
            <Icon size={18} /><span>{label}</span>{id === 'chat' && unreadTotal > 0 && <UnreadBadge count={unreadTotal} />}{page === id && <ChevronRight size={14} className="nav-arrow" />}
          </button>
        )}
      </nav>)}
      <div className="sidebar-account">
        <ThemeToggle />
        <div className="profile">
          <ProfileAvatar name={currentName} src={currentAvatar} />
          <strong className="profile-name">{currentName}</strong>
          <ActionMenu.Root modal={false}>
            <ActionMenu.Trigger className="icon-button account-menu-trigger" aria-label="환경설정" title="환경설정" disabled={modalBusy}>
              <Settings size={16} aria-hidden="true" />
            </ActionMenu.Trigger>
            <ActionMenu.Portal>
              <ActionMenu.Positioner className="action-menu-positioner" side="top" align="end" sideOffset={6}>
                <ActionMenu.Popup className="action-menu" aria-label="환경설정">
                  <ActionMenu.Item className="action-menu-item" onClick={() => setModal('profile')}>
                    <UserRound size={16} aria-hidden="true" />프로필 수정
                  </ActionMenu.Item>
                  <ActionMenu.Separator className="account-menu-separator" />
                  <ActionMenu.Item className="action-menu-item account-menu-signout" onClick={signOut} disabled={!user || modalBusy}>
                    <LogOut size={16} aria-hidden="true" />로그아웃
                  </ActionMenu.Item>
                </ActionMenu.Popup>
              </ActionMenu.Positioner>
            </ActionMenu.Portal>
          </ActionMenu.Root>
        </div>
      </div>
    </aside>

    <div className={`main-shell${page === 'calendar' ? ' calendar-page' : ''}`}>
      <header className="topbar">
        <div className="breadcrumbs">
          <button className="icon-button mobile-toggle" aria-label={unreadTotal ? `메뉴 열기, 읽지 않은 메시지 ${unreadTotal}개` : '메뉴 열기'} onClick={() => setMobile(true)}><Menu size={21} />{unreadTotal > 0 && <span className="unread-dot" />}</button>
          {activeDocument ? <nav className="document-breadcrumbs" aria-label="문서 경로">
            <button type="button" className="breadcrumb-home" onClick={() => navigate('home')}>{spaceName}</button>
            <ChevronRight size={13} aria-hidden="true" />
            <button type="button" className="breadcrumb-home" onClick={() => navigate('documents')}>문서</button>
            <ChevronRight size={13} aria-hidden="true" />
            <span aria-current="page" title={documentPageName}>{documentPageName}</span>
          </nav> : <>
            <button className="breadcrumb-home" onClick={() => navigate('home')}>{spaceName}</button>
            <ChevronRight size={14} aria-hidden="true" />
            <span>{currentPage[1]}</span>
          </>}
        </div>
        <div className="top-actions">
          <MemberStack members={members} currentUserId={user?.id} onOpen={() => void refreshProfiles()} />
          <button className="button secondary invite" aria-label="멤버 초대" onClick={() => setModal('invite')}>
            <Users size={16} aria-hidden="true" /><span>멤버 초대</span>
          </button>
        </div>
      </header>
      {page === 'home' && <section className="workspace-header">
        <div className="workspace-heading">
          <div className="workspace-heading-copy">
            <span className="heading-icon"><Clover size={30} /></span>
            <div><h1>{spaceName}</h1><p>취업 준비 · 영어 · AWS SAA · CKA</p></div>
          </div>
          {actionButton}
        </div>
      </section>}
      <main className="content">
        {demo && <div className="demo-banner"><span>데모 공간 · 변경 사항은 이 브라우저에 저장돼요.</span><button className="text-button" onClick={() => setModal('connection')}>연결 안내 <ArrowUpRight size={14} /></button></div>}
        {page !== 'home' && !activeDocument && !openingDocument && <div className="page-heading">
          <div><h1>{currentPage[1]}</h1><p>{pageDescriptions[page]}</p></div>
          {page === 'resources' ? <div className="page-heading-actions">
            <button type="button" className="button secondary" aria-expanded={uploadOpen} onClick={() => setUploadOpen(open => !open)}>
              <Upload size={16} aria-hidden="true" />업로드
            </button>
            {actionButton}
          </div> : actionButton}
        </div>}

        {page === 'home' && <HomeDashboard
          today={today} me={{ id: user?.id ?? 'demo', name: currentName }} profiles={profiles}
          tasks={tasks} scrums={scrums} upcoming={upcoming} recent={recent} kindLabels={labels}
          onAdd={open} onOpen={openEntry} onOpenCalendar={() => navigate('calendar')} onOpenJobs={() => navigate('jobs')}
          onOpenPlan={view => navigate('plan', { plan: view === 'scrum' ? view : null })}
          onToggleTask={task => void update(task, { ...task.data, status: task.data.status === '완료' ? '할 일' : '완료' })}
          onSaveScrum={async (entry, data) => { if (ownsEntry(entry)) await update(entry, data); }}
        />}

        {(page === 'resources' || (page === 'documents' && !activeDocument && !openingDocument)) &&
          <div className="toolbar category-toolbar">
            <div className="search"><Search size={17} /><input aria-label="검색" placeholder={page === 'documents' ? '문서 검색' : '자료 검색'} value={query} onChange={event => setQuery(event.target.value)} /></div>
            {page === 'documents' && <select aria-label="필터" value={filter} onChange={event => setFilter(event.target.value)}>
              {['전체', ...resourceCategories].map(value => <option key={value}>{value}</option>)}
            </select>}
          </div>}

        {page === 'jobs' && <JobBoard key={jobOrderKey} jobs={jobs} members={members} currentUserId={user?.id ?? 'demo'}
          selectedId={activeItemId ?? undefined} authorId={params.get('author') ?? undefined} today={today} files={of('attachment')} documents={docs}
          renderDocumentContributors={document => <ParticipantAvatars members={documentParticipants(document)} label="편집 참여자" />}
          orderKey={jobOrderKey} demo={demo} busy={busy}
          onSelect={selectJob} onSelectAuthor={author => updateView({ author, item: null })} canEdit={ownsEntry}
          onEdit={job => { if (ownsEntry(job)) { selectJob(job); setSelected(job); setModal('job-edit'); } }}
          onStageChange={(job, recruitmentStage) => { if (ownsEntry(job)) void update(job, { ...job.data, recruitmentStage }); }}
          onOpenDocument={openEntry} onChangeDocumentLink={changeDocumentLink}
          onUpload={(job, category, file) => void upload(file, job.id, category)} onDownload={file => void download(file)} />}

        {page === 'plan' && <>
          <div className="section-controls">
            <div className="segmented" aria-label="플랜 보기">
              <button aria-pressed={planView === 'board'} onClick={() => setPlanView('board')}><Columns3 size={16} />업무 보드</button>
              <button aria-pressed={planView === 'scrum'} onClick={() => setPlanView('scrum')}><CheckSquare size={16} />데일리 스크럼</button>
            </div>
            <button type="button" className="button secondary" onClick={() => open(planView === 'board' ? 'task' : 'scrum')}>
              <Plus size={16} aria-hidden="true" />{planView === 'board' ? '할 일 추가' : '스크럼 작성'}
            </button>
          </div>
          {planView === 'board' ? <div className="kanban">
            {taskStatuses.map(({ label: status, tone }) => <section className="kanban-col" key={status}>
              <div className="kanban-head">
                <span className={`status-pill task-status-${tone}`}><span aria-hidden="true" />{status}</span>
                <span className="count">{tasks.filter(task => task.data.status === status).length}</span>
              </div>
              {tasks.filter(task => task.data.status === status).map(task => <article className="task-card" key={task.id}>
                <span className="pill">{resourceCategory(task.data.subject)}</span><h3>{task.title}</h3>
                {task.data.note && <p>{task.data.note}</p>}
                <div className="task-meta"><span><Users size={14} />{task.data.author || '나'}</span><span><CalendarDays size={14} />{task.data.date || '마감 미정'}</span></div>
                <TaskStatusSelect label={`${task.title} 상태`} value={task.data.status}
                  onChange={status => void update(task, { ...task.data, status })} />
              </article>)}
              {!tasks.some(task => task.data.status === status) && <div className="column-empty">등록된 할 일이 없어요.</div>}
            </section>)}
          </div> : <div className="scrum-feed">
            {Array.from(scrumColumns.values(), ({ member, entries }) => <section className="scrum-column" key={member.id} aria-label={`${member.name}의 스크럼`}>
              <header className="row-identity scrum-column-head">
                <ProfileAvatar name={member.name} src={member.avatarUrl} />
                <h3>{member.name}</h3>
              </header>
              {entries.map(scrum => <article className="panel" key={scrum.id}>
                <div className="panel-head scrum-card-head">
                  <h4>{scrum.title}</h4>
                  <div className="scrum-card-controls">
                    {scrum.data.date && <time className="pill" dateTime={scrum.data.date}>마감 날짜 {scrum.data.date}</time>}
                    {ownsEntry(scrum) && <ActionMenu.Root modal={false}>
                      <ActionMenu.Trigger className="icon-button scrum-menu-trigger" aria-label="스크럼 메뉴" title="스크럼 메뉴">
                        <EllipsisVertical size={20} aria-hidden="true" />
                      </ActionMenu.Trigger>
                      <ActionMenu.Portal>
                        <ActionMenu.Positioner className="action-menu-positioner" align="end" sideOffset={6}>
                          <ActionMenu.Popup className="action-menu" aria-label="스크럼 관리">
                            <ActionMenu.Item className="action-menu-item" onClick={() => openScrumAction(scrum, 'scrum-edit')}>
                              <Pencil size={16} aria-hidden="true" />수정하기
                            </ActionMenu.Item>
                            <ActionMenu.Item className="action-menu-item action-menu-danger" onClick={() => openScrumAction(scrum, 'scrum-delete')}>
                              <Trash2 size={16} aria-hidden="true" />삭제
                            </ActionMenu.Item>
                          </ActionMenu.Popup>
                        </ActionMenu.Positioner>
                      </ActionMenu.Portal>
                    </ActionMenu.Root>}
                  </div>
                </div>
                <ScrumBody entry={scrum} onSave={ownsEntry(scrum) ? update : undefined} />
              </article>)}
              {!entries.length && <div className="panel"><Empty text="작성한 스크럼이 없어요." /></div>}
            </section>)}
          </div>}
        </>}

        {page === 'calendar' && <div className="calendar-layout">
          <section className="panel calendar-panel">
            <div className="panel-head"><h3>{month.getFullYear()}년 {month.getMonth() + 1}월</h3>
              <div className="calendar-controls">
                <button className="icon-button" aria-label="이전 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={19} /></button>
                <button className="button secondary compact" onClick={() => setMonth(new Date())}>이번 달</button>
                <button className="icon-button" aria-label="다음 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={19} /></button>
              </div>
            </div>
            <div className="calendar-grid">
              {['일', '월', '화', '수', '목', '금', '토'].map(day => <div className="weekday" key={day}>{day}</div>)}
              {Array.from({ length: daysInGrid }, (_, index) => {
                const day = new Date(month.getFullYear(), month.getMonth(), index + 1 - leadingDays);
                const date = dateKey(day);
                if (date < firstDay || date > lastDay) {
                  return <div className="calendar-day outside-month" key={date}><span>{day.getDate()}</span></div>;
                }
                return <div className={`calendar-day ${date === today ? 'is-today' : date < today ? 'is-past' : ''}`} key={date}>
                  <span aria-current={date === today ? 'date' : undefined}>{day.getDate()}</span>
                  {monthEvents.filter(event => event.data.date <= date && scheduleEndDate(event) >= date).map(event =>
                    <button type="button" key={event.id}
                      className={`calendar-event schedule-tone-${scheduleTone(event)}${event.kind === 'job' ? ' calendar-job' : ''}`}
                      title={`${event.title} · ${scheduleCategory(event.data.category)} · ${scheduleDates(event)}`}
                      onClick={() => showEvent(event, true)}>
                      {event.kind === 'job' && <JobCompanyIcon job={event} size={14} />}
                      <span>[{scheduleCategory(event.data.category)}] {event.title}
                        {date === event.data.date && event.data.time ? ` · ${event.data.time}` : ''}</span>
                    </button>
                  )}
                </div>;
              })}
            </div>
          </section>
          <section className="panel month-agenda">
            <div className="panel-head"><h3>이달의 일정</h3><span className="count">{monthEvents.length}</span></div>
            {monthEvents.map(event => {
              const authors = event.kind === 'event' ? scheduleAuthorNames(event) : undefined;
              return <button className={`schedule-row schedule-tone-${scheduleTone(event)}`} key={event.id} onClick={() => showEvent(event)}>
                {event.kind === 'job' ? <JobCompanyIcon job={event} size={18} /> : <span className="schedule-swatch" aria-hidden="true" />}
                <strong className="schedule-row-title">[{scheduleCategory(event.data.category)}] {event.title}</strong>
                <span className="schedule-row-meta">
                  <small>{scheduleDates(event)}</small>
                  <ParticipantAvatars members={scheduleParticipants(event)} />
                </span>
                {authors && <small className="schedule-row-author">작성자 {authors}</small>}
              </button>;
            })}
            {!monthEvents.length && <Empty text="이달에 등록된 일정이 없어요." />}
          </section>
        </div>}

        {page === 'resources' && <>
          {uploadOpen && libraryUploadForm}
          <ResourceBoard entries={libraryItems.filter(entry => matchesLibrarySearch(entry))} categories={resourceCategories}
            currentUserId={user?.id ?? 'demo'} authorOf={entryAuthor} onDownload={file => void download(file)}
            onMove={(link, category) => void update(link, { ...link.data, subject: category })} />
        </>}

        {page === 'documents' && (activeDocument && readyDocument ?
          <DocumentEditor key={`${readyDocument.key}:${canEditDocument}`}
            source={canEditDocument ? readyDocument.entry : activeDocument} latestVersion={documentVersion(activeDocument)}
            canEdit={canEditDocument} editableByMembers={allowsEditing} savingAccess={savingDocumentAccess}
            onAccessChange={ownsDocument ? changeDocumentEditing : undefined}
            contributors={<ParticipantAvatars members={documentParticipants(activeDocument)} label="편집 참여자" />}
            lastEditedBy={authorName(activeDocument)} lastEditedAt={activeDocument.created_at}
            workspaceId={workspace?.id} userId={user?.id} busy={busy}
            onSave={draft => saveDoc(activeDocument, draft)} onNotice={say} />
          : activeDocument || openingDocument ? <div role="status">문서를 불러오는 중이에요…</div> : <section aria-label="스터디 문서">
          {visibleDocs.length ? <ul className="document-grid" role="list">
            {visibleDocs.slice().reverse().map(doc => {
              const rootId = documentRootId(doc);
              const root = documentRoots.get(rootId);
              const linkedJobs = jobsByDocument.get(rootId);
              const card = <button type="button" className="panel document-card" onClick={() => docOpen(doc)}>
                  <span className="document-card-header">
                    <span className="tile-icon violet"><FileText size={19} aria-hidden="true" /></span>
                    <span className="pill">{resourceCategory(doc.data.subject)}</span>
                  </span>
                  <strong>{doc.title}</strong>
                  <DocumentCardPreview markdown={doc.data.content} />
                  <span className="document-card-footer">
                    <time dateTime={doc.created_at}>{new Date(doc.created_at).toLocaleDateString('ko-KR')}</time>
                    <span className="document-card-credit">
                      <small>v{documentVersion(doc)}</small>
                      <ParticipantAvatars members={documentParticipants(doc)} label="편집 참여자" />
                    </span>
                  </span>
                </button>;
              return <li className="document-tile" key={rootId}>
                {root && ownsEntry(root) ? <DocumentCardMenu card={card} title={doc.title} onDelete={() => deleteDocument(root)} /> : card}
                {linkedJobs && <div className="panel document-job-links" role="group" aria-label={`${doc.title} 연결된 공고`}>
                  <strong className="document-job-links-heading">연결된 공고</strong>
                  {linkedJobs.map(job => <button className="document-job-link" key={job.id} type="button" onClick={() => showEvent(job)}>
                    <span>
                      <small>{job.data.company || '회사명 미등록'}</small>
                      <strong>{job.title}</strong>
                      {job.data.deadline ? <time dateTime={jobDeadlineDateTime(job)}>마감 {job.data.deadline}{job.data.deadlineTime && ` ${job.data.deadlineTime}`}</time>
                        : <small>마감 미정</small>}
                    </span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </button>)}
                </div>}
              </li>;
            })}
          </ul> : <div className="panel"><Empty text={docs.length ? '조건에 맞는 문서가 없어요.' : '첫 문서를 작성해 보세요.'} /></div>}
        </section>)}

        {page === 'chat' && <Chat rooms={rooms} room={activeRoom} messages={messages.filter(message => roomOf(message) === activeRoom.id)}
          unread={unread} currentUserId={user?.id ?? 'demo'} status={demo ? '로컬 데모' : live ? '실시간 채팅' : '연결 중…'} authorOf={entryAuthor}
          scope={workspace?.id ?? 'demo'} drafts={drafts.current}
          onSelect={setChatRoom} onCreateRoom={createRoom} onRenameRoom={renameRoom} onDeleteRoom={deleteRoom} onSend={send} />}

        {page === 'agent' && <div className="agent-layout">
          <aside className="panel agent-templates">
            <div className="panel-head"><h3><Sparkles size={17} />질문 템플릿</h3></div>
            {agentTemplates.map(({ title, text, Icon }) => <button className="agent-template" key={title} onClick={() => setPrompt(text)}>
              <span className="tile-icon violet"><Icon size={18} /></span><strong>{title}</strong><ChevronRight size={15} />
            </button>)}
          </aside>
          <section className="panel agent-panel">
            <div className="panel-head"><h3>AI에게 질문하기</h3><span className="pill">하루 10회</span></div>
            <label>질문<textarea value={prompt} onChange={event => setPrompt(event.target.value)} maxLength={4000} placeholder="공부 계획, 노트 요약, 면접 준비에 대해 질문하세요." /></label>
            <div className="agent-footer"><small>직접 입력한 질문만 AI 제공자에게 보내요.</small><button className="button" onClick={() => void ask()} disabled={busy || !prompt.trim()}><Sparkles size={16} />{busy ? '생각하고 있어요…' : 'AI에게 물어보기'}</button></div>
            {answer && <div className="agent-answer" aria-live="polite">{answer}</div>}
          </section>
        </div>}
      </main>
    </div>
 {incoming && <ChatNotice message={incoming} author={entryAuthor(incoming)} roomName={rooms.find(room => room.id === roomOf(incoming))?.name ?? '새 채팅방'}
   onOpen={() => { setModal(null); openEntry(incoming); setIncoming(null); }} paused={!pageVisible} onClose={() => setIncoming(null)} />}
 {notice&&<div role="status" className="toast">{notice}<button aria-label="알림 닫기" onClick={()=>setNotice('')}><X size={16}/></button></div>}
 {modal && <div className="modal-overlay" onClick={() => { if (!modalBusy) setModal(null); }}>
   <section role="dialog" aria-modal="true" aria-label={modal === 'event' && selected?.kind === 'event' ? '일정 상세' : modalLabels[modal] ?? labels[modal] ?? '항목'}
     className="modal" onClick={event => event.stopPropagation()}>
     <div className="panel-head">
       <h2>{modalLabels[modal] ?? (selected?.kind === 'event' ? '일정 상세' : `${labels[modal]} 추가`)}</h2>
       <button className="icon-button" aria-label="닫기" onClick={() => setModal(null)} disabled={modalBusy}><X size={21} /></button>
     </div>
     {modal === 'profile' ? (user ?
       <ProfileForm user={user} avatarUrl={currentAvatar} saving={busy} disabled={modalBusy} onSavingChange={setBusy} onSaved={updated => {
         setUser(updated);
         void refreshProfiles();
         setModal(null);
         say('프로필을 저장했어요.');
       }} /> : <p>공유 모드에서 로그인하면 프로필을 수정할 수 있어요.</p>
     ) : modal === 'workspace' ?
       <label>현재 스터디<select value={workspace?.id} onChange={event => {
         const next = workspaces.find(space => space.id === event.target.value);
         if (next) {
           updateView({ space: next.id, item: null, room: null, author: null });
           setSelected(null);
           setModal(null);
         }
       }} disabled={modalBusy}>
         {workspaces.map(space => <option key={space.id} value={space.id}>{space.name}</option>)}
       </select></label>
     : modal === 'invite' ? (workspace ? <>
       <p>{workspace.name}</p>
       <label>멤버 초대 코드<input className="invite-code" value={workspace.invite_code} readOnly /></label>
       <small>초대 코드로 참여한 멤버는 스터디의 공고, 지원서, 파일을 볼 수 있어요. 신뢰하는 사람에게 공유해 주세요.</small>
       <div className="invite-actions">
         <button className="button secondary" onClick={copyInviteCode} disabled={busy}>
           <Copy size={16} aria-hidden="true" />초대 코드 복사
         </button>
         {workspace.owner_id === user?.id && <button className="text-button" onClick={rotateInviteCode} disabled={busy}>
           초대 코드 재발급
         </button>}
       </div>
     </> : <p>공유 모드에 연결하면 멤버를 초대할 수 있어요.</p>) : modal === 'scrum-delete' ? (selected?.kind === 'scrum' ? <>
       <p>‘{selected.title}’ 스크럼을 삭제할까요?</p>
       <div className="confirmation-actions">
         <button type="button" className="button secondary" onClick={() => setModal(null)} disabled={modalBusy}>취소</button>
         <button type="button" className="button danger" onClick={deleteScrum} disabled={modalBusy}>{busy ? '삭제 중…' : '삭제하기'}</button>
       </div>
     </> : <p>삭제할 스크럼을 다시 열어 주세요.</p>) : modal === 'connection' ?
       <p>현재는 로컬 데모입니다. .env.local에 Supabase 연결 정보를 넣고 schema.sql을 실행하면 공동 사용 모드로 전환됩니다.</p>
     : modal === 'event' && selected?.kind === 'event' ? <div className="event-detail">
       <h3>{selected.title}</h3>
       <p>{scheduleDates(selected, 'full')}</p>
       <span className={`pill schedule-tone-${scheduleTone(selected)}`}>
         <span className="schedule-swatch" aria-hidden="true" />{scheduleCategory(selected.data.category)}
       </span>
       {selectedEventAuthors && <p className="event-authors">작성자 {selectedEventAuthors}</p>}
       <ParticipantAvatars members={scheduleParticipants(selected)} />
       <p>{selected.data.note}</p>
       {canEditEvent(selected) && <div className="event-detail-actions">
         <button className="button secondary" onClick={() => showEvent(selected, true)} disabled={modalBusy}>
           <Pencil size={16} aria-hidden="true" />일정 수정
         </button>
       </div>}
     </div> : (isEditing && !editingEntry) ? <p>수정할 항목을 다시 열어 주세요.</p>
     : (modal === 'job' || modal === 'job-edit') ? <JobForm key={editingJob?.id ?? modal}
       entry={editingJob} busy={busy} onSubmit={submit} onCancel={() => setModal(null)} />
     : <form onSubmit={submit} key={editingEntry?.id ?? modal}>
       <label>제목<input name="title" defaultValue={modal === 'scrum' ? today : editingEntry?.title} required maxLength={200}
         placeholder="제목을 입력해 주세요" /></label>
       {subjectLabels[modal] && <label>{subjectLabels[modal]}
         <select name="subject" defaultValue="기타" disabled={busy}>
           {resourceCategories.map(category => <option key={category}>{category}</option>)}
         </select>
       </label>}
       {modal==='resource'&&<label>자료 링크<input name="url" type="url" required placeholder="https://"/></label>}
       {(modal === 'task' || modal === 'scrum' || modal === 'scrum-edit') && <label>{modal === 'task' ? '날짜' : '마감 날짜'}
         <input name="date" type="date" defaultValue={editingScrum?.data.date || today} required />
       </label>}
       {(modal === 'event' || modal === 'event-edit') && <ScheduleFields initialDate={today} existingEvent={editingEvent}
         members={members} currentUserId={user?.id ?? 'demo'} refreshMembers={refreshProfiles} />}
       {modal === 'task' && <label>상태<TaskStatusSelect /></label>}
       {(modal === 'scrum' || modal === 'scrum-edit') ? <ScrumFields data={editingScrum?.data ?? newScrumDefaults} disabled={busy} />
         : <label>메모<textarea name="note" defaultValue={editingEvent?.data.note} maxLength={5000}/></label>}
       <button className="button full" disabled={busy}>{busy?'저장 중…':'저장하기'}</button>
     </form>}
   </section>
 </div>}
 </div>;
}
function Brand() {
  return <span className="brand"><span className="brand-icon"><Clover size={25} /></span><strong>모아</strong></span>;
}

function ParticipantAvatars({ members, label = '참여 인원' }: { members: Member[]; label?: string }) {
  if (!members.length) return null;
  const names = `${label} ${members.length}명 · ${members.map(member => member.name).join(', ')}`;
  const remaining = members.length - 3;
  return <span className="schedule-participants" role="img" aria-label={names} title={names}>
    {members.slice(0, 3).map(member => <ProfileAvatar key={member.id} name={member.name} src={member.avatarUrl} />)}
    {remaining > 0 && <span className="schedule-participants-overflow" aria-hidden="true">+{remaining}</span>}
  </span>;
}

function TaskStatusSelect({ label, value, onChange }: {
  label?: string;
  value?: string;
  onChange?: (status: string) => void;
}) {
  return <span className="task-status-select">
    <span className="task-status-dot" aria-hidden="true" />
    <select name="status" aria-label={label} value={value} onChange={event => onChange?.(event.target.value)}>
      {taskStatuses.map(status => <option key={status.label} data-tone={status.tone}>{status.label}</option>)}
    </select>
  </span>;
}

function Empty({ text }: { text: string }) {
  return <div className="empty"><Inbox size={24} /><p>{text}</p></div>;
}
