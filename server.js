import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import pkg from 'pg';
const { Pool } = pkg;

dotenv.config();
const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 10000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS_HASH = bcrypt.hashSync(process.env.ADMIN_PASS || 'admin', 10);

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('tiny'));

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Invalid token' }); }
}

function uid(prefix = 'RCPT') {
  const t = Date.now().toString(36);
  const r = Math.floor(Math.random() * 1e6).toString(36);
  return `${prefix}-${t}${r}`;
}

// ---- Auth ----
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const okUser = username === ADMIN_USER;
  const okPass = bcrypt.compareSync(password || '', ADMIN_PASS_HASH);
  if (!okUser || !okPass) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ role: 'Admin', sub: username }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token });
});

// ---- Helpers to map table <-> collection ----
const tables = {
  owners: { table: 'owners', cols: ['flat_no','name','contact','sqft','parking'] },
  expenses: { table: 'expenses', cols: ['category','amount','date','note'] },
  receipts: { table: 'receipts', cols: ['receipt_id','date','flat_no','name','month','mode','txn_id','amount'] },
  announcements: { table: 'announcements', cols: ['title','date'] }
};

async function getAll(table) {
  const order = table === 'owners' ? 'ORDER BY id ASC' : 'ORDER BY date DESC, id DESC';
  const { rows } = await pool.query(`SELECT * FROM ${table} ${order}`);
  return rows;
}

async function replaceAll(table, cols, items) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM ${table}`);
    for (const item of items) {
      const values = cols.map(c => item[c]);
      const placeholders = cols.map((_,i)=>`$${i+1}`).join(',');
      await client.query(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders})`, values);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally { client.release(); }
}

// ---- Collection routes ----
for (const key of Object.keys(tables)) {
  const { table, cols } = tables[key];

  app.get(`/api/${key}`, async (req, res) => {
    try { res.json(await getAll(table)); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });

  // bulk replace - matches your front-end 'write(allItems)' shape
  app.put(`/api/${key}/bulk`, auth, async (req, res) => {
    try {
      const items = Array.isArray(req.body) ? req.body : [];
      await replaceAll(table, cols, items);
      res.json({ ok: true, count: items.length });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
}

// ---- Static (serve your existing site) ----
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req,res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => console.log('Server listening on', PORT));
