'use strict';
const fs=require('node:fs');
fs.mkdirSync('preview-public',{recursive:true});
for (const item of ['img','style.css','script.js','loja','equipe/helpers.js']) {
 if (fs.existsSync(item)) fs.cpSync(item,'preview-public/'+item,{recursive:true});
}
for (const item of ['clube-dengo','equipe','dono','funcionario']) {
 for (const entry of fs.readdirSync(item,{withFileTypes:true})) {
  if(entry.isFile() && /\.(css|js|png|svg|webp|jpg)$/i.test(entry.name)) {
   fs.mkdirSync('preview-public/'+item,{recursive:true});
   fs.copyFileSync(item+'/'+entry.name,'preview-public/'+item+'/'+entry.name);
  }
 }
}
