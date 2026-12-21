// Mesmo formato do backup cifrado da web: AES-GCM + PBKDF2.
const ITERATIONS = 600_000;
const MIN_ITERATIONS = 310_000;
const te = new TextEncoder();
const td = new TextDecoder();

function b64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromB64(text: string): Uint8Array<ArrayBuffer> {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytes(length: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(length);
}

async function keyFrom(password: string, salt: Uint8Array<ArrayBuffer>, iterations = ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', te.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function isEncryptedBackup(text: string): boolean {
  try {
    const v = JSON.parse(text) as { encrypted?: boolean; ciphertext?: string; salt?: string; iv?: string };
    return Boolean(v && v.encrypted === true && v.ciphertext && v.salt && v.iv);
  } catch {
    return false;
  }
}

export async function encryptBackup(plain: string, password: string): Promise<string> {
  if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres');
  const salt = crypto.getRandomValues(bytes(16));
  const iv = crypto.getRandomValues(bytes(12));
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
    ciphertext: b64(new Uint8Array(cipher)),
  });
}

export async function decryptBackup(text: string, password: string): Promise<string> {
  const v = JSON.parse(text) as { encrypted?: boolean; salt: string; iv: string; ciphertext: string; iterations?: number };
  if (!v?.encrypted) return text;
  if (!password) throw new Error('Informe a senha do backup');
  const iterations = Number.isSafeInteger(v.iterations) && (v.iterations as number) >= MIN_ITERATIONS ? (v.iterations as number) : ITERATIONS;
  const key = await keyFrom(password, fromB64(v.salt), iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(v.iv) }, key, fromB64(v.ciphertext));
    return td.decode(plain);
  } catch {
    throw new Error('Senha incorreta ou arquivo alterado');
  }
}
