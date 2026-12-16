'use strict';
const { timingSafeEqual, createHmac } = require('node:crypto');
const equal = (a,b) => {
 const x=Buffer.from(a), y=Buffer.from(b);
 return x.length===y.length && timingSafeEqual(x,y);
};
module.exports = (server,express,{password,origin,mode}) => {
 const name='__dengo_preview';
 const signature=expires=>createHmac('sha256',password).update('dengo-preview:'+expires).digest('hex');
 const valid=cookie=>{
  const value=(cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)||'';
  const [exp,mac]=value.split('.');
  return /^[0-9]{13}$/.test(exp||'') && Number(exp)>Date.now() && /^[0-9a-f]{64}$/.test(mac||'') && equal(mac,signature(exp));
 };
 const page=(wrong=false)=>'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prévia privada do Dengo de Pata</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3f5ef;color:#173c2c;font:16px system-ui}main{background:#fff;padding:2rem;border-radius:1rem;max-width:23rem;margin:1rem;border:1px solid #dfe7dc}input,button{font:inherit;padding:.65rem;box-sizing:border-box;width:100%;margin:.5rem 0}button{background:#173c2c;color:#fff;border:0;border-radius:.35rem}</style><main><h1>Dengo de Pata</h1><p>Prévia de homologação. Use somente dados fictícios.</p>'+(wrong?'<p role="alert">Senha da prévia incorreta.</p>':'')+'<form action="/acesso" method="post"><label for="senha">Senha da prévia</label><input id="senha" name="senha" type="password" required maxlength="128" autocomplete="current-password"><button>Entrar na prévia</button></form></main></html>';
 server.use((req,res,next)=>{
  res.set('Cache-Control','no-store');
  res.set('X-Robots-Tag','noindex, nofollow');
  next();
 });
 server.get('/acesso',(_,res)=>res.type('html').send(page()));
 server.post('/acesso',express.urlencoded({extended:false,limit:'1kb'}),(req,res)=>{
  if(req.get('Origin')!==origin.origin) return res.sendStatus(403);
  const candidate=req.body?.senha;
  if(typeof candidate!=='string'||candidate.length>128||!equal(candidate,password)) return res.status(401).type('html').send(page(true));
  const ttl=8*60*60*1000;
  const exp=String(Date.now()+ttl);
  res.cookie(name,exp+'.'+signature(exp),{httpOnly:true,secure:mode==='production',sameSite:'strict',maxAge:ttl,path:'/'});
  return res.redirect(303,'/');
 });
 server.use((req,res,next)=>{
  const basic='Basic '+Buffer.from('equipe:'+password).toString('base64');
  if(valid(req.get('cookie'))||equal(req.get('authorization')||'',basic)) return next();
  if(req.method==='GET' && req.accepts('html') && !req.path.startsWith('/api/') && req.path!=='/health')return res.redirect(302,'/acesso');
  return res.status(401).json({mensagem:'Prévia restrita.'});
 });
};
