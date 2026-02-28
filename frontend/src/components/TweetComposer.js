import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

const TONES = ['professional', 'witty', 'edgy', 'founder-mode'];

export default function TweetComposer({ onPosted }) {
  const [topic, setTopic]           = useState('');
  const [tone, setTone]             = useState('professional');
  const [content, setContent]       = useState('');
  const [tweetId, setTweetId]       = useState(null);
  const [loading, setLoading]       = useState(false);
  const [posting, setPosting]       = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');

  const charCount = content.length;
  const charColor = charCount > 260 ? '#e53e3e' : charCount > 230 ? '#d69e2e' : '#68d391';

  const handleGenerate = async () => {
    if (!topic.trim()) return setError('Enter a topic first');
    setError(''); setSuccess('');
    setLoading(true);
    try {
      const { tweet } = await api.generate(topic, tone);
      setContent(tweet.content);
      setTweetId(tweet.id);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const handleSaveDraft = async () => {
    if (!content.trim()) return setError('Write something first');
    if (content.length > 280) return setError('Tweet too long');
    setError('');
    try {
      if (tweetId) {
        await api.update(tweetId, { content, tone });
      } else {
        const { tweet } = await api.create(content, tone, topic);
        setTweetId(tweet.id);
      }
      setSuccess('Draft saved!');
      setTimeout(() => setSuccess(''), 2000);
    } catch (e) { setError(e.message); }
  };

  const handlePostNow = async () => {
    if (!content.trim() || content.length > 280) return;
    setPosting(true); setError(''); setSuccess('');
    try {
      let id = tweetId;
      if (!id) {
        const { tweet } = await api.create(content, tone, topic);
        id = tweet.id;
      } else {
        await api.update(id, { content, tone });
      }
      await api.postNow(id);
      setSuccess('🎉 Tweet posted successfully!');
      setContent(''); setTopic(''); setTweetId(null);
      onPosted && onPosted();
    } catch (e) { setError(e.message); }
    finally { setPosting(false); }
  };

  const handleSchedule = async () => {
    if (!scheduleAt) return setError('Pick a date/time');
    setScheduling(true); setError('');
    try {
      let id = tweetId;
      if (!id) {
        const { tweet } = await api.create(content, tone, topic);
        id = tweet.id;
        setTweetId(id);
      } else {
        await api.update(id, { content, tone });
      }
      await api.schedule(id, new Date(scheduleAt).toISOString());
      setSuccess(`⏰ Scheduled for ${new Date(scheduleAt).toLocaleString()}`);
      setShowSchedule(false);
      onPosted && onPosted();
    } catch (e) { setError(e.message); }
    finally { setScheduling(false); }
  };

  const minSchedule = new Date(Date.now() + 60000).toISOString().slice(0, 16);

  return (
    <div className="composer">
      <h2 className="section-title">Compose Tweet</h2>

      {/* Topic + Tone Row */}
      <div className="row">
        <div className="field flex1">
          <label>Topic / Prompt</label>
          <input
            className="input"
            placeholder="e.g. Why async beats sync in Node.js"
            value={topic}
            onChange={e => setTopic(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleGenerate()}
          />
        </div>
        <div className="field">
          <label>Tone</label>
          <select className="input" value={tone} onChange={e => setTone(e.target.value)}>
            {TONES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
          </select>
        </div>
      </div>

      <button className="btn btn-generate" onClick={handleGenerate} disabled={loading}>
        {loading ? '✨ Generating...' : '✨ Generate Tweet'}
      </button>

      {/* Tweet Editor */}
      <div className="field" style={{ marginTop: 24 }}>
        <label>Tweet Content</label>
        <textarea
          className="textarea"
          placeholder="Your tweet will appear here — or type directly..."
          value={content}
          onChange={e => setContent(e.target.value)}
          rows={5}
        />
        <div className="char-counter" style={{ color: charColor }}>
          {charCount} / 280
        </div>
      </div>

      {/* Feedback */}
      {error   && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Action Buttons */}
      <div className="actions">
        <button className="btn btn-ghost" onClick={handleSaveDraft} disabled={!content}>
          💾 Save Draft
        </button>
        <button className="btn btn-schedule" onClick={() => setShowSchedule(s => !s)} disabled={!content}>
          ⏰ Schedule
        </button>
        <button
          className="btn btn-post"
          onClick={handlePostNow}
          disabled={!content || posting || charCount > 280}
        >
          {posting ? '📤 Posting...' : '🚀 Post Now'}
        </button>
      </div>

      {/* Schedule panel */}
      {showSchedule && (
        <div className="schedule-panel">
          <label>Schedule for:</label>
          <input
            type="datetime-local"
            className="input"
            min={minSchedule}
            value={scheduleAt}
            onChange={e => setScheduleAt(e.target.value)}
          />
          <button className="btn btn-post" onClick={handleSchedule} disabled={scheduling || !scheduleAt}>
            {scheduling ? 'Scheduling...' : 'Confirm Schedule'}
          </button>
        </div>
      )}
    </div>
  );
}
