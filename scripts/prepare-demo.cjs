const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),site=path.join(root,'deploy/site');
fs.mkdirSync(site,{recursive:true});
for(const dir of ['app','admin','shared']){
 fs.mkdirSync(path.join(site,dir),{recursive:true});
 for(const name of fs.readdirSync(path.join(root,dir)))if(/\.(html|css|js)$/.test(name))fs.copyFileSync(path.join(root,dir,name),path.join(site,dir,name));
}
fs.mkdirSync(path.join(site,'public'),{recursive:true});
fs.cpSync(path.join(root,'public/demo-media'),path.join(site,'public/demo-media'),{recursive:true});
fs.copyFileSync(path.join(root,'index.html'),path.join(site,'index.html'));
fs.writeFileSync(path.join(site,'robots.txt'),'User-agent: *\nDisallow: /\n');
console.log('Prepared demo assets in deploy/site. Server service and private data are excluded.');
