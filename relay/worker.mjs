const origin='https://arcade-gang.pages.dev'
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store'}
const reply=(obj={},status=200)=>Response.json(obj,{status,headers})
const deny=status=>reply({},status)
const pinOK=v=>typeof v==='string'&&/^\d{4}$/.test(v)
async function sign(key,value){
 const enc=new TextEncoder()
 const k=await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(value))).join('.')
}
export default {
 async fetch(req,{DB,VENUE_SECRET}){
  if(req.headers.get('Origin')!==origin)return new Response(null,{status:403})
  if(req.method==='OPTIONS')return new Response(null,{headers})
  if(req.method!=='POST'||!req.headers.get('Content-Type')?.startsWith('application/json'))return deny(405)
  if(+req.headers.get('Content-Length')>1500000)return deny(413)
  const {op,token,pin,replacement,rev=0,race,snapshot,air,scoring}=await req.json().catch(()=>null)||{}
  if(!Number.isSafeInteger(rev))return deny(400)
  const sql=(s,...args)=>DB.prepare(s).bind(...args)
  const now=Date.now()
  if(op==='board'){
   const row=await sql('SELECT rev,CASE WHEN rev!=? THEN air END AS air FROM venue WHERE singleton=1',rev).first()
   return reply(row)
  }
  const secret=VENUE_SECRET?.trim()
  if(!secret||secret.length!==68)return deny(503)
  if(op!=='login'){
   if(typeof token!=='string'||token.length!==36)return deny(401)
   if(!await sql('SELECT 1 FROM operators WHERE session=? AND expires>?',token,now).first())return deny(401)
  }
  if(op==='login'||op==='change'){
   if(!pinOK(pin)||op==='change'&&!pinOK(replacement))return deny(400)
   const scope=await sign(secret,req.headers.get('CF-Connecting-IP')||'local')
   const attempts=await sql("SELECT scope,attempts FROM failures WHERE scope IN (?, 'venue') AND until_ms>?",scope,now).all()
   if(attempts.results.some(x=>x.attempts>=(x.scope==='venue'?30:5)))return deny(429)
   const config=await sql('SELECT verifier FROM pin_config WHERE singleton=1').first()
   const actual=await sign(secret,pin)
   if(actual!==(config.verifier||await sign(secret,secret.slice(0,4)))){
    const fail=k=>sql('INSERT INTO failures(scope,attempts,until_ms) VALUES(?,1,?) ON CONFLICT(scope) DO UPDATE SET attempts=CASE WHEN until_ms<=? THEN 1 ELSE attempts+1 END,until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END',k,now+300000,now,now)
    await DB.batch([fail(scope),fail('venue')])
    return deny(403)
   }
   if(op==='change'){
    if(replacement===pin)return deny(400)
    await DB.batch([sql('UPDATE pin_config SET verifier=? WHERE singleton=1',await sign(secret,replacement)),sql('DELETE FROM operators'),sql('DELETE FROM failures')])
    return reply({changed:true})
   }
   const session=crypto.randomUUID()
   let result=await DB.batch([sql('DELETE FROM failures WHERE scope=? OR until_ms<=?',scope,now),sql('DELETE FROM operators WHERE expires<=?',now),sql('INSERT INTO operators SELECT ?,? WHERE EXISTS (SELECT 1 FROM pin_config WHERE verifier=?)',session,now+12*3600000,config.verifier)])
   if(!result[2].meta.changes)return deny(401)
   return reply({token:session})
  }
  if(op==='logout'){await sql('DELETE FROM operators WHERE session=?',token).run();return reply()}
  if(op==='load'){
   return reply(await sql('SELECT race,rev,scoring,CASE WHEN rev!=? THEN snapshot END AS snapshot,CASE WHEN rev!=? THEN air END AS air FROM venue WHERE singleton=1',rev,rev).first())
  }
  if(op==='write'||op==='finish'){
   if(typeof race!=='string'||!/^[a-zA-Z0-9-]{1,90}$/.test(race))return deny(400)
   if(op==='write'&&(typeof snapshot!=='string'||!snapshot||snapshot.length>1150000||typeof air!=='string'||air.length>110000))return deny(413)
   if(scoring!=null&&(!Array.isArray(scoring)||scoring.length!==4||!scoring.every(v=>Number.isSafeInteger(v)&&Math.abs(v)<=999)))return deny(400)
   if(op==='write'&&air){
    try{let p=JSON.parse(air);if(p.id!==race||!Array.isArray(p.list)||/[<>]/.test(air))return deny(400)}catch{return deny(400)}
   }
   const row=await (op==='finish'
    ?sql("UPDATE venue SET race='',snapshot='',air='',rev=rev+1 WHERE singleton=1 AND race=? AND rev=? RETURNING rev",race,rev)
    :sql("UPDATE venue SET race=?,snapshot=?,air=?,scoring=COALESCE(?,scoring),rev=rev+1 WHERE singleton=1 AND (race='' OR race=?) AND rev=? RETURNING rev",race,snapshot,air,scoring?JSON.stringify(scoring):null,race,rev)).first()
   return row?reply(row):deny(409)
  }
  return deny(404)
 }
}
