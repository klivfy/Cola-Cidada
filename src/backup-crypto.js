// Backup cifrado: AES-GCM com chave derivada da senha (PBKDF2). O arquivo em claro continua válido na restauração.
const ITERATIONS = 600_000;
const MIN_ITERATIONS = 310_000;
const te = new TextEncoder();
const td = new TextDecoder();

function b64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromB64(text) {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function keyFrom(password, salt, iterations = ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', te.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function isEncryptedBackup(text) {
  try {
    const v = JSON.parse(text);
    return Boolean(v && v.encrypted === true && v.ciphertext && v.salt && v.iv);
  } catch {
    return false;
  }
}

export async function encryptBackup(plain, password) {
  if (typeof password !== 'string' || password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(password, salt);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(plain));
  return JSON.stringify({
    schemaVersion: 1,
    encrypted: true,
    kdf: 'PBKDF2',
    hash: 'SHA-256',
    iterations: ITERATIONS,
    salt: b64(salt),
    iv: b64(iv),
    ciphertext: b64(cipher),
  });
}

export async function decryptBackup(text, password) {
  const v = JSON.parse(text);
  if (!v?.encrypted) return text;
  if (typeof password !== 'string' || !password) throw new Error('Informe a senha do backup');
  const iterations = Number.isSafeInteger(v.iterations) && v.iterations >= MIN_ITERATIONS ? v.iterations : ITERATIONS;
  const key = await keyFrom(password, fromB64(v.salt), iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(v.iv) }, key, fromB64(v.ciphertext));
    return td.decode(plain);
  } catch {
    throw new Error('Senha incorreta ou arquivo alterado');
  }
}
