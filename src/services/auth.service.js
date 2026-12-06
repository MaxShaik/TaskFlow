import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db.js';
import { config } from '../config/env.js';
import { assert } from '../utils/errors.js';
export const publicUser = {id:true,email:true,name:true,role:true};
export async function register(data) {
  const passwordHash = await argon2.hash(data.password,{type:argon2.argon2id});
  return prisma.user.create({data:{email:data.email,name:data.name,passwordHash,role:'user'},select:publicUser});
}
export async function login({email,password}) {
  const user=await prisma.user.findUnique({where:{email}});
  assert(user && await argon2.verify(user.passwordHash,password),401,'Неверный email или пароль');
  const accessToken=jwt.sign({},config.jwtSecret,{subject:String(user.id),issuer:'taskflow',audience:'taskflow-api',algorithm:'HS256',expiresIn:'8h'});
  return {accessToken,user:{id:user.id,email:user.email,name:user.name,role:user.role}};
}
