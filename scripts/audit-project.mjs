import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const IGNORE_DIRS = new Set(['.git', 'node_modules', 'build', '.gradle', 'assets-raw']);
const TEXT_EXT = new Set(['.js', '.mjs', '.gs', '.html', '.css', '.json', '.xml', '.java', '.gradle', '.yml', '.md']);

const FORBIDDEN = [
  { name: 'Legacy project token', re: /dhalua/i },
  { name: 'Firebase API key', re: /AIzaSy[0-9A-Za-z_-]{33}/ },
  { name: 'OneSignal legacy ref', re: /onesignal/i },
  { name: 'Legacy personal image asset', re: /admin_signature_mohin|official_seal_dhalua/i },
  { name: 'Hardcoded Google Sheet URL', re: /docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9_-]{25,}/ },
  { name: 'Google OAuth refresh token leak', re: /1\/\/0[a-zA-Z0-9_-]{30,}/ },
  { name: 'Google OAuth access token leak', re: /ya29\.[a-zA-Z0-9._-]{30,}/ }
];

const errors = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); continue; }
    const rel = path.relative(ROOT, full).replace(/\\/g, '/');
    if (rel === 'scripts/audit-project.mjs') continue;
    if (entry.name === 'google-services.json' || entry.name === '.clasprc.json' || entry.name.endsWith('.jks')) {
      errors.push(`[LEAK] Forbidden secret file present: ${rel}`);
      continue;
    }
    if (!TEXT_EXT.has(path.extname(entry.name))) continue;
    const text = fs.readFileSync(full, 'utf8');
    for (const rule of FORBIDDEN) {
      if (rule.re.test(text)) errors.push(`[LEAK] ${rule.name} found in ${rel}`);
    }
  }
}

walk(ROOT);
if (errors.length) {
  console.error('Security Audit FAILED:');
  errors.forEach(e => console.error(' -', e));
  process.exit(1);
}
console.log('Security Audit PASSED: 0 leaks detected.');
