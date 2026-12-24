export class CompanionApiError extends Error {
  code: string;
  retryable: boolean;
  details?: unknown;
  status: number;

  constructor(status: number, code: string, message: string, retryable = false, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

function queryString(query: Query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

export function createCompanionClient({ baseUrl, token }: { baseUrl: string; token: string }) {
  const root = baseUrl.replace(/\/$/, '');
  let currentToken = token;

  async function request(path: string, { method = 'GET', body, headers = {} }: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}) {
    const response = await fetch(`${root}/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${currentToken}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    let payload: any = null;
    if (text) {
      try { payload = JSON.parse(text); } catch { payload = text; }
    }
    if (!response.ok) {
      const error = payload?.error || {};
      throw new CompanionApiError(
        response.status,
        error.code || 'request_failed',
        error.message || `Request failed with status ${response.status}.`,
        Boolean(error.retryable),
        error.details,
      );
    }
    return payload;
  }

  const post = (path: string, body?: unknown) => request(path, { method: 'POST', body });
  const patch = (path: string, body?: unknown) => request(path, { method: 'PATCH', body });
  const del = (path: string) => request(path, { method: 'DELETE' });

  return {
    request,
    setToken(nextToken: string) { currentToken = nextToken; },
    get baseUrl() { return root; },
    get token() { return currentToken; },
    getSession: () => request('/session'),
    pair: (body: unknown) => post('/pair', body),
    activateSession: (body: unknown) => post('/session', body),
    listWorkspaces: (query: Query = {}) => request(`/workspaces${queryString(query)}`),
    getWorkspace: (workspaceId: string) => request(`/workspaces/${workspaceId}`),
    setExperienceMode: (workspaceId: string, mode: 'standard' | 'roleplay') => post(`/workspaces/${workspaceId}/experience-mode`, { mode }),
    getTargets: (workspaceId: string) => request(`/workspaces/${workspaceId}/targets`),
    listMessages: (workspaceId: string, query: Query = {}) => request(`/workspaces/${workspaceId}/messages${queryString(query)}`),
    sendMessage: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/messages`, body),
    cancelRun: (runId: string) => post(`/runs/${runId}/cancel`),
    getRun: (runId: string) => request(`/runs/${runId}`),
    getWorkspaceStatus: (workspaceId: string) => request(`/workspaces/${workspaceId}/status`),
    getMediaUrl: (mediaId: string) => request(`/media/url/${encodeURIComponent(mediaId)}`),
    getScene: (workspaceId: string) => request(`/workspaces/${workspaceId}/scene`),
    patchScene: (workspaceId: string, body: unknown) => patch(`/workspaces/${workspaceId}/scene`, body),
    listCharacters: (workspaceId: string, q = '') => request(`/workspaces/${workspaceId}/characters${queryString({ q })}`),
    listTurns: (workspaceId: string, query: Query = {}) => request(`/workspaces/${workspaceId}/turns${queryString(query)}`),
    listChanges: (workspaceId: string, query: Query = {}) => request(`/workspaces/${workspaceId}/changes${queryString(query)}`),
    listDevices: () => request('/devices'),
    rotateDevice: (deviceId: string) => post(`/devices/${deviceId}/rotate`),
    revokeDevice: (deviceId: string) => del(`/devices/${deviceId}`),
  };
}
