const Relay=(()=>{
 async function pack(obj){
  let stream=new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip'))
  let a=new Uint8Array(await new Response(stream).arrayBuffer()),b=''
  for(let i=0;i<a.length;i+=16000)b+=String.fromCharCode(...a.subarray(i,i+16000))
  return btoa(b)
 }
 async function unpack(str){
  let a=Uint8Array.from(atob(str),x=>x.charCodeAt(0))
  let stream=new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))
  let text=await new Response(stream).text()
  if(text.length>9000000)throw Error('대회 크기 초과')
  return JSON.parse(text,(k,v)=>{
   if(['__proto__','constructor','prototype'].includes(k)||typeof v==='string'&&/[<>]/.test(v))throw Error('대회 형식 오류')
   return v
  })
 }

 function watch(){
  window.fixedBoard=true
  let rev=0,failures=0
  async function poll(){
   try{
    const r=await fetch('https://og-race-transfer.daramgg.workers.dev/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'board',rev}),signal:AbortSignal.timeout(8000)})
    if(!r.ok)throw Error()
    const d=await r.json()
    if(d.rev!==rev){
     const p=d.air?JSON.parse(d.air):null
     window.remoteBoard=p
     window.dispatchEvent(new Event('boardUpdate'))
     rev=d.rev
    }
    if(failures>=2)window.dispatchEvent(new Event('boardUpdate'))
    failures=0
   }catch{if(++failures>=2)document.querySelector('#msg').textContent='전광판 재연결 중…'}
   finally{setTimeout(poll,window.remoteBoard?1500:3500)}
  }
  poll()
 }
 return {pack,unpack,watch}
})()
