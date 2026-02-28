const axios = require('axios');
const logger = require('../utils/logger');

const TONE_PROMPTS = {
  professional: 'Write in a clear, authoritative, and polished professional tone.',
  witty:        'Write in a clever, humorous, and entertaining tone with a touch of wit.',
  edgy:         'Write in a bold, provocative, and attention-grabbing tone that challenges conventional thinking.',
  'founder-mode': 'Write as a startup founder: raw, honest, visionary, and slightly obsessive about the mission.'
};

function buildSystemPrompt(tone) {
  return `You are an expert social media strategist specializing in Twitter/X. 
${TONE_PROMPTS[tone] || TONE_PROMPTS.professional}

Rules:
- Keep tweets under 280 characters
- No hashtag spam (max 2 relevant hashtags)
- Make it punchy and engaging from the first word
- Avoid generic filler phrases
- Return ONLY the tweet text, nothing else`;
}

function buildUserPrompt(topic, tone) {
  return `Write a single compelling tweet about: "${topic}"\n\nTone: ${tone}\n\nTweet:`;
}

// ── Claude (Anthropic) ─────────────────────────────────────
async function generateWithClaude(topic, tone) {
  const res = await axios.post(
    'https://api.anthropic.com/v1/messages',
    {
      model: 'claude-opus-4-6',
      max_tokens: 200,
      system: buildSystemPrompt(tone),
      messages: [{ role: 'user', content: buildUserPrompt(topic, tone) }]
    },
    {
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json'
      },
      timeout: 20000
    }
  );
  return res.data.content[0].text.trim();
}

// ── OpenAI ─────────────────────────────────────────────────
async function generateWithOpenAI(topic, tone) {
  const res = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    {
      model: 'gpt-4o',
      max_tokens: 200,
      messages: [
        { role: 'system', content: buildSystemPrompt(tone) },
        { role: 'user', content: buildUserPrompt(topic, tone) }
      ]
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 20000
    }
  );
  return res.data.choices[0].message.content.trim();
}

// ── Main export ─────────────────────────────────────────────
async function generateTweet(topic, tone = 'professional') {
  if (!TONE_PROMPTS[tone]) tone = 'professional';

  const provider = process.env.AI_PROVIDER || 'claude';
  logger.info('Generating tweet', { topic, tone, provider });

  try {
    let content;
    if (provider === 'openai') {
      content = await generateWithOpenAI(topic, tone);
    } else {
      content = await generateWithClaude(topic, tone);
    }

    // Enforce 280 char limit
    if (content.length > 280) {
      content = content.substring(0, 277) + '...';
    }

    logger.info('Tweet generated', { length: content.length });
    return content;
  } catch (err) {
    logger.error('AI generation failed', { err: err.message });
    throw new Error(`AI generation failed: ${err.response?.data?.error?.message || err.message}`);
  }
}

const TONES = Object.keys(TONE_PROMPTS);
module.exports = { generateTweet, TONES };
