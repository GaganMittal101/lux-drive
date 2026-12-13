import { verifyMailConnection } from './mail.js';
try {
  console.log(await verifyMailConnection());
} catch (error) {
  console.error('Mail verification failed:', error.code || error.message);
  process.exitCode = 1;
}
