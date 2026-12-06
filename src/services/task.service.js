import { prisma } from '../config/db.js';
import { assert } from '../utils/errors.js';
import { publicUser } from './auth.service.js';
import { getProject } from './project.service.js';
import { workspaceScope } from './workspace.service.js';
import { validateTaskChange, completionDate } from '../utils/policy.js';
import { parseId } from '../utils/validation.js';
const include = {assignee:{select:publicUser},creator:{select:publicUser},project:{include:{workspace:true}}};
async function checkAssignee(db,workspaceId,assigneeId) {
  if (assigneeId == null) return;
  const member=await db.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId,userId:assigneeId}}});
  assert(member,400,'Исполнитель должен быть участником рабочего пространства');
}
export async function listTasks(query,user) {
  const projectId=query.projectId===undefined?undefined:parseId(query.projectId);
  const workspaceId=query.workspaceId===undefined?undefined:parseId(query.workspaceId);
  return prisma.task.findMany({where:{projectId,status:query.status,assigneeId:query.mine==='true'?user.id:undefined,
    project:{workspaceId,workspace:workspaceScope(user)},
    ...(query.q?{OR:[{title:{contains:query.q,mode:'insensitive'}},{description:{contains:query.q,mode:'insensitive'}}]}:{})},include,orderBy:{createdAt:'desc'}});
}
export async function getTask(id,user,db=prisma) {
  const task=await db.task.findUnique({where:{id},include});
  assert(task,404,'Задача не найдена');
  await getProject(task.projectId,user,db);
  return task;
}
export async function createTask(data,user) {
  return prisma.$transaction(async db=>{
    const project=await getProject(data.projectId,user,db);
    await checkAssignee(db,project.workspaceId,data.assigneeId);
    return db.task.create({data:{...data,creatorId:user.id},include});
  },{isolationLevel:'Serializable'});
}
export async function updateTask(id,data,user) {
  return prisma.$transaction(async db=>{
    const task=await getTask(id,user,db);
    validateTaskChange(user,task,data);
    if ('assigneeId' in data) await checkAssignee(db,task.project.workspaceId,data.assigneeId);
    return db.task.update({where:{id},data:{...data,completedAt:completionDate(task,data.status)},include});
  },{isolationLevel:'Serializable'});
}
export async function deleteTask(id,user) {
  await getTask(id,user);
  await prisma.task.delete({where:{id}});
  return {deleted:true};
}
