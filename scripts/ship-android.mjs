import { execFileSync, execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function run(cmd, cwd = ROOT_DIR) {
  console.log(`\n==> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd });
}

function main() {
  const args = process.argv.slice(2);
  const bumpSummary = args.join(' ').trim();

  if (bumpSummary) {
    console.log('\n==> Bumping version...');
    execFileSync('node', ['scripts/bump-version.mjs', bumpSummary], {
      stdio: 'inherit',
      cwd: ROOT_DIR,
    });
  }

  run('npm run build:android');

  const gradlew = process.platform === 'win32' ? '.\\android\\gradlew.bat' : './android/gradlew';
  run(`${gradlew} -p android assembleRelease`);

  execFileSync('node', ['scripts/publish-apk.mjs', '--github'], {
    stdio: 'inherit',
    cwd: ROOT_DIR,
  });

  console.log('\n==> Android APK built and published to GitHub Releases!');
}

main();
