const API = '/api';

export function authHeaders(): HeadersInit {
  const token = localStorage.getItem('rt_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      // For FormData the browser must set the multipart boundary itself
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...authHeaders(),
      ...options.headers
    }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  register: (data: { email: string; name: string; password: string }) =>
    request<{ user: any; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  login: (data: { email: string; password: string }) =>
    request<{ user: any; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  me: () => request<{ user: any }>('/auth/me'),

  listBooks: () => request<{ books: any[] }>('/books'),

  getBook: (id: string) =>
    request<{ book: any; membership: any; onlineCount: number }>(`/books/${id}`),

  createBook: (data: FormData) =>
    request<{ book: any }>('/books', { method: 'POST', body: data }),

  deleteBook: (id: string) => request(`/books/${id}`, { method: 'DELETE' }),

  updateProgress: (bookId: string, page: number, progress: number) =>
    request(`/books/${bookId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ page, progress })
    }),

  getAnnotations: (bookId: string) =>
    request<{ annotations: any[] }>(`/books/${bookId}/annotations`),

  createAnnotation: (bookId: string, data: any) =>
    request<{ annotation: any }>(`/books/${bookId}/annotations`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  updateAnnotation: (bookId: string, annId: string, data: any) =>
    request<{ annotation: any }>(`/books/${bookId}/annotations/${annId}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  deleteAnnotation: (bookId: string, annId: string) =>
    request(`/books/${bookId}/annotations/${annId}`, { method: 'DELETE' }),

  react: (bookId: string, annId: string, emoji: string) =>
    request(`/books/${bookId}/annotations/${annId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji })
    }),

  getMessages: (bookId: string, page?: number) => {
    const q = page != null ? `?page=${page}` : '';
    return request<{ messages: any[] }>(`/books/${bookId}/messages${q}`);
  },

  sendMessage: (bookId: string, data: any) =>
    request<{ message: any }>(`/books/${bookId}/messages`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // Discussions
  getDiscussions: (bookId: string) =>
    request<{ discussions: any[] }>(`/books/${bookId}/discussions`),

  getThread: (bookId: string, threadId: string) =>
    request<{ thread: any; messages: any[] }>(`/books/${bookId}/threads/${threadId}`),

  replyToThread: (bookId: string, threadId: string, body: string, parent_id?: string) =>
    request<{ message: any }>(`/books/${bookId}/threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body, parent_id })
    }),

  updatePresence: (bookId: string, page: number, progress: number) =>
    request(`/books/${bookId}/presence`, {
      method: 'POST',
      body: JSON.stringify({ page, progress })
    }),

  getPresence: (bookId: string) =>
    request<{ readers: any[] }>(`/books/${bookId}/presence`),

  define: (word: string) =>
    request<any[]>(`/dictionary/${encodeURIComponent(word)}`),

  // Export helpers (trigger download)
  exportUrl: (bookId: string, kind: 'annotations' | 'discussions' | 'pack' | 'pdf') =>
    `${API}/books/${bookId}/export/${kind}`
};
