const {id}=require('./store.cjs');
// Every board read and mutation is scoped to the authenticated membership.
function directoryRoutes({req,route,url,body,u,store,fail,str,send,createProposal}){
 if(!['/api/directory','/api/directory/selection','/api/boards','/api/campaigns','/api/proposals/batch'].includes(route)&&!route.startsWith('/api/boards/'))return false;
 if(route==='/api/campaigns'&&req.method!=='GET')return false;
 if(u.role!=='brand')fail(403,'브랜드 계정으로 이용해 주세요.');
 const {get,all,run,tx,audit}=store;
 const page=()=>{const n=Number(url.searchParams.get('page')||1);if(!Number.isSafeInteger(n)||n<1||n>10000)fail(400,'페이지 번호를 확인해 주세요.');return n;};
 const ids=value=>{if(!Array.isArray(value)||!value.length||value.length>50||value.some(v=>typeof v!=='string'||!/^[a-f0-9]{32}$/.test(v)))fail(400,'크리에이터를 1~50명 선택해 주세요.');return [...new Set(value)];};
 const approved=values=>{const found=all("SELECT u.id,u.name,p.handle,p.bio FROM users u JOIN profiles p ON p.user_id=u.id WHERE p.status='approved' AND u.id IN ("+values.map(()=>'?').join(',')+')',...values);if(found.length!==values.length)fail(400,'현재 공개된 크리에이터만 선택할 수 있습니다. 목록을 새로고침해 주세요.');return values.map(v=>found.find(c=>c.id===v));};
 const board=id=>{const b=get('SELECT * FROM boards WHERE id=? AND brand_id=?',id,u.brand_id);if(!b)fail(404,'보드를 찾을 수 없습니다.');return b;};
 const saved=`(SELECT count(*) FROM board_items bi JOIN boards b ON b.id=bi.board_id WHERE bi.creator_id=u.id AND b.brand_id=?)`;
 if(req.method==='GET'&&route==='/api/campaigns'){send(200,{campaigns:all('SELECT id,name,brief,created FROM campaigns WHERE brand_id=? ORDER BY created DESC,id',u.brand_id)});return true;}
 if(req.method==='GET'&&route==='/api/directory'){
  const q=str(url.searchParams.get('q')||'','검색어',0,100),sort=url.searchParams.get('sort')||'recent',savedOnly=url.searchParams.get('saved')||'0',n=page();
  if(!['recent','name'].includes(sort)||!['0','1'].includes(savedOnly))fail(400,'검색 조건을 확인해 주세요.');
  const like='%'+q.replace(/[\\%_]/g,'\\$&')+'%';
  let where="p.status='approved' AND (u.name LIKE ? ESCAPE '\\' OR p.handle LIKE ? ESCAPE '\\' OR p.bio LIKE ? ESCAPE '\\')",args=[like,like,like];
  if(savedOnly==='1'){where+=' AND '+saved+'>0';args.push(u.brand_id);}
  const from=' FROM users u JOIN profiles p ON p.user_id=u.id WHERE '+where;
  const total=get('SELECT count(*) n'+from,...args).n;
  const order=sort==='name'?'u.name COLLATE NOCASE,u.id':'u.created DESC,u.id';
  const items=all('SELECT u.id,u.name,p.handle,p.bio,1 available,'+saved+' saved_count'+from+' ORDER BY '+order+' LIMIT 24 OFFSET ?',u.brand_id,...args,(n-1)*24);
  send(200,{items,total,page:n,hasMore:n*24<total});return true;
 }
 if(req.method==='POST'&&route==='/api/directory/selection'){send(200,{items:approved(ids(body.creatorIds))});return true;}
 if(req.method==='GET'&&route==='/api/boards'){
  send(200,{boards:all('SELECT b.*,(SELECT count(*) FROM board_items bi WHERE bi.board_id=b.id) count FROM boards b WHERE b.brand_id=? ORDER BY b.updated DESC,b.id',u.brand_id)});return true;
 }
 if(req.method==='POST'&&route==='/api/boards'){
  const name=str(body.name,'보드 이름',1,80),bid=id();tx(()=>{if(get('SELECT count(*) n FROM boards WHERE brand_id=?',u.brand_id).n>=100)fail(409,'보드는 브랜드당 100개까지 만들 수 있습니다.');if(get('SELECT id FROM boards WHERE brand_id=? AND name=?',u.brand_id,name))fail(409,'같은 이름의 보드가 있습니다. 다른 이름을 입력해 주세요.');run('INSERT INTO boards VALUES(?,?,?,?,?)',bid,u.brand_id,name,Date.now(),Date.now());audit(u.id,'board_created',bid);});send(201,{id:bid,name});return true;
 }
 const match=route.match(/^\/api\/boards\/([a-f0-9]{32})(?:\/(rename|delete|items|remove))?$/);
 if(match){
  const bid=match[1],action=match[2],b=board(bid);
  if(req.method==='GET'&&!action){const n=page(),total=get('SELECT count(*) n FROM board_items WHERE board_id=?',bid).n;const items=all("SELECT u.id,u.name,CASE WHEN p.status='approved' THEN p.handle ELSE '' END handle,CASE WHEN p.status='approved' THEN p.bio ELSE '' END bio,(p.status='approved') available,bi.created saved_at FROM board_items bi JOIN users u ON u.id=bi.creator_id JOIN profiles p ON p.user_id=u.id WHERE bi.board_id=? ORDER BY bi.created DESC,u.id LIMIT 24 OFFSET ?",bid,(n-1)*24);send(200,{board:b,items,total,page:n,hasMore:n*24<total});return true;}
  if(req.method==='POST'&&action==='rename'){const name=str(body.name,'보드 이름',1,80);tx(()=>{if(get('SELECT id FROM boards WHERE brand_id=? AND name=? AND id<>?',u.brand_id,name,bid))fail(409,'같은 이름의 보드가 있습니다.');run('UPDATE boards SET name=?,updated=? WHERE id=?',name,Date.now(),bid);audit(u.id,'board_renamed',bid);});send(200,{ok:true});return true;}
  if(req.method==='POST'&&action==='delete'){tx(()=>{run('DELETE FROM boards WHERE id=?',bid);audit(u.id,'board_deleted',bid);});send(200,{ok:true});return true;}
  if(req.method==='POST'&&action==='items'){
   const values=ids(body.creatorIds);let added=0;tx(()=>{approved(values);const existing=new Set(all('SELECT creator_id FROM board_items WHERE board_id=?',bid).map(r=>r.creator_id));const fresh=values.filter(v=>!existing.has(v));if(existing.size+fresh.length>500)fail(409,'한 보드에 최대 500명까지 저장할 수 있습니다.');for(const cid of fresh)run('INSERT INTO board_items VALUES(?,?,?)',bid,cid,Date.now());added=fresh.length;if(added){run('UPDATE boards SET updated=? WHERE id=?',Date.now(),bid);audit(u.id,'board_items_added',bid);}});send(200,{ok:true,added});return true;
  }
  if(req.method==='POST'&&action==='remove'){const values=ids(body.creatorIds);let removed=0;tx(()=>{for(const cid of values)removed+=run('DELETE FROM board_items WHERE board_id=? AND creator_id=?',bid,cid).changes;if(removed){run('UPDATE boards SET updated=? WHERE id=?',Date.now(),bid);audit(u.id,'board_items_removed',bid);}});send(200,{ok:true,removed});return true;}
 }
 if(req.method==='POST'&&route==='/api/proposals/batch'){
  const values=ids(body.creatorIds);if(!Number.isSafeInteger(body.fee)||body.fee<0||body.fee>100000000)fail(400,'제안 금액은 0~100,000,000원으로 입력해 주세요.');
  const campaignId=str(body.campaignId,'캠페인');const created=[],existing=[];
  tx(()=>{const c=get('SELECT * FROM campaigns WHERE id=? AND brand_id=?',campaignId,u.brand_id);if(!c)fail(404,'캠페인을 찾을 수 없습니다.');for(const creator of approved(values)){const old=get('SELECT id,status FROM proposals WHERE campaign_id=? AND creator_id=?',c.id,creator.id);if(old)existing.push({id:old.id,creatorId:creator.id,name:creator.name,status:old.status});else created.push({...createProposal(c,creator.id,body.fee,u),creatorId:creator.id,name:creator.name});}});
  send(created.length?201:200,{created,existing});return true;
 }
 return false;
}
module.exports={directoryRoutes};
