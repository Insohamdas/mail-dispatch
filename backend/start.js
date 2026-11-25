const { spawn, spawnSync } = require('node:child_process');

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run('npx', ['prisma', 'migrate', 'deploy']);

const seed = spawnSync(process.execPath, ['dist/prisma/seed.js'], { stdio: 'inherit' });
if (seed.status !== 0) {
  console.warn('Sender seed did not finish. The API will still start.');
}

const children = [
  spawn(process.execPath, ['dist/src/worker.js'], { stdio: 'inherit' }),
  spawn(process.execPath, ['dist/src/index.js'], { stdio: 'inherit' }),
];

function shutdown() {
  for (const child of children) child.kill('SIGTERM');
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

for (const child of children) {
  child.on('exit', (code) => process.exit(code ?? 0));
}
