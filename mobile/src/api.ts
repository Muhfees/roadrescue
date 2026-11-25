export type API = <T = any>(path: string, options?: { method?: string; body?: unknown; signal?: AbortSignal }) => Promise<T>;

export class GatewayError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function createApi(origin: string, token?: string, onExpired?: () => void): API {
  return async (path, options = {}) => {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (options.signal?.aborted) cancel();
    else options.signal?.addEventListener('abort', cancel);
    const timer = setTimeout(cancel, 15000);
    try {
      const response = await fetch(origin + (path === '/health' ? '' : '/api/v1') + path, {
        method: options.method ?? 'GET',
        headers: {
          Accept: 'application/json',
          ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: 'Bearer ' + token } : {})
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal
      });
      const raw = await response.text();
      let data;
      try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
      if (response.status === 401 && token) onExpired?.();
      if (!response.ok) throw new GatewayError(response.status, data?.code ?? 'GATEWAY_ERROR',
        data?.message ?? 'The gateway could not complete this request.');
      if (raw && data === null) throw new Error('The gateway returned an unreadable response.');
      return data;
    } catch (err) {
      if (err instanceof GatewayError) throw err;
      throw new Error('Could not reach the RoadRescue gateway. Check the connection and try again.');
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', cancel);
    }
  };
}
