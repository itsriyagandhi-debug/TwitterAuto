const cron = require('node-cron');
const tweetRepo = require('../db/tweetRepo');
const { postTweet, fetchTweetAnalytics } = require('./twitter');
const logger = require('../utils/logger');

function startScheduler() {
  // Check for due tweets every minute
  cron.schedule('* * * * *', async () => {
    const due = tweetRepo.getDueScheduled();
    if (!due.length) return;

    logger.info(`Scheduler: ${due.length} tweet(s) due for posting`);

    for (const tweet of due) {
      try {
        const result = await postTweet(tweet.content);
        tweetRepo.update(tweet.id, {
          status: 'posted',
          twitter_id: result.id,
          posted_at: new Date().toISOString(),
          error_msg: null
        });
        logger.info('Scheduled tweet posted', { id: tweet.id, twitterId: result.id });
      } catch (err) {
        const retryCount = tweet.retry_count + 1;
        const failed = retryCount >= 3;
        tweetRepo.update(tweet.id, {
          status: failed ? 'failed' : 'scheduled',
          retry_count: retryCount,
          error_msg: err.message
        });
        logger.error('Scheduled tweet failed', { id: tweet.id, attempt: retryCount, err: err.message });
      }
    }
  });

  // Refresh analytics every 30 minutes for recently posted tweets
  cron.schedule('*/30 * * * *', async () => {
    const recentlyPosted = tweetRepo.all({ status: 'posted', limit: 20 });
    for (const tweet of recentlyPosted) {
      if (!tweet.twitter_id) continue;
      try {
        const analytics = await fetchTweetAnalytics(tweet.twitter_id);
        if (analytics) tweetRepo.saveAnalytics(tweet.id, analytics);
      } catch (_) {}
    }
  });

  logger.info('Scheduler started (checks every minute)');
}

module.exports = { startScheduler };
