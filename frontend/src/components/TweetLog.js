import React, { useEffect, useState } from 'react';
import { api } from '../services/api';

const STATUS_COLORS = {
  draft:     '#718096',
  scheduled: '#d69e2e',
  posted:    '#48bb78',
  failed:    '#e53e3e'
};

const STATUS_ICONS = {
  draft: '📝', scheduled: '⏰', posted: '✅', failed: '❌'
};

export default function TweetLog() {
  const [tweets, setTweets]   = useState([]);
  const [filter, setFilter]   = useState('');
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = filter ? { status: filter } : {};
      const { tweets } = await api.getTweets(params);
      setTweets(tweets);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filter]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this tweet?')) return;
    setDeleting(id);
    try {
      await api.delete(id);
      setTweets(ts => ts.filter(t => t.id !== id));
    } catch (e) { alert(e.message); }
    finally { setDeleting(null); }
  };

  const handlePostNow = async (tweet) => {
    if (!window.confirm('Post this tweet now?')) return;
    try {
      await api.postNow(tweet.id);
      load();
    } catch (e) { alert(e.message); }
  };

  return (
    <div className="log">
      <div className="log-header">
        <h2 className="section-title">Tweet Log</h2>
        <div className="filters">
          {['', 'draft', 'scheduled', 'posted', 'failed'].map(s => (
            <button
              key={s}
              className={`filter-btn ${filter === s ? 'active' : ''}`}
              onClick={() => setFilter(s)}
            >
              {s ? STATUS_ICONS[s] + ' ' + s : '🗂 All'}
            </button>
          ))}
        </div>
      </div>

      {loading && <div className="empty">Loading...</div>}

      {!loading && tweets.length === 0 && (
        <div className="empty">No tweets found. Compose your first one! 🐦</div>
      )}

      <div className="tweet-list">
        {tweets.map(tweet => (
          <div key={tweet.id} className="tweet-card">
            <div className="tweet-card-header">
              <span
                className="badge"
                style={{ backgroundColor: STATUS_COLORS[tweet.status] + '22',
                         color: STATUS_COLORS[tweet.status],
                         borderColor: STATUS_COLORS[tweet.status] }}
              >
                {STATUS_ICONS[tweet.status]} {tweet.status}
              </span>
              {tweet.tone && <span className="tone-badge">🎭 {tweet.tone}</span>}
              <span className="timestamp">
                {new Date(tweet.created_at).toLocaleString()}
              </span>
            </div>

            <p className="tweet-content">{tweet.content}</p>

            {tweet.topic && <div className="tweet-meta">Topic: {tweet.topic}</div>}

            {tweet.scheduled_at && tweet.status === 'scheduled' && (
              <div className="tweet-meta">
                ⏰ Scheduled: {new Date(tweet.scheduled_at).toLocaleString()}
              </div>
            )}

            {tweet.posted_at && (
              <div className="tweet-meta">
                ✅ Posted: {new Date(tweet.posted_at).toLocaleString()}
                {tweet.twitter_id && (
                  <a
                    href={`https://twitter.com/i/web/status/${tweet.twitter_id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="tweet-link"
                  >
                    View on 𝕏 ↗
                  </a>
                )}
              </div>
            )}

            {tweet.error_msg && (
              <div className="tweet-error">⚠️ {tweet.error_msg}</div>
            )}

            <div className="tweet-actions">
              {['draft', 'scheduled', 'failed'].includes(tweet.status) && (
                <button className="btn-sm btn-post" onClick={() => handlePostNow(tweet)}>
                  🚀 Post Now
                </button>
              )}
              {tweet.status !== 'posted' && (
                <button
                  className="btn-sm btn-danger"
                  onClick={() => handleDelete(tweet.id)}
                  disabled={deleting === tweet.id}
                >
                  {deleting === tweet.id ? '...' : '🗑 Delete'}
                </button>
              )}
              {tweet.retry_count > 0 && (
                <span className="retry-badge">Retry #{tweet.retry_count}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
