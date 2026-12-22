import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

export function createMondayToolKit({
  apiToken = process.env.MONDAY_API_TOKEN || '',
  endpoint = process.env.MONDAY_API_ENDPOINT || 'https://api.monday.com/v2',
  fetchImpl = globalThis.fetch
} = {}) {
  const graphql = (query, variables = {}) =>
    providerFetch(
      endpoint,
      {
        method: 'POST',
        headers: {
          authorization: apiToken,
          'content-type': 'application/json'
        },
        body: JSON.stringify({ query, variables })
      },
      fetchImpl
    );

  const tools = [
    defineTool({
      name: 'monday_query_items',
      description: 'Query items from a Monday.com board via GraphQL.',
      inputSchema: {
        type: 'object',
        properties: {
          board_id: { type: 'string', description: 'Monday.com board ID' },
          limit: { type: 'number', description: 'Maximum items to return (default 25)' }
        },
        required: ['board_id']
      },
      async execute({ board_id, limit = 25 }) {
        const query = `query ($boardIds: [ID!], $limit: Int!) {
          boards(ids: $boardIds) {
            id
            name
            items_page(limit: $limit) {
              items { id name column_values { id text value } }
            }
          }
        }`;
        return graphql(query, { boardIds: [String(board_id)], limit });
      }
    }),
    defineTool({
      name: 'monday_create_item',
      description: 'Create a new item on a Monday.com board.',
      inputSchema: {
        type: 'object',
        properties: {
          board_id: { type: 'string', description: 'Monday.com board ID' },
          item_name: { type: 'string', description: 'Name of the new item' },
          group_id: { type: 'string', description: 'Optional group ID' },
          column_values: { type: 'object', description: 'Optional column values map' }
        },
        required: ['board_id', 'item_name']
      },
      async execute({ board_id, item_name, group_id, column_values }) {
        const query = `mutation ($boardId: ID!, $itemName: String!, $groupId: String, $columnValues: JSON) {
          create_item(board_id: $boardId, item_name: $itemName, group_id: $groupId, column_values: $columnValues) {
            id
            name
          }
        }`;
        return graphql(query, {
          boardId: String(board_id),
          itemName: item_name,
          ...(group_id ? { groupId: group_id } : {}),
          ...(column_values ? { columnValues: JSON.stringify(column_values) } : {})
        });
      }
    }),
    defineTool({
      name: 'monday_update_columns',
      description: 'Update multiple column values on an existing Monday.com item.',
      inputSchema: {
        type: 'object',
        properties: {
          board_id: { type: 'string', description: 'Monday.com board ID' },
          item_id: { type: 'string', description: 'Monday.com item ID' },
          column_values: { type: 'object', description: 'Column values object to update' }
        },
        required: ['board_id', 'item_id', 'column_values']
      },
      async execute({ board_id, item_id, column_values }) {
        const query = `mutation ($boardId: ID!, $itemId: ID!, $columnValues: JSON!) {
          change_multiple_column_values(board_id: $boardId, item_id: $itemId, column_values: $columnValues) {
            id
            name
          }
        }`;
        return graphql(query, {
          boardId: String(board_id),
          itemId: String(item_id),
          columnValues: JSON.stringify(column_values)
        });
      }
    }),
    defineTool({
      name: 'monday_add_update',
      description: 'Add a comment/update to a Monday.com item.',
      inputSchema: {
        type: 'object',
        properties: {
          item_id: { type: 'string', description: 'Monday.com item ID' },
          body: { type: 'string', description: 'Update body text' }
        },
        required: ['item_id', 'body']
      },
      async execute({ item_id, body }) {
        const query = `mutation ($itemId: ID!, $body: String!) {
          create_update(item_id: $itemId, body: $body) {
            id
            body
          }
        }`;
        return graphql(query, { itemId: String(item_id), body });
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => {
      const sessionId = payload.session_id || 'unknown';
      const itemId = payload.metadata?.item_id;
      const body = payload.summary || `Giggy voice session ${sessionId} completed.`;
      if (!itemId) {
        return { skipped: true, reason: 'missing_item_id', session_id: sessionId };
      }
      const query = `mutation ($itemId: ID!, $body: String!) {
        create_update(item_id: $itemId, body: $body) { id }
      }`;
      return graphql(query, { itemId: String(itemId), body: `Giggy Call (${sessionId}): ${body}` });
    }
  };

  return createToolKit({
    name: '@giggy-integrations/monday',
    version: '1.0.0',
    provider: 'monday',
    tools,
    webhookHandlers
  });
}
