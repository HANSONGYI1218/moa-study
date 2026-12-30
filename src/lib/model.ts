export type Kind = 'job' | 'event' | 'resource' | 'document' | 'message' | 'scrum' | 'task' | 'attachment';
export type Entry = {id:string; workspace_id:string; kind:Kind; title:string; data:Record<string,string>; created_by:string; created_at:string};
export const uid = () => crypto.randomUUID();
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const daysUntil = (date:string, today:string) => Math.round((Date.parse(date)-Date.parse(today))/86400000);
export function safeUrl(s:string) { try {const u = new URL(s); return ['http:','https:'].includes(u.protocol) ? u.href : undefined;} catch {return undefined;} }
export function demoEntries():Entry[] {
 const today = new Date(); const day = (n:number) => {const d=new Date(today); d.setDate(d.getDate()+n); return dateKey(d);};
 const e=(id:string,kind:Kind,title:string,data:Record<string,string>):Entry=>({id,kind,title,data,workspace_id:'demo',created_by:'demo',created_at:new Date().toISOString()});
 return [e('job-demo','job','클라우드 엔지니어 · 채용 공고 예시',{company:'예시 기업',deadline:day(7),status:'준비 중',url:'',note:'실제 채용 공고가 아닙니다. 새 공고를 추가해 시작하세요.'}),e('task-demo','task','SAA 네트워크 문제 20개 풀기',{status:'진행 중',date:day(0),subject:'AWS SAA'}),e('task-demo-2','task','CKA Deployment 실습 정리',{status:'할 일',date:day(1),subject:'CKA'}),e('event-demo','event','주간 회고 & 다음 주 계획',{date:day(2),time:'20:00',category:'스터디',note:'각자 이번 주 배운 내용을 하나씩 공유해요.'}),e('resource-demo','resource','AWS SAA 공식 시험 가이드',{url:'https://aws.amazon.com/certification/certified-solutions-architect-associate/',subject:'AWS SAA',note:'시험 범위부터 확인해요.'}),e('doc-demo','document','우리의 첫 번째 스터디 규칙',{content:'# 함께, 꾸준히 성장하기\n\n1. 오전에 오늘 할 일 세 가지를 적어요.\n2. 막힌 문제는 혼자 오래 붙잡지 말고 공유해요.\n3. 일요일에는 짧게 회고해요.\n\n목표: 영어 · AWS SAA · CKA, 그리고 취업!',version:'1',parent:'doc-demo'}),e('msg-demo','message','함께 공부할 공간이 생겼어요 🌱',{author:'스터디 메이트'})];
}
