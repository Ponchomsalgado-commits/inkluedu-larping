import { execSync } from 'node:child_process';

/** Aplica las migraciones sobre PostgreSQL real antes de las pruebas e2e. */
export default async function globalSetup() {
  const url = process.env.DATABASE_URL ?? 'postgresql://inklu:inklu@localhost:55432/inkluedu_test';
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url } });
}
