const axios = require('axios');
const OAuth = require('oauth-1.0a');
const crypto = require('crypto');
const logger = require('../utils/logger');

// ── Rate-limit tracker (in-memory, resets on restart) ──────
const rateLimitState = {
  postsThisWindow: 0,
  windowStart: Date.now(),
  WINDOW_MS: 15 * 60 * 1000,       // 15 minutes
  MAX_POSTS: parseInt(process.env.TWITTER_POST_RATE_LIMIT || '5')
};

function checkRateLimit() {
  const now = Date.now();
  if (now - rateLimitState.windowStart > rateLimitState.WINDOW_MS) {
    rateLimitState.postsThisWindow = 0;
    rateLimitState.windowStart = now;
  }
  if (rateLimitState.postsThisWindow >= rateLimitState.MAX_POSTS) {
    const resetIn = Math.ceil((rateLimitState.windowStart + rateLimitState.WINDOW_MS - now) / 1000);
    throw new Error(`Twitter rate limit reached. Resets in ${resetIn}s`);
  }
}

// ── OAuth 1.0a signing ─────────────────────────────────────
function buildOAuthClient() {
  return OAuth({
    consumer: {
      key: process.env.TWITTER_API_KEY,
      secret: process.env.TWITTER_API_SECRET
    },
    signature_method: 'HMAC-SHA1',
    hash_function(base, key) {
      return crypto.createHmac('sha1', key).update(base).digest('base64');
    }
  });
}

function getAuthHeaders(method, url, data) {
  const oauth = buildOAuthClient();
  const token = {
    key: process.env.TWITTER_ACCESS_TOKEN,
    secret: process.env.TWITTER_ACCESS_TOKEN_SECRET
  };
  return oauth.toHeader(oauth.authorize({ url, method, data }, token));
}

// ── Core post function ──────────────────────────────────────
async function postTweet(content, attempt = 1) {
  const MAX_RETRIES = 3;
  const url = 'https://api.twitter.com/2/tweets';

  checkRateLimit();

  const headers = {
    ...getAuthHeaders('POST', url, {}),
    'Content-Type': 'application/json',
    'User-Agent': 'TwitterAutomationApp/1.0'
  };

  try {
    const response = await axios.post(url, { text: content }, {
      headers,
      timeout: 10000
    });

    rateLimitState.postsThisWindow++;
    logger.info('Tweet posted successfully', { twitterId: response.data.data.id });
    return response.data.data;

  } catch (err) {
    const status = err.response?.status;
    const errData = err.response?.data;
    logger.warn(`Tweet post attempt ${attempt} failed`, { status, errData });

    // Handle Twitter-specific errors
    if (status === 429) {
      const retryAfter = parseInt(err.response.headers['retry-after'] || '60');
      throw new Error(`Twitter rate limit (429). Retry after ${retryAfter}s`);
    }

    if (status === 403) throw new Error(`Forbidden (403): ${errData?.detail || 'Check permissions'}`);
    if (status === 401) throw new Error('Unauthorized (401): Check API credentials');

    // Retry on transient errors
    if (attempt < MAX_RETRIES && (!status || status >= 500)) {
      const delay = attempt * 2000;
      logger.info(`Retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await new Promise(r => setTimeout(r, delay));
      return postTweet(content, attempt + 1);
    }

    throw new Error(errData?.detail || err.message || 'Unknown Twitter error');
  }
}

// ── Fetch analytics for a posted tweet ─────────────────────
async function fetchTweetAnalytics(twitterId) {
  const url = `https://api.twitter.com/2/tweets/${twitterId}`;
  const params = { 'tweet.fields': 'public_metrics' };
  const fullUrl = `${url}?${new URLSearchParams(params)}`;

  const headers = {
    ...getAuthHeaders('GET', fullUrl, {}),
    'User-Agent': 'TwitterAutomationApp/1.0'
  };

  try {
    const res = await axios.get(fullUrl, { headers, timeout: 8000 });
    const metrics = res.data.data.public_metrics || {};
    return {
      impressions: metrics.impression_count || 0,
      likes: metrics.like_count || 0,
      retweets: metrics.retweet_count || 0,
      replies: metrics.reply_count || 0
    };
  } catch (err) {
    logger.warn('Failed to fetch analytics', { twitterId, err: err.message });
    return null;
  }
}

function getRateLimitStatus() {
  const now = Date.now();
  if (now - rateLimitState.windowStart > rateLimitState.WINDOW_MS) {
    return { postsThisWindow: 0, remaining: rateLimitState.MAX_POSTS };
  }
  return {
    postsThisWindow: rateLimitState.postsThisWindow,
    remaining: rateLimitState.MAX_POSTS - rateLimitState.postsThisWindow,
    windowResetIn: Math.ceil((rateLimitState.windowStart + rateLimitState.WINDOW_MS - now) / 1000)
  };
}

module.exports = { postTweet, fetchTweetAnalytics, getRateLimitStatus };
