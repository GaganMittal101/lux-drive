import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
for (const dir of ['backend','frontend/js']) {
  for (const file of readdirSync(dir, { recursive:true }).filter(path=>path.endsWith('.js'))) {
    execFileSync(process.execPath,['--check',dir+'/'+file],{stdio:'inherit'});
  }
}
console.log('JavaScript syntax checks passed.');
