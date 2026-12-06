import { HttpError } from '../utils/errors.js';
export function notFound(req,res,next) { next(new HttpError(404,'Маршрут не найден')); }
export function errorHandler(err,req,res,next) {
  if (res.headersSent) return next(err);
  let status=500, message='Внутренняя ошибка сервера', details;
  if (err instanceof HttpError) { status=err.status; message=err.message; details=err.details; }
  else if (err.type === 'entity.parse.failed') { status=400; message='Некорректный JSON'; }
  else if (err.type === 'entity.too.large') { status=413; message='Слишком большой запрос'; }
  else if (['P2002','P2003','P2014','P2034'].includes(err.code)) { status=409; message='Конфликт данных. Проверьте значения или повторите запрос'; }
  else if (err.code === 'P2025') { status=404; message='Запись не найдена'; }
  if (status === 500) console.error(err);
  res.status(status).json({error:{message,...(details?{details}:{})}});
}
