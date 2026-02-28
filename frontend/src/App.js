import React, { useState } from 'react';
import TweetComposer from './components/TweetComposer';
import TweetLog from './components/TweetLog';
import StatsBar from './components/StatsBar';
import './App.css';

export default function App() {
  const [activeTab, setActiveTab] = useState('compose');
  const [refreshKey, setRefreshKey] = useState(0);

  const onPosted = () => {
    setRefreshKey(k => k + 1);
    setActiveTab('log');
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-icon">𝕏</span>
            <span className="brand-name">Tweet Automator</span>
          </div>
          <nav className="nav">
            <button className={activeTab === 'compose' ? 'nav-btn active' : 'nav-btn'}
              onClick={() => setActiveTab('compose')}>✍️ Compose</button>
            <button className={activeTab === 'log' ? 'nav-btn active' : 'nav-btn'}
              onClick={() => setActiveTab('log')}>📋 Log</button>
          </nav>
        </div>
      </header>

      <StatsBar key={refreshKey} />

      <main className="main">
        {activeTab === 'compose' && <TweetComposer onPosted={onPosted} />}
        {activeTab === 'log'     && <TweetLog key={refreshKey} />}
      </main>
    </div>
  );
}
