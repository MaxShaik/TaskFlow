import { z } from 'zod';
import { HttpError } from './errors.js';
const name = z.string().trim().min(2).max(120);
const description = z.string().trim().max(5000);
const id = z.number().int().positive().max(2147483647);
const status = z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']);
const priority = z.enum(['LOW', 'MEDIUM', 'HIGH']);
const email = z.string().trim().email().max(254).transform(v => v.toLowerCase());
const password = z.string().min(8).max(128);
const url = z.string().trim().max(2000).refine(v => {
  if (!v) return true;
  try { return ['https:', 'http:'].includes(new URL(v).protocol); } catch { return false; }
}, 'Допустима только ссылка http/https');
const sourceLinks = z.string().trim().max(10000).refine(v => !v || v.split(/\r?\n/).filter(s => s.trim()).every(s => url.safeParse(s).success), 'Каждая строка должна быть ссылкой http/https');
const date = z.string().datetime({offset:true}).transform(v=>new Date(v)).nullable();
export const schemas = {
  register: z.object({name,email,password}).strict(),
  login: z.object({email,password:z.string().min(1).max(128)}).strict(),
  workspace: z.object({name,description:description.optional()}).strict(),
  member: z.object({userId:id}).strict(),
  project: z.object({name,description:description.optional()}).strict(),
  taskCreate: z.object({projectId:id,title:name,description:description.optional(),assigneeId:id.nullable().optional(),priority:priority.optional(),dueAt:date.optional(),sourceLinks:sourceLinks.optional()}).strict(),
  taskPatch: z.object({title:name.optional(),description:description.optional(),assigneeId:id.nullable().optional(),priority:priority.optional(),dueAt:date.optional(),sourceLinks:sourceLinks.optional(),resultUrl:url.optional(),notes:description.optional(),status:status.optional()}).strict().refine(v=>Object.keys(v).length>0,'Укажите хотя бы одно поле'),
  taskQuery: z.object({projectId:z.string().optional(),workspaceId:z.string().optional(),status:status.optional(),mine:z.enum(['true','false']).optional(),q:z.string().trim().max(120).optional()}).strict()
};
export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400,'Некорректные данные',result.error.issues.map(i=>({field:i.path.join('.'),message:i.message})));
  return result.data;
}
export function parseId(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw new HttpError(400,'ID должен быть положительным целым числом');
  return parse(id,Number(value));
}
