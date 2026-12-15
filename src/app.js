import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { prisma } from './config/db.js';
import api from './routes/api.routes.js';
import { errorHandler, notFound } from './middleware/errors.js';
export const app=express();
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{upgradeInsecureRequests:null}},strictTransportSecurity:false}));
app.use(express.json({limit:'64kb'}));
app.get('/api/health',async(req,res)=>{
  res.set('Cache-Control','no-store');
  try { await prisma.$queryRaw`SELECT 1`; return res.json({status:'ok',database:'up'}); }
  catch { return res.status(503).json({status:'unavailable',database:'down'}); }
});
app.use('/api',(req,res,next)=>{res.set('Cache-Control','no-store');next();},api,notFound);
app.use(express.static(fileURLToPath(new URL('../public/',import.meta.url))));
app.use(notFound);
app.use(errorHandler);
