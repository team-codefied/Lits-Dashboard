// One command for the iPhone build: `pnpm --filter @lits/web ios`. Builds against the live API and syncs the Xcode project.
import { execSync } from 'node:child_process';

const env = { ...process.env, PUBLIC_API_URL: process.env.PUBLIC_API_URL || 'https://lits-backend.codefied.online', CAP_CLEARTEXT: '' };
const run = (cmd) => execSync(cmd, { stdio: 'inherit', env });
console.log(`API: ${env.PUBLIC_API_URL}`);
run('pnpm --filter @lits/shared build');
run('pnpm run build:mobile');
run('pnpm exec cap sync ios');
if (process.platform === 'darwin') run('pnpm exec cap open ios');
