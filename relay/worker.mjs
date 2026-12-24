
const secret=()=>crypto.randomUUID().replaceAll('-','')
const valid=x=>typeof x==='string'&&/^[0-9a-f]{32}$/.test(x)
const headers={'Access-Control-Allow-Origin':'https://arcade-gang.pages.dev','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store'}
const reply=(obj,status=200)=>Response.json(obj,{status,headers})
export default {
 async scheduled() {},
 async fetch(req,{DB}){
  if(req.headers.get('Origin')!==headers['Access-Control-Allow-Origin'])return new Response(null,{status:403})
  if(req.method==='OPTIONS')return new Response(null,{headers})
  if(req.method!=='POST'||!req.headers.get('Content-Type')?.startsWith('application/json'))return reply({},405)
  if(+req.headers.get('Content-Length')>1500000)return reply({},413)
  const {op,id,key,rev,snapshot,air}=await req.json().catch(()=>null)||{}
  const now=Date.now(),cut=0
  const run=(sql,...args)=>DB.prepare(sql).bind(...args).first()
  const invalid=()=>reply({},409)
  if(['create','save'].includes(op)&&(typeof snapshot!=='string'||!snapshot||snapshot.length>1100000||typeof air!=='string'||air.length>100000))return reply({},413)
  if(op==='create'){
   const id=secret(),key=secret(),reader=secret()
   await DB.prepare('INSERT INTO sessions(id,writer,reader,updated,snapshot,air) VALUES(?,?,?,?,?,?)').bind(id,key,reader,now,snapshot,air).run()
   return reply({id,key,reader,rev:1})
  }
  if(!valid(id)||!valid(key)||!Number.isSafeInteger(rev))return invalid()
  if(op==='watch'){
   let row=await run('SELECT rev, CASE WHEN rev!=? THEN air END AS air FROM sessions WHERE id=? AND reader=? AND updated>?',rev,id,key,cut)
   return row?reply(row):invalid()
  }
  if(op==='load'){
   let row=await run('SELECT rev,reader,CASE WHEN rev!=? THEN snapshot END AS snapshot,CASE WHEN rev!=? THEN air END AS air FROM sessions WHERE id=? AND writer=? AND updated>?',rev,rev,id,key,cut)
   return row?reply(row):invalid()
  }
  if(op==='save'){
   let row=await run('UPDATE sessions SET snapshot=?,air=?,rev=rev+1,updated=? WHERE id=? AND writer=? AND rev=? AND updated>? RETURNING rev',snapshot,air,now,id,key,rev,cut)
   return row?reply(row):invalid()
  }
  if(op==='remove')return await run('DELETE FROM sessions WHERE id=? AND writer=? RETURNING rev',id,key)?reply({}):invalid()
  if(op==='check')return await run('SELECT rev FROM sessions WHERE id=? AND writer=? AND updated>?',id,key,cut)?reply({}):invalid()
  return invalid()
 }
}
