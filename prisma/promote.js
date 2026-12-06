import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const db=new PrismaClient();
try {
  const email=process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Укажите email зарегистрированного пользователя');
  const user=await db.user.update({where:{email},data:{role:'admin'},select:{email:true,role:true}});
  console.log(user);
} catch(e) {console.error(e.message);process.exitCode=1;} finally {await db.$disconnect();}
