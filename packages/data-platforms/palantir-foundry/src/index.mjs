import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

export function createPalantirFoundryToolKit({
  hostname = process.env.FOUNDRY_HOSTNAME || 'example.palantirfoundry.com',
  token = process.env.FOUNDRY_TOKEN || '',
  ontologyRid = process.env.FOUNDRY_ONTOLOGY_RID || 'ri.ontology.main.ontology.example',
  fetchImpl = globalThis.fetch
} = {}) {
  const cleanHost = hostname.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const baseUrl = `https://${cleanHost}/api/v2/ontologies/${encodeURIComponent(ontologyRid)}`;
  const headers = () => ({
    authorization: `Bearer ${token}`,
    'content-type': 'application/json'
  });

  const tools = [
    defineTool({
      name: 'foundry_search_objects',
      description: 'Search Ontology objects in Palantir Foundry using Ontology REST API v2.',
      inputSchema: {
        type: 'object',
        properties: {
          object_type: { type: 'string', description: 'Ontology object type API name' },
          where: { type: 'object', description: 'Structured Foundry search filter object' },
          page_size: { type: 'number', description: 'Maximum results per page' }
        },
        required: ['object_type']
      },
      async execute({ object_type, where, page_size = 25 }) {
        return providerFetch(
          `${baseUrl}/objects/${encodeURIComponent(object_type)}/search`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              ...(where ? { where } : {}),
              pageSize: page_size
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'foundry_get_object',
      description: 'Fetch a single Ontology object by object type and primary key.',
      inputSchema: {
        type: 'object',
        properties: {
          object_type: { type: 'string', description: 'Ontology object type API name' },
          primary_key: { type: 'string', description: 'Primary key value of the object' }
        },
        required: ['object_type', 'primary_key']
      },
      async execute({ object_type, primary_key }) {
        return providerFetch(
          `${baseUrl}/objects/${encodeURIComponent(object_type)}/${encodeURIComponent(primary_key)}`,
          { method: 'GET', headers: headers() },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'foundry_execute_action',
      description: 'Apply an Ontology action type in Palantir Foundry.',
      inputSchema: {
        type: 'object',
        properties: {
          action_type: { type: 'string', description: 'Ontology action type API name' },
          parameters: { type: 'object', description: 'Action parameter key/value map' }
        },
        required: ['action_type', 'parameters']
      },
      async execute({ action_type, parameters }) {
        return providerFetch(
          `${baseUrl}/actions/${encodeURIComponent(action_type)}/apply`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({ parameters })
          },
          fetchImpl
        );
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => {
      const sessionId = payload.session_id || 'unknown';
      const actionType = payload.metadata?.action_type || 'log-voice-session';
      return providerFetch(
        `${baseUrl}/actions/${encodeURIComponent(actionType)}/apply`,
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({
            parameters: {
              sessionId,
              summary: payload.summary || `Giggy voice session ${sessionId} completed.`
            }
          })
        },
        fetchImpl
      );
    }
  };

  return createToolKit({
    name: '@giggy-integrations/palantir-foundry',
    version: '1.0.0',
    provider: 'palantir-foundry',
    tools,
    webhookHandlers
  });
}
