const {DatabaseSync,backup}=require('node:sqlite');
const {existsSync,mkdirSync}=require('node:fs');
const path=require('node:path');
(async()=>{const source=process.env.DATABASE_PATH||path.join(__dirname,'../data/core-infl.sqlite');if(!existsSync(source))throw Error('Database does not exist');const destination=path.resolve(process.argv[2]||path.join(__dirname,'../data/backups',new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite'));if(existsSync(destination))throw Error('Backup target exists; refusing to overwrite');mkdirSync(path.dirname(destination),{recursive:true});const db=new DatabaseSync(source);try{await backup(db,destination);console.log('Backup created:',destination);}finally{db.close();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
