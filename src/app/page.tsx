'use client';
import { useEffect, useState, useCallback, type FormEvent } from 'react';
import { LayoutDashboard, BriefcaseBusiness, CalendarDays, Library, FileText, MessagesSquare, Sparkles, Plus, ArrowUpRight, Check, X, Search, ChevronLeft, ChevronRight, Users, Settings, Send, Download, History, LogOut, CircleCheck, Menu, CheckSquare, Columns3, Link2, Folder, Paperclip, Inbox } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import Clover from '@/components/clover';
import SiteIcon from '@/components/site-icon';
import MemberStack from '@/components/member-stack';
import ProfileForm, { ProfileAvatar } from '@/components/profile-form';
import { displayName, fileCategories, linkCategories, useWorkspaceCatalog } from '@/lib/workspace-catalog';
import ThemeToggle from '@/components/theme-toggle';
import { supabase } from '@/lib/supabase';
import { type Entry, type Kind, uid, dateKey, demoEntries, safeUrl } from '@/lib/model';
const nav=[['home','대시보드',LayoutDashboard],['jobs','공고 보드',BriefcaseBusiness],['plan','플랜 & 스크럼',CircleCheck],['calendar','캘린더',CalendarDays],['resources','자료실',Library],['documents','문서',FileText],['chat','채팅',MessagesSquare],['agent','AI 메이트',Sparkles]] as const;
type Page=typeof nav[number][0];
type Modal = Kind | 'settings' | 'category' | 'profile';
type Workspace={id:string;name:string;invite_code:string;owner_id:string};
const labels:Record<string,string>={job:'공고',event:'일정',resource:'자료',document:'문서',scrum:'데일리 스크럼',task:'할 일'};
const subjects = linkCategories;
const modalLabels: Partial<Record<Modal, string>> = { settings: '스터디 설정', category: '자료 구분 추가', profile: '프로필 수정' };
const jobStatuses = ['준비 중', '지원 완료', '면접 중', '완료'];
const taskStatuses = ['할 일', '진행 중', '완료'];
const navGroups: { name: string; pages: Page[] }[] = [
  { name: '프로젝트', pages: ['home', 'jobs', 'plan', 'calendar'] },
  { name: '자료와 대화', pages: ['resources', 'documents', 'chat', 'agent'] },
];
const pageActions: Partial<Record<Page, { kind: Kind; label: string }>> = {
  home: { kind: 'task', label: '할 일 추가' },
  jobs: { kind: 'job', label: '공고 공유' },
  plan: { kind: 'task', label: '할 일 추가' },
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
 const [page,setPage]=useState<Page>('home'),[items,setItems]=useState<Entry[]>([]),[user,setUser]=useState<User|null>(null),[workspace,setWorkspace]=useState<Workspace|null>(null),[workspaces,setWorkspaces]=useState<Workspace[]>([]),[ready,setReady]=useState(false),[modal,setModal]=useState<Modal | null>(null),[selected,setSelected]=useState<Entry|null>(null),[query,setQuery]=useState(''),[filter,setFilter]=useState('전체'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[month,setMonth]=useState(new Date()),[chat,setChat]=useState(''),[prompt,setPrompt]=useState(''),[answer,setAnswer]=useState(''),[docText,setDocText]=useState(''),[docTitle,setDocTitle]=useState(''),[history,setHistory]=useState(false),[mobile,setMobile]=useState(false);
 const [planView, setPlanView] = useState<'board' | 'scrum'>('board');
 const [resourceView, setResourceView] = useState<'links' | 'files'>('links');
 const { customCategories, profiles, refreshProfiles, addCategory } = useWorkspaceCatalog(workspace?.id, page);
 const linkOptions = [...linkCategories, ...customCategories];
 const fileOptions = [...fileCategories, ...customCategories];
 const currentName = displayName(user);
 const currentAvatar = user ? profiles?.get(user.id)?.avatar_url : undefined;
 const demo=!supabase; const today=dateKey();
 const say=(s:string)=>setNotice(s);
 const load=useCallback(async(wid:string)=>{if(!supabase)return;const {data,error}=await supabase.from('entries').select('*').eq('workspace_id',wid).order('created_at',{ascending:true});if(error)setNotice(error.message);else setItems(data??[]);},[]);
 const loadSpaces=useCallback(async()=>{if(!supabase)return;const {data,error}=await supabase.from('workspaces').select('*');if(error){setNotice('DB 설정을 확인해 주세요: '+error.message);return;}setWorkspaces(data??[]);setWorkspace(prev=>data?.find(w=>w.id===prev?.id)??data?.[0]??null);},[]);
 useEffect(()=>{if(!supabase){try{const raw=localStorage.getItem('moa-demo-v1');setItems(raw?JSON.parse(raw):demoEntries());}catch{setItems(demoEntries());}setReady(true);return;}supabase.auth.getSession().then(({data})=>{setUser(data.session?.user??null);setReady(true);});const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{setUser(session?.user??null);if(!session){setItems([]);setWorkspace(null);}});return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{if(demo&&ready)localStorage.setItem('moa-demo-v1',JSON.stringify(items));},[items,demo,ready]);
 useEffect(()=>{if(user)void loadSpaces();},[user,loadSpaces]);
 useEffect(()=>{if(!workspace||!supabase)return;void load(workspace.id);const channel=supabase.channel('entries-'+workspace.id).on('postgres_changes',{event:'*',schema:'public',table:'entries',filter:`workspace_id=eq.${workspace.id}`},()=>void load(workspace.id)).subscribe();return()=>{void supabase?.removeChannel(channel);};},[workspace,load]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),7000);return()=>clearTimeout(t);},[notice]);
 async function add(kind:Kind,title:string,data:Record<string,string>,id?:string){const entry:Entry={id:id??uid(),workspace_id:workspace?.id??'demo',kind,title,data,created_by:user?.id??'demo',created_at:new Date().toISOString()};if(supabase){if(!workspace)throw Error('먼저 스터디를 만들어 주세요.');const {error}=await supabase.from('entries').insert(entry);if(error)throw error;await load(workspace.id);}else setItems(prev=>[...prev,entry]);return entry;}
 async function update(e:Entry,data:Record<string,string>){try{if(supabase){const {error}=await supabase.from('entries').update({data}).eq('id',e.id).select().single();if(error)throw error;if(workspace)await load(workspace.id);}else setItems(prev=>prev.map(x=>x.id===e.id?{...x,data}:x));}catch{say('수정하지 못했어요. 본인이 작성한 항목인지 확인해 주세요.');}}
 const of=(kind:Kind)=>items.filter(e=>e.kind===kind);
 const jobs=of('job'),tasks=of('task'), events=[...of('event'),...jobs.filter(j=>j.data.deadline).map(j=>({...j,data:{...j.data,date:j.data.deadline,time:'',category:'공고 마감'}}))];
 const upcoming=events.filter(e=>e.data.date>=today).sort((a,b)=>a.data.date.localeCompare(b.data.date));
 const visible=(list:Entry[])=>list.filter(e=>(`${e.title} ${Object.values(e.data).join(' ')}`).toLowerCase().includes(query.toLowerCase())&&(filter==='전체'||(e.data.subject||'공통')===filter||e.data.status===filter));
 const docs=of('document').reduce<Entry[]>((acc,e)=>{const root=e.data.parent||e.id;const i=acc.findIndex(d=>(d.data.parent||d.id)===root);if(i<0)acc.push(e);else if(Number(e.data.version)>=Number(acc[i].data.version))acc[i]=e;return acc;},[]);
 function open(kind:Kind){setSelected(null);setModal(kind);}
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy)return;const f=new FormData(e.currentTarget),data:Record<string,string>={};f.forEach((v,k)=>{if(typeof v==='string')data[k]=v.trim();});const title=data.title;delete data.title;if(!title)return;setBusy(true);try{if(data.url&&!safeUrl(data.url))throw Error('http 또는 https 주소를 입력해 주세요.');if(modal==='scrum')setPlanView('scrum');if(modal==='resource')setResourceView('links');if(modal==='document'){const id=uid();await add('document',title,{...data,parent:id,version:'1'},id);}else if(modal&&modal!=='settings'&&modal!=='category'&&modal!=='profile')await add(modal,title,{...data,author:user ? currentName : '나'});setModal(null);say('저장했어요.');}catch(err){say(err instanceof Error?err.message:'저장하지 못했어요.');}finally{setBusy(false);}}
 async function auth(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!supabase)return;setBusy(true);const f=new FormData(e.currentTarget);const {error}=await supabase.auth.signInWithOtp({email:String(f.get('email')),options:{emailRedirectTo:window.location.origin}});say(error?error.message:'이메일로 로그인 링크를 보냈어요. 메일함을 확인해 주세요.');setBusy(false);}
 async function study(e:FormEvent<HTMLFormElement>,join=false){e.preventDefault();if(!supabase)return;setBusy(true);try{const f=new FormData(e.currentTarget);const {error}=await supabase.rpc(join?'join_study':'create_study',join?{code:f.get('code')}:{study_name:f.get('name')});if(error)throw error;await loadSpaces();say(join?'스터디에 참여했어요.':'스터디를 만들었어요.');}catch(err){say(err instanceof Error?err.message:'스터디 설정을 확인해 주세요.');}finally{setBusy(false);}}
 async function upload(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!supabase||!workspace||!user){say('파일 업로드는 DB를 연결하고 로그인한 공유 모드에서 사용할 수 있어요.');return;}const f=new FormData(e.currentTarget),file=f.get('file') as File;if(!file?.size)return;if(file.size>10*1024*1024){say('파일은 10MB 이하로 올려 주세요.');return;}setBusy(true);let path='';try{path=`${workspace.id}/${user.id}/${uid()}/${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;const {error}=await supabase.storage.from('study-files').upload(path,file);if(error)throw error;const category=String(f.get('category')??'자료');const parent=selected?.id??'library';await add('attachment',file.name,{path,original:file.name,parent,category,author:currentName,version:String(of('attachment').filter(a=>a.data.parent===parent&&a.data.category===category&&a.created_by===user.id).length+1),size:String(file.size)});say('새 버전을 올렸어요. 이전 파일도 보관돼요.');}catch(err){if(path)await supabase.storage.from('study-files').remove([path]);say(err instanceof Error?err.message:'업로드하지 못했어요.');}finally{setBusy(false);}}
 async function download(e:Entry){if(!supabase)return;const {data,error}=await supabase.storage.from('study-files').createSignedUrl(e.data.path,60,{download:e.data.original});if(error){say(error.message);return;}window.open(data.signedUrl,'_blank','noopener,noreferrer');}
 async function send(e:FormEvent){e.preventDefault();if(!chat.trim()||busy)return;setBusy(true);try{await add('message',chat.trim(),{author:user ? currentName : '나'});setChat('');}catch{say('메시지를 보내지 못했어요.');}finally{setBusy(false);}}
 async function saveDoc(){if(!selected||!docTitle.trim()||busy)return;setBusy(true);try{const root=selected.data.parent||selected.id;const versions=of('document').filter(e=>(e.data.parent||e.id)===root);const version=Math.max(...versions.map(v=>Number(v.data.version)||1))+1;const entry=await add('document',docTitle.trim(),{...selected.data,content:docText,parent:root,version:String(version)});setSelected(entry);say(`v${version}으로 저장했어요.`);}catch{say('문서를 저장하지 못했어요.');}finally{setBusy(false);}}
 async function ask(){if(!prompt.trim()||busy)return;setBusy(true);setAnswer('');try{const session=await supabase?.auth.getSession();const res=await fetch('/api/agent',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session?.data.session?.access_token??''}`},body:JSON.stringify({prompt,workspaceId:workspace?.id})});const data=await res.json();if(!res.ok)throw Error(data.error);setAnswer(data.answer);}catch(err){say(err instanceof Error?err.message:'요청을 처리하지 못했어요.');}finally{setBusy(false);}}
 function docOpen(e:Entry){setSelected(e);setDocText(e.data.content);setDocTitle(e.title);setHistory(false);}
 function authorName(entry: Entry) {
   if (user?.id === entry.created_by) return currentName;
   return profiles?.get(entry.created_by)?.display_name || entry.data.author || '스터디 멤버';
 }

 function matchesResource(entry: Entry) {
   const category = entry.kind === 'resource' ? entry.data.subject || '공통' : entry.data.category || '자료';
   const text = [entry.title, entry.data.note, category, authorName(entry)].join(' ').toLowerCase();
   return (filter === '전체' || category === filter) && text.includes(query.trim().toLowerCase());
 }

 async function createCategory(event: FormEvent<HTMLFormElement>) {
   event.preventDefault();
   if (busy) return;
   const name = String(new FormData(event.currentTarget).get('categoryName') ?? '').trim();
   if (!name || name.length > 40) { say('구분 이름은 1~40자로 입력해 주세요.'); return; }
   if (['전체', ...linkOptions, ...fileOptions].some(value => value.toLowerCase() === name.toLowerCase())) {
     say('이미 같은 이름의 구분이 있어요.');
     return;
   }
   setBusy(true);
   try {
     await addCategory(name);
     setModal(null);
     say('새 구분을 추가했어요.');
   } catch (failure) {
     say(failure instanceof Error ? failure.message : '구분을 저장하지 못했어요.');
   } finally { setBusy(false); }
 }

 const attachList = (parent: string) => <div className="attachments">
   {of('attachment').filter(entry => entry.data.parent === parent && (parent !== 'library' || matchesResource(entry))).reverse().map(entry =>
     <button className="file-row" key={entry.id} onClick={() => void download(entry)}>
       <FileText size={17} />
       <span>{entry.title}<small>{entry.data.category} · v{entry.data.version} · {(Number(entry.data.size)/1024).toFixed(0)} KB{parent === 'library' && ' · 올린 사람 ' + authorName(entry)}</small></span>
       <Download size={16} />
     </button>
   )}
 </div>;

 const uploadForm = <form className="upload" onSubmit={upload}>
   <label>{selected ? '파일 종류' : '자료 구분'}<select name="category">
     {(selected ? ['이력서', '포트폴리오', '자소서'] : fileOptions).map(value => <option key={value}>{value}</option>)}
   </select></label>
   <label>파일 선택 · 최대 10MB<input name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg,.txt,.md,.docx,.pptx" /></label>
   <button className="button" disabled={busy || demo}>새 버전 업로드</button>
   {demo && <small>파일 업로드는 공유 모드에서 사용할 수 있어요.</small>}
 </form>;
  const activeJobs = jobs.filter(job => job.data.status !== '완료');
  const dailyTasks = tasks.filter(task => task.data.date === today);
  const completed = dailyTasks.filter(task => task.data.status === '완료').length;
  const currentPage = nav.find(([id]) => id === page)!;
  const spaceName = workspace?.name ?? '커리어 성장 스터디';
  const members = Array.from(profiles ?? [])
    .filter(([id]) => id !== user?.id)
    .map(([id, profile]) => ({ id, name: profile.display_name, avatarUrl: profile.avatar_url }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  members.unshift({ id: user?.id ?? 'demo', name: currentName, avatarUrl: currentAvatar });
  const action = pageActions[page];
  const resources = of('resource');
  const libraryFiles = of('attachment').filter(file => file.data.parent === 'library');
  const visibleLinks = resources.filter(matchesResource);
  const resourceFilters = [...new Set([...linkOptions, ...fileOptions])];
  const recent = [...items].filter(item => activityKinds.has(item.kind)).reverse().slice(0, 5);
  const monthKey = dateKey(month).slice(0, 7);
  const monthEvents = events.filter(event => event.data.date?.startsWith(monthKey))
    .sort((a, b) => (a.data.date + a.data.time).localeCompare(b.data.date + b.data.time));

  function navigate(next: Page) {
    if (next !== page) {
      setQuery('');
      setFilter('전체');
      setSelected(null);
      setHistory(false);
    }
    setPage(next);
    setMobile(false);
  }

  function showEvent(event: Entry) {
    if (event.kind === 'job') {
      navigate('jobs');
      setSelected(jobs.find(job => job.id === event.id) ?? null);
    } else {
      setSelected(event);
      setModal('event');
    }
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
            <button className="text-button" onClick={() => void supabase?.auth.signOut()}>로그아웃</button>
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
        <div><strong>{spaceName}</strong><small>{demo ? '데모 공간' : '스터디 워크스페이스'}</small></div>
        <button className="icon-button" aria-label="스터디 설정" onClick={() => setModal('settings')}><Settings size={16} /></button>
      </div>
      {navGroups.map(({ name, pages }) => <nav className="nav-group" key={name} aria-label={name}>
        <div className="nav-label">{name}</div>
        {nav.filter(([id]) => pages.includes(id)).map(([id, label, Icon]) =>
          <button key={id} className="nav-item" aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}>
            <Icon size={18} /><span>{label}</span>{page === id && <ChevronRight size={14} className="nav-arrow" />}
          </button>
        )}
      </nav>)}
      <button className="profile" onClick={() => setModal(user ? 'profile' : 'settings')}>
        <ProfileAvatar name={currentName} src={currentAvatar} />
        <span><strong>{currentName}</strong><small>{demo ? '로컬 데모' : '프로필 수정'}</small></span>
        <Settings size={16} />
      </button>
    </aside>

    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumbs">
          <button className="icon-button mobile-toggle" aria-label="메뉴 열기" onClick={() => setMobile(true)}><Menu size={21} /></button>
          <button className="breadcrumb-home" onClick={() => navigate('home')}>{spaceName}</button>
          <ChevronRight size={14} />
          <span>{currentPage[1]}</span>
        </div>
        <div className="top-actions">
          <ThemeToggle />
          <MemberStack members={members} currentUserId={user?.id} onOpen={() => void refreshProfiles()} />
          <button className="button secondary invite" aria-label="멤버 초대" onClick={() => setModal('settings')}>
            <Users size={16} aria-hidden="true" /><span>멤버 초대</span>
          </button>
        </div>
      </header>
      <section className="workspace-header">
        <div className="workspace-heading">
          <div className="workspace-heading-copy">
            <span className="heading-icon"><Clover size={30} /></span>
            <div><h1>{spaceName}</h1><p>취업 준비 · 영어 · AWS SAA · CKA</p></div>
          </div>
          {action && <button className="button" onClick={() => open(action.kind)}><Plus size={17} />{action.label}</button>}
        </div>
      </section>
      <main className="content">
        {demo && <div className="demo-banner"><span>데모 공간 · 변경 사항은 이 브라우저에 저장돼요.</span><button className="text-button" onClick={() => setModal('settings')}>연결 안내 <ArrowUpRight size={14} /></button></div>}
        <div className="page-heading">
          <div><h2>{currentPage[1]}</h2><p>{pageDescriptions[page]}</p></div>
          {page === 'home' && <span className="date-label"><CalendarDays size={16} />{new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })}</span>}
        </div>

        {page === 'home' && <>
          <section className="stats" aria-label="스터디 현황">
            {([
              { Icon: BriefcaseBusiness, label: '진행 중인 공고', count: activeJobs.length, page: 'jobs', color: 'violet' },
              { Icon: CircleCheck, label: '오늘 완료한 할 일', count: `${completed} / ${dailyTasks.length}`, page: 'plan', color: 'blue' },
              { Icon: CalendarDays, label: '다가오는 일정', count: upcoming.length, page: 'calendar', color: 'amber' },
              { Icon: Library, label: '공유 자료', count: resources.length + libraryFiles.length, page: 'resources', color: 'pink' },
            ] as const).map(({ Icon, label, count, page, color }) => <button className="stat" key={label} onClick={() => navigate(page)}>
              <span className={`tile-icon ${color}`}><Icon size={20} /></span>
              <span className="stat-copy"><span>{label}</span><strong>{count}</strong></span>
              <ChevronRight className="stat-arrow" size={17} />
            </button>)}
          </section>
          <div className="dashboard-grid">
            <div className="dashboard-column">
              <section className="panel quick-actions">
                <h3>빠른 등록</h3>
                <div>
                  {([
                    ['job', '공고', BriefcaseBusiness],
                    ['task', '할 일', CircleCheck],
                    ['scrum', '스크럼', CheckSquare],
                    ['event', '일정', CalendarDays],
                    ['resource', '자료', Library],
                    ['document', '문서', FileText],
                  ] as const).map(([kind, label, Icon]) => <button className="button secondary" key={kind} onClick={() => open(kind)}><Icon size={16} />{label}</button>)}
                </div>
              </section>
              <section className="panel">
                <div className="panel-head"><h3><CircleCheck size={18} />오늘 할 일</h3><button className="text-button" onClick={() => navigate('plan')}>플랜 보기 <ChevronRight size={15} /></button></div>
                {dailyTasks.map(task => <div className="task-row" key={task.id}>
                  <button className="checkbox" aria-label={task.title + ' 완료 상태 변경'} aria-pressed={task.data.status === '완료'} onClick={() => void update(task, { ...task.data, status: task.data.status === '완료' ? '할 일' : '완료' })}>
                    {task.data.status === '완료' && <Check size={13} />}
                  </button>
                  <strong className={task.data.status === '완료' ? 'strike' : ''}>{task.title}</strong><span className="pill">{task.data.subject}</span>
                </div>)}
                {!dailyTasks.length && <Empty text="오늘 등록된 할 일이 없어요." />}
                <button className="text-button add-line" onClick={() => open('task')}><Plus size={16} />할 일 추가</button>
              </section>
              <section className="panel">
                <div className="panel-head"><h3><History size={18} />최근 활동</h3></div>
                {recent.length ? recent.map(entry => <button className="activity-row" key={entry.id} onClick={() => {
                  if (entry.kind === 'job') showEvent(entry);
                  else if (entry.kind === 'document') { navigate('documents'); docOpen(entry); }
                  else {
                    if (entry.kind === 'scrum') setPlanView('scrum');
                    if (entry.kind === 'task') setPlanView('board');
                    if (entry.kind === 'resource') setResourceView('links');
                    navigate(activityPages[entry.kind] ?? 'home');
                  }
                }}>
                  <span className="tile-icon violet"><FileText size={17} /></span>
                  <span><strong>{entry.title}</strong><small>{labels[entry.kind] ?? '메시지'} · {new Date(entry.created_at).toLocaleDateString('ko-KR')}</small></span>
                  <ChevronRight size={17} />
                </button>) : <Empty text="공고나 문서를 등록하면 최근 활동에 표시돼요." />}
              </section>
            </div>
            <div className="dashboard-column">
              <section className="panel">
                <div className="panel-head"><h3><CalendarDays size={18} />다가오는 일정</h3><button className="text-button" onClick={() => navigate('calendar')}>캘린더 <ChevronRight size={15} /></button></div>
                {upcoming.slice(0, 5).map(event => <button className="schedule-row" key={event.id} onClick={() => showEvent(event)}>
                  <span className="date-box"><small>{Number(event.data.date.split('-')[1])}월</small><strong>{Number(event.data.date.split('-')[2])}</strong></span>
                  <span><strong>{event.title}</strong><small>{event.data.category}{event.data.time && ' · ' + event.data.time}</small></span>
                  <ChevronRight size={16} />
                </button>)}
                {!upcoming.length && <Empty text="예정된 일정이 없어요." />}
              </section>
              <section className="panel">
                <div className="panel-head"><h3><BriefcaseBusiness size={18} />최근 공고</h3><button className="text-button" onClick={() => navigate('jobs')}>공고 보드 <ChevronRight size={15} /></button></div>
                {jobs.slice(-4).reverse().map(job => <button type="button" className="activity-row" key={job.id} onClick={() => showEvent(job)}>
                  <span className="tile-icon violet">{job.data.company?.slice(0, 1) || 'J'}</span>
                  <span><strong>{job.title}</strong><small>{job.data.company} · {job.data.deadline || '상시 채용'}</small></span>
                  <Status value={job.data.status} />
                </button>)}
                {!jobs.length && <Empty text="아직 공유한 공고가 없어요." />}
              </section>
            </div>
          </div>
        </>}

        {['jobs', 'resources', 'documents'].includes(page) && !(page === 'documents' && selected) &&
          <div className="toolbar">
            <div className="search"><Search size={17} /><input aria-label="검색" placeholder={page === 'jobs' ? '회사명이나 공고 검색' : page === 'documents' ? '문서 검색' : '자료 검색'} value={query} onChange={event => setQuery(event.target.value)} /></div>
            <select aria-label="필터" value={filter} onChange={event => setFilter(event.target.value)}>
              {['전체', ...(page === 'jobs' ? jobStatuses : page === 'resources' ? resourceFilters : subjects)].map(value => <option key={value}>{value}</option>)}
            </select>
          </div>}

        {page === 'jobs' && <section className="panel list-panel">
          <div className="list-title"><h3>채용 공고</h3><span className="count">{visible(jobs).length}</span></div>
          <div className="table-scroll"><table className="data-table jobs-table" role="table">
            <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">공고</th><th role="columnheader" scope="col">진행 상태</th><th role="columnheader" scope="col">마감일</th><th role="columnheader" scope="col">지원 서류</th><th role="columnheader" scope="col"><span className="sr-only">관리</span></th></tr></thead>
            <tbody role="rowgroup">{visible(jobs).slice().reverse().map(job => <tr role="row" key={job.id}>
              <td role="cell"><button className="row-link" onClick={() => setSelected(job)}><span className="tile-icon violet">{job.data.company?.slice(0, 1) || 'J'}</span><span><strong>{job.title}</strong><small>{job.data.company}</small></span></button></td>
              <td role="cell"><Status value={job.data.status} /></td>
              <td role="cell"><span className={job.data.deadline && job.data.deadline < today ? 'overdue' : ''}>{job.data.deadline || '상시 채용'}</span></td>
              <td role="cell"><span className="inline-meta"><Paperclip size={15} /><span className="sr-only">첨부</span>{of('attachment').filter(file => file.data.parent === job.id).length}</span></td>
              <td role="cell"><button className="text-button" onClick={() => setSelected(job)}>지원서 관리 <ChevronRight size={15} /></button></td>
            </tr>)}</tbody>
          </table></div>
          {!visible(jobs).length && <Empty text={jobs.length ? '조건에 맞는 공고가 없어요.' : '첫 채용 공고를 공유해 보세요.'} />}
        </section>}

        {page === 'plan' && <>
          <div className="section-controls">
            <div className="segmented" aria-label="플랜 보기">
              <button aria-pressed={planView === 'board'} onClick={() => setPlanView('board')}><Columns3 size={16} />업무 보드</button>
              <button aria-pressed={planView === 'scrum'} onClick={() => setPlanView('scrum')}><CheckSquare size={16} />데일리 스크럼</button>
            </div>
            <button className="button secondary" onClick={() => open('scrum')}><Plus size={16} />스크럼 작성</button>
          </div>
          {planView === 'board' ? <div className="kanban">
            {taskStatuses.map(status => <section className="kanban-col" key={status}>
              <div className="kanban-head"><Status value={status} /><span className="count">{tasks.filter(task => task.data.status === status).length}</span></div>
              {tasks.filter(task => task.data.status === status).map(task => <article className="task-card" key={task.id}>
                <span className="pill">{task.data.subject || '공통'}</span><h3>{task.title}</h3>
                {task.data.note && <p>{task.data.note}</p>}
                <div className="task-meta"><span><Users size={14} />{task.data.author || '나'}</span><span><CalendarDays size={14} />{task.data.date || '마감 미정'}</span></div>
                <select aria-label={task.title + ' 상태'} value={task.data.status} onChange={event => void update(task, { ...task.data, status: event.target.value })}>
                  {taskStatuses.map(state => <option key={state}>{state}</option>)}
                </select>
              </article>)}
              {!tasks.some(task => task.data.status === status) && <div className="column-empty">등록된 할 일이 없어요.</div>}
            </section>)}
          </div> : <div className="scrum-feed">
            {of('scrum').slice().reverse().map(scrum => <article className="panel" key={scrum.id}>
              <div className="panel-head"><div className="row-identity"><span className="avatar">{scrum.data.author?.charAt(0) || 'M'}</span><div><h3>{scrum.title}</h3><small>{scrum.data.author}</small></div></div><span className="pill">{scrum.data.date}</span></div>
              <div className="scrum-body">
                <div><strong>어제 한 일</strong><p>{scrum.data.yesterday || '—'}</p></div>
                <div><strong>오늘 할 일</strong><p>{scrum.data.today || '—'}</p></div>
                <div><strong>막힌 점</strong><p>{scrum.data.blocker || '없어요'}</p></div>
              </div>
            </article>)}
            {!of('scrum').length && <div className="panel"><Empty text="오늘의 첫 스크럼을 남겨 보세요." /></div>}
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
              {Array.from({ length: new Date(month.getFullYear(), month.getMonth(), 1).getDay() }, (_, index) => <div key={'blank' + index} className="calendar-day muted" />)}
              {Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, index) => {
                const date = dateKey(new Date(month.getFullYear(), month.getMonth(), index + 1));
                return <div className={`calendar-day ${date === today ? 'is-today' : ''}`} key={date}><span>{index + 1}</span>
                  {monthEvents.filter(event => event.data.date === date).map(event => <button key={event.id} className={`calendar-event ${event.kind === 'job' ? 'amber' : 'violet'}`} onClick={() => showEvent(event)}>{event.data.time} {event.title}</button>)}
                </div>;
              })}
            </div>
          </section>
          <section className="panel month-agenda">
            <div className="panel-head"><h3>이달의 일정</h3><span className="count">{monthEvents.length}</span></div>
            {monthEvents.map(event => <button className="schedule-row" key={event.id} onClick={() => showEvent(event)}>
              <span className="date-box"><small>{month.getMonth() + 1}월</small><strong>{Number(event.data.date.slice(8))}</strong></span>
              <span><strong>{event.title}</strong><small>{event.data.category}{event.data.time && ' · ' + event.data.time}</small></span>
            </button>)}
            {!monthEvents.length && <Empty text="이달에 등록된 일정이 없어요." />}
          </section>
        </div>}

        {page === 'resources' && <>
          <div className="section-controls"><div className="segmented" aria-label="자료 종류">
            <button aria-pressed={resourceView === 'links'} onClick={() => setResourceView('links')}><Link2 size={16} />공유 링크 <span className="count">{resources.length}</span></button>
            <button aria-pressed={resourceView === 'files'} onClick={() => setResourceView('files')}><Folder size={16} />공유 파일 <span className="count">{libraryFiles.length}</span></button>
          </div><button className="button secondary" onClick={() => setModal('category')}><Plus size={16} />구분 추가</button></div>
          {resourceView === 'links' ? <section className="panel list-panel">
            <div className="table-scroll"><table className="data-table resource-table" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">자료명</th><th role="columnheader" scope="col">구분</th><th role="columnheader" scope="col">올린 사람</th><th role="columnheader" scope="col">등록일</th><th role="columnheader" scope="col"><span className="sr-only">링크</span></th></tr></thead>
              <tbody role="rowgroup">{visibleLinks.slice().reverse().map(resource => <tr role="row" key={resource.id}>
                <td role="cell"><div className="row-identity"><SiteIcon url={resource.data.url} /><span><strong>{resource.title}</strong>{resource.data.note && <small>{resource.data.note}</small>}</span></div></td>
                <td role="cell"><span className="pill">{resource.data.subject || '공통'}</span></td>
                <td role="cell"><span className="resource-author" title={authorName(resource)}><ProfileAvatar name={authorName(resource)} src={profiles?.get(resource.created_by)?.avatar_url} /><span>{authorName(resource)}</span></span></td>
                <td role="cell">{new Date(resource.created_at).toLocaleDateString('ko-KR')}</td>
                <td role="cell">{safeUrl(resource.data.url) && <a className="text-button" href={safeUrl(resource.data.url)} target="_blank" rel="noreferrer">자료 열기 <ArrowUpRight size={15} /></a>}</td>
              </tr>)}</tbody>
            </table></div>
            {!visibleLinks.length && <Empty text={resources.length ? '조건에 맞는 링크가 없어요.' : '아직 공유한 링크가 없어요.'} />}
          </section> : <section className="panel file-panel">
            <div className="panel-head"><h3><Folder size={18} />공유 파일</h3></div>
            {uploadForm}{attachList('library')}
            {!libraryFiles.some(matchesResource) && <Empty text={libraryFiles.length ? '조건에 맞는 파일이 없어요.' : '아직 업로드한 파일이 없어요.'} />}
          </section>}
        </>}

        {page === 'documents' && (selected ? <div className="document-layout">
          <section className="panel editor">
            <div className="panel-head">
              <button className="text-button" onClick={() => { setSelected(null); setHistory(false); }}><ChevronLeft size={16} />문서 목록</button>
              <div className="editor-actions"><button className="button secondary compact" aria-expanded={history} onClick={() => setHistory(!history)}><History size={16} />버전 기록</button><button className="button compact" onClick={() => void saveDoc()} disabled={busy}>새 버전 저장</button></div>
            </div>
            <input className="doc-title" aria-label="문서 제목" value={docTitle} onChange={event => setDocTitle(event.target.value)} maxLength={200} />
            <span className="pill">v{selected.data.version} · Markdown</span>
            <textarea aria-label="문서 내용" value={docText} onChange={event => setDocText(event.target.value)} maxLength={100000} />
          </section>
          {history && <aside className="panel history-panel"><div className="panel-head"><h3>버전 기록</h3></div>
            {of('document').filter(entry => (entry.data.parent || entry.id) === (selected.data.parent || selected.id)).slice().reverse().map(entry =>
              <button className="history-item" key={entry.id} onClick={() => {
                setDocTitle(entry.title);
                setDocText(entry.data.content);
                say(`v${entry.data.version}을 불러왔어요. 저장하면 새 버전이 됩니다.`);
              }}><span className="pill">v{entry.data.version}</span>{new Date(entry.created_at).toLocaleString('ko-KR')}</button>
            )}
          </aside>}
        </div> : <section className="panel list-panel">
          <div className="list-title"><h3>스터디 문서</h3><span className="count">{visible(docs).length}</span></div>
          {visible(docs).slice().reverse().map(doc => <button className="document-row" key={doc.id} onClick={() => docOpen(doc)}>
            <span className="tile-icon violet"><FileText size={21} /></span>
            <span className="document-row-copy"><strong>{doc.title}</strong><small>{doc.data.content?.trim() || '내용 없음'}</small></span>
            <span className="pill">v{doc.data.version}</span><time>{new Date(doc.created_at).toLocaleDateString('ko-KR')}</time><ChevronRight size={17} />
          </button>)}
          {!visible(docs).length && <Empty text={docs.length ? '조건에 맞는 문서가 없어요.' : '첫 문서를 작성해 보세요.'} />}
        </section>)}

        {page === 'chat' && <div className="messenger">
          <aside className="chat-rooms" aria-label="채팅방">
            <h3>채팅방</h3>
            <div className="chat-room active"><span className="tile-icon violet"><MessagesSquare size={19} /></span><span><strong>스터디 라운지</strong><small>{spaceName}</small></span></div>
          </aside>
          <section className="chat-panel">
            <div className="panel-head"><h3>스터디 라운지</h3><span className="pill">{demo ? '로컬 데모' : '실시간 채팅'}</span></div>
            <div className="messages" role="log" aria-label="채팅 메시지">
              {of('message').map(message => <div className={`message ${message.created_by === (user?.id ?? 'demo') ? 'mine' : ''}`} key={message.id}>
                <ProfileAvatar name={authorName(message)} src={profiles?.get(message.created_by)?.avatar_url} />
                <div><small>{authorName(message)} <time>{new Date(message.created_at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</time></small><p>{message.title}</p></div>
              </div>)}
              {!of('message').length && <Empty text="스터디원에게 첫 인사를 남겨 보세요." />}
            </div>
            <form onSubmit={send} className="chat-input">
              <input aria-label="메시지" value={chat} onChange={event => setChat(event.target.value)} placeholder="메시지를 입력하세요" maxLength={5000} required />
              <button className="button" disabled={busy || !chat.trim()} aria-label="메시지 보내기"><Send size={18} /></button>
            </form>
          </section>
        </div>}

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
 {notice&&<div role="status" className="toast">{notice}<button aria-label="알림 닫기" onClick={()=>setNotice('')}><X size={16}/></button></div>}
 {modal&&<div className="modal-overlay" onClick={()=>{if(!busy)setModal(null);}}><section role="dialog" aria-modal="true" aria-label={modal === 'profile' ? '프로필 수정' : modal === 'category' ? '자료 구분 추가' : modal === 'settings' ? '스터디 설정' : labels[modal] ?? '항목'} className="modal" onClick={e=>e.stopPropagation()}><div className="panel-head"><h2>{modalLabels[modal] ?? (selected?.kind === 'event' ? '일정 상세' : `${labels[modal]} 추가`)}</h2><button className="icon-button" aria-label="닫기" onClick={()=>setModal(null)}><X size={21}/></button></div>{modal === 'profile' && user ? <ProfileForm user={user} avatarUrl={currentAvatar} onSaved={updated => {
   setUser(updated);
   void refreshProfiles();
   setModal(null);
   say('프로필을 저장했어요.');
 }} /> : modal === 'category' ? <form onSubmit={createCategory}>
   <p className="panel-description">스터디 멤버가 링크와 파일을 올릴 때 이 구분을 선택할 수 있어요.</p>
   <label>구분 이름<input name="categoryName" placeholder="예: 기술 면접" maxLength={40} required /></label>
   <button className="button full" disabled={busy}>{busy ? '저장 중…' : '구분 만들기'}</button>
 </form> : modal==='settings'?<><p>{demo?'현재는 로컬 데모입니다. .env.local에 Supabase 연결 정보를 넣고 schema.sql을 실행하면 공동 사용 모드로 전환됩니다.':workspace?.name}</p>{workspace&&<><label>멤버 초대 코드<input readOnly value={workspace.invite_code}/></label><small>이 코드로 가입한 멤버는 스터디의 공고·지원서·파일을 볼 수 있어요. 신뢰하는 사람에게만 공유해 주세요.</small><button className="button secondary" onClick={async()=>{try{await navigator.clipboard.writeText(workspace.invite_code);say('초대 코드를 복사했어요.');}catch{say('초대 코드 입력란에서 직접 복사해 주세요.');}}}>초대 코드 복사</button>{workspace.owner_id===user?.id&&<button className="text-button" onClick={async()=>{const {error}=await supabase!.rpc('rotate_invite',{wid:workspace.id});if(error)say(error.message);else{await loadSpaces();say('새 코드로 변경했어요. 이전 코드는 사용할 수 없어요.');}}}>초대 코드 재발급</button>}</>}{workspaces.length>1&&<label>스터디 전환<select value={workspace?.id} onChange={e=>setWorkspace(workspaces.find(w=>w.id===e.target.value)??null)}>{workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}{user && <button className="text-button" onClick={() => setModal('profile')}><Settings size={16} />프로필 수정</button>}{user&&<button className="text-button" onClick={()=>{void supabase?.auth.signOut();setModal(null);}}><LogOut size={16}/>로그아웃</button>}</>:selected?.kind==='event'?<div className="event-detail"><h3>{selected.title}</h3><p>{selected.data.date} {selected.data.time}</p><span className="pill">{selected.data.category}</span><p>{selected.data.note}</p></div>:<form onSubmit={submit}><label>제목<input name="title" required maxLength={200} placeholder={modal==='scrum'?'예: 송이의 오늘 기록':'제목을 입력해 주세요'}/></label>{modal==='job'&&<><label>회사명<input name="company" required maxLength={100}/></label><div className="form-row"><label>마감일<input name="deadline" type="date"/></label><label>진행 상태<select name="status">{jobStatuses.map(v=><option key={v}>{v}</option>)}</select></label></div><label>공고 링크<input name="url" type="url" placeholder="https://"/></label></>}{['resource','task','document'].includes(modal)&&<label>{modal === 'resource' ? '자료 구분' : '분류'}<select name="subject">{(modal === 'resource' ? linkOptions : subjects).map(v=><option key={v}>{v}</option>)}</select></label>}{modal==='resource'&&<label>자료 링크<input name="url" type="url" required placeholder="https://"/></label>}{['event','task','scrum'].includes(modal)&&<label>날짜<input name="date" type="date" defaultValue={today} required/></label>}{modal==='event'&&<div className="form-row"><label>시간<input name="time" type="time"/></label><label>분류<select name="category"><option>스터디</option><option>시험</option><option>면접</option><option>기타</option></select></label></div>}{modal==='task'&&<label>상태<select name="status"><option>할 일</option><option>진행 중</option><option>완료</option></select></label>}{modal==='scrum'?<>{[['yesterday','어제 한 일'],['today','오늘 할 일'],['blocker','막힌 점']].map(([name,label])=><label key={name}>{label}<textarea name={name} maxLength={5000}/></label>)}</>:<label>{modal==='document'?'내용 · Markdown':'메모'}<textarea name={modal==='document'?'content':'note'} maxLength={modal==='document'?100000:5000}/></label>}<button className="button full" disabled={busy}>{busy?'저장 중…':'저장하기'}</button></form>}</section></div>}
 {selected?.kind==='job'&&page==='jobs'&&<div className="modal-overlay" onClick={()=>setSelected(null)}><section className="modal wide" role="dialog" aria-modal="true" aria-label="지원서 관리" onClick={e=>e.stopPropagation()}><div className="panel-head"><h2>{selected.title}</h2><button className="icon-button" aria-label="닫기" onClick={()=>setSelected(null)}><X size={21}/></button></div><p>{selected.data.company} · {selected.data.deadline||'상시 채용'}</p><p>{selected.data.note}</p>{safeUrl(selected.data.url)&&<a className="text-button" href={safeUrl(selected.data.url)} target="_blank" rel="noreferrer">공고 원문 <ArrowUpRight size={15}/></a>}<label>진행 상태<select value={items.find(i=>i.id===selected.id)?.data.status??selected.data.status} onChange={e=>void update(items.find(i=>i.id===selected.id)??selected,{...(items.find(i=>i.id===selected.id)?.data??selected.data),status:e.target.value})}>{jobStatuses.map(v=><option key={v}>{v}</option>)}</select></label><h3>지원 서류 & 버전 기록</h3><p className="panel-description">같은 종류의 파일을 다시 올려도 이전 버전은 남아요. 스터디 멤버에게 공유됩니다.</p>{uploadForm}{attachList(selected.id)}</section></div>}
 </div>;
}
function Brand() {
  return <span className="brand"><span className="brand-icon"><Clover size={25} /></span><strong>모아</strong></span>;
}

function Status({ value }: { value: string }) {
  const status = value || '준비 중';
  const color = status === '완료' || status === '지원 완료' ? 'blue' :
    status === '진행 중' ? 'violet' : status === '면접 중' ? 'amber' : 'neutral';
  return <span className={`status-pill ${color}`}><span />{status}</span>;
}

function Empty({ text }: { text: string }) {
  return <div className="empty"><Inbox size={24} /><p>{text}</p></div>;
}
