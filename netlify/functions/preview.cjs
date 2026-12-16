'use strict';
const serverless = require('serverless-http');
const app = require('../../homologacao/serve.cjs');
const handle = serverless(app);
const prefix = /^\/\.netlify\/functions\/preview(?=\/|$)/;
exports.handler = (event, context) => {
 const path = (event.path || event.rawPath || '/').replace(prefix,'') || '/';
 return handle({...event,path,rawPath:path}, context);
};
