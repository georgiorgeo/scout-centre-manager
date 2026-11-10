// Talking to the server. Every write carries the anti-forgery token that the
// server hands out in the XSRF-TOKEN cookie.

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Thrown when the server could not be reached or could not answer (no signal, server down). */
export class OfflineError extends Error {}

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)
  return match ? decodeURIComponent(match[1]) : ''
}

export async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': csrfToken() }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new OfflineError()
  }
  // A server that is down or unreachable behind a proxy counts as no signal:
  // the change stays queued and is tried again later.
  if (res.status >= 500) throw new OfflineError()
  if (!res.ok) {
    let message = res.statusText
    try {
      const problem = await res.json()
      message = problem.detail || problem.title || message
    } catch {
      // No JSON body; keep the status text.
    }
    throw new ApiError(res.status, message)
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}

export const get = <T>(url: string) => request<T>('GET', url)
export const put = <T>(url: string, body: unknown) => request<T>('PUT', url, body)
export const post = <T>(url: string, body: unknown = {}) => request<T>('POST', url, body)
export const del = (url: string) => request<void>('DELETE', url)

export const newId = () => crypto.randomUUID()
export const today = () => new Date().toISOString().slice(0, 10)
