import crypto from 'node:crypto';
import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

function subscriberHash(email) {
  return crypto.createHash('md5').update(String(email).trim().toLowerCase()).digest('hex');
}

export function createMailchimpToolKit({
  apiKey = process.env.MAILCHIMP_API_KEY,
  serverPrefix = process.env.MAILCHIMP_SERVER_PREFIX || 'us1',
  defaultListId = process.env.MAILCHIMP_DEFAULT_LIST_ID,
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const baseUrl = `https://${serverPrefix}.api.mailchimp.com/3.0`;

  const headers = () => {
    if (!apiKey) throw new Error('Mailchimp apiKey is required');
    const auth = Buffer.from(`anystring:${apiKey}`).toString('base64');
    return {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json'
    };
  };

  const resolveListId = (listId) => {
    const id = listId || defaultListId;
    if (!id) throw new Error('Mailchimp listId is required');
    return id;
  };

  const upsertMember = async ({ listId, email, statusIfNew = 'subscribed', status, firstName, lastName, mergeFields = {} }) => {
    const targetList = resolveListId(listId);
    const hash = subscriberHash(email);
    const merged = { ...mergeFields };
    if (firstName !== undefined) merged.FNAME = firstName;
    if (lastName !== undefined) merged.LNAME = lastName;
    const body = { email_address: email, status_if_new: statusIfNew };
    if (status) body.status = status;
    if (Object.keys(merged).length > 0) body.merge_fields = merged;
    return providerFetch(
      `${baseUrl}/lists/${encodeURIComponent(targetList)}/members/${hash}`,
      { method: 'PUT', headers: headers(), body: JSON.stringify(body) },
      fetchImpl
    );
  };

  const tagMember = async ({ listId, email, tags }) => {
    const targetList = resolveListId(listId);
    const hash = subscriberHash(email);
    const normalizedTags = tags.map((t) =>
      typeof t === 'string' ? { name: t, status: 'active' } : t
    );
    await providerFetch(
      `${baseUrl}/lists/${encodeURIComponent(targetList)}/members/${hash}/tags`,
      { method: 'POST', headers: headers(), body: JSON.stringify({ tags: normalizedTags }) },
      fetchImpl
    );
    return { ok: true, email, listId: targetList, tags: normalizedTags };
  };

  const tools = [
    defineTool({
      name: 'mailchimp_upsert_member',
      description: 'Add or update a member in a Mailchimp audience.',
      inputSchema: {
        type: 'object',
        properties: {
          listId: { type: 'string' },
          email: { type: 'string' },
          statusIfNew: { type: 'string' },
          status: { type: 'string' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          mergeFields: { type: 'object' }
        },
        required: ['email']
      },
      execute: upsertMember
    }),
    defineTool({
      name: 'mailchimp_tag_member',
      description: 'Apply one or more tags to a Mailchimp audience member.',
      inputSchema: {
        type: 'object',
        properties: {
          listId: { type: 'string' },
          email: { type: 'string' },
          tags: { type: 'array' }
        },
        required: ['email', 'tags']
      },
      execute: tagMember
    }),
    defineTool({
      name: 'mailchimp_get_member',
      description: 'Fetch a Mailchimp audience member record by email.',
      inputSchema: {
        type: 'object',
        properties: {
          listId: { type: 'string' },
          email: { type: 'string' }
        },
        required: ['email']
      },
      execute: async ({ listId, email }) => {
        const targetList = resolveListId(listId);
        const hash = subscriberHash(email);
        return providerFetch(
          `${baseUrl}/lists/${encodeURIComponent(targetList)}/members/${hash}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      const email = payload.email || payload.contact?.email;
      const listId = payload.list_id || defaultListId;
      if (!email || !listId) {
        return { followedUp: false, reason: 'missing_email_or_list_id' };
      }
      await upsertMember({ listId, email });
      const tags = ['giggy-voice'];
      if (payload.outcome) tags.push(`outcome:${payload.outcome}`);
      await tagMember({ listId, email, tags });
      return { followedUp: true, email, listId, tags };
    }
  };

  return createToolKit({
    name: 'giggy-mailchimp-toolkit',
    version: '1.0.0',
    provider: 'mailchimp',
    tools,
    webhookHandlers
  });
}
