export type Kind = 'job' | 'event' | 'resource' | 'document' | 'message' | 'scrum' | 'task' | 'attachment';
export type Entry = {id:string; workspace_id:string; kind:Kind; title:string; data:Record<string,string>; created_by:string; created_at:string};
export const attachmentAccept = '.pdf,.png,.jpg,.jpeg,.txt,.md,.docx,.pptx';
export const untitledDocumentTitle = '제목 없는 문서';
export const documentRootId = (entry: Entry) => entry.data.parent || entry.id;
export const documentDraftKey = (entry: Entry, userId = 'demo') =>
  `moa-document-draft:${userId}:${entry.workspace_id}:${documentRootId(entry)}`;
export const documentVersion = (entry: Entry) => Number(entry.data.version) || 1;
export const uid = () => crypto.randomUUID();
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const daysUntil = (date:string, today:string) => Math.round((Date.parse(date)-Date.parse(today))/86400000);
export function safeUrl(s:string) { try {const u = new URL(s); return ['http:','https:'].includes(u.protocol) ? u.href : undefined;} catch {return undefined;} }
const demoLinks = [
 ['자소서','잡코리아','https://www.jobkorea.co.kr/','합격 자소서와 공고를 함께 찾아봐요.'],
 ['자소서','사람인','https://www.saramin.co.kr/','지원할 기업의 자소서 문항을 확인해요.'],
 ['포트폴리오','GitHub Pages 문서','https://docs.github.com/ko/pages','포트폴리오 사이트를 무료로 올릴 수 있어요.'],
 ['포트폴리오','Notion 템플릿','https://www.notion.com/templates','노션으로 정리할 때 참고해요.'],
 ['어학','TOEIC 공식 사이트','https://www.toeic.co.kr/','시험 일정과 접수를 확인해요.'],
 ['어학','OPIc 공식 사이트','https://www.opic.co.kr/','말하기 시험 일정과 접수를 확인해요.'],
 ['자격증','AWS SAA 공식 시험 안내','https://aws.amazon.com/ko/certification/certified-solutions-architect-associate/','시험 범위부터 확인해요.'],
 ['자격증','CKA 공식 커리큘럼','https://github.com/cncf/curriculum','출제 범위를 체크리스트로 써요.'],
 ['자격증','큐넷','https://www.q-net.or.kr/','국가기술자격 일정과 접수를 확인해요.'],
 ['면접','신입 개발자 기술 면접 정리','https://github.com/gyoogle/tech-interview-for-developer','운영체제, 네트워크 등 CS 질문을 모았어요.'],
 ['면접','Tech Interview Handbook','https://www.techinterviewhandbook.org/','코딩 테스트와 인성 면접 준비법이에요. (영어)'],
 ['기업 분석','DART 전자공시','https://dart.fss.or.kr/','사업보고서로 매출과 사업 내용을 확인해요.'],
 ['기업 분석','혁신의숲','https://www.innoforest.co.kr/','스타트업의 투자와 성장 지표를 볼 수 있어요.'],
 ['기타','고용24','https://www.work24.go.kr/','취업 지원 제도와 훈련 과정을 찾아봐요.'],
 ['기타','roadmap.sh','https://roadmap.sh/','직무별 학습 순서를 참고해요. (영어)'],
];
export function demoEntries():Entry[] {
 const today = new Date(); const day = (n:number) => {const d=new Date(today); d.setDate(d.getDate()+n); return dateKey(d);};
 const e=(id:string,kind:Kind,title:string,data:Record<string,string>):Entry=>({id,kind,title,data,workspace_id:'demo',created_by:'demo',created_at:new Date().toISOString()});
 return [...demoLinks.map(([subject,title,url,note],index)=>e(`resource-demo-${index}`,'resource',title,{subject,url,note})),e('job-demo','job','클라우드 엔지니어 · 채용 공고 예시',{company:'예시 기업',deadline:day(7),status:'준비 중',url:'',note:'실제 채용 공고가 아닙니다. 새 공고를 추가해 시작하세요.'}),e('task-demo','task','SAA 네트워크 문제 20개 풀기',{status:'진행 중',date:day(0),subject:'AWS SAA'}),e('task-demo-2','task','CKA Deployment 실습 정리',{status:'할 일',date:day(1),subject:'CKA'}),e('event-demo','event','주간 회고 & 다음 주 계획',{date:day(2),time:'20:00',category:'스터디',note:'각자 이번 주 배운 내용을 하나씩 공유해요.'}),e('doc-demo','document','우리의 첫 번째 스터디 규칙',{content:'# 함께, 꾸준히 성장하기\n\n1. 오전에 오늘 할 일 세 가지를 적어요.\n2. 막힌 문제는 혼자 오래 붙잡지 말고 공유해요.\n3. 일요일에는 짧게 회고해요.\n\n목표: 영어 · AWS SAA · CKA, 그리고 취업!',version:'1',parent:'doc-demo'}),e('msg-demo','message','함께 공부할 공간이 생겼어요 🌱',{author:'스터디 메이트'})];
}
