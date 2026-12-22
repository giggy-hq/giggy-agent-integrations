import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

function extractAnswerValue(entry) {
  if (entry === null || entry === undefined) return '';
  if (typeof entry === 'string' || typeof entry === 'number' || typeof entry === 'boolean') {
    return String(entry);
  }
  if (typeof entry === 'object') {
    if (entry.prettyFormat !== undefined) return String(entry.prettyFormat);
    if (entry.answer !== undefined) {
      if (typeof entry.answer === 'object' && entry.answer !== null) {
        return Object.values(entry.answer).filter(Boolean).join(' ');
      }
      return String(entry.answer);
    }
    return Object.values(entry).filter(Boolean).join(' ');
  }
  return '';
}

export function parseJotformWebhookToAgentContext(payload = {}) {
  let raw = {};
  if (typeof payload.rawRequest === 'string') {
    try {
      raw = JSON.parse(payload.rawRequest);
    } catch {
      raw = {};
    }
  } else if (payload.rawRequest && typeof payload.rawRequest === 'object') {
    raw = payload.rawRequest;
  }

  const fields = {};
  let name = '';
  let email = '';
  let phone = '';

  const assignField = (key, value) => {
    if (!value) return;
    const cleanKey = key.replace(/^q\d+_/, '');
    fields[cleanKey] = value;
    const lower = cleanKey.toLowerCase();
    if (!email && lower.includes('email')) email = value;
    if (!phone && (lower.includes('phone') || lower.includes('mobile') || lower.includes('tel'))) phone = value;
    if (!name && (lower === 'name' || lower.includes('fullname') || lower.includes('full_name'))) name = value;
  };

  for (const [k, v] of Object.entries(raw)) {
    if (k === 'slug' || k === 'event_id' || k === 'temp_upload') continue;
    assignField(k, extractAnswerValue(v));
  }

  if (payload.answers && typeof payload.answers === 'object') {
    for (const [k, v] of Object.entries(payload.answers)) {
      const label = v?.name || v?.text || k;
      assignField(String(label), extractAnswerValue(v));
    }
  }

  return {
    source: 'jotform',
    form_id: String(payload.formID || payload.form_id || raw.form_id || ''),
    submission_id: String(payload.submissionID || payload.submission_id || ''),
    contact: {
      ...(name ? { name } : {}),
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {})
    },
    fields
  };
}

export function createJotformToolKit({
  apiKey = process.env.JOTFORM_API_KEY || '',
  baseUrl = process.env.JOTFORM_BASE_URL || 'https://api.jotform.com',
  fetchImpl = globalThis.fetch
} = {}) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const headers = () => ({ APIKEY: apiKey });

  const tools = [
    defineTool({
      name: 'jotform_get_submission',
      description: 'Fetch a single Jotform submission by submission ID.',
      inputSchema: {
        type: 'object',
        properties: {
          submission_id: { type: 'string', description: 'Jotform submission ID' }
        },
        required: ['submission_id']
      },
      async execute({ submission_id }) {
        return providerFetch(
          `${cleanBase}/submission/${encodeURIComponent(submission_id)}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'jotform_list_form_submissions',
      description: 'List submissions for a specific Jotform form ID.',
      inputSchema: {
        type: 'object',
        properties: {
          form_id: { type: 'string', description: 'Jotform form ID' },
          limit: { type: 'number', description: 'Maximum number of submissions to return' },
          offset: { type: 'number', description: 'Pagination offset' }
        },
        required: ['form_id']
      },
      async execute({ form_id, limit = 20, offset = 0 }) {
        const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
        return providerFetch(
          `${cleanBase}/form/${encodeURIComponent(form_id)}/submissions?${params.toString()}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    })
  ];

  const webhookHandlers = {
    'form.submitted': async (payload) => parseJotformWebhookToAgentContext(payload),
    'session.completed': async (payload) => ({
      acknowledged: true,
      session_id: payload.session_id || 'unknown',
      submission_id: payload.metadata?.submission_id || null
    })
  };

  return createToolKit({
    name: '@giggy-integrations/jotform',
    version: '1.0.0',
    provider: 'jotform',
    tools,
    webhookHandlers
  });
}
