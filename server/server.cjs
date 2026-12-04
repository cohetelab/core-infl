const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {openStore,id,hash,passwordHash,passwordMatches}=require('./store.cjs');
const {directoryRoutes}=require('./directory.cjs');
const ROOT=path.resolve(__dirname,'..');
const DAY=86400000;
function start(options={}){
 const port=options.port??Number(process.env.PORT||5192),host=options.host||process.env.HOST||'127.0.0.1';
 const origin=options.origin||process.env.APP_ORIGIN||`http://localhost:${port}`;
 const production=process.env.NODE_ENV==='production';
 if(production&&!origin.startsWith('https://'))throw Error('Production APP_ORIGIN must use HTTPS');
 const store=openStore(options.database||process.env.DATABASE_PATH||path.join(ROOT,'data','core-infl.sqlite'));
 const {get,all,run,tx,audit}=store;
 const cookieName='core_infl_session';
 const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
 const str=(v,label,min=1,max=200)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,`${label}을(를) ${min}~${max}자로 입력해 주세요.`);return v.trim();};
 const email=v=>{const s=str(v,'이메일',3,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))fail(400,'이메일 주소를 확인해 주세요.');return s;};
 const pwd=v=>{if(typeof v!=='string'||v.length<12||v.length>128)fail(400,'비밀번호는 12~128자로 입력해 주세요.');return v;};
 const secureUrl=v=>{try{const u=new URL(v);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}fail(400,'https://로 시작하는 콘텐츠 주소를 입력해 주세요.');};
 function limit(key,max,window=15*60*1000){const now=Date.now();run('DELETE FROM limits WHERE reset < ?',now);const l=get('SELECT * FROM limits WHERE key=?',key);if(l&&l.count>=max)fail(429,'요청이 많습니다. 잠시 후 다시 시도해 주세요.');run('INSERT INTO limits(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1',key,now+window);}
 const userView=u=>({id:u.id,email:u.email,name:u.name,role:u.role,brand:u.brand_id?{id:u.brand_id,name:u.brand_name}:null});
 const joined=`SELECT u.*,m.brand_id,b.name brand_name FROM users u LEFT JOIN memberships m ON m.user_id=u.id LEFT JOIN brands b ON b.id=m.brand_id`;
 const proposalSelect=`SELECT p.id,p.campaign_id,p.creator_id,p.fee,p.status,p.expires,p.created,p.responded,p.content_url,p.content_status,p.review_note,c.name campaign,c.brief,c.brand_id,b.name brand,u.name creator,pr.handle FROM proposals p JOIN campaigns c ON c.id=p.campaign_id JOIN brands b ON b.id=c.brand_id JOIN users u ON u.id=p.creator_id JOIN profiles pr ON pr.user_id=p.creator_id`;
 function access(u,p){if(!p)fail(404,'제안을 찾을 수 없습니다.');if(!((u.role==='brand'&&u.brand_id===p.brand_id)||(u.role==='creator'&&u.id===p.creator_id)))fail(404,'제안을 찾을 수 없습니다.');}
 function session(res,uid){run('DELETE FROM sessions WHERE expires<?',Date.now());const raw=id()+id();run('INSERT INTO sessions(token,user_id,expires,created) VALUES(?,?,?,?)',hash(raw),uid,Date.now()+7*DAY,Date.now());res.setHeader('Set-Cookie',`${cookieName}=${raw}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800${production?'; Secure':''}`);}
 function notify(uid,type,title,body,href){run('INSERT INTO notifications(user_id,type,title,body,href,created) VALUES(?,?,?,?,?,?)',uid,type,title,body,href,Date.now());}
 function notifyBrand(bid,type,title,body,href){for(const m of all('SELECT user_id FROM memberships WHERE brand_id=?',bid))notify(m.user_id,type,title,body,href);}
 function notifyOperators(title,body){for(const op of all("SELECT id FROM users WHERE role='operator'"))notify(op.id,'creator_pending',title,body,'#/');}
 function createProposal(campaign,creatorId,fee,user){const pid=id(),token=id()+id(),expires=Date.now()+7*DAY;run('INSERT INTO proposals(id,campaign_id,creator_id,fee,token,expires,created) VALUES(?,?,?,?,?,?,?)',pid,campaign.id,creatorId,fee,hash(token),expires,Date.now());audit(user.id,'proposal_created',pid);notify(creatorId,'proposal_created','새 협업 제안이 도착했습니다',user.brand_name+' · '+campaign.name,'#/proposal/'+pid);return {id:pid,inviteUrl:origin+'/service/#/invite/'+token,expires};}
 const integer=(v,label)=>{if(!Number.isSafeInteger(v)||v<1)fail(400,label+'을(를) 확인해 주세요.');return v;};
 let dummy;
 const server=http.createServer(async(req,res)=>{
  const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"};
  for(const [k,v] of Object.entries(headers))res.setHeader(k,v);
  if(production)res.setHeader('Strict-Transport-Security','max-age=31536000');
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  try{
   const url=new URL(req.url,'http://local'),route=url.pathname;
   if(route==='/healthz'&&req.method==='GET'){get('SELECT 1');return send(200,{ok:true});}
   if(!route.startsWith('/api/')){
    if(!['GET','HEAD'].includes(req.method))fail(405,'지원하지 않는 요청입니다.');
    const files={'/':'service/index.html','/service/':'service/index.html','/service/index.html':'service/index.html','/service/discovery.js':'service/discovery.js','/service/service.js':'service/service.js','/service/service.css':'service/service.css','/shared/icons.js':'shared/icons.js'};
    const target=files[route];if(!target)fail(404,'페이지를 찾을 수 없습니다.');
    const data=await fs.promises.readFile(path.join(ROOT,target));res.writeHead(200,{'Content-Type':target.endsWith('.html')?'text/html; charset=utf-8':target.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8'});return res.end(req.method==='HEAD'?undefined:data);
   }
   if(!['GET','POST'].includes(req.method))fail(405,'지원하지 않는 요청입니다.');
   let body={};
   if(req.method==='POST'){
    if(req.headers.origin!==origin)fail(403,'접속 주소가 올바르지 않습니다. 설정된 서비스 주소에서 다시 접속해 주세요.');
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))fail(415,'JSON 요청이 필요합니다.');
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>32768)fail(413,'입력 내용이 너무 깁니다.');chunks.push(chunk);}try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'요청 형식을 확인해 주세요.');}if(!body||Array.isArray(body)||typeof body!=='object')fail(400,'요청 형식을 확인해 주세요.');
   }
   const rawCookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
   const u=rawCookie?get(joined+' JOIN sessions s ON s.user_id=u.id WHERE s.token=? AND s.expires>?',hash(rawCookie),Date.now()):null;
   const need=role=>{if(!u)fail(401,'로그인 후 이용해 주세요.');if(role&&u.role!==role)fail(403,'이 작업을 수행할 권한이 없습니다.');return u;};
   if(req.method==='GET'&&route==='/api/me')return send(200,{user:u?userView(u):null});
   if(req.method==='POST'&&route==='/api/register'){
    limit('register:'+req.socket.remoteAddress,10,60*60*1000);
    const mail=email(body.email),name=str(body.name,'이름',2,60),pass=pwd(body.password),role=body.role;
    if(!['brand','creator'].includes(role))fail(400,'브랜드 또는 크리에이터로 가입해 주세요.');
    const brand=role==='brand'?str(body.brand,'브랜드명',2,80):null;
    const handle=role==='creator'?str(body.handle,'활동 계정',2,80):null;
    if(get('SELECT id FROM users WHERE email=?',mail))fail(409,'가입할 수 없는 이메일입니다. 로그인하거나 다른 이메일을 사용해 주세요.');
    const digest=await passwordHash(pass),uid=id();
    tx(()=>{run('INSERT INTO users VALUES(?,?,?,?,?,?)',uid,mail,name,digest,role,Date.now());if(role==='brand'){const bid=id();run('INSERT INTO brands VALUES(?,?)',bid,brand);run('INSERT INTO memberships VALUES(?,?)',uid,bid);}else run('INSERT INTO profiles(user_id,handle) VALUES(?,?)',uid,handle);audit(uid,'register',uid);if(role==='creator')notifyOperators('새 크리에이터 검토',name+'님이 가입했습니다.');});
    session(res,uid);return send(201,{user:userView(get(joined+' WHERE u.id=?',uid))});
   }
   if(req.method==='POST'&&route==='/api/login'){
    const mail=email(body.email),pass=pwd(body.password);limit('login-ip:'+req.socket.remoteAddress,40);limit('login-account:'+hash(mail),10);
    const found=get(joined+' WHERE u.email=?',mail);dummy??=await passwordHash(id());
    const valid=await passwordMatches(pass,found?.password||dummy);if(!found||!valid)fail(401,'이메일 또는 비밀번호가 맞지 않습니다.');
    if(get('SELECT password FROM users WHERE id=?',found.id).password!==found.password)fail(401,'로그인 정보가 변경되었습니다. 새 비밀번호로 다시 로그인해 주세요.');
    if(rawCookie)run('DELETE FROM sessions WHERE token=?',hash(rawCookie));
    session(res,found.id);return send(200,{user:userView(found)});
   }
   need();
   if(req.method==='POST'){limit('write:'+u.id,120);}
   if(directoryRoutes({req,route,url,body,u,store,fail,str,send,createProposal}))return;
   if(req.method==='POST'&&route==='/api/logout'){run('DELETE FROM sessions WHERE token=?',hash(rawCookie));res.setHeader('Set-Cookie',`${cookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${production?'; Secure':''}`);return send(200,{ok:true});}
   if(req.method==='GET'&&route==='/api/account/sessions')return send(200,{sessions:all('SELECT created,expires,(token=?) current FROM sessions WHERE user_id=? AND expires>? ORDER BY created DESC',hash(rawCookie),u.id,Date.now())});
   if(req.method==='POST'&&['/api/account/password','/api/account/logout-all'].includes(route)){
    limit('account-security:'+u.id,8);
    const current=pwd(body.currentPassword);
    if(!await passwordMatches(current,u.password))fail(400,'현재 비밀번호가 맞지 않습니다.');
    let digest;
    if(route==='/api/account/password'){
     const next=pwd(body.newPassword);if(next!==body.confirmPassword)fail(400,'새 비밀번호 확인이 일치하지 않습니다.');if(current===next)fail(400,'현재와 다른 새 비밀번호를 입력해 주세요.');digest=await passwordHash(next);
    }
    tx(()=>{
     if(!get('SELECT token FROM sessions WHERE token=? AND user_id=? AND expires>?',hash(rawCookie),u.id,Date.now()))fail(401,'세션이 만료되었습니다. 다시 로그인해 주세요.');
     if(get('SELECT password FROM users WHERE id=?',u.id).password!==u.password)fail(409,'계정 정보가 변경되었습니다. 다시 로그인해 주세요.');
     if(digest)run('UPDATE users SET password=? WHERE id=?',digest,u.id);
     run('DELETE FROM sessions WHERE user_id=?',u.id);
     audit(u.id,digest?'password_changed':'sessions_revoked',u.id);
     if(digest){session(res,u.id);notify(u.id,'account_security','비밀번호가 변경되었습니다','다른 기기의 로그인 세션을 모두 종료했습니다. 본인의 작업이 아니라면 비밀번호를 다시 변경해 주세요.','#/account');}
    });
    if(!digest)res.setHeader('Set-Cookie',`${cookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${production?'; Secure':''}`);
    return send(200,{ok:true});
   }
   if(req.method==='GET'&&route==='/api/notifications/unread')return send(200,{unread:get('SELECT count(*) n FROM notifications WHERE user_id=? AND read_at IS NULL',u.id).n});
   if(req.method==='GET'&&route==='/api/notifications'){
    const before=url.searchParams.has('before')?integer(Number(url.searchParams.get('before')),'알림 위치'):Number.MAX_SAFE_INTEGER;
    const items=all('SELECT id,type,title,body,href,created,read_at FROM notifications WHERE user_id=? AND id<? ORDER BY id DESC LIMIT 31',u.id,before);
    const more=items.length>30;if(more)items.pop();return send(200,{items,nextBefore:more?items.at(-1).id:null,unread:get('SELECT count(*) n FROM notifications WHERE user_id=? AND read_at IS NULL',u.id).n,latestId:get('SELECT max(id) n FROM notifications WHERE user_id=?',u.id).n||0});
   }
   if(req.method==='POST'&&route==='/api/notifications/read'){
    if(body.throughId!==undefined){const through=integer(body.throughId,'알림 위치');run('UPDATE notifications SET read_at=? WHERE user_id=? AND id<=? AND read_at IS NULL',Date.now(),u.id,through);}
    else {if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>30)fail(400,'읽음 처리할 알림을 1~30개 선택해 주세요.');const ids=[...new Set(body.ids.map(v=>integer(v,'알림 번호')))];run('UPDATE notifications SET read_at=? WHERE user_id=? AND id IN ('+ids.map(()=>'?').join(',')+') AND read_at IS NULL',Date.now(),u.id,...ids);}
    return send(200,{ok:true,unread:get('SELECT count(*) n FROM notifications WHERE user_id=? AND read_at IS NULL',u.id).n});
   }
   if(req.method==='GET'&&route==='/api/dashboard'){
    if(u.role==='operator')return send(200,{profiles:all('SELECT p.*,u.name,u.email FROM profiles p JOIN users u ON u.id=p.user_id ORDER BY u.created DESC'),brands:all('SELECT b.id,b.name,count(c.id) campaigns FROM brands b LEFT JOIN campaigns c ON c.brand_id=b.id GROUP BY b.id'),audit:all('SELECT a.action,a.target,a.created,u.name actor FROM audit a JOIN users u ON u.id=a.actor ORDER BY a.id DESC LIMIT 50')});
    const proposals=all(proposalSelect+(u.role==='brand'?' WHERE c.brand_id=?':' WHERE p.creator_id=?')+' ORDER BY p.created DESC',u.role==='brand'?u.brand_id:u.id);
    return send(200,{campaigns:u.role==='brand'?all('SELECT * FROM campaigns WHERE brand_id=? ORDER BY created DESC',u.brand_id):[],creators:u.role==='brand'?all("SELECT u.id,u.name,p.handle,p.bio FROM profiles p JOIN users u ON u.id=p.user_id WHERE p.status='approved' ORDER BY u.created DESC"):[],profile:u.role==='creator'?get('SELECT * FROM profiles WHERE user_id=?',u.id):null,proposals});
   }
   if(req.method==='POST'&&route==='/api/profile'){need('creator');const handle=str(body.handle,'활동 계정',2,80),bio=str(body.bio||'','소개',0,1000);tx(()=>{run("UPDATE profiles SET handle=?,bio=?,status='pending',review_note='' WHERE user_id=?",handle,bio,u.id);audit(u.id,'profile_updated',u.id);notifyOperators('크리에이터 프로필 재검토',u.name+'님이 프로필을 수정했습니다.');});return send(200,{ok:true});}
   if(req.method==='POST'&&route==='/api/review-creator'){need('operator');if(!['approved','rejected'].includes(body.status))fail(400,'승인 상태를 확인해 주세요.');const target=str(body.id,'대상'),note=str(body.note||'','검토 의견',0,1000);if(!get('SELECT user_id FROM profiles WHERE user_id=?',target))fail(404,'크리에이터를 찾을 수 없습니다.');tx(()=>{run('UPDATE profiles SET status=?,review_note=? WHERE user_id=?',body.status,note,target);audit(u.id,'creator_'+body.status,target);notify(target,'profile_review',body.status==='approved'?'프로필이 승인되었습니다':'프로필 검토 결과가 도착했습니다',note||'내 프로필에서 검토 상태를 확인해 주세요.','#/profile');});return send(200,{ok:true});}
   if(req.method==='POST'&&route==='/api/campaigns'){need('brand');const cid=id(),name=str(body.name,'캠페인명',2,100),brief=str(body.brief,'캠페인 안내',10,3000);tx(()=>{run('INSERT INTO campaigns VALUES(?,?,?,?,?)',cid,u.brand_id,name,brief,Date.now());audit(u.id,'campaign_created',cid);});return send(201,{id:cid});}
   if(req.method==='POST'&&route==='/api/proposals'){
    need('brand');const campaign=get('SELECT * FROM campaigns WHERE id=? AND brand_id=?',str(body.campaignId,'캠페인'),u.brand_id);if(!campaign)fail(404,'캠페인을 찾을 수 없습니다.');
    const creator=get("SELECT * FROM profiles WHERE user_id=? AND status='approved'",str(body.creatorId,'크리에이터'));if(!creator)fail(400,'승인된 크리에이터를 선택해 주세요.');
    if(!Number.isSafeInteger(body.fee)||body.fee<0||body.fee>100000000)fail(400,'제안 금액은 0~100,000,000원으로 입력해 주세요.');
    if(get('SELECT id FROM proposals WHERE campaign_id=? AND creator_id=?',campaign.id,creator.user_id))fail(409,'이 캠페인에서 이미 제안한 크리에이터입니다.');
    const result=tx(()=>createProposal(campaign,creator.user_id,body.fee,u));
    return send(201,result);
   }
   if(req.method==='GET'&&route==='/api/invite'){
    need('creator');const token=str(url.searchParams.get('token'),'초대 코드',64,64);const p=get(proposalSelect+' WHERE p.token=?',hash(token));access(u,p);if(p.expires<Date.now())fail(410,'초대 링크가 만료되었습니다. 브랜드에 새 제안을 요청해 주세요.');return send(200,{proposal:p});
   }
   const match=route.match(/^\/api\/proposals\/([a-f0-9]{32})(?:\/(respond|messages|content|review|renew))?$/);
   if(match){
    const pid=match[1],action=match[2],p=get(proposalSelect+' WHERE p.id=?',pid);access(u,p);
    if(req.method==='GET'&&!action)return send(200,{proposal:p});
    if(req.method==='POST'&&action==='respond'){
     need('creator');if(!['accepted','declined'].includes(body.status))fail(400,'수락 또는 거절을 선택해 주세요.');
     tx(()=>{const changed=run("UPDATE proposals SET status=?,responded=? WHERE id=? AND creator_id=? AND status='pending' AND expires>?",body.status,Date.now(),pid,u.id,Date.now());if(!changed.changes)fail(409,'이미 응답했거나 만료된 제안입니다.');audit(u.id,'proposal_'+body.status,pid);notifyBrand(p.brand_id,'proposal_response',p.creator+'님이 제안을 '+(body.status==='accepted'?'수락했습니다':'거절했습니다'),p.campaign,'#/proposal/'+pid);});return send(200,{ok:true});
    }
    if(req.method==='POST'&&action==='renew'){
     need('brand');if(p.status!=='pending')fail(409,'응답 대기 중인 제안만 갱신할 수 있습니다.');const token=id()+id(),expires=Date.now()+7*DAY;tx(()=>{run('UPDATE proposals SET token=?,expires=? WHERE id=?',hash(token),expires,pid);audit(u.id,'invite_renewed',pid);notify(p.creator_id,'invite_renewed','제안 응답 기한이 연장되었습니다',p.brand+' · '+p.campaign,'#/proposal/'+pid);});return send(200,{inviteUrl:origin+'/service/#/invite/'+token,expires});
    }
    if(action==='messages'){
     if(p.status!=='accepted')fail(409,'수락된 제안에서 대화를 시작할 수 있습니다.');
     if(req.method==='GET')return send(200,{messages:all('SELECT m.id,m.body,m.created,u.name sender,m.sender_id FROM messages m JOIN users u ON u.id=m.sender_id WHERE proposal_id=? ORDER BY m.id DESC LIMIT 500',pid).reverse()});
     const message=str(body.body,'메시지',1,2000);tx(()=>{run('INSERT INTO messages(proposal_id,sender_id,body,created) VALUES(?,?,?,?)',pid,u.id,message,Date.now());const title=u.name+'님의 새 메시지';if(u.role==='brand')notify(p.creator_id,'message',title,p.campaign,'#/proposal/'+pid);else notifyBrand(p.brand_id,'message',title,p.campaign,'#/proposal/'+pid);});return send(201,{ok:true});
    }
    if(req.method==='POST'&&action==='content'){
     need('creator');if(p.status!=='accepted'||p.content_status==='approved')fail(409,'제출 가능한 제안이 아닙니다.');const content=secureUrl(str(body.url,'콘텐츠 주소',8,2000));tx(()=>{run("UPDATE proposals SET content_url=?,content_status='submitted',review_note='' WHERE id=?",content,pid);audit(u.id,'content_submitted',pid);notifyBrand(p.brand_id,'content_submitted','검토할 콘텐츠가 도착했습니다',p.creator+' · '+p.campaign,'#/proposal/'+pid);});return send(200,{ok:true});
    }
    if(req.method==='POST'&&action==='review'){
     need('brand');if(p.content_status!=='submitted')fail(409,'검토 대기 중인 콘텐츠가 아닙니다.');if(!['approved','revision'].includes(body.status))fail(400,'검토 결과를 선택해 주세요.');const note=str(body.note||'','검토 의견',body.status==='revision'?2:0,1000);tx(()=>{run('UPDATE proposals SET content_status=?,review_note=? WHERE id=?',body.status,note,pid);audit(u.id,'content_'+body.status,pid);notify(p.creator_id,'content_review',body.status==='approved'?'콘텐츠가 승인되었습니다':'콘텐츠 수정 요청이 도착했습니다',p.brand+' · '+p.campaign,'#/proposal/'+pid);});return send(200,{ok:true});
    }
   }
   fail(404,'요청한 기능을 찾을 수 없습니다.');
  }catch(e){if(!res.headersSent){const status=e.status||500;if(status===500)console.error('Request failed:',e.code||e.message);send(status,{error:status===500?'처리하지 못했습니다. 잠시 후 다시 시도해 주세요.':e.message});}else res.end();}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;
 server.on('close',()=>store.db.close());server.listen(port,host,()=>{if(!options.quiet)console.log(`core-infl service: ${origin}/service/`);});
 return {server,store,origin};
}
if(require.main===module){const app=start();for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{app.server.close(()=>{process.exitCode=0;});});}
module.exports={start};
