import { parse } from '../utils/validation.js';
export const validateBody = schema => (req,res,next) => { req.body = parse(schema,req.body); next(); };
