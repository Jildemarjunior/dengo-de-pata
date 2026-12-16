'use strict';
let express;
try { express = require('express'); } catch (error) { if(error.code!=='MODULE_NOT_FOUND') throw error; express = require('../backend/node_modules/express'); }
const { timingSafeEqual } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const mode = process.env.NODE_ENV;
const origin = new URL(process.env.PREVIEW_ORIGIN || (process.env.NETLIFY==='true' ? process.env.URL : '') || 'http://localhost:3000');
const password = process.env.PREVIEW_PASSWORD ?? '';
if (mode==='production' && origin.protocol !== 'https:') throw new Error('PREVIEW_ORIGIN deve usar HTTPS.');
if (password.length < 16) throw new Error('Defina PREVIEW_PASSWORD com ao menos 16 caracteres.');
if ('DATABASE_URL' in process.env || 'DB_HOST' in process.env) throw new Error('Use somente PREVIEW_DATABASE_URL, de um banco separado.');
const dsn = process.env.PREVIEW_DATABASE_URL;
if (!dsn || new URL(dsn).pathname !== '/dengo_homologacao') throw new Error('Banco exclusivo dengo_homologacao obrigatório.');
let pg;
try { pg = require('pg'); } catch (error) { if(error.code!=='MODULE_NOT_FOUND') throw error; pg = require('../backend/node_modules/pg'); }
const { Pool } = pg;
const pool = new Pool({connectionString:dsn});
const root = path.join(__dirname,'..');
const { origensPermitidas } = require('../backend/config');
origensPermitidas.splice(0,origensPermitidas.length,origin.origin);
const { criarApp } = require('../backend/app');
const server = express();
server.disable('x-powered-by');
server.use((req,res,next)=>{
 res.set('Cache-Control','no-store'); res.set('X-Robots-Tag','noindex, nofollow');
 const expected=Buffer.from('Basic '+Buffer.from('equipe:'+password).toString('base64'));
 const got=Buffer.from(req.get('authorization') ?? '');
 if (got.length===expected.length && timingSafeEqual(got,expected)) return next();
 res.set('WWW-Authenticate','Basic realm="Dengo homologacao", charset="UTF-8"').status(401).send('Prévia restrita.');
});
const blocked = ['/api/auth/register','/api/auth/esqueci-senha','/api/auth/redefinir-senha','/api/newsletter'];
server.use((req,res,next)=>{
 if (blocked.includes(req.path.toLowerCase().replace(/\/+$/,''))) return res.status(403).json({mensagem:'Use uma conta fictícia provisionada para a homologação.'});
 next();
});
const pages=['index.html','privacidade.html','termos.html','script.js','style.css'];
for(const file of pages) server.get('/'+file,(_,res)=>res.sendFile(path.join(root,file)));
server.get('/',(_,res)=>res.sendFile(path.join(root,'index.html')));
for(const folder of ['clube-dengo','equipe','dono','funcionario','img','loja','videos']) {
 if(fs.existsSync(path.join(root,folder))) server.use('/'+folder,express.static(path.join(root,folder),{dotfiles:'deny'}));
}
server.use((req,res,next)=> {
 if(req.path==='/health' || req.path.startsWith('/api/')) return api(req,res,next);
 return res.sendStatus(404);
});
const api = criarApp({pool,enviarEmail:async()=>{ throw new Error('Envio externo bloqueado na homologação.'); }});
if (require.main===module) pool.query("SELECT current_database() AS banco, to_regclass('public.orders') AS pedidos").then(({rows:[row]})=>{
 if(row.banco !== 'dengo_homologacao' || !row.pedidos) throw new Error('Banco de teste sem schema aplicado.');
 const host = mode==='production' ? '0.0.0.0' : '127.0.0.1';
 server.listen(Number(process.env.PORT)||3000,host,()=>console.log('Prévia restrita em execução.'));
}).catch(()=>{ console.error('Banco exclusivo da homologação ausente ou sem schema.'); process.exit(1); });

module.exports = server;
