// Encrypts the password-protected content, so it can sit on the public site.
// The plain files stay in _protected/ (not in git); only the encrypted copies are published.
//
// Run after changing anything in _protected/:
//   node scripts/protect.mjs        (asks for the password in a small window on a Mac)
//
// AES-GCM with a key from PBKDF2-SHA256; the browser decrypts with the same password.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const files = {
  '_protected/applications.html': 'public/protected/applications.json',
  '_protected/compo-train.html': 'public/protected/compo-train.json',
  '_protected/birythm.html': 'public/protected/birythm.json',
};
const ITERATIONS = 250000;

// Without MTL_PASSWORD, ask for it (typing stays hidden).
function ask(q) {
  process.stdout.write(q);
  const input = process.stdin;
  return new Promise((resolve) => {
    let answer = '';
    const done = () => {
      if (input.isTTY) input.setRawMode(false);
      input.pause(); input.removeListener('data', onData);
      process.stdout.write('\n'); resolve(answer);
    };
    const onData = (buf) => {
      for (const ch of buf.toString('utf8')) {
        if (ch === '\r' || ch === '\n') return done();
        if (ch === '\u0003') { process.stdout.write('\n'); process.exit(130); } // Ctrl-C
        if (ch === '\u007f' || ch === '\b') answer = answer.slice(0, -1);       // backspace
        else if (ch >= ' ') answer += ch;
      }
    };
    if (input.isTTY) input.setRawMode(true);
    input.setEncoding('utf8'); input.resume(); input.on('data', onData);
  });
}
// On a Mac, a small password window; elsewhere (or with --terminal), the terminal prompt.
async function askMac() {
  const { execFileSync } = await import('node:child_process');
  // Comes to the front, and asks again when the field was left empty.
  const script = `activate
set hintText to ""
repeat
  set pw to text returned of (display dialog hintText & "MuTechLab site password, to encrypt the protected pages:" default answer "" with hidden answer with title "MuTechLab" buttons {"Cancel", "Encrypt"} default button "Encrypt")
  if pw is not "" then return pw
  set hintText to "The field was empty. "
end repeat`;
  try {
    return execFileSync('osascript', ['-e', script], { encoding: 'utf8' }).replace(/\n$/, '');
  } catch { return ''; } // Cancel
}
const password = process.env.MTL_PASSWORD
  || (process.platform === 'darwin' && !process.argv.includes('--terminal') ? await askMac() : await ask('Site password: '));
if (!password) { console.error('No password given.'); process.exit(1); }

const b64 = (buf) => Buffer.from(buf).toString('base64');
const salt = crypto.getRandomValues(new Uint8Array(16));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
  base, { name: 'AES-GCM', length: 256 }, false, ['encrypt'],
);

mkdirSync('public/protected', { recursive: true });
for (const [from, to] of Object.entries(files)) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(readFileSync(from, 'utf8')));
  writeFileSync(to, JSON.stringify({ v: 1, iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(data) }));
  console.log(`${from} -> ${to}`);
}
