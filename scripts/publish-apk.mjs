import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const RELEASE_INFO_PATH = path.join(ROOT_DIR, 'src', 'config', 'releaseInfo.json');
const GRADLE_PATH = path.join(ROOT_DIR, 'android', 'app', 'build.gradle');
const APK_CANDIDATES = [
  path.join(ROOT_DIR, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
  path.join(ROOT_DIR, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
];

const dbPath = path.resolve(ROOT_DIR, process.env.DB_PATH || './data/planerjo.db');
const RELEASES_DIR = path.join(path.dirname(dbPath), 'releases');
const TARGET_APK_PATH = path.join(RELEASES_DIR, 'planerjo-latest.apk');
const TARGET_META_PATH = path.join(RELEASES_DIR, 'android-latest.json');

function readAndroidVersionFromGradle() {
  if (!fs.existsSync(GRADLE_PATH)) {
    throw new Error(`Android build.gradle not found at ${GRADLE_PATH}`);
  }
  const gradleText = fs.readFileSync(GRADLE_PATH, 'utf8');
  const codeMatch = gradleText.match(/\bversionCode\s+(\d+)/);
  const nameMatch = gradleText.match(/\bversionName\s+["']([^"']+)["']/);
  if (!codeMatch || !nameMatch) {
    throw new Error('Could not parse versionCode and versionName from android/app/build.gradle');
  }
  return {
    versionCode: Number(codeMatch[1]),
    versionName: String(nameMatch[1]).trim(),
  };
}

function findBuiltApk() {
  for (const candidate of APK_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      const stat = fs.statSync(candidate);
      if (stat.size > 0) {
        return { apkPath: candidate, fileSize: stat.size };
      }
    }
  }
  throw new Error(
    `No built APK found. Checked:\n${APK_CANDIDATES.map((p) => ` - ${p}`).join('\n')}`
  );
}

function readDefaultReleaseNotes(versionName) {
  try {
    if (!fs.existsSync(RELEASE_INFO_PATH)) return '';
    const info = JSON.parse(fs.readFileSync(RELEASE_INFO_PATH, 'utf8'));
    if (info?.summary) {
      return `نسخه ${versionName}: ${info.summary}`;
    }
  } catch {
    // ignore malformed json
  }
  return '';
}

function main() {
  const { versionCode, versionName } = readAndroidVersionFromGradle();
  const { apkPath, fileSize } = findBuiltApk();
  const rawArgs = process.argv.slice(2);
  const publishToGitHub = rawArgs.includes('--github');
  const releaseNotesArg = rawArgs.filter((a) => a !== '--github').join(' ').trim();
  const releaseNotes =
    releaseNotesArg ||
    readDefaultReleaseNotes(versionName) ||
    `نسخه ${versionName} اپلیکیشن پلنرجو منتشر شد و آماده دانلود و نصب مستقیم است.`;

  const apkBuffer = fs.readFileSync(apkPath);
  if (apkBuffer.length < 4 || apkBuffer[0] !== 0x50 || apkBuffer[1] !== 0x4b) {
    throw new Error(`Invalid APK archive signature in ${apkPath}`);
  }

  const sha256 = crypto.createHash('sha256').update(apkBuffer).digest('hex');
  const cleanVersion = versionName.replace(/[^a-zA-Z0-9._-]/g, '_') || String(versionCode);

  fs.mkdirSync(RELEASES_DIR, { recursive: true });

  const tmpApk = `${TARGET_APK_PATH}.tmp`;
  fs.writeFileSync(tmpApk, apkBuffer);
  fs.renameSync(tmpApk, TARGET_APK_PATH);

  const meta = {
    versionCode,
    versionName,
    releaseNotes,
    fileName: `planerjo-v${cleanVersion}.apk`,
    fileSize,
    sha256,
    updatedAt: new Date().toISOString(),
  };

  const tmpMeta = `${TARGET_META_PATH}.tmp`;
  fs.writeFileSync(tmpMeta, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpMeta, TARGET_META_PATH);

  const tagName = `v${cleanVersion}`;
  const versionedApkPath = path.join(RELEASES_DIR, meta.fileName);
  fs.copyFileSync(TARGET_APK_PATH, versionedApkPath);
  const ghBody = `versionCode: ${versionCode}\n${releaseNotes}`;
  const ghNotesPath = path.join(RELEASES_DIR, `release-notes-${tagName}.txt`);
  fs.writeFileSync(ghNotesPath, ghBody, 'utf8');

  let githubPublished = false;
  if (publishToGitHub) {
    execFileSync(
      'gh',
      [
        'release',
        'create',
        tagName,
        versionedApkPath,
        '--title',
        `PlanerJo ${tagName}`,
        '--notes-file',
        ghNotesPath,
      ],
      { stdio: 'inherit', cwd: ROOT_DIR }
    );
    githubPublished = true;
  }

  console.log(
    JSON.stringify(
      {
        published: true,
        githubPublished,
        tagName,
        sourceApk: path.relative(ROOT_DIR, apkPath),
        targetApk: path.relative(ROOT_DIR, TARGET_APK_PATH),
        versionedApk: path.relative(ROOT_DIR, versionedApkPath),
        metaPath: path.relative(ROOT_DIR, TARGET_META_PATH),
        ghCommand: `gh release create ${tagName} "${path.relative(ROOT_DIR, versionedApkPath)}" --title "PlanerJo ${tagName}" --notes-file "${path.relative(ROOT_DIR, ghNotesPath)}"`,
        ...meta,
      },
      null,
      2
    )
  );
}

main();
