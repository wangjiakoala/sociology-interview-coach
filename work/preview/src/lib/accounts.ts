import {cookies} from 'next/headers'
import {createHash,randomBytes} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
// @ts-ignore Project uses Node 20 typings with a Node 24 runtime
import {DatabaseSync} from 'node:sqlite'

export const dir=join(process.cwd(),'.accounts')
export function database(){
 mkdirSync(dir,{recursive:true,mode:0o700})
 const db=new DatabaseSync(join(dir,'course.sqlite'))
 db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,role TEXT NOT NULL,login TEXT NOT NULL,salt TEXT NOT NULL,hash TEXT NOT NULL,UNIQUE(role,login));
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS forms(uid INTEGER PRIMARY KEY,body TEXT NOT NULL,version INTEGER NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,uid INTEGER NOT NULL,name TEXT NOT NULL,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS memberships(uid INTEGER PRIMARY KEY,code TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS attempts(account TEXT PRIMARY KEY,count INTEGER,until INTEGER);`)
 return db
}
export const token=()=>randomBytes(32).toString('hex')
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex')
export type User={id:number;role:'student'|'teacher';login:string}
export async function current():Promise<User|undefined>{
 const value=(await cookies()).get('field_session')?.value
 if(!value)return
 const db=database()
 try{return db.prepare('SELECT id,role,login FROM users JOIN sessions ON uid=id WHERE token=? AND expires>?').get(digest(value),Date.now()) as User|undefined}
 finally{db.close()}
}
export const denied=()=>new Response('请重新登录或检查账号权限',{status:403})
