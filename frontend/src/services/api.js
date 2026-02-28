const BASE = process.env.REACT_APP_API_URL || '/api';

async function request(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  getTweets:    (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request('GET', `/tweets${qs ? '?' + qs : ''}`);
  },
  getTweet:     (id)           => request('GET', `/tweets/${id}`),
  getStats:     ()             => request('GET', '/tweets/stats'),
  getRateLimit: ()             => request('GET', '/tweets/rate-limit'),
  getTones:     ()             => request('GET', '/tweets/meta/tones'),
  generate:     (topic, tone)  => request('POST', '/tweets/generate', { topic, tone }),
  create:       (content, tone, topic) => request('POST', '/tweets', { content, tone, topic }),
  update:       (id, fields)   => request('PATCH', `/tweets/${id}`, fields),
  postNow:      (id)           => request('POST', `/tweets/${id}/post`),
  schedule:     (id, scheduledAt) => request('POST', `/tweets/${id}/schedule`, { scheduled_at: scheduledAt }),
  delete:       (id)           => request('DELETE', `/tweets/${id}`)
};
