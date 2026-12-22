import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

function buildCallSummaryBlocks({
  callId,
  caller = 'Unknown',
  summary,
  sentiment = 'neutral',
  outcome = 'completed',
  durationSeconds,
  actionItems = []
}) {
  const fields = [
    { type: 'mrkdwn', text: `*Call ID:*\n${callId || 'N/A'}` },
    { type: 'mrkdwn', text: `*Caller:*\n${caller}` },
    { type: 'mrkdwn', text: `*Outcome:*\n${outcome}` },
    { type: 'mrkdwn', text: `*Sentiment:*\n${sentiment}` }
  ];
  if (typeof durationSeconds === 'number') {
    fields.push({ type: 'mrkdwn', text: `*Duration:*\n${durationSeconds}s` });
  }
  const blocks = [
    {
      type: 'header',
      text: { type: 'plain_text', text: 'Giggy Voice Call Summary', emoji: false }
    },
    { type: 'section', fields },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: `*Summary:*\n${summary}` }
    }
  ];
  if (Array.isArray(actionItems) && actionItems.length > 0) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Action Items:*\n${actionItems.map((item) => `• ${item}`).join('\n')}`
      }
    });
  }
  return blocks;
}

export function createSlackToolKit({
  botToken = process.env.SLACK_BOT_TOKEN,
  defaultChannel = process.env.SLACK_DEFAULT_CHANNEL,
  apiBaseUrl = process.env.SLACK_API_BASE_URL || 'https://slack.com/api',
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const baseUrl = apiBaseUrl.replace(/\/$/, '');

  const slackCall = async (method, body, httpMethod = 'POST') => {
    if (!botToken) throw new Error('Slack botToken is required');
    const url = httpMethod === 'GET'
      ? `${baseUrl}/${method}?${new URLSearchParams(body).toString()}`
      : `${baseUrl}/${method}`;
    const res = await providerFetch(
      url,
      {
        method: httpMethod,
        headers: {
          Authorization: `Bearer ${botToken}`,
          ...(httpMethod === 'POST' ? { 'Content-Type': 'application/json; charset=utf-8' } : {})
        },
        ...(httpMethod === 'POST' ? { body: JSON.stringify(body) } : {})
      },
      fetchImpl
    );
    if (res && res.ok === false) {
      throw new Error(`Slack API error: ${res.error || 'unknown_error'}`);
    }
    return res;
  };

  const postCallSummary = async (args) => {
    const channel = args.channel || defaultChannel;
    if (!channel) throw new Error('Slack channel is required');
    const blocks = buildCallSummaryBlocks(args);
    const res = await slackCall('chat.postMessage', {
      channel,
      text: `Giggy Call Summary (${args.callId || 'N/A'}): ${args.summary}`,
      blocks
    });
    return { ok: true, channel: res.channel || channel, ts: res.ts, blocks };
  };

  const tools = [
    defineTool({
      name: 'slack_post_message',
      description: 'Post a message (text and optional Block Kit blocks) to a Slack channel.',
      inputSchema: {
        type: 'object',
        properties: {
          channel: { type: 'string' },
          text: { type: 'string' },
          blocks: { type: 'array' },
          threadTs: { type: 'string' }
        },
        required: ['text']
      },
      execute: async ({ channel, text, blocks, threadTs }) => {
        const target = channel || defaultChannel;
        if (!target) throw new Error('Slack channel is required');
        const payload = { channel: target, text };
        if (blocks) payload.blocks = blocks;
        if (threadTs) payload.thread_ts = threadTs;
        const res = await slackCall('chat.postMessage', payload);
        return { channel: res.channel || target, ts: res.ts };
      }
    }),
    defineTool({
      name: 'slack_lookup_user_by_email',
      description: 'Look up a Slack user by email address.',
      inputSchema: {
        type: 'object',
        properties: {
          email: { type: 'string' }
        },
        required: ['email']
      },
      execute: async ({ email }) => {
        const res = await slackCall('users.lookupByEmail', { email }, 'GET');
        return { user: res.user || null };
      }
    }),
    defineTool({
      name: 'slack_post_call_summary',
      description: 'Post a structured Block Kit voice call summary to Slack.',
      inputSchema: {
        type: 'object',
        properties: {
          channel: { type: 'string' },
          callId: { type: 'string' },
          caller: { type: 'string' },
          summary: { type: 'string' },
          sentiment: { type: 'string' },
          outcome: { type: 'string' },
          durationSeconds: { type: 'number' },
          actionItems: { type: 'array' }
        },
        required: ['summary']
      },
      execute: postCallSummary
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      const targetChannel = payload.channel || defaultChannel;
      if (!targetChannel) {
        return { posted: false, reason: 'no_default_channel' };
      }
      const result = await postCallSummary({
        channel: targetChannel,
        callId: payload.session_id || payload.sessionId,
        caller: payload.caller || payload.from,
        summary: payload.summary || 'Session completed.',
        sentiment: payload.sentiment,
        outcome: payload.outcome,
        durationSeconds: payload.duration_seconds ?? payload.durationSeconds,
        actionItems: payload.action_items || payload.actionItems || []
      });
      return { posted: true, ts: result.ts, channel: result.channel };
    }
  };

  return createToolKit({
    name: 'giggy-slack-toolkit',
    version: '1.0.0',
    provider: 'slack',
    tools,
    webhookHandlers
  });
}
