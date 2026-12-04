'use strict';
(() => {
 const LOCAL='core-infl-v1', REGISTRY='core-infl-admin-registry-v1';
 const defaults=[{id:'local',key:LOCAL,label:'내 브랜드',connected:true},{id:'lune',key:'core-infl-admin-lune-v1',label:'LUNE BEAUTY',sample:true},{id:'ond',key:'core-infl-admin-ond-v1',label:'OND SKIN',sample:true},{id:'mori',key:'core-infl-admin-mori-v1',label:'MORI LAB',sample:true}];
 const empty=()=>({onboarded:false,boards:[],campaigns:[],proposals:[],excluded:[],balance:0,charges:[],threads:[],autoReply:true,plan:null,brand:{name:'',company:'',biz:'',phone:'',site:''},seq:1,audit:[],accountStatus:'active'});
 const workspaces=()=>[...defaults,...JSON.parse(localStorage.getItem(REGISTRY)||'[]')];
 const record=id=>{const r=workspaces().find(w=>w.id===id);if(!r)throw Error('브랜드를 찾을 수 없습니다.');return r;};
 const read=id=>{const r=record(id);const data={...empty(),...JSON.parse(localStorage.getItem(r.key)||'{}')};data.brand={...empty().brand,...data.brand};return data;};
 const name=id=>read(id).brand.name||record(id).label;
 const mutate=(id,actor,action,target,change)=>{const data=read(id);change(data);data.audit=[{id:crypto.randomUUID(),at:new Date().toISOString(),actor,action,target},...(data.audit||[])].slice(0,1000);localStorage.setItem(record(id).key,JSON.stringify(data));return data;};
 const create=(brand,plan,actor)=>{const id='brand-'+crypto.randomUUID();const r={id,key:'core-infl-admin-'+id,label:brand.name,sample:false};const records=JSON.parse(localStorage.getItem(REGISTRY)||'[]');records.push(r);localStorage.setItem(REGISTRY,JSON.stringify(records));mutate(id,actor,'브랜드 등록',brand.name,s=>{s.brand={...s.brand,...brand};s.plan=plan;});return id;};
 const time=(days,hour=10)=>{const d=new Date();d.setDate(d.getDate()-days);d.setHours(hour,0,0,0);return d.toISOString();};
 function seedSamples(){
  const creators=CoreInflData.list();
  defaults.filter(w=>w.sample).forEach((w,index)=>{
   if(localStorage.getItem(w.key)!==null)return;
   const s=empty();s.plan=index===1?'STANDARD':'PRO';s.balance=[1800000,450000,950000][index];s.onboarded=true;
   s.brand={name:w.label,company:w.label+' 주식회사',biz:'123-45-67890',phone:'02-0000-0000',site:'',};
   const products=[['세라마이드 크림','글로우 선세럼','데일리 립밤'],['수분 진정 토너','배리어 앰플','나이트 마스크'],['데일리 클렌저','허브 핸드크림','리페어 에센스']][index];
   products.forEach((product,j)=>{
    const c={id:'K-'+w.id+'-'+(j+1),name:['11월 신제품 시딩','겨울 루틴 크리에이터 모집','베스트 제품 리뷰'][j],product,type:'제품 협찬',goal:[8,12,6][j],cap:300000,tags:['스킨케어',j===1?'저자극':'데일리'],created:time(8-j*2),auto:j!==2};s.campaigns.push(c);
    for(let k=0;k<6;k++){
     const cr=creators[(index*37+j*8+k)%creators.length];const stage=['제안','협의','출고','업로드','정산대기','완료'][(k+j)%6];const proposal={id:'P-'+w.id+'-'+j+'-'+k,cid:c.id,creator:cr.id,fee:50000+(k%4)*50000,stage,created:time(7-j),rights:k%2===0};
     if(stage==='완료')proposal.paidAt=time(1);
     s.proposals.push(proposal);
     if(['협의','업로드','정산대기'].includes(stage))s.threads.push({id:'T-'+proposal.id,pid:proposal.id,unread:k%2===0,answered:k%3===0,msgs:[{from:'cr',t:['안녕하세요. 제품 배송 일정을 확인하고 싶어요.','콘텐츠 업로드 일정 조율 가능할까요?','정산 관련 안내 부탁드립니다.'][j]}]});
    }
   });
   s.charges=[{t:time(10),v:s.balance+s.proposals.filter(p=>p.stage==='완료').reduce((n,p)=>n+p.fee,0)}];
   s.audit=[{id:'seed-'+w.id,at:time(0,9),actor:'데모 시나리오',action:'샘플 데이터 준비',target:w.label},{id:'campaign-'+w.id,at:time(1,14),actor:'브랜드 담당자',action:'캠페인 등록',target:s.campaigns[0].name}];
   localStorage.setItem(w.key,JSON.stringify(s));
  });
 }
 window.AdminStore={LOCAL,REGISTRY,empty,workspaces,record,read,name,mutate,create,seedSamples,stages:['제안','협의','출고','업로드','정산대기','완료']};
})();
