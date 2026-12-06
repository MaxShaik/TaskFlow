import { app } from './app.js';
import { config } from './config/env.js';
import { prisma } from './config/db.js';
try {
  await prisma.$connect();
  const server=app.listen(config.port,config.host,()=>console.log(`TaskFlow: http://${config.host}:${config.port}`));
  server.on('error',async err=>{console.error(err.message);await prisma.$disconnect();process.exit(1);});
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(async()=>{await prisma.$disconnect();process.exit(0);}));
} catch(err) { console.error('Не удалось подключиться к PostgreSQL:',err.message); await prisma.$disconnect(); process.exitCode=1; }
