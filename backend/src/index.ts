import 'dotenv/config'; import { app } from './app.js'; import { pool } from './db/pool.js';
const port=Number(process.env.PORT||4000); const server=app.listen(port,()=>console.log(`API listening on ${port}`));
const close=async()=>{server.close();await pool.end();};process.on('SIGTERM',close);process.on('SIGINT',close);
