import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { prisma } from '../config/db.js';
import { assert } from '../utils/errors.js';
export async function requireAuth(req,res,next) {
  const match = /^Bearer ([^\s]+)$/.exec(req.get('Authorization') || '');
  assert(match,401,'Необходим токен доступа');
  let claims;
  try { claims = jwt.verify(match[1], config.jwtSecret, {algorithms:['HS256'],issuer:'taskflow',audience:'taskflow-api'}); }
  catch { assert(false,401,'Недействительный или просроченный токен'); }
  const id = Number(claims.sub);
  assert(Number.isSafeInteger(id) && id > 0 && id <= 2147483647,401,'Недействительный токен');
  const user = await prisma.user.findUnique({where:{id},select:{id:true,name:true,email:true,role:true}});
  assert(user,401,'Пользователь не найден');
  req.user = user;
  next();
}
export const requireRole = (...roles) => (req,res,next) => {
  assert(req.user,401,'Необходима авторизация');
  assert(roles.includes(req.user.role),403,'Недостаточно прав');
  next();
};
