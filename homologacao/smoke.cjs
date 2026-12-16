const {readFileSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {PGlite}=require('@electric-sql/pglite');
const dir=join(__dirname,'../backend');
const bcrypt=require(join(dir,'node_modules/bcryptjs'));
const {criarApp}=require(join(dir,'app.js'));
(async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'dengo-qa-'));
 let db=new PGlite(dataDir); const server=criarApp({pool:{query:(...q)=>db.query(...q),connect:async()=>({query:(...q)=>db.query(...q),release(){}})}}).listen(0,'127.0.0.1');
 try {
 await db.exec(readFileSync(join(dir,'db/schema.sql'),'utf8'));
 const pass='Senha-sintetica-132!'; const hash=await bcrypt.hash(pass,4);
 for(const [n,role] of [['ana','cliente'],['bia','cliente'],['rafael','dono']])
 await db.query('insert into customers(full_name,email,password_hash,whatsapp,role) values($1,$2,$3,$4,$5)',[n,n+'@example.test',hash,'71900000000',role]);
 if(!server.listening) await new Promise(ok=>server.once('listening',ok));
 const base='http://127.0.0.1:'+server.address().port;
 async function req(method,url,data,cookie,code){
 const res=await fetch(base+url,{method,headers:{Origin:'http://localhost:5500',...(data?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:data?JSON.stringify(data):undefined});
 const json=await res.json(); assert.equal(res.status,code,method+' '+url+': '+JSON.stringify(json));
 return {json,cookie:res.headers.get('set-cookie')?.split(';')[0]};
 }
 async function login(name){return (await req('POST','/api/auth/login',{email:name+'@example.test',senha:pass},null,200)).cookie}
 const a=await login('ana'), b=await login('bia'), r=await login('rafael');
 const prod={nome:'Item fictício',categoria:'Alimentação',para:'caes',preco_centavos:8990,estoque:1,publicado:true,disponivel:true};
 await req('POST','/api/produtos',prod,a,403);
 const {json:{produto:p}}=await req('POST','/api/produtos',prod,r,201);
 const data={itens:[{produto_id:p.id,quantidade:1}],recebimento:'retirada',pagamento:'pagar_na_retirada'};
 const order=async()=> (await req('POST','/api/pedidos',data,a,201)).json.pedido;
 const first=await order(), second=await order();
 assert.equal(first.total_centavos,8990); assert.equal(first.status,'aguardando_confirmacao');
 const detail='/api/pedidos/'+first.id;
 await db.close(); db=new PGlite(dataDir); await db.waitReady;
 await req('GET',detail,null,null,401); await req('GET',detail,null,b,404); await req('GET',detail,null,await login('ana'),200);
 const stock=async()=> (await db.query('select estoque from products where id=$1',[p.id])).rows[0].estoque;
 assert.equal(await stock(),1);
 const status=(id,who,state,code)=>req('PATCH','/api/admin/pedidos/'+id+'/status',{status:state},who,code);
 await status(first.id,a,'confirmado',403);
 await status(first.id,r,'confirmado',200);
 await status(first.id,r,'confirmado',409); await status(second.id,r,'confirmado',409);
 assert.equal(await stock(),0);
 for(const state of ['preparando','pronto_retirada','concluido']) await status(first.id,r,state,200);
 assert.equal((await req('GET',detail,null,a,200)).json.pedido.status,'concluido');
 console.log('PASS: schema SQL executado; checkout retirada, número/total/status, reabertura do banco, nova sessão, papéis, isolamento entre clientes, estoque 1→0, segunda confirmação bloqueada e pedido concluído.');
 } finally {server.close();await db.close();rmSync(dataDir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
