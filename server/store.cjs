const {DatabaseSync}=require('node:sqlite');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const {randomBytes,scrypt:derive,timingSafeEqual,createHash}=require('node:crypto');
const {promisify}=require('node:util');
const scrypt=promisify(derive);
const id=()=>randomBytes(16).toString('hex');
const hash=s=>createHash('sha256').update(s).digest('hex');
async function passwordHash(p){const salt=id();return salt+':'+(await scrypt(p,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})).toString('hex');}
async function passwordMatches(p,stored){const [salt,digest]=stored.split(':');const actual=await scrypt(p,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});return timingSafeEqual(actual,Buffer.from(digest,'hex'));}
function openStore(file){
 if(file!==':memory:')mkdirSync(path.dirname(file),{recursive:true});
 const db=new DatabaseSync(file);db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('brand','creator','operator')),created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS brands(id TEXT PRIMARY KEY,name TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS memberships(user_id TEXT PRIMARY KEY REFERENCES users(id),brand_id TEXT NOT NULL REFERENCES brands(id));
 CREATE TABLE IF NOT EXISTS profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),handle TEXT NOT NULL,bio TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),review_note TEXT NOT NULL DEFAULT '');
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS campaigns(id TEXT PRIMARY KEY,brand_id TEXT NOT NULL REFERENCES brands(id),name TEXT NOT NULL,brief TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS proposals(id TEXT PRIMARY KEY,campaign_id TEXT NOT NULL REFERENCES campaigns(id),creator_id TEXT NOT NULL REFERENCES users(id),fee INTEGER NOT NULL CHECK(fee>=0),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined')),token TEXT UNIQUE NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL,responded INTEGER,content_url TEXT NOT NULL DEFAULT '',content_status TEXT NOT NULL DEFAULT '',review_note TEXT NOT NULL DEFAULT '',UNIQUE(campaign_id,creator_id));
 CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT,proposal_id TEXT NOT NULL REFERENCES proposals(id),sender_id TEXT NOT NULL REFERENCES users(id),body TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,target TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,reset INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id TEXT NOT NULL REFERENCES users(id),type TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,href TEXT NOT NULL,created INTEGER NOT NULL,read_at INTEGER);
 CREATE INDEX IF NOT EXISTS notifications_user_page ON notifications(user_id,id DESC);
 CREATE INDEX IF NOT EXISTS notifications_user_unread ON notifications(user_id,read_at);
 CREATE TABLE IF NOT EXISTS boards(id TEXT PRIMARY KEY,brand_id TEXT NOT NULL REFERENCES brands(id),name TEXT NOT NULL COLLATE NOCASE,created INTEGER NOT NULL,updated INTEGER NOT NULL,UNIQUE(brand_id,name));
 CREATE TABLE IF NOT EXISTS board_items(board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,creator_id TEXT NOT NULL REFERENCES profiles(user_id),created INTEGER NOT NULL,PRIMARY KEY(board_id,creator_id));
 CREATE INDEX IF NOT EXISTS boards_brand ON boards(brand_id);
 CREATE INDEX IF NOT EXISTS board_items_creator ON board_items(creator_id);
 `);
 // Additive migration: preserve accounts and pre-existing sessions from the first beta.
 if(!db.prepare('PRAGMA table_info(sessions)').all().some(c=>c.name==='created'))db.exec('ALTER TABLE sessions ADD COLUMN created INTEGER NOT NULL DEFAULT 0');
 const run=(s,...v)=>db.prepare(s).run(...v),get=(s,...v)=>db.prepare(s).get(...v),all=(s,...v)=>db.prepare(s).all(...v);
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}
 function audit(actor,action,target){run('INSERT INTO audit(actor,action,target,created) VALUES(?,?,?,?)',actor,action,target,Date.now());}
 return {db,run,get,all,tx,audit};
}
module.exports={openStore,id,hash,passwordHash,passwordMatches};
