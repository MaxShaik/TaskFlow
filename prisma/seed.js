import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
const db=new PrismaClient();
try {
  const password=process.env.DEMO_PASSWORD;
  if (!password || password.length<8 || password.length>128) throw new Error('Задайте DEMO_PASSWORD (8–128 символов) в .env');
  const passwordHash=await argon2.hash(password,{type:argon2.argon2id});
  const users=[];
  for(const [email,name,role] of [['max@taskflow.test','Максат','admin'],['nick@taskflow.test','Ник','admin'],['kolya@taskflow.test','Коля','user'],['editor@taskflow.test','Редактор','user']]) {
    const u=await db.user.upsert({where:{email},create:{email,name,role,passwordHash},update:{},select:{id:true,email:true,role:true}});users.push(u);
  }
  const [max,nick,kolya,editor]=users;
  for(const [name,description,projects,team] of [
    ['Канал 1 · История СССР','Русскоязычные документальные ролики',['Тайны советской авиации','Забытые профессии СССР'],[max,nick,kolya]],
    ['Канал 2 · Архив','Исторические материалы',['История советских магазинов'],[max,nick,kolya]],
    ['Канал 3 · Travel','Зарубежные видеоролики',['Испания: удивительные места'],[max,nick,editor]]
  ]) {
    const w=await db.workspace.upsert({where:{name},create:{name,description},update:{}});
    for(const u of team) await db.workspaceMember.upsert({where:{workspaceId_userId:{workspaceId:w.id,userId:u.id}},create:{workspaceId:w.id,userId:u.id},update:{}});
    for(const pname of projects){
      const p=await db.project.upsert({where:{workspaceId_name:{workspaceId:w.id,name:pname}},create:{workspaceId:w.id,name:pname,description:'Демонстрационный проект'},update:{}});
      const rows=[['Поиск темы',nick,'DONE'],['Подготовка сценария',nick,'DONE'],['Сбор и проверка материалов',team[2],'IN_PROGRESS'],['Монтаж и субтитры',max,'TODO'],['Экспорт и передача ролика',max,'TODO'],['Превью и публикация',nick,'TODO']];
      for(const [title,assignee,status] of rows) if(!await db.task.findFirst({where:{projectId:p.id,title}})) await db.task.create({data:{projectId:p.id,creatorId:nick.id,assigneeId:assignee.id,title,status,priority:title.includes('Монтаж')?'HIGH':'MEDIUM',completedAt:status==='DONE'?new Date():null,dueAt:new Date(Date.now()+3*86400000)}});
    }
  }
  console.log('Демо-данные готовы. Аккаунты:',users.map(u=>`${u.email} (${u.role})`).join(', '));
  console.log('Пароль новых демо-аккаунтов — DEMO_PASSWORD из .env. Существующие аккаунты не изменены.');
} catch(e){console.error(e.message);process.exitCode=1;} finally {await db.$disconnect();}
