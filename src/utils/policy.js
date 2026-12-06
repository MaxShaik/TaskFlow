import { assert } from './errors.js';
export const isAdmin = user => user.role === 'admin';
export const canAccessWorkspace = (user, isMember) => isAdmin(user) || isMember;
export const userTaskFields = ['status', 'resultUrl', 'notes'];
export function validateTaskChange(user, task, changes) {
  if (isAdmin(user)) return;
  assert(task.assigneeId === user.id, 403, 'Можно изменять только назначенную вам задачу');
  assert(Object.keys(changes).every(key => userTaskFields.includes(key)), 403, 'Недостаточно прав для изменения этих полей');
  assert(['TODO', 'IN_PROGRESS'].includes(task.status), 403, 'Задача находится на проверке или уже принята');
  if (changes.status && changes.status !== task.status) {
    const transitions = { TODO: ['IN_PROGRESS'], IN_PROGRESS: ['TODO', 'REVIEW'] };
    assert(transitions[task.status].includes(changes.status), 403, 'Недопустимый переход статуса для исполнителя');
  }
}
export function completionDate(task, status, now = new Date()) {
  if (!status || status === task.status) return task.completedAt;
  return status === 'DONE' ? now : null;
}
