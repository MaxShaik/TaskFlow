import 'dotenv/config';
const { DATABASE_URL, JWT_SECRET, PORT = '3000', HOST = '127.0.0.1' } = process.env;
if (!DATABASE_URL || !JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.startsWith('CHANGE_ME')) {
  throw new Error('Настройте DATABASE_URL и JWT_SECRET (случайная строка от 32 символов) в .env');
}
if (!Number.isInteger(Number(PORT)) || Number(PORT) < 1 || Number(PORT) > 65535) throw new Error('Некорректный PORT');
export const config = { databaseUrl: DATABASE_URL, jwtSecret: JWT_SECRET, port: Number(PORT), host: HOST };
