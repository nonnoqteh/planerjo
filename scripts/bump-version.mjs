import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const RELEASE_INFO_PATH = path.join(ROOT_DIR, 'src', 'config', 'releaseInfo.json');
const GRADLE_PATH = path.join(ROOT_DIR, 'android', 'app', 'build.gradle');
const PKG_PATH = path.join(ROOT_DIR, 'package.json');
const CHANGELOG_PATH = path.join(ROOT_DIR, 'CHANGELOG.md');

function toSemverString(versionName) {
  const parts = String(versionName)
    .trim()
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

function nextMinorVersionName(currentName) {
  const parts = String(currentName || '1.0')
    .trim()
    .split('.');
  const major = Number.parseInt(parts[0] || '1', 10) || 1;
  const minor = Number.parseInt(parts[1] || '0', 10) || 0;
  return `${major}.${minor + 1}`;
}

function getPersianDateLabel(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error(
      'Usage: npm run version:bump -- [versionName] "<summary>" ["<detail 1>"] ["<detail 2>"]'
    );
    console.error('Example: npm run version:bump -- 1.3 "بهبود تایمر پومودورو" "رفع باگ نوتیفیکیشن"' );
    process.exit(1);
  }

  const info = JSON.parse(fs.readFileSync(RELEASE_INFO_PATH, 'utf8'));
  const looksLikeVersion = /^\d+(?:\.\d+){0,2}$/.test(args[0]);
  const versionName = looksLikeVersion ? args[0] : nextMinorVersionName(info.versionName);
  const textArgs = looksLikeVersion ? args.slice(1) : args;

  const summary = (textArgs[0] || '').trim();
  if (!summary) {
    console.error('Error: Please provide a description/summary of the changes.');
    process.exit(1);
  }
  const details = textArgs
    .slice(1)
    .map((s) => s.trim())
    .filter(Boolean);
  const changes = details.length > 0 ? details : [summary];

  const versionCode = Number(info.versionCode || 1) + 1;
  const isoDate = new Date().toISOString().slice(0, 10);
  const faDate = getPersianDateLabel(new Date());

  const newEntry = {
    versionCode,
    versionName,
    date: faDate,
    summary,
    changes,
  };

  const updatedInfo = {
    versionCode,
    versionName,
    releasedAt: isoDate,
    summary,
    history: [newEntry, ...(Array.isArray(info.history) ? info.history : [])],
  };

  fs.writeFileSync(RELEASE_INFO_PATH, `${JSON.stringify(updatedInfo, null, 2)}\n`, 'utf8');

  if (fs.existsSync(GRADLE_PATH)) {
    let gradle = fs.readFileSync(GRADLE_PATH, 'utf8');
    gradle = gradle.replace(/(\bversionCode\s+)\d+/, `$1${versionCode}`);
    gradle = gradle.replace(/(\bversionName\s+["'])[^"']+(["'])/, `$1${versionName}$2`);
    fs.writeFileSync(GRADLE_PATH, gradle, 'utf8');
  }

  if (fs.existsSync(PKG_PATH)) {
    const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
    pkg.version = toSemverString(versionName);
    fs.writeFileSync(PKG_PATH, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  }

  if (fs.existsSync(CHANGELOG_PATH)) {
    const existing = fs.readFileSync(CHANGELOG_PATH, 'utf8');
    const bulletLines = changes.map((item) => `- ${item}`).join('\n');
    const section = `## نسخه ${versionName} (کد نسخه: ${versionCode}) — ${faDate}\n**خلاصه:** ${summary}\n${bulletLines}\n\n`;
    const firstHeadingIdx = existing.indexOf('\n## ');
    if (firstHeadingIdx !== -1) {
      const updatedChangelog =
        existing.slice(0, firstHeadingIdx + 1) + section + existing.slice(firstHeadingIdx + 1);
      fs.writeFileSync(CHANGELOG_PATH, updatedChangelog, 'utf8');
    } else {
      fs.writeFileSync(CHANGELOG_PATH, `${existing.trimEnd()}\n\n${section}`, 'utf8');
    }
  }

  console.log(
    JSON.stringify(
      {
        bumped: true,
        versionCode,
        versionName,
        semver: toSemverString(versionName),
        summary,
        changes,
      },
      null,
      2
    )
  );
}

main();
