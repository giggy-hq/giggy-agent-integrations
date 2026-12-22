import { defineTool, createToolKit, providerFetch } from '@giggy-integrations/core-tools';

export function createAsanaToolKit({
  accessToken = process.env.ASANA_ACCESS_TOKEN || '',
  baseUrl = process.env.ASANA_BASE_URL || 'https://app.asana.com/api/1.0',
  fetchImpl = globalThis.fetch
} = {}) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const headers = () => ({
    authorization: `Bearer ${accessToken}`,
    'content-type': 'application/json'
  });

  const tools = [
    defineTool({
      name: 'asana_list_tasks',
      description: 'List tasks for a given Asana project.',
      inputSchema: {
        type: 'object',
        properties: {
          project_gid: { type: 'string', description: 'Asana project GID' },
          limit: { type: 'number', description: 'Maximum tasks to return' }
        },
        required: ['project_gid']
      },
      async execute({ project_gid, limit = 25 }) {
        const params = new URLSearchParams({ project: project_gid, limit: String(limit) });
        return providerFetch(`${cleanBase}/tasks?${params.toString()}`, { method: 'GET', headers: headers() }, fetchImpl);
      }
    }),
    defineTool({
      name: 'asana_create_task',
      description: 'Create a new task in Asana.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Task title' },
          notes: { type: 'string', description: 'Task description/notes' },
          projects: { type: 'array', description: 'List of project GIDs' },
          assignee: { type: 'string', description: 'Assignee user GID' },
          due_on: { type: 'string', description: 'Due date (YYYY-MM-DD)' }
        },
        required: ['name']
      },
      async execute({ name, notes, projects, assignee, due_on }) {
        return providerFetch(
          `${cleanBase}/tasks`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({
              data: {
                name,
                ...(notes ? { notes } : {}),
                ...(projects ? { projects } : {}),
                ...(assignee ? { assignee } : {}),
                ...(due_on ? { due_on } : {})
              }
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'asana_update_task',
      description: 'Update an existing Asana task by GID.',
      inputSchema: {
        type: 'object',
        properties: {
          task_gid: { type: 'string', description: 'Asana task GID' },
          name: { type: 'string', description: 'Updated task name' },
          notes: { type: 'string', description: 'Updated task notes' },
          completed: { type: 'boolean', description: 'Completion status' }
        },
        required: ['task_gid']
      },
      async execute({ task_gid, name, notes, completed }) {
        return providerFetch(
          `${cleanBase}/tasks/${encodeURIComponent(task_gid)}`,
          {
            method: 'PUT',
            headers: headers(),
            body: JSON.stringify({
              data: {
                ...(name ? { name } : {}),
                ...(notes ? { notes } : {}),
                ...(completed !== undefined ? { completed } : {})
              }
            })
          },
          fetchImpl
        );
      }
    }),
    defineTool({
      name: 'asana_add_comment',
      description: 'Add a comment story to an Asana task.',
      inputSchema: {
        type: 'object',
        properties: {
          task_gid: { type: 'string', description: 'Asana task GID' },
          text: { type: 'string', description: 'Comment text' }
        },
        required: ['task_gid', 'text']
      },
      async execute({ task_gid, text }) {
        return providerFetch(
          `${cleanBase}/tasks/${encodeURIComponent(task_gid)}/stories`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({ data: { text } })
          },
          fetchImpl
        );
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload) => {
      const sessionId = payload.session_id || 'unknown';
      const summary = payload.summary || `Giggy voice session ${sessionId} completed.`;
      const taskGid = payload.metadata?.task_gid;
      if (taskGid) {
        return providerFetch(
          `${cleanBase}/tasks/${encodeURIComponent(taskGid)}/stories`,
          {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({ data: { text: `Giggy Call (${sessionId}): ${summary}` } })
          },
          fetchImpl
        );
      }
      return providerFetch(
        `${cleanBase}/tasks`,
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({
            data: {
              name: `Giggy Follow-up: ${sessionId}`,
              notes: summary,
              ...(payload.metadata?.project_gid ? { projects: [payload.metadata.project_gid] } : {})
            }
          })
        },
        fetchImpl
      );
    }
  };

  return createToolKit({
    name: '@giggy-integrations/asana',
    version: '1.0.0',
    provider: 'asana',
    tools,
    webhookHandlers
  });
}
