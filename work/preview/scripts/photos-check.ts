import {createSampleState} from '../src/lib/course';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
async function main(){
 const base='http://127.0.0.1:3187';
 const state=createSampleState();
 for(const format of ['jpeg','png','webp'] as const){
  const buf=await sharp('public/campus-fieldwork.webp').resize(1000,900).toFormat(format).toBuffer();
  const form=new FormData();
  form.append('file',new Blob([new Uint8Array(buf)],{type:'image/'+format}),'test.'+format);
  const r=await fetch(base+'/api/upload',{method:'POST',body:form});
  const v=await r.json();
  assert(r.ok,JSON.stringify(v));
  const g=await fetch(base+'/api/storage/'+v.fileId);
  assert(g.ok);
  const meta=await sharp(Buffer.from(await g.arrayBuffer())).metadata();
  assert.equal(meta.height,900);
  console.log(format,meta.format);
  state.photos.push({...v,id:v.fileId,section:'implementation',date:'2026-12-16',location:'校园',name:'测试'+format,finding:''});
 }
 const res=await fetch(base+'/api/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'report',state})});
 if(!res.ok)throw new Error(await res.text());
 await writeFile('/tmp/photo-check.docx',new Uint8Array(await res.arrayBuffer()));
}
main();
