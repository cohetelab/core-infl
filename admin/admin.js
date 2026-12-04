'use strict';
const $ = (tag, attrs, ...children) => {
 const e=document.createElement(tag);if(attrs==null)attrs={};else if(typeof attrs!=='object'||attrs instanceof Node||Array.isArray(attrs)){children.unshift(attrs);attrs={};}
 for(const [k,v]of Object.entries(attrs)){if(k.startsWith('on'))e[k]=v;else if(k==='class')e.className=v;else if(k.startsWith('aria-')&&v!=null)e.setAttribute(k,String(v));else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':String(v));}
 children.flat(8).forEach(c=>{if(c!=null&&c!==false)e.append(c instanceof Node?c:String(c));});return e;
};
const money=n=>'₩'+Number(n||0).toLocaleString('ko-KR');
const num=n=>Number(n||0).toLocaleString('ko-KR');
const date=t=>t?new Date(t).toLocaleDateString('ko-KR',{month:'2-digit',day:'2-digit'}):'—';
const fullDate=t=>new Date(t).toLocaleString('ko-KR',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const button=(label,fn,kind='',attrs={})=>$('button',{type:'button',class:'button '+kind,onclick:fn,...attrs},label);
const link=(label,href,kind='')=>$('a',{class:'button '+kind,href},label);
const tag=(text,tone='')=>$('span',{class:'badge '+tone},text);
const status=s=>tag(s,s==='완료'?'success':s==='정산대기'?'warning':s==='제안'?'neutral':'violet');
const notify=message=>{const n=document.getElementById('notice');n.replaceChildren($('div',{},icon('check'),message));setTimeout(()=>n.replaceChildren(),3500);};
const actor=()=>UI.role==='service'?'서비스 운영자':'브랜드 담당자';
const ST=AdminStore;
const UI={role:'service',workspace:'lune',scope:'all',q:'',filter:'all',page:1,selected:new Set(),menu:false,...JSON.parse(localStorage.getItem('core-infl-admin-ui-v1')||'{}')};
if(!ST.workspaces().some(w=>w.id===UI.workspace))UI.workspace='local';
const adminParams=new URLSearchParams(location.search);
if(['service','brand'].includes(adminParams.get('role')))UI.role=adminParams.get('role');
if(ST.workspaces().some(w=>w.id===adminParams.get('workspace')))UI.workspace=adminParams.get('workspace');
const appHref=(view='')=>'../app/index.html?workspace='+encodeURIComponent(UI.role==='brand'?UI.workspace:UI.scope==='all'?'local':UI.scope)+(view?'#/'+view:'');
const remember=()=>{localStorage.setItem('core-infl-admin-ui-v1',JSON.stringify({role:UI.role,workspace:UI.workspace,scope:UI.scope}));const url=new URL(location.href);url.searchParams.set('role',UI.role);url.searchParams.set('workspace',UI.workspace);history.replaceState(null,'',url);};
const NAV=[['overview','운영 현황','grid'],['brands','브랜드 관리','building'],['creators','크리에이터','users'],['campaigns','캠페인','calendar'],['proposals','제안 관리','file'],['settlements','정산 관리','wallet'],['inquiries','문의','message'],['audit','활동 기록','clock'],['settings','브랜드 설정','settings']];
const current=()=>{const r=location.hash.slice(1).replace(/^\//,'')||'overview';return NAV.some(n=>n[0]===r)&&!(r==='brands'&&UI.role==='brand')&&!(r==='settings'&&UI.role==='service')?r:'overview';};
const scope=()=>UI.role==='brand'?ST.workspaces().filter(w=>w.id===UI.workspace):UI.scope==='all'?ST.workspaces():ST.workspaces().filter(w=>w.id===UI.scope);
const scopedName=()=>UI.role==='brand'?ST.name(UI.workspace):UI.scope==='all'?'전체 브랜드':ST.name(UI.scope);
const campaigns=()=>scope().flatMap(w=>ST.read(w.id).campaigns.map(c=>({...c,wid:w.id})));
const proposals=()=>scope().flatMap(w=>ST.read(w.id).proposals.map(p=>({...p,wid:w.id})));
const creator=id=>CoreInflData.list().find(c=>c.id===id);
const campaign=p=>ST.read(p.wid).campaigns.find(c=>c.id===p.cid);
const threads=()=>scope().flatMap(w=>ST.read(w.id).threads.map(t=>({...t,wid:w.id})));
const context=t=>{const p=ST.read(t.wid).proposals.find(p=>p.id===t.pid);return {proposal:p,creator:p?creator(p.creator):null,campaign:p?ST.read(t.wid).campaigns.find(c=>c.id===p.cid):null};};
const audit=()=>[...scope().flatMap(w=>(ST.read(w.id).audit||[]).map(l=>({...l,wid:w.id}))),...(UI.role==='service'?CoreInflData.read().logs.map(l=>({...l,wid:null})):[])].sort((a,b)=>b.at.localeCompare(a.at));
const go=(route,filter='all')=>{UI.q='';UI.filter=filter;UI.page=1;UI.selected.clear();UI.menu=false;if(location.hash==='#/'+route)render();else location.hash='#/'+route;};
const update=(wid,action,target,change)=>{if(UI.role==='brand'&&wid!==UI.workspace)throw Error('선택한 브랜드만 변경할 수 있습니다.');ST.mutate(wid,actor(),action,target,change);render();notify(action+' 완료');};
const brandCell=id=>$('div',{class:'brand-cell'},$('span',{class:'brand-mark'},ST.name(id)[0]),$('div',{},$('span',{class:'medium'},ST.name(id)),ST.record(id).sample?$('small',{},'샘플 브랜드'):$('small',{},ST.record(id).connected?'기존 앱 연결':'로컬 브랜드')));
const creatorCell=c=>$('div',{class:'creator-cell'},$('span',{class:'avatar',style:'--avatar-hue:'+((c?.hue||0)%190)},c?.handle?.[0]?.toUpperCase()||'?'),$('div',{},$('span',{class:'medium'},'@'+(c?.handle||'알 수 없음')),$('small',{},c?.tags?.slice(0,2).join(' · ')||'정보 없음')));
const stageCount=s=>proposals().filter(p=>p.stage===s).length;
function heading(title,description,...actions){return $('div',{class:'heading-row'},$('div',{},$('h1',{},title),$('p',{},description)),$('div',{class:'heading-actions'},actions));}
function panel(title,subtitle,body,action){return $('section',{class:'panel'},$('div',{class:'panel-head'},$('div',{},$('h2',{},title),subtitle?$('p',{},subtitle):null),action),body);}
function empty(message='아직 등록된 데이터가 없습니다.',detail='필터를 바꾸거나 새 항목을 등록해 보세요.',action){return $('div',{class:'empty'},icon('file',28),$('strong',{},message),$('p',{},detail),action);}
function table(headers,rows,{min=760,emptyText='조건에 맞는 결과가 없습니다.'}={}){
 const body=rows.length?rows:[$('tr',{},$('td',{colspan:headers.length},empty(emptyText,'다른 검색어나 필터를 선택해 주세요.')))];
 return $('div',{class:'table-container'},rows.length?$('div',{class:'table-scroll-hint'},icon('arrow',14),'좌우로 스크롤해 나머지 열을 확인하세요.'):null,$('div',{class:'table-scroll',role:'region','aria-label':'가로로 스크롤 가능한 목록',tabindex:0},$('table',{style:'min-width:'+min+'px'},$('thead',{},$('tr',{},headers.map(h=>$('th',{scope:'col',class:['팔로워','평균 조회수','참여율','예상 원고료','원고료 상한','정산 잔액','확정 원고료','지급 금액','충전 금액'].includes(h)?'numeric':h==='선택'||(h instanceof Node&&h.matches?.('input[type=checkbox]'))?'select-column':''},h)))),$('tbody',{},body))));
}
function toolbar(placeholder,filters=[],...extra){const input=$('input',{type:'search',value:UI.q,placeholder,'aria-label':placeholder});return $('form',{class:'toolbar'+(filters.length?' has-filter':''),onsubmit:e=>{e.preventDefault();UI.q=input.value.trim();UI.page=1;UI.selected.clear();render();}},$('div',{class:'search-field'},icon('search'),input),button('검색',()=>{UI.q=input.value.trim();UI.page=1;UI.selected.clear();render();}),filters.length?$('select',{'aria-label':'상태 필터',onchange:e=>{UI.filter=e.target.value;UI.page=1;UI.selected.clear();render();}},filters.map(([v,l])=>$('option',{value:v,selected:UI.filter===v},l))):null,...extra);}
function pager(total,size=15){const pages=Math.max(1,Math.ceil(total/size));UI.page=Math.min(UI.page,pages);return $('div',{class:'pagination'},$('span',{},'총 '+num(total)+'개'),$('div',{},button('이전',()=>{UI.page--;render();},'',{disabled:UI.page<=1}),$('span',{},UI.page+' / '+pages),button('다음',()=>{UI.page++;render();},'',{disabled:UI.page>=pages})));}
const slice=(rows,size=15)=>{UI.page=Math.min(UI.page,Math.max(1,Math.ceil(rows.length/size)));return rows.slice((UI.page-1)*size,UI.page*size);};
const matches=(...values)=>!UI.q||values.join(' ').toLowerCase().includes(UI.q.toLowerCase());
function render(){
 const r=current(),rname=UI.role==='brand'&&r==='overview'?'브랜드 홈':NAV.find(n=>n[0]===r)[1];
 const roleSelect=$('select',{'aria-label':'관리자 역할',onchange:e=>{UI.role=e.target.value;remember();go('overview');}},$('option',{value:'service',selected:UI.role==='service'},'서비스 운영자'),$('option',{value:'brand',selected:UI.role==='brand'},'브랜드 담당자'));
 const workspaceSelect=$('select',{'aria-label':UI.role==='brand'?'운영할 브랜드':'브랜드 범위',onchange:e=>{if(UI.role==='brand')UI.workspace=e.target.value;else UI.scope=e.target.value;remember();UI.selected.clear();UI.page=1;render();}},UI.role==='service'?$('option',{value:'all',selected:UI.scope==='all'},'전체 브랜드'):null,ST.workspaces().map(w=>$('option',{value:w.id,selected:(UI.role==='brand'?UI.workspace:UI.scope)===w.id},ST.name(w.id)+(w.sample?' · 샘플':''))));
 const nav=$('aside',{class:'sidebar'+(UI.menu?' open':'')},$('div',{class:'sidebar-heading'},$('a',{class:'brand-logo',href:'#/overview'},$('span',{},'core-infl'),$('span',{class:'logo-suffix'},'ADMIN')),button(icon('close',18),()=>{UI.menu=false;render();document.querySelector('.menu-button')?.focus();},'icon-button menu-close',{'aria-label':'메뉴 닫기'})),$('div',{class:'workspace-label'},UI.role==='service'?'서비스 운영':'브랜드 워크스페이스'),$('nav',{'aria-label':'어드민 메뉴'},NAV.filter(n=>UI.role==='service'?n[0]!=='settings':n[0]!=='brands').map(([id,label,i])=>$('a',{href:'#/'+id,class:r===id?'active':'','aria-current':r===id?'page':null,onclick:e=>{e.preventDefault();go(id);}},icon(i,18),UI.role==='brand'&&id==='overview'?'브랜드 홈':label,id==='inquiries'&&threads().some(t=>!t.answered)?$('span',{class:'nav-count'},threads().filter(t=>!t.answered).length):null))),$('div',{class:'sidebar-bottom'},link([icon('arrow'), '브랜드 앱 열기'],appHref(),'app-link'),$('div',{class:'local-label'},$('i',{}),'로컬 데모 환경'),$('p',{},'역할 전환은 데모용입니다.\n서버 인증·실제 결제는 연결되지 않았어요.')));
 const top=$('header',{class:'topbar'},button(icon('panel',18),()=>{UI.menu=!UI.menu;render();},'menu-button',{'aria-label':'메뉴 열기','aria-expanded':UI.menu}),$('div',{class:'breadcrumb'},'운영 콘솔',icon('chevron',12),$('span',{},rname)),$('div',{class:'top-controls'},roleSelect,workspaceSelect,$('span',{class:'operator-avatar',title:actor()},UI.role==='service'?'OP':'BM')));
 const view={overview:overviewView,brands:brandsView,creators:creatorsView,campaigns:campaignsView,proposals:proposalsView,settlements:settlementsView,inquiries:inquiriesView,audit:auditView,settings:settingsView}[r]();
 document.getElementById('admin-root').replaceChildren($('div',{class:'admin-shell'},nav,UI.menu?$('button',{class:'nav-scrim','aria-label':'메뉴 닫기',onclick:()=>{UI.menu=false;render();}}):null,$('div',{class:'main-shell'},top,$('main',{id:'main',tabindex:-1},$('div',{class:'environment-note'},tag('로컬 데모','violet'),$('span',{class:'environment-copy'},UI.role==='service'?'샘플 브랜드 3개와 기존 앱 연결 브랜드를 관리합니다.':ST.record(UI.workspace).sample?'샘플 브랜드입니다. 변경 사항은 이 브랜드의 데모 데이터에 저장됩니다.':'이 브랜드의 변경 사항은 기존 로컬 앱에도 반영됩니다.'),button([icon('clock',14),'새로고침'],()=>{render();notify('최신 로컬 데이터를 불러왔습니다.');},'text-button')),view))));
}
function overviewView(){
 const ps=proposals(),cs=campaigns(),ts=threads(),due=ps.filter(p=>p.stage==='정산대기'),totalDue=due.reduce((n,p)=>n+p.fee,0),needReply=ts.filter(t=>!t.answered).length;
 const metrics=[['운영 중인 캠페인',cs.filter(c=>c.auto!==false).length,'campaigns','운영중'],['진행 중인 제안',ps.filter(p=>p.stage!=='완료').length,'proposals','all'],['정산 대기 금액',money(totalDue),'settlements','due'],['미답변 문의',needReply,'inquiries','unanswered']];
 const tasks=[{icon:'wallet',title:'지급을 기다리는 정산',desc:due.length+'건 · '+money(totalDue),route:'settlements',filter:'due',label:'정산 확인',tone:'amber'},{icon:'message',title:'답변이 필요한 문의',desc:needReply+'건의 문의를 확인해 주세요.',route:'inquiries',filter:'unanswered',label:'문의 확인',tone:'violet'},{icon:'gift',title:'출고 대기 중인 제안',desc:stageCount('출고')+'건의 배송 처리가 남아 있어요.',route:'proposals',filter:'출고',label:'제안 확인',tone:'blue'}];
 const taskList=$('div',{class:'task-list'},tasks.map(t=>$('div',{class:'task'},$('span',{class:'task-icon '+t.tone},icon(t.icon,20)),$('div',{},$('h3',{},t.title),$('p',{},t.desc)),button([t.label,icon('arrow',14)],()=>go(t.route,t.filter),'quiet'))));
 const active=cs.filter(c=>c.auto!==false).slice(0,5);
 const rows=active.map(c=>{const p=ps.filter(p=>p.wid===c.wid&&p.cid===c.id),n=p.filter(p=>p.stage!=='제안').length;return $('tr',{},$('td',{},button(c.name,()=>campaignForm(c),'cell-link'),$('small',{},c.product||'제품 미입력')),$('td',{},ST.name(c.wid)),$('td',{},$('div',{class:'progress-info'},num(n)+' / '+num(c.goal),$('div',{class:'progress-track'},$('i',{style:'width:'+Math.min(100,n/c.goal*100)+'%'})))),$('td',{},tag('운영 중','success')));});
 const campTable=active.length?table(['캠페인','브랜드','수락 / 목표','운영'],rows,{min:650}):empty('운영 중인 캠페인이 없습니다.','새 캠페인을 만들거나 중지된 캠페인을 다시 시작하세요.');
 const timeline=audit().slice(0,5);
 const activity=timeline.length?$('ol',{class:'activity-list'},timeline.map(l=>$('li',{},$('span',{class:'activity-dot'}),$('div',{},$('strong',{},l.action),$('p',{},l.target),$('small',{},fullDate(l.at)+' · '+l.actor))))):empty('아직 활동 기록이 없습니다.','변경 작업을 하면 여기에 기록됩니다.');
 const distribution=$('div',{class:'stage-distribution'},ST.stages.map(s=>$('button',{class:'stage-line',onclick:()=>go('proposals',s)},$('span',{},$('i',{class:'stage-dot stage-'+ST.stages.indexOf(s)}),s),$('strong',{},num(ps.filter(p=>p.stage===s).length)))));
 const primary=$('div',{class:'overview-primary'},panel('지금 확인할 업무','진행을 막고 있는 업무부터 처리하세요.',taskList),panel('운영 중인 캠페인','모집 목표와 제안 진행 상황',campTable,button('전체 보기',()=>go('campaigns'),'text-button')));
 const secondary=$('div',{class:'overview-secondary'},panel('제안 진행 현황','현재 데이터 기준',distribution),panel('최근 활동','변경 내역을 확인하세요.',activity,button('전체 기록',()=>go('audit'),'text-button')));
 return $('div',{},heading(UI.role==='brand'?'브랜드 홈':'운영 현황',scopedName()+'의 협업 진행 상황과 처리할 업무를 확인하세요.',button([icon('plus'),'캠페인 만들기'],()=>campaignForm(),'primary')),$('div',{class:'metrics-strip'},metrics.map(([label,value,route,filter])=>$('button',{class:'metric',onclick:()=>go(route,filter)},$('span',{},label),$('strong',{},typeof value==='number'?num(value):value),$('small',{},'목록 확인 ',icon('arrow',13))))),$('div',{class:'overview-grid'},primary,secondary));
}

function formDialog(title,description,fields,onSave,saveLabel='저장'){
 const error=$('p',{class:'form-error',role:'alert'}),refs={};
 const nodes=fields.map(f=>{const id='field-'+f.key;const attrs={id,name:f.key,required:!!f.required,...f.attrs};let input;
  if(f.options)input=$('select',attrs,f.options.map(([v,l])=>$('option',{value:v,selected:String(f.value??'')===String(v)},l)));
  else if(f.type==='textarea')input=$('textarea',{...attrs,rows:3},f.value||'');
  else input=$('input',{...attrs,type:f.type||'text',value:f.value??'',...(f.type==='checkbox'?{checked:!!f.value}:{})});refs[f.key]=input;
  return $('div',{class:'form-field'+(f.type==='checkbox'?' checkbox-field':'')+(['handle','caption','tags'].includes(f.key)?' field-wide':'')},$('label',{for:id},f.label,f.required?$('span',{class:'required-mark','aria-hidden':true},'*'):null),input,f.hint?$('small',{},f.hint):null);
 });
 const dialog=$('dialog',{class:'edit-dialog'+(fields.some(f=>f.key==='handle')?' creator-editor-dialog':'')}),close=()=>dialog.close();
 const form=$('form',{onsubmit:e=>{e.preventDefault();error.textContent='';try{const values=Object.fromEntries(Object.entries(refs).map(([k,i])=>[k,i.type==='checkbox'?i.checked:i.value.trim()]));onSave(values);close();}catch(err){error.textContent=err.message;}}},$('div',{class:'dialog-head'},$('div',{},$('h2',{},title),$('p',{},description)),button(icon('close'),close,'icon-button',{'aria-label':'닫기'})),$('div',{class:'dialog-body'},nodes,error),$('div',{class:'dialog-foot'},button('취소',close),$('button',{type:'submit',class:'button primary'},saveLabel)));
 dialog.append(form);dialog.addEventListener('close',()=>dialog.remove());dialog.setAttribute('aria-label',title);document.body.append(dialog);dialog.showModal();return dialog;
}
function detailDialog(title,content,actions=[]){const dialog=$('dialog',{class:'detail-dialog','aria-label':title});dialog.append($('div',{class:'dialog-head'},$('h2',{},title),button(icon('close'),()=>dialog.close(),'icon-button',{'aria-label':'닫기'})),$('div',{class:'dialog-body'},content),actions.length?$('div',{class:'dialog-foot'},actions):null);dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();return dialog;}
const integer=(value,label,min=0)=>{const n=Number(value);if(!Number.isSafeInteger(n)||n<min)throw Error(label+'을(를) '+min+' 이상의 정수로 입력해 주세요.');return n;};
function campaignForm(c){
 const wid=c?.wid||(UI.role==='brand'?UI.workspace:UI.scope==='all'?'local':UI.scope);
 const fields=[...(UI.role==='service'&&!c?[{key:'wid',label:'브랜드',value:wid,options:ST.workspaces().map(w=>[w.id,ST.name(w.id)+(w.sample?' · 샘플':'')])}]:[]),{key:'name',label:'캠페인 이름',value:c?.name,required:true,attrs:{maxlength:100}},{key:'product',label:'제품명',value:c?.product,required:true},{key:'type',label:'캠페인 유형',value:c?.type||'제품 협찬',options:[['제품 협찬','제품 협찬'],['공동구매','공동구매']]},{key:'goal',label:'목표 인원',type:'number',value:c?.goal||5,required:true,attrs:{min:1,max:10000,step:1}},{key:'cap',label:'원고료 상한 (원)',type:'number',value:c?.cap??300000,required:true,attrs:{min:0,step:1000}},{key:'tags',label:'선호 태그',value:c?.tags?.join(', ')||'스킨케어, 데일리',hint:'쉼표로 구분해 입력하세요.'},{key:'auto',label:'캠페인 운영',type:'checkbox',value:c?.auto!==false,hint:'해제하면 기존 앱에서도 자동 모집 실행을 중지합니다.'}];
 formDialog(c?'캠페인 수정':'캠페인 만들기',c?ST.name(wid)+' · '+c.id:'브랜드와 모집 조건을 정해 주세요.',fields,v=>{
  const target=c?wid:UI.role==='brand'?UI.workspace:v.wid;const current=ST.read(target);if(UI.role==='brand'&&current.accountStatus==='suspended')throw Error('운영이 중지된 브랜드입니다. 서비스 운영자에게 문의해 주세요.');
  const goal=integer(v.goal,'목표 인원',1),cap=integer(v.cap,'원고료 상한');
  if(UI.role==='brand'&&!c){const limit=current.plan==='PRO'?15:current.plan==='STANDARD'?5:2;const month=new Date().toISOString().slice(0,7);if(current.campaigns.filter(c=>c.created.startsWith(month)).length>=limit)throw Error('이번 달 캠페인 생성 한도에 도달했습니다.');}
  update(target,c?'캠페인 수정':'캠페인 등록',v.name,s=>{const values={name:v.name,product:v.product,type:v.type,goal,cap,tags:v.tags.split(',').map(t=>t.trim()).filter(Boolean),auto:v.auto};if(c){const current=s.campaigns.find(x=>x.id===c.id);if(!current)throw Error('캠페인이 삭제되었습니다. 새로고침 후 확인하세요.');Object.assign(current,values);}else s.campaigns.unshift({id:'K-'+crypto.randomUUID().slice(0,8),created:new Date().toISOString(),...values});});
 });
}
function brandForm(wid){
 if(UI.role==='brand'&&wid!==UI.workspace)return;
 const s=wid?ST.read(wid):ST.empty(),isService=UI.role==='service';
 const fields=[{key:'name',label:'브랜드 이름',value:s.brand.name,required:true},{key:'company',label:'회사명',value:s.brand.company,required:true},{key:'biz',label:'사업자등록번호',value:s.brand.biz,attrs:{pattern:'[0-9]{3}-[0-9]{2}-[0-9]{5}',placeholder:'123-45-67890'}},{key:'phone',label:'연락처',value:s.brand.phone},{key:'site',label:'웹사이트',type:'url',value:s.brand.site},...(isService?[{key:'plan',label:'이용 플랜',value:s.plan||'',options:[['','무료 체험'],['STANDARD','STANDARD'],['PRO','PRO']]},{key:'accountStatus',label:'브랜드 운영 상태',value:s.accountStatus,options:[['active','정상'],['suspended','운영 중지']]}]:[])];
 formDialog(wid?'브랜드 정보 수정':'브랜드 등록',wid?ST.name(wid)+' · '+(isService?'로컬 플랜과 운영 상태를 관리합니다.':'연락처와 회사 정보를 관리합니다.'):'새 로컬 브랜드 워크스페이스를 만듭니다.',fields,v=>{const brand={name:v.name,company:v.company,biz:v.biz,phone:v.phone,site:v.site};if(wid)update(wid,'브랜드 정보 수정',v.name,data=>{data.brand=brand;if(isService){data.plan=v.plan||null;data.accountStatus=v.accountStatus;}});else{if(!isService)throw Error('서비스 운영자만 브랜드를 등록할 수 있습니다.');ST.create(brand,v.plan||null,actor());render();notify('브랜드를 등록했습니다.');}});
}
function creatorForm(c){if(UI.role!=='service')return;
 const fields=[{key:'handle',label:'Instagram 계정명',value:c?.handle,required:true,attrs:{pattern:'[A-Za-z0-9._]{1,30}',maxlength:30},hint:'@ 없이 영문, 숫자, 밑줄, 마침표를 입력하세요.'},{key:'caption',label:'프로필 설명',type:'textarea',value:c?.caption},{key:'followers',label:'팔로워',type:'number',value:c?.followers??0,required:true,attrs:{min:0,step:1}},{key:'views',label:'평균 조회수',type:'number',value:c?.views??0,required:true,attrs:{min:0,step:1}},{key:'er',label:'평균 참여율 (%)',type:'number',value:c?.er??0,required:true,attrs:{min:0,max:100,step:.01}},{key:'fee',label:'예상 원고료 (원)',type:'number',value:c?.fee??'',attrs:{min:0,step:1},hint:'비워 두면 제품 제공 협업 가능으로 표시합니다.'},{key:'gender',label:'성별',value:c?.gender||'여성',options:[['여성','여성'],['남성','남성']]},{key:'type',label:'콘텐츠 유형',value:c?.type||'릴스',options:[['릴스','릴스'],['피드','피드']]},{key:'tags',label:'태그',value:c?.tags?.join(', ')||'데일리'},{key:'disabled',label:'전체 서비스에서 숨기기',type:'checkbox',value:!!c?.disabled}];
 formDialog(c?'크리에이터 수정':'크리에이터 등록','실제 Instagram 조회 없이 로컬 크리에이터 정보를 관리합니다.',fields,v=>{
  if(CoreInflData.list().some(x=>x.handle.toLowerCase()===v.handle.toLowerCase()&&x.id!==c?.id))throw Error('이미 등록된 계정명입니다.');
  const followers=integer(v.followers,'팔로워'),views=integer(v.views,'조회수'),er=Number(v.er);if(!Number.isFinite(er)||er<0||er>100)throw Error('참여율을 0~100 사이로 입력하세요.');
  CoreInflData.upsert({...c,id:c?.id||'ac-'+crypto.randomUUID(),handle:v.handle,caption:v.caption,followers,views,er,fee:v.fee===''?null:integer(v.fee,'원고료'),gender:v.gender,type:v.type,tags:v.tags.split(',').map(t=>t.trim()).filter(Boolean),disabled:v.disabled,hue:c?.hue??v.handle.length*17,ratio:c?.ratio||160,ad:c?.ad||false},actor());render();notify('크리에이터 정보를 저장했습니다.');
 });
}
function brandsView(){
 const rows=scope().filter(w=>{const s=ST.read(w.id);return matches(ST.name(w.id),s.brand.company)&&(UI.filter==='all'||s.accountStatus===UI.filter);});
 return $('div',{},heading('브랜드 관리','브랜드별 플랜, 캠페인과 운영 상태를 관리하세요.',button([icon('plus'),'브랜드 등록'],()=>brandForm(), 'primary')),toolbar('브랜드명 또는 회사명 검색',[['all','전체 상태'],['active','정상'],['suspended','운영 중지']]),$('div',{class:'panel'},table(['브랜드','플랜','캠페인','정산 잔액','상태',''],slice(rows).map(w=>{const s=ST.read(w.id);return $('tr',{},$('td',{},brandCell(w.id)),$('td',{},tag(s.plan||'무료 체험',s.plan==='PRO'?'violet':'')),$('td',{},num(s.campaigns.length)+'개'),$('td',{class:'numeric'},money(s.balance)),$('td',{},tag(s.accountStatus==='suspended'?'운영 중지':'정상',s.accountStatus==='suspended'?'warning':'success')),$('td',{class:'row-actions'},button('정보 수정',()=>brandForm(w.id),'quiet'),button('브랜드 홈',()=>{UI.role='brand';UI.workspace=w.id;remember();go('overview');},'quiet')));}),{min:850}),pager(rows.length)));
}
function creatorsView(){
 let rows=CoreInflData.list().filter(c=>matches(c.handle,c.caption,c.tags.join(' '))&&(UI.filter==='all'||(UI.filter==='hidden'?c.disabled:!c.disabled)));
 const selected=[...UI.selected];const all=rows.length>0&&slice(rows).every(c=>UI.selected.has(c.id));
 const check=(label,checked,fn)=>$('input',{type:'checkbox','aria-label':label,checked,onchange:fn});
 const selectHead=UI.role==='service'?check('현재 페이지 크리에이터 전체 선택',all,()=>{slice(rows).forEach(c=>all?UI.selected.delete(c.id):UI.selected.add(c.id));render();}):'선택';
 const bulk=UI.role==='service'&&selected.length?$('div',{class:'bulk-bar'},selected.length+'명 선택',button('전체 서비스에서 숨기기',()=>formDialog('크리에이터 숨기기',selected.length+'명의 크리에이터가 모든 브랜드의 탐색 결과에서 숨겨집니다.',[],()=>{selected.forEach(id=>{const c=creator(id);if(c)CoreInflData.upsert({...c,disabled:true},actor());});UI.selected.clear();render();notify('선택한 크리에이터를 숨겼습니다.');},'숨기기'),'quiet'),button('선택 해제',()=>{UI.selected.clear();render();},'text-button')):null;
 const body=slice(rows).map(c=>{const brandState=ST.read(UI.workspace),excluded=brandState.excluded.includes(c.id);return $('tr',{},$('td',{},UI.role==='service'?check(c.handle+' 선택',UI.selected.has(c.id),()=>{UI.selected.has(c.id)?UI.selected.delete(c.id):UI.selected.add(c.id);render();}):tag(excluded?'제외됨':'탐색 가능',excluded?'neutral':'success')),$('td',{},creatorCell(c)),$('td',{class:'numeric'},num(c.followers)),$('td',{class:'numeric'},num(c.views)),$('td',{class:'numeric'},c.er+'%'),$('td',{class:'numeric'},c.fee==null?'제품 제공':money(c.fee)),$('td',{},tag(c.disabled?'숨김':'노출',c.disabled?'neutral':'success')),$('td',{},UI.role==='service'?button('수정',()=>creatorForm(c),'quiet'):button(excluded?'제외 해제':'우리 브랜드에서 제외',()=>update(UI.workspace,excluded?'크리에이터 제외 해제':'크리에이터 제외','@'+c.handle,s=>{s.excluded=excluded?s.excluded.filter(id=>id!==c.id):[...new Set([...s.excluded,c.id])];}),'quiet')));});
 return $('div',{},heading('크리에이터',UI.role==='service'?'프로필과 지표를 수정하고 서비스 노출을 관리하세요.':'크리에이터를 확인하고 우리 브랜드의 탐색 제외 목록을 관리하세요.',UI.role==='service'?button([icon('plus'),'크리에이터 등록'],()=>creatorForm(),'primary'):link([icon('search'),'앱에서 탐색'],appHref('discover'),'primary')),toolbar('계정명, 소개 또는 태그 검색',[['all','전체 노출 상태'],['visible','노출 중'],['hidden','숨김']],button([icon('download'),'CSV 내보내기'],()=>csv('creators',['계정명','팔로워','조회수','참여율','원고료','상태'],rows.map(c=>[c.handle,c.followers,c.views,c.er,c.fee??'',c.disabled?'숨김':'노출'])))),bulk,$('div',{class:'panel'},table([selectHead,'크리에이터','팔로워','평균 조회수','참여율','예상 원고료','노출 상태',''],body,{min:1000}),pager(rows.length)));
}

function campaignsView(){
 const rows=campaigns().filter(c=>matches(c.name,c.product,ST.name(c.wid))&&(UI.filter==='all'||(UI.filter==='운영중'?c.auto!==false:c.auto===false)));
 const body=slice(rows).map(c=>{const ps=ST.read(c.wid).proposals.filter(p=>p.cid===c.id),accepted=ps.filter(p=>p.stage!=='제안').length;return $('tr',{},$('td',{},button(c.name,()=>campaignForm(c),'cell-link'),$('small',{},c.product||'제품 미입력')),$('td',{},brandCell(c.wid)),$('td',{},tag(c.type)),$('td',{},accepted+' / '+c.goal+'명'),$('td',{class:'numeric'},money(c.cap)),$('td',{},tag(c.auto===false?'중지':'운영 중',c.auto===false?'neutral':'success')),$('td',{},date(c.created)),$('td',{class:'row-actions'},button('수정',()=>campaignForm(c),'quiet'),button(c.auto===false?'재시작':'운영 중지',()=>update(c.wid,c.auto===false?'캠페인 재시작':'캠페인 중지',c.name,s=>{const found=s.campaigns.find(x=>x.id===c.id);if(!found)throw Error('캠페인을 찾을 수 없습니다.');found.auto=c.auto===false;}),'quiet')));});
 return $('div',{},heading('캠페인','모집 조건을 수정하고 브랜드별 캠페인 운영을 관리하세요.',button([icon('plus'),'캠페인 만들기'],()=>campaignForm(),'primary')),toolbar('캠페인, 제품 또는 브랜드 검색',[['all','전체 운영 상태'],['운영중','운영 중'],['중지','중지']]),$('div',{class:'panel'},table(['캠페인','브랜드','유형','수락 / 목표','원고료 상한','상태','등록일',''],body,{min:1100}),pager(rows.length)));
}
function nextProposal(p){
 const index=ST.stages.indexOf(p.stage);if(index<0||index>=4){go('settlements','due');return;}
 const next=ST.stages[index+1];formDialog('제안 상태 변경',p.id+' · '+p.stage+' → '+next+' 상태로 변경합니다. 실제 배송이나 외부 메시지는 발송되지 않습니다.',[],()=>update(p.wid,'제안 상태 변경',p.id+' → '+next,s=>{
  const found=s.proposals.find(x=>x.id===p.id);if(!found||found.stage!==p.stage)throw Error('제안 상태가 변경되었습니다. 새로고침 후 다시 시도하세요.');found.stage=next;
  if(next==='협의'&&!s.threads.some(t=>t.pid===p.id))s.threads.push({id:'T-'+crypto.randomUUID().slice(0,8),pid:p.id,unread:true,answered:false,msgs:[{from:'cr',t:'제안 수락 처리 후 생성된 로컬 문의 스레드입니다.'}]});
 }), '변경');
}
function proposalForm(p){
 const c=creator(p.creator);const paid=p.stage==='완료';
 formDialog('제안 상세',p.id+' · @'+(c?.handle||'알 수 없음')+' · '+p.stage,[{key:'fee',label:'확정 원고료 (원)',type:'number',value:p.fee,required:true,attrs:{min:0,step:1,disabled:paid},hint:paid?'정산 완료 건의 지급 금액은 수정할 수 없습니다.':'정산 전에 확정 원고료를 확인해 주세요.'},{key:'rights',label:'콘텐츠 2차 활용 허용',type:'checkbox',value:!!p.rights}],v=>update(p.wid,'제안 정보 수정',p.id,s=>{const found=s.proposals.find(x=>x.id===p.id);if(!found)throw Error('제안을 찾을 수 없습니다.');if(found.stage!=='완료')found.fee=integer(v.fee,'확정 원고료');found.rights=v.rights;}));
}
function proposalsView(){
 const rows=proposals().filter(p=>matches(p.id,creator(p.creator)?.handle,campaign(p)?.name,ST.name(p.wid))&&(UI.filter==='all'||p.stage===UI.filter));
 const labels={제안:'수락 처리',협의:'출고 요청',출고:'출고 완료',업로드:'업로드 확인',정산대기:'정산 확인'};
 const body=slice(rows).map(p=>$('tr',{},$('td',{},button(p.id,()=>proposalForm(p),'cell-link'),$('small',{},date(p.created))),$('td',{},creatorCell(creator(p.creator))),$('td',{},$('span',{class:'medium'},campaign(p)?.name||'삭제된 캠페인'),$('small',{},ST.name(p.wid))),$('td',{class:'numeric'},money(p.fee)),$('td',{},status(p.stage)),$('td',{},p.rights?tag('허용','success'):tag('불가')),$('td',{},p.stage!=='완료'?button(labels[p.stage]||'확인',()=>nextProposal(p),'quiet'):button('상세',()=>proposalForm(p),'text-button'))));
 return $('div',{},heading('제안 관리','협의부터 출고, 업로드와 정산까지 진행 상황을 관리하세요.',button([icon('download'),'CSV 내보내기'],()=>csv('proposals',['제안 ID','브랜드','캠페인','크리에이터','원고료','상태'],rows.map(p=>[p.id,ST.name(p.wid),campaign(p)?.name,creator(p.creator)?.handle,p.fee,p.stage])))),toolbar('제안 ID, 크리에이터 또는 캠페인 검색',[['all','전체 진행 상태'],...ST.stages.map(s=>[s,s])]),$('div',{class:'panel'},table(['제안','크리에이터','캠페인 / 브랜드','확정 원고료','진행 상태','2차 활용','다음 작업'],body,{min:1100}),pager(rows.length)));
}
function chargeForm(){
 const wid=UI.role==='brand'?UI.workspace:UI.scope==='all'?'local':UI.scope;
 formDialog('테스트 잔액 충전','실제 결제 없이 선택한 브랜드의 로컬 정산 잔액만 늘어납니다.',[...(UI.role==='service'?[{key:'wid',label:'충전할 브랜드',value:wid,options:scope().map(w=>[w.id,ST.name(w.id)])}]:[]),{key:'amount',label:'충전 금액 (원)',type:'number',value:500000,required:true,attrs:{min:1,max:100000000,step:1}}],v=>{const target=UI.role==='brand'?UI.workspace:v.wid;const amount=integer(v.amount,'충전 금액',1);if(amount>100000000)throw Error('한 번에 최대 1억 원까지 충전할 수 있습니다.');update(target,'테스트 잔액 충전',money(amount),s=>{s.balance+=amount;s.charges.unshift({t:new Date().toISOString(),v:amount});});},'테스트 충전');
}
function pay(items){
 if(!items.length)return;
 const brands=[...new Set(items.map(p=>p.wid))];if(brands.length!==1){notify('일괄 정산은 같은 브랜드의 항목만 선택해 주세요.');return;}
 const wid=brands[0],total=items.reduce((n,p)=>n+p.fee,0);
 formDialog('정산 지급 처리',ST.name(wid)+'의 '+items.length+'건, '+money(total)+'을 로컬 잔액에서 차감합니다. 실제 송금은 발생하지 않습니다.',[],()=>{
  const data=ST.read(wid),ids=items.map(p=>p.id),current=ids.map(id=>data.proposals.find(p=>p.id===id));
  if(current.some(p=>!p||p.stage!=='정산대기'))throw Error('정산 상태가 변경된 항목이 있습니다. 목록을 새로고침해 주세요.');
  if(current.some((p,i)=>p.fee!==items[i].fee))throw Error('원고료가 변경되었습니다. 목록을 새로고침해 주세요.');
  const sum=current.reduce((n,p)=>n+p.fee,0);if(data.balance<sum)throw Error('정산 잔액이 '+money(sum-data.balance)+' 부족합니다. 테스트 잔액을 충전해 주세요.');
  update(wid,'정산 지급 처리',ids.join(', ')+' · '+money(sum),s=>{if(s.balance<sum)throw Error('정산 잔액이 부족합니다.');s.balance-=sum;for(const p of s.proposals.filter(p=>ids.includes(p.id))){p.stage='완료';p.paidAt=new Date().toISOString();}});UI.selected.clear();render();
 },'지급 처리');
}
function settlementsView(){
 const tab=['paid','charges'].includes(UI.filter)?UI.filter:'due',ps=proposals(),due=ps.filter(p=>p.stage==='정산대기'),paid=ps.filter(p=>p.stage==='완료'),balance=scope().reduce((n,w)=>n+ST.read(w.id).balance,0);
 const summary=$('div',{class:'balance-summary'},$('div',{},$('span',{},'선택 범위의 정산 잔액'),$('strong',{},money(balance))),$('div',{},$('span',{},'정산 대기'),$('strong',{},money(due.reduce((n,p)=>n+p.fee,0)))),$('div',{},$('span',{},'지급 완료'),$('strong',{},num(paid.length)+'건')));
 const tabs=$('div',{class:'tabs'},[['due','정산 대상',due.length],['paid','지급 이력',paid.length],['charges','충전 내역',null]].map(([v,l,n])=>button([l,n!==null?$('span',{},n):null],()=>{UI.filter=v;UI.page=1;UI.q='';UI.selected.clear();render();},tab===v?'active':'')));
 let body,total,headers;
 if(tab==='charges'){
  const rows=scope().flatMap(w=>ST.read(w.id).charges.map(c=>({...c,wid:w.id}))).sort((a,b)=>b.t.localeCompare(a.t)).filter(c=>matches(ST.name(c.wid)));total=rows.length;headers=['충전일','브랜드','충전 금액','구분'];body=slice(rows).map(c=>$('tr',{},$('td',{},fullDate(c.t)),$('td',{},brandCell(c.wid)),$('td',{class:'numeric'},money(c.v)),$('td',{},tag('테스트 충전','violet'))));
 }else{
  const rows=(tab==='due'?due:paid).filter(p=>matches(p.id,ST.name(p.wid),creator(p.creator)?.handle,campaign(p)?.name));total=rows.length;
  headers=[tab==='due'?'선택':'지급일','브랜드','크리에이터','캠페인','지급 금액','상태',''];
  body=slice(rows).map(p=>$('tr',{},$('td',{},tab==='due'?$('input',{type:'checkbox','aria-label':p.id+' 정산 선택',checked:UI.selected.has(p.wid+':'+p.id),onchange:()=>{const key=p.wid+':'+p.id;UI.selected.has(key)?UI.selected.delete(key):UI.selected.add(key);render();}}):date(p.paidAt)),$('td',{},brandCell(p.wid)),$('td',{},creatorCell(creator(p.creator))),$('td',{},campaign(p)?.name||'—'),$('td',{class:'numeric strong'},money(p.fee)),$('td',{},status(p.stage)),$('td',{},tab==='due'?button('지급 처리',()=>pay([p]),'quiet'):tag('지급 완료','success'))));
 }
 const chosen=due.filter(p=>UI.selected.has(p.wid+':'+p.id));
 return $('div',{},heading('정산 관리','대상과 잔액을 확인한 뒤 정산을 처리하세요.',button([icon('plus'),'테스트 잔액 충전'],chargeForm,'primary')),summary,tabs,toolbar('브랜드, 캠페인 또는 크리에이터 검색',[],tab==='due'?button('선택한 '+chosen.length+'건 지급',()=>pay(chosen),'primary',{disabled:!chosen.length}):null),$('div',{class:'panel'},table(headers,body,{min:1050}),pager(total)));
}

function inquiryDetail(t){
 const currentThread=ST.read(t.wid).threads.find(x=>x.id===t.id);if(!currentThread){notify('문의가 삭제되었습니다.');return;}
 if(currentThread.unread){ST.mutate(t.wid,actor(),'문의 읽음',t.id,s=>{s.threads.find(x=>x.id===t.id).unread=false;});render();}
 const ctx=context(t),messages=$('div',{class:'message-list'},currentThread.msgs.map(m=>$('div',{class:'message '+(m.from==='cr'?'incoming':'outgoing')},$('small',{},m.from==='cr'?'@'+(ctx.creator?.handle||'크리에이터'):m.from==='ai'?'규칙 기반 자동 응답':'브랜드 담당자'),$('p',{},m.t))));
 const input=$('textarea',{id:'reply-message',rows:4,required:true,maxlength:4000,placeholder:'문의에 대한 답변을 입력해 주세요.'}),error=$('p',{role:'alert',class:'form-error'});
 let dialog;const form=$('form',{class:'reply-form',onsubmit:e=>{e.preventDefault();const value=input.value.trim();if(!value){error.textContent='답변을 입력해 주세요.';return;}try{update(t.wid,'문의 답변',t.id,s=>{const thread=s.threads.find(x=>x.id===t.id);if(!thread)throw Error('문의가 삭제되었습니다.');thread.msgs.push({from:'me',t:value});thread.answered=true;thread.unread=false;});dialog.close();}catch(err){error.textContent=err.message;}}},$('label',{for:'reply-message'},'답변 작성'),input,$('small',{},'로컬 대화 기록에만 저장됩니다. 외부 메시지는 발송되지 않습니다.'),error,$('button',{class:'button primary',type:'submit'},'답변 저장'));
 dialog=detailDialog('@'+(ctx.creator?.handle||'크리에이터')+' 문의',[$('div',{class:'inquiry-context'},tag(ST.name(t.wid),'violet'),$('span',{},ctx.campaign?.name||'연결 캠페인 없음')),messages,form]);
}
function inquiriesView(){
 const rows=threads().filter(t=>{const c=context(t);return matches(c.creator?.handle,c.campaign?.name,ST.name(t.wid),t.msgs.at(-1)?.t)&&(UI.filter==='all'||(UI.filter==='unanswered'?!t.answered:UI.filter==='unread'?t.unread:t.answered));}).sort((a,b)=>Number(a.answered)-Number(b.answered));
 const body=slice(rows).map(t=>{const c=context(t);return $('tr',{},$('td',{},creatorCell(c.creator)),$('td',{},ST.name(t.wid),$('small',{},c.campaign?.name||'—')),$('td',{class:'message-preview'},button(t.msgs.at(-1)?.t||'메시지 없음',()=>inquiryDetail(t),'cell-link')),$('td',{},!t.answered?tag('미답변','warning'):tag('답변 완료','success')),$('td',{},t.unread?tag('읽지 않음','violet'):'읽음'),$('td',{},button('대화 보기',()=>inquiryDetail(t),'quiet')));});
 return $('div',{},heading('문의','크리에이터의 문의를 확인하고 답변 기록을 관리하세요.'),toolbar('크리에이터, 브랜드 또는 메시지 검색',[['all','전체 문의'],['unanswered','미답변'],['unread','읽지 않음'],['answered','답변 완료']]),$('div',{class:'panel'},table(['크리에이터','브랜드 / 캠페인','최근 메시지','답변 상태','읽음 상태',''],body,{min:1050}),pager(rows.length)));
}
function auditView(){
 const rows=audit().filter(l=>matches(l.actor,l.action,l.target,l.wid?ST.name(l.wid):'서비스 전체'));
 const body=slice(rows,20).map(l=>$('tr',{},$('td',{class:'nowrap'},fullDate(l.at)),$('td',{},l.actor),$('td',{},l.wid?ST.name(l.wid):tag('서비스 전체')),$('td',{},$('span',{class:'medium'},l.action)),$('td',{class:'audit-target'},l.target)));
 return $('div',{},heading('활동 기록','이 어드민에서 변경한 내역을 시간순으로 확인하세요.',button([icon('download'),'CSV 내보내기'],()=>csv('audit',['일시','수행자','브랜드','작업','대상'],rows.map(l=>[l.at,l.actor,l.wid?ST.name(l.wid):'서비스 전체',l.action,l.target])))),toolbar('수행자, 작업 또는 대상 검색'),$('div',{class:'panel'},table(['일시','수행자','브랜드','작업','대상'],body,{min:1000}),pager(rows.length,20)));
}
function settingsView(){
 const s=ST.read(UI.workspace),monthly=s.campaigns.filter(c=>c.created.startsWith(new Date().toISOString().slice(0,7))).length,limit=s.plan==='PRO'?15:s.plan==='STANDARD'?5:2;
 const info=$('dl',{class:'brand-details'},[['브랜드 이름',ST.name(UI.workspace)],['회사명',s.brand.company||'미입력'],['사업자등록번호',s.brand.biz||'미입력'],['연락처',s.brand.phone||'미입력'],['웹사이트',s.brand.site||'미입력']].map(([k,v])=>$('div',{},$('dt',{},k),$('dd',{},v))));
 const plan=$('div',{class:'plan-details'},tag(s.plan||'무료 체험','violet'),$('h3',{},'이번 달 캠페인 '+monthly+' / '+limit+'개'),$('p',{},'플랜별 생성 한도는 로컬 데모의 운영 규칙입니다.'),$('p',{},'플랜과 운영 상태는 서비스 운영자 모드의 브랜드 관리에서 변경할 수 있어요.'),tag(s.accountStatus==='suspended'?'운영 중지':'정상 운영',s.accountStatus==='suspended'?'warning':'success'));
 return $('div',{},heading('브랜드 설정','회사 정보와 이용 중인 플랜을 확인하세요.',button('브랜드 정보 수정',()=>brandForm(UI.workspace),'primary')),$('div',{class:'settings-grid'},panel('브랜드 정보','선택한 브랜드의 기본 정보입니다.',info),panel('이용 플랜','실제 구독 결제는 연결되지 않았습니다.',plan)));
}
function csv(name,headers,rows){
 const quote=value=>{let s=String(value??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const text='\uFEFF'+[headers,...rows].map(r=>r.map(quote).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8;'}));const a=$('a',{href:url,download:'core-infl-'+name+'-'+new Date().toISOString().slice(0,10)+'.csv'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('CSV 파일을 내보냈습니다.');
}
addEventListener('hashchange',()=>{UI.page=1;UI.selected.clear();UI.menu=false;render();window.scrollTo(0,0);});
addEventListener('storage',event=>{if(event.key?.startsWith('core-infl-')){UI.selected.clear();render();}});
try{ST.seedSamples();render();}catch(error){document.getElementById('admin-root').replaceChildren($('div',{class:'load-error'},$('h1',{},'저장된 데이터를 불러오지 못했습니다.'),$('p',{},'기존 데이터는 유지됩니다. 다른 탭을 확인한 뒤 다시 시도해 주세요.'),button('다시 불러오기',()=>location.reload()),$('details',{},$('summary',{},'오류 정보'),$('pre',{},error.message))));console.error(error);}
