import { prisma } from '../config/db.js';
import { assert } from '../utils/errors.js';
import { getWorkspace } from './workspace.service.js';
export async function getProject(id,user,db=prisma) {
  const project=await db.project.findUnique({where:{id},include:{workspace:true}});
  assert(project,404,'Проект не найден');
  await getWorkspace(project.workspaceId,user,db);
  return project;
}
export async function listProjects(workspaceId,user) {
  await getWorkspace(workspaceId,user);
  const projects=await prisma.project.findMany({where:{workspaceId},include:{tasks:{select:{status:true}}},orderBy:{createdAt:'desc'}});
  return projects.map(({tasks,...p})=>({...p,totalTasks:tasks.length,doneTasks:tasks.filter(t=>t.status==='DONE').length}));
}
export async function createProject(workspaceId,data,user) {
  await getWorkspace(workspaceId,user);
  return prisma.project.create({data:{...data,workspaceId}});
}
