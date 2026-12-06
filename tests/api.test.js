import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { app } from '../src/app.js';
import { prisma } from '../src/config/db.js';

test('REST API: integration with PostgreSQL',async()=>{
  const suffix=randomUUID();const password='Test-'+suffix;const emails=['admin','member','outsider'].map(x=>`${x}-${suffix}@example.com`);
  const server=app.listen(0,'127.0.0.1');await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
  const base=`http://127.0.0.1:${server.address().port}/api`;let workspaceId,projectId;
  async function call(method,path,expected,body,token){const res=await fetch(base+path,{method,headers:{...(token?{Authorization:`Bearer ${token}`} :{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});const data=await res.json();assert.equal(res.status,expected,`${method} ${path}: ${JSON.stringify(data)}`);assert.ok(!JSON.stringify(data).includes('passwordHash'));return data;}
  try{
    await call('GET','/tasks',401);
    await call('GET','/tasks',401,undefined,'invalid-token');
    await call('POST','/auth/register',400,{email:emails[0],name:'Test Admin',password,role:'admin'});
    const users=[];for(let i=0;i<3;i++)users.push(await call('POST','/auth/register',201,{email:emails[i],name:`Test User ${i}`,password}));
    assert.equal(users[0].role,'user');
    await call('POST','/auth/register',409,{email:emails[0],name:'Duplicate',password});
    await call('POST','/auth/login',401,{email:emails[0],password:'wrong'});
    await prisma.user.update({where:{id:users[0].id},data:{role:'admin'}});
    const tokens=[];for(const email of emails)tokens.push((await call('POST','/auth/login',200,{email,password})).accessToken);
    const [a,u,o]=tokens;
    assert.equal((await call('GET','/auth/me',200,undefined,a)).role,'admin');
    await call('GET','/users',403,undefined,u);
    await call('GET','/users',200,undefined,a);
    await call('POST','/workspaces',403,{name:'Forbidden'},u);
    const workspace=await call('POST','/workspaces',201,{name:`Test ${suffix}`},a);workspaceId=workspace.id;
    await call('GET',`/workspaces/${workspaceId}`,403,undefined,o);
    await call('POST',`/workspaces/${workspaceId}/members`,201,{userId:users[1].id},a);
    await call('POST',`/workspaces/${workspaceId}/members`,409,{userId:users[1].id},a);
    assert.equal((await call('GET',`/workspaces/${workspaceId}/members`,200,undefined,u)).length,1);
    assert.ok((await call('GET','/workspaces',200,undefined,u)).some(x=>x.id===workspaceId));
    const project=await call('POST',`/workspaces/${workspaceId}/projects`,201,{name:'Test video'},a);projectId=project.id;
    await call('GET',`/workspaces/${workspaceId}/projects`,200,undefined,u);
    await call('GET',`/projects/${projectId}`,200,undefined,u);
    const payload={projectId,title:'Test task',assigneeId:users[1].id};
    await call('POST','/tasks',403,payload,u);
    await call('POST','/tasks',400,{...payload,creatorId:users[2].id},a);
    await call('POST','/tasks',400,{...payload,assigneeId:users[2].id},a);
    await call('POST','/tasks',400,{...payload,sourceLinks:'javascript:alert(1)'},a);
    const task=await call('POST','/tasks',201,payload,a);assert.equal(task.creatorId,users[0].id);assert.equal(task.assignee.id,users[1].id);assert.equal(task.project.workspace.id,workspaceId);
    const path=`/tasks/${task.id}`;
    assert.equal((await call('GET',`/tasks?projectId=${projectId}&mine=true`,200,undefined,u)).length,1);
    assert.equal((await call('GET',`/tasks?projectId=${projectId}`,200,undefined,o)).length,0);
    await call('GET',path,403,undefined,o);await call('GET',path,200,undefined,u);
    await call('GET','/tasks/not-an-id',400,undefined,a);
    await call('PATCH',path,403,{assigneeId:users[2].id},u);await call('PATCH',path,403,{status:'DONE'},u);
    await call('PATCH',path,200,{status:'IN_PROGRESS'},u);
    await call('PATCH',path,400,{resultUrl:'javascript:alert(1)'},u);
    await call('PATCH',path,200,{status:'REVIEW',resultUrl:'https://example.com/video',notes:'00:10'},u);
    await call('PATCH',path,403,{notes:'changed after review'},u);
    const done=await call('PATCH',path,200,{status:'DONE'},a);assert.ok(done.completedAt);
    const reopened=await call('PATCH',path,200,{status:'IN_PROGRESS'},a);assert.equal(reopened.completedAt,null);
    await call('DELETE',`/workspaces/${workspaceId}/members/${users[1].id}`,409,undefined,a);
    await call('DELETE',path,403,undefined,u);
    await call('DELETE',path,200,undefined,a);
    await call('GET',path,404,undefined,a);
    await call('DELETE',`/workspaces/${workspaceId}/members/${users[1].id}`,200,undefined,a);
    await call('GET',`/projects/${projectId}`,403,undefined,u);
  }finally{
    try{if(projectId){await prisma.task.deleteMany({where:{projectId}});await prisma.project.deleteMany({where:{id:projectId}});}if(workspaceId)await prisma.workspace.deleteMany({where:{id:workspaceId}});await prisma.user.deleteMany({where:{email:{in:emails}}});}
    finally{await new Promise(resolve=>server.close(resolve));await prisma.$disconnect();}
  }
});
