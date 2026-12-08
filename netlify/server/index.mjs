import { createServer } from 'node:http';
import { app } from '../../index.js';

export const config = { path: ['/api/*', '/uploads/*'] };
export default createServer(app);
