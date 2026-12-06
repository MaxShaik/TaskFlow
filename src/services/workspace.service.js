import { prisma } from '../config/db.js';
import { assert } from '../utils/errors.js';
import { isAdmin, canAccessWorkspace } from '../utils/policy.js';
import { publicUser } from './auth.service.js';
export function workspaceScope(user) { return isAdmin(user)?{}:{members:{some:{userId:user.id}}}; }
export async function getWorkspace(id,user,db=prisma) {
  const workspace=await db.workspace.findUnique({where:{id},include:{members:{where:{userId:user.id},select:{userId:true}}}});
  assert(workspace,404,'Рабочее пространство не найдено');
  assert(canAccessWorkspace(user,workspace.members.length>0),403,'Нет доступа к рабочему пространству');
  const {members,...data}=workspace; return data;
}
export async function listWorkspaces(user) {
  return prisma.workspace.findMany({where:workspaceScope(user),include:{_count:{select:{projects:true,members:true}}},orderBy:{name:'asc'}});
}
export const createWorkspace = data => prisma.workspace.create({data});
export async function members(id,user) {
  await getWorkspace(id,user);
  return prisma.workspaceMember.findMany({where:{workspaceId:id},select:{joinedAt:true,user:{select:publicUser}},orderBy:{userId:'asc'}});
}
export async function addMember(id,userId,user) {
  await getWorkspace(id,user);
  assert(await prisma.user.findUnique({where:{id:userId},select:{id:true}}),404,'Пользователь не найден');
  return prisma.workspaceMember.create({data:{workspaceId:id,userId},select:{workspaceId:true,userId:true,joinedAt:true}});
}
export async function removeMember(id,userId,user) {
  return prisma.$transaction(async db=>{
    await getWorkspace(id,user,db);
    const count=await db.task.count({where:{assigneeId:userId,project:{workspaceId:id}}});
    assert(count===0,409,'Сначала переназначьте все задачи участника в этом пространстве');
    await db.workspaceMember.delete({where:{workspaceId_userId:{workspaceId:id,userId}}});
    return {deleted:true};
  },{isolationLevel:'Serializable'});
}
export const listUsers=()=>prisma.user.findMany({select:publicUser,orderBy:{name:'asc'}});
