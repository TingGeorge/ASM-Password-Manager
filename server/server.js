const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const bcrypt = require('bcrypt');

const PORT = 3000;
const ROOT = path.join(__dirname, '..');
const DB_DIR = path.join(ROOT, 'Database');
const PASSWORDS_FILE = path.join(DB_DIR, 'passwords.json');
const VAULT_FILE = path.join(DB_DIR, 'vault.json');
const ASM_EXE = path.join(ROOT, 'asm', 'password_backend.exe');

let vaultKey = null;
let vaultUnlocked = false;
let asmProcess = null;
let asmQueue = [];
let asmBusy = false;
let asmBuffer = '';

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.ico': 'image/x-icon'
};

function ensureDb() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(PASSWORDS_FILE)) {
    fs.writeFileSync(PASSWORDS_FILE, JSON.stringify([], null, 2));
  }
}

function readPasswords() {
  ensureDb();
  return JSON.parse(fs.readFileSync(PASSWORDS_FILE, 'utf8'));
}

function writePasswords(data) {
  ensureDb();
  fs.writeFileSync(PASSWORDS_FILE, JSON.stringify(data, null, 2));
}

function readVault() {
  if (!fs.existsSync(VAULT_FILE)) return null;
  return JSON.parse(fs.readFileSync(VAULT_FILE, 'utf8'));
}

function writeVault(data) {
  ensureDb();
  fs.writeFileSync(VAULT_FILE, JSON.stringify(data, null, 2));
}

function deriveKey(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
}

function encrypt(text, key) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: encrypted.toString('hex')
  };
}

function decrypt(payload, key) {
  const iv = Buffer.from(payload.iv, 'hex');
  const tag = Buffer.from(payload.tag, 'hex');
  const data = Buffer.from(payload.data, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

function maskEntry(entry) {
  const copy = { ...entry };
  delete copy.password;
  copy.passwordMasked = true;
  return copy;
}

function decryptEntry(entry) {
  if (!vaultUnlocked || !vaultKey) return maskEntry(entry);
  const copy = { ...entry };
  if (entry.password && typeof entry.password === 'object') {
    try {
      copy.password = decrypt(entry.password, vaultKey);
    } catch {
      copy.password = '';
    }
  }
  return copy;
}

function startAsm() {
  if (!fs.existsSync(ASM_EXE)) {
    console.warn('[ASM] Executable not found:', ASM_EXE);
    return;
  }

  asmProcess = spawn(ASM_EXE, [], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe']
  });

  asmProcess.stdout.on('data', (chunk) => {
    asmBuffer += chunk.toString();
    const lines = asmBuffer.split(/\r?\n/);
    asmBuffer = lines.pop();
    for (const line of lines) {
      if (line.trim()) finishAsmCommand(line.trim());
    }
  });

  asmProcess.stderr.on('data', (chunk) => {
    console.error('[ASM stderr]', chunk.toString());
  });

  asmProcess.on('close', () => {
    asmProcess = null;
    asmBusy = false;
    asmQueue = [];
    setTimeout(startAsm, 1000);
  });

  sendAsmCommand('PING').catch(() => {});
}

function finishAsmCommand(line) {
  if (!asmBusy || asmQueue.length === 0) return;
  const { resolve, reject } = asmQueue.shift();
  asmBusy = false;
  if (line.startsWith('OK')) {
    resolve(line);
  } else {
    reject(new Error(line));
  }
  processAsmQueue();
}

function processAsmQueue() {
  if (asmBusy || asmQueue.length === 0 || !asmProcess) return;
  const { command } = asmQueue[0];
  asmBusy = true;
  asmProcess.stdin.write(command + '\n');
}

function sendAsmCommand(command) {
  return new Promise((resolve, reject) => {
    if (!asmProcess) {
      reject(new Error('ASM backend not available'));
      return;
    }
    asmQueue.push({ command, resolve, reject });
    processAsmQueue();
    setTimeout(() => {
      const idx = asmQueue.findIndex((q) => q.command === command);
      if (idx >= 0 && asmQueue[idx].resolve === resolve) {
        asmQueue.splice(idx, 1);
        asmBusy = false;
        reject(new Error('ASM timeout'));
        processAsmQueue();
      }
    }, 5000);
  });
}

async function generatePassword(opts) {
  const length = opts.length || 16;
  const upper = opts.upper ? 1 : 0;
  const lower = opts.lower ? 1 : 0;
  const digits = opts.digits ? 1 : 0;
  const symbols = opts.symbols ? 1 : 0;
  const cmd = `GEN ${length} ${upper} ${lower} ${digits} ${symbols}`;
  const response = await sendAsmCommand(cmd);
  const parts = response.split(' ');
  if (parts[0] !== 'OK' || !parts[1]) throw new Error('Invalid ASM response');
  return parts.slice(1).join(' ');
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res) {
  let filePath = req.url.split('?')[0];
  if (filePath === '/') filePath = '/index.html';
  const fullPath = path.join(ROOT, filePath);

  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(fullPath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

async function handleApi(req, res, url) {
  const method = req.method;

  if (url.pathname === '/api/vault/status' && method === 'GET') {
    const vault = readVault();
    return sendJson(res, 200, {
      configured: !!vault,
      unlocked: vaultUnlocked
    });
  }

  if (url.pathname === '/api/vault/setup' && method === 'POST') {
    if (readVault()) return sendJson(res, 400, { error: 'Vault already configured' });
    const body = await parseBody(req);
    if (!body.password || body.password.length < 4) {
      return sendJson(res, 400, { error: 'Password must be at least 4 characters' });
    }
    const hash = await bcrypt.hash(body.password, 10);
    const salt = crypto.randomBytes(16).toString('hex');
    writeVault({ hash, salt });
    vaultKey = deriveKey(body.password, salt);
    vaultUnlocked = true;
    return sendJson(res, 200, { ok: true });
  }

  if (url.pathname === '/api/vault/unlock' && method === 'POST') {
    const vault = readVault();
    if (!vault) return sendJson(res, 400, { error: 'Vault not configured' });
    const body = await parseBody(req);
    const valid = await bcrypt.compare(body.password, vault.hash);
    if (!valid) return sendJson(res, 401, { error: 'Invalid master password' });
    vaultKey = deriveKey(body.password, vault.salt);
    vaultUnlocked = true;
    return sendJson(res, 200, { ok: true });
  }

  if (url.pathname === '/api/vault/lock' && method === 'POST') {
    vaultKey = null;
    vaultUnlocked = false;
    return sendJson(res, 200, { ok: true });
  }

  if (url.pathname === '/api/generate' && method === 'POST') {
    try {
      const body = await parseBody(req);
      const password = await generatePassword(body);
      return sendJson(res, 200, { password });
    } catch (e) {
      return sendJson(res, 500, { error: e.message });
    }
  }

  if (url.pathname === '/api/passwords' && method === 'GET') {
    if (!vaultUnlocked) return sendJson(res, 403, { error: 'Vault locked' });
    let entries = readPasswords();
    const q = url.searchParams.get('q');
    const category = url.searchParams.get('category');

    if (q) {
      const lower = q.toLowerCase();
      entries = entries.filter((e) =>
        (e.title || '').toLowerCase().includes(lower) ||
        (e.username || '').toLowerCase().includes(lower) ||
        (e.website || '').toLowerCase().includes(lower) ||
        (e.notes || '').toLowerCase().includes(lower)
      );
    }

    if (category && category !== 'all') {
      entries = entries.filter((e) => (e.category || '') === category);
    }

    return sendJson(res, 200, entries.map(decryptEntry));
  }

  if (url.pathname.startsWith('/api/passwords/') && method === 'GET') {
    if (!vaultUnlocked) return sendJson(res, 403, { error: 'Vault locked' });
    const id = url.pathname.split('/').pop();
    const entries = readPasswords();
    const entry = entries.find((e) => e.id === id);
    if (!entry) return sendJson(res, 404, { error: 'Not found' });
    return sendJson(res, 200, decryptEntry(entry));
  }

  if (url.pathname === '/api/passwords' && method === 'POST') {
    if (!vaultUnlocked || !vaultKey) return sendJson(res, 403, { error: 'Vault locked' });
    const body = await parseBody(req);
    const entries = readPasswords();
    const now = new Date().toISOString();
    const entry = {
      id: crypto.randomUUID(),
      title: body.title || '',
      username: body.username || '',
      password: encrypt(body.password || '', vaultKey),
      website: body.website || '',
      notes: body.notes || '',
      category: body.category || 'general',
      createdAt: now,
      updatedAt: now
    };
    entries.push(entry);
    writePasswords(entries);
    return sendJson(res, 201, decryptEntry(entry));
  }

  const idMatch = url.pathname.match(/^\/api\/passwords\/([^/]+)$/);
  if (idMatch && method === 'PUT') {
    if (!vaultUnlocked || !vaultKey) return sendJson(res, 403, { error: 'Vault locked' });
    const id = idMatch[1];
    const body = await parseBody(req);
    const entries = readPasswords();
    const idx = entries.findIndex((e) => e.id === id);
    if (idx < 0) return sendJson(res, 404, { error: 'Not found' });

    entries[idx].title = body.title ?? entries[idx].title;
    entries[idx].username = body.username ?? entries[idx].username;
    if (body.password) entries[idx].password = encrypt(body.password, vaultKey);
    entries[idx].website = body.website ?? entries[idx].website;
    entries[idx].notes = body.notes ?? entries[idx].notes;
    entries[idx].category = body.category ?? entries[idx].category;
    entries[idx].updatedAt = new Date().toISOString();

    writePasswords(entries);
    return sendJson(res, 200, decryptEntry(entries[idx]));
  }

  if (idMatch && method === 'DELETE') {
    if (!vaultUnlocked) return sendJson(res, 403, { error: 'Vault locked' });
    const id = idMatch[1];
    let entries = readPasswords();
    const before = entries.length;
    entries = entries.filter((e) => e.id !== id);
    if (entries.length === before) return sendJson(res, 404, { error: 'Not found' });
    writePasswords(entries);
    return sendJson(res, 200, { ok: true });
  }

  sendJson(res, 404, { error: 'Not found' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, url);
    } catch (e) {
      sendJson(res, 500, { error: e.message });
    }
    return;
  }

  serveStatic(req, res);
});

ensureDb();
startAsm();

server.listen(PORT, () => {
  console.log(`Password Manager running at http://localhost:${PORT}`);
});
