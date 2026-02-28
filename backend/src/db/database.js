const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const logger = require('../utils/logger');

const DB_PATH = process.env.DATABASE_PATH || './data/tweets.db';
const dataDir = path.dirname(path.resolve(DB_PATH));

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync('logs')) fs.mkdirSync('logs', { recursive: true });

let db = null;

async function initDb() {
  const SQL = await initSqlJs();
  db = fs.existsSync(DB_PATH)
    ? new SQL.Database(fs.readFileSync(DB_PATH))
    : new SQL.Database();
  migrate();
  logger.info(`SQLite (sql.js) ready at ${DB_PATH}`);
}

function persist() {
  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
}

function migrate() {
  db.run(`
    CREATE TABLE IF NOT EXISTS tweets (
      id            TEXT PRIMARY KEY,
      content       TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'draft',
      tone          TEXT DEFAULT 'professional',
      topic         TEXT,
      twitter_id    TEXT,
      error_msg     TEXT,
      retry_count   INTEGER DEFAULT 0,
      scheduled_at  TEXT,
      posted_at     TEXT,
      created_at    TEXT DEFAULT (datetime('now')),
      updated_at    TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS tweet_analytics (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      tweet_id      TEXT NOT NULL,
      impressions   INTEGER DEFAULT 0,
      likes         INTEGER DEFAULT 0,
      retweets      INTEGER DEFAULT 0,
      replies       INTEGER DEFAULT 0,
      fetched_at    TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_tweets_status    ON tweets(status);
    CREATE INDEX IF NOT EXISTS idx_tweets_scheduled ON tweets(scheduled_at);
  `);
  persist();
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  return queryAll(sql, params)[0] || null;
}

function run(sql, params = []) {
  db.run(sql, params);
  persist();
}

function getDb() {
  if (!db) throw new Error('DB not initialized');
  return { queryAll, queryOne, run };
}

module.exports = { initDb, getDb, persist };
