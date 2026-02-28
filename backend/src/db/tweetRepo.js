const { getDb } = require('./database');
const { v4: uuidv4 } = require('uuid');

function now() { return new Date().toISOString(); }

function all(filters = {}) {
  const { queryAll } = getDb();
  let sql = 'SELECT * FROM tweets';
  const params = [];
  const where = [];
  if (filters.status) { where.push('status = ?'); params.push(filters.status); }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY created_at DESC';
  if (filters.limit) { sql += ' LIMIT ?'; params.push(filters.limit); }
  return queryAll(sql, params);
}

function findById(id) {
  return getDb().queryOne('SELECT * FROM tweets WHERE id = ?', [id]);
}

function create({ content, tone, topic, status = 'draft', scheduledAt = null }) {
  const id = uuidv4();
  getDb().run(
    'INSERT INTO tweets (id, content, tone, topic, status, scheduled_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, content, tone || 'professional', topic || '', status, scheduledAt]
  );
  return findById(id);
}

function update(id, fields) {
  const allowed = ['content','status','tone','topic','twitter_id','error_msg','retry_count','scheduled_at','posted_at'];
  const sets = [], values = [];
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && allowed.includes(k)) { sets.push(`${k} = ?`); values.push(v); }
  }
  if (!sets.length) return findById(id);
  sets.push('updated_at = ?'); values.push(now()); values.push(id);
  getDb().run(`UPDATE tweets SET ${sets.join(', ')} WHERE id = ?`, values);
  return findById(id);
}

function remove(id) { getDb().run('DELETE FROM tweets WHERE id = ?', [id]); }

function getDueScheduled() {
  return getDb().queryAll(`SELECT * FROM tweets WHERE status='scheduled' AND scheduled_at<=datetime('now') AND retry_count<3`);
}

function saveAnalytics(tweetId, { impressions, likes, retweets, replies }) {
  getDb().run('INSERT INTO tweet_analytics (tweet_id,impressions,likes,retweets,replies) VALUES (?,?,?,?,?)',
    [tweetId, impressions, likes, retweets, replies]);
}

function getAnalytics(tweetId) {
  return getDb().queryOne('SELECT * FROM tweet_analytics WHERE tweet_id=? ORDER BY fetched_at DESC LIMIT 1', [tweetId]);
}

function getStats() {
  const { queryAll, queryOne } = getDb();
  const counts = queryAll('SELECT status, COUNT(*) as count FROM tweets GROUP BY status');
  const total = queryOne('SELECT COUNT(*) as total FROM tweets');
  return { total: total?.total || 0, byStatus: Object.fromEntries(counts.map(r => [r.status, r.count])) };
}

module.exports = { all, findById, create, update, remove, getDueScheduled, saveAnalytics, getAnalytics, getStats };
