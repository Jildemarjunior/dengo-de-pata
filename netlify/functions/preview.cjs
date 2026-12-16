'use strict';
const {isIP} = require('node:net');
const serverless = require('serverless-http');
const app = require('../../homologacao/serve.cjs');
const handle = serverless(app);
const prefix = /^\/\.netlify\/functions\/preview(?=\/|$)/;
exports.handler = (event, context) => {
 const path = (event.path || event.rawPath || '/').replace(prefix,'') || '/';
 const request = event.requestContext || {};
 const source = event.version==='2.0' ? request.http?.sourceIp : request.identity?.sourceIp;
 const ip = isIP(source || '') ? source : '127.0.0.1';
 // On this restricted preview, use a shared limit if Netlify's legacy
 // event omits the verified IP instead of trusting client-supplied headers.
 const withoutForwarded=(h={})=>Object.fromEntries(Object.entries(h).filter(([k])=>k.toLowerCase()!=='x-forwarded-for'));
 const requestContext = {...request,identity:{...request.identity,sourceIp:ip},...(request.http?{http:{...request.http,sourceIp:ip}}:{})};
 return handle({...event,path,rawPath:path,headers:withoutForwarded(event.headers),multiValueHeaders:withoutForwarded(event.multiValueHeaders),requestContext},context);
};
