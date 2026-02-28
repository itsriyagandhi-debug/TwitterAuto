import React, { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function StatsBar() {
  const [stats, setStats] = useState(null);
  const [rateLimit, setRateLimit] = useState(null);

  useEffect(() => {
    api.getStats().then(setStats).catch(() => {});
    api.getRateLimit().then(setRateLimit).catch(() => {});
  }, []);

  if (!stats) return null;

  const s = stats.byStatus || {};

  return (
    <div className="stats-bar">
      <div className="stat"><span className="stat-num">{stats.total}</span><span className="stat-label">Total</span></div>
      <div className="stat"><span className="stat-num draft">{s.draft || 0}</span><span className="stat-label">Drafts</span></div>
      <div className="stat"><span className="stat-num scheduled">{s.scheduled || 0}</span><span className="stat-label">Scheduled</span></div>
      <div className="stat"><span className="stat-num posted">{s.posted || 0}</span><span className="stat-label">Posted</span></div>
      <div className="stat"><span className="stat-num failed">{s.failed || 0}</span><span className="stat-label">Failed</span></div>
      {rateLimit && (
        <div className="stat rate-limit">
          <span className="stat-num">{rateLimit.remaining}</span>
          <span className="stat-label">API slots left</span>
        </div>
      )}
    </div>
  );
}
