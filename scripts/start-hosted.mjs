import { spawn } from 'node:child_process';
import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const publicPort = process.env.PORT || '8080';
const apiPort = '3011';
const db = process.env.SCHEDULO_DB_PATH || '/app/data/schedulo.sqlite';
const { AUTH_SESSION_SECRET, DEMO_PASSWORD, AUTH_USERS_JSON } = process.env;
if (!AUTH_SESSION_SECRET || AUTH_SESSION_SECRET.length < 32) {
  throw new Error('Configure a random AUTH_SESSION_SECRET (at least 32 characters).');
}
let users = AUTH_USERS_JSON;
if (!users) {
  if (!DEMO_PASSWORD || DEMO_PASSWORD.length < 16) throw new Error('Set a private DEMO_PASSWORD (at least 16 characters) or AUTH_USERS_JSON.');
  users = JSON.stringify([
    { email: 'admin@example.com', role: 'ADMIN' },
    { email: 'client@example.com', role: 'CLIENT' },
    { email: 'professional@example.com', role: 'BARBER', peluqueroId: 'ana' }
  ].map(account => {
    const salt = randomBytes(16);
    return { ...account, passwordHash: 'scrypt$' + salt.toString('base64url') + '$' + scryptSync(DEMO_PASSWORD, salt, 64).toString('base64url') };
  }));
}
const firstStart = !existsSync(db);
mkdirSync(dirname(resolve(db)), { recursive: true });
const apiEnv = { ...process.env, NODE_ENV: 'production', PORT: apiPort, HOST: '127.0.0.1', SCHEDULO_DB_PATH: db, AUTH_USERS_JSON: users };
delete apiEnv.DEMO_PASSWORD;
const webEnv = { ...process.env, NODE_ENV: 'production', API_URL_INTERNAL: 'http://127.0.0.1:' + apiPort + '/api/v1' };
delete webEnv.DEMO_PASSWORD; delete webEnv.AUTH_USERS_JSON; delete webEnv.AUTH_SESSION_SECRET;
const children = [];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true; process.exitCode = code;
  for (const child of children) child.kill('SIGTERM');
  setTimeout(() => process.exit(code), 750).unref();
}
function service(command, args, cwd, env) {
  const child = spawn(command,args,{cwd,env,stdio:'inherit'});
  children.push(child);
  child.on('error', () => stop(1));
  child.on('exit', code => stop(code || 1));
  return child;
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
service(process.execPath, ['dist/main.js'], 'apps/api', apiEnv);
try {
  let healthy = false;
  for (let i=0; i<60; i++) {
    try { if ((await fetch('http://127.0.0.1:' + apiPort + '/api/v1/health')).ok) { healthy=true; break; } } catch {}
    await new Promise(r=>setTimeout(r,500));
  }
  if (!healthy) throw new Error('API did not start.');
  if (firstStart && process.env.SCHEDULO_SEED_DEMO === 'true') {
    await new Promise((resolve,reject) => {
      const seed=spawn(process.execPath,['scripts/seed-schedulo.mjs'],{cwd:'apps/api',env:apiEnv,stdio:'inherit'});
      seed.on('error',reject);
      seed.on('exit',code=>code===0?resolve():reject(new Error('Seed failed.')));
    });
  }
  if (!stopping) service(process.execPath, ['../../node_modules/next/dist/bin/next','start','--hostname','0.0.0.0','--port',publicPort], 'apps/web', webEnv);
} catch (error) { console.error(error.message);stop(1); }
