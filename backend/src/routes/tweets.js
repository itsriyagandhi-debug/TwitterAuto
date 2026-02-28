const express = require('express');
const router = express.Router();
const tweetRepo = require('../db/tweetRepo');
const { generateTweet, TONES } = require('../services/ai');
const { postTweet, getRateLimitStatus } = require('../services/twitter');
const logger = require('../utils/logger');

// GET /api/tweets — list all tweets
router.get('/', (req, res) => {
  try {
    const { status, limit } = req.query;
    const tweets = tweetRepo.all({ status, limit: limit ? parseInt(limit) : undefined });
    res.json({ tweets });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tweets/stats
router.get('/stats', (req, res) => {
  try {
    res.json(tweetRepo.getStats());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tweets/rate-limit
router.get('/rate-limit', (req, res) => {
  res.json(getRateLimitStatus());
});

// GET /api/tweets/:id
router.get('/:id', (req, res) => {
  const tweet = tweetRepo.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: 'Tweet not found' });
  const analytics = tweetRepo.getAnalytics(tweet.id);
  res.json({ tweet, analytics });
});

// POST /api/tweets/generate — AI generate
router.post('/generate', async (req, res) => {
  const { topic, tone = 'professional' } = req.body;
  if (!topic?.trim()) return res.status(400).json({ error: 'topic is required' });

  try {
    const content = await generateTweet(topic.trim(), tone);
    // Save as draft
    const tweet = tweetRepo.create({ content, tone, topic: topic.trim(), status: 'draft' });
    res.json({ tweet });
  } catch (err) {
    logger.error('Generate route error', { err: err.message });
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tweets — create draft manually
router.post('/', (req, res) => {
  const { content, tone = 'professional', topic = '' } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'content is required' });
  if (content.length > 280) return res.status(400).json({ error: 'Tweet exceeds 280 characters' });

  try {
    const tweet = tweetRepo.create({ content: content.trim(), tone, topic, status: 'draft' });
    res.status(201).json({ tweet });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/tweets/:id — update draft
router.patch('/:id', (req, res) => {
  const tweet = tweetRepo.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: 'Tweet not found' });
  if (tweet.status === 'posted') return res.status(400).json({ error: 'Cannot edit a posted tweet' });

  const { content, tone, topic, scheduled_at } = req.body;
  if (content && content.length > 280) return res.status(400).json({ error: 'Tweet exceeds 280 characters' });

  const updated = tweetRepo.update(tweet.id, { content, tone, topic, scheduled_at });
  res.json({ tweet: updated });
});

// POST /api/tweets/:id/post — post now
router.post('/:id/post', async (req, res) => {
  const tweet = tweetRepo.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: 'Tweet not found' });
  if (tweet.status === 'posted') return res.status(400).json({ error: 'Already posted' });

  try {
    const result = await postTweet(tweet.content);
    const updated = tweetRepo.update(tweet.id, {
      status: 'posted',
      twitter_id: result.id,
      posted_at: new Date().toISOString(),
      error_msg: null
    });
    logger.info('Tweet posted via API', { id: tweet.id, twitterId: result.id });
    res.json({ tweet: updated, twitterId: result.id });
  } catch (err) {
    tweetRepo.update(tweet.id, { status: 'failed', error_msg: err.message });
    logger.error('Post route error', { id: tweet.id, err: err.message });
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tweets/:id/schedule — schedule for later
router.post('/:id/schedule', (req, res) => {
  const tweet = tweetRepo.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: 'Tweet not found' });

  const { scheduled_at } = req.body;
  if (!scheduled_at) return res.status(400).json({ error: 'scheduled_at is required (ISO 8601)' });

  const scheduledDate = new Date(scheduled_at);
  if (isNaN(scheduledDate) || scheduledDate <= new Date()) {
    return res.status(400).json({ error: 'scheduled_at must be a future datetime' });
  }

  const updated = tweetRepo.update(tweet.id, {
    status: 'scheduled',
    scheduled_at: scheduledDate.toISOString()
  });
  res.json({ tweet: updated });
});

// DELETE /api/tweets/:id
router.delete('/:id', (req, res) => {
  const tweet = tweetRepo.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: 'Tweet not found' });
  if (tweet.status === 'posted') return res.status(400).json({ error: 'Cannot delete a posted tweet' });
  tweetRepo.remove(tweet.id);
  res.json({ success: true });
});

// GET /api/tweets/meta/tones
router.get('/meta/tones', (req, res) => res.json({ tones: TONES }));

module.exports = router;
