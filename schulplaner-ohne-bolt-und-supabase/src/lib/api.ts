
const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'schulplaner_token';

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: 'teacher' | 'student';
  created_at: string;
};

export type Subject = {
  id: string;
  name: string;
  user_id: string;
  course_type: 'GK' | 'LK' | null;
  is_abitur_exam: boolean;
  created_at: string;
};

export type Grade = {
  id: string;
  subject_id: string;
  student_name: string;
  value: number;
  category: string | null;
  weight: number;
  date: string;
  created_at: string;
};

export type Appointment = {
  id: string;
  user_id: string;
  title: string;
  date: string;
  subject_id: string | null;
  created_at: string;
};

export type TimetableEntry = {
  id: string;
  user_id: string;
  weekday: number;
  period: number;
  subject_id: string | null;
  room: string | null;
  created_at: string;
};

type ApiOptions = RequestInit & { skipAuth?: boolean };

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { skipAuth, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers);
  if (fetchOptions.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (!skipAuth && token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, { ...fetchOptions, headers });
  } catch {
    throw new Error('Backend nicht erreichbar. Bitte prüfe die Backend-URL.');
  }

  let body: unknown = null;
  try { body = await response.json(); } catch { /* empty response */ }

  if (!response.ok) {
    const message = typeof body === 'object' && body && 'detail' in body
      ? String((body as { detail: unknown }).detail)
      : `Fehler ${response.status}`;
    if (response.status === 401) setToken(null);
    throw new Error(message);
  }
  return body as T;
}

export const api = {
  register: async (email: string, password: string, fullName: string, role: 'teacher' | 'student') => {
    const data = await request<{ token: string; user: Profile }>('/auth/register', {
      method: 'POST', body: JSON.stringify({ email, password, full_name: fullName, role }), skipAuth: true
    });
    setToken(data.token);
    return data.user;
  },
  login: async (email: string, password: string) => {
    const data = await request<{ token: string; user: Profile }>('/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password }), skipAuth: true
    });
    setToken(data.token);
    return data.user;
  },
  me: () => request<{ user: Profile }>('/auth/me').then((d) => d.user),
  logout: () => setToken(null),

  subjects: {
    list: () => request<Subject[]>('/subjects'),
    create: (data: Pick<Subject, 'name' | 'course_type' | 'is_abitur_exam'>) =>
      request<Subject>('/subjects', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Pick<Subject, 'name' | 'course_type' | 'is_abitur_exam'>) =>
      request<Subject>(`/subjects/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id: string) => request<{ ok: boolean }>(`/subjects/${id}`, { method: 'DELETE' }),
  },
  grades: {
    list: () => request<Grade[]>('/grades'),
    create: (data: Omit<Grade, 'id' | 'created_at'>) =>
      request<Grade>('/grades', { method: 'POST', body: JSON.stringify(data) }),
    remove: (id: string) => request<{ ok: boolean }>(`/grades/${id}`, { method: 'DELETE' }),
  },
  appointments: {
    list: () => request<Appointment[]>('/appointments'),
    create: (data: Omit<Appointment, 'id' | 'user_id' | 'created_at'>) =>
      request<Appointment>('/appointments', { method: 'POST', body: JSON.stringify(data) }),
    remove: (id: string) => request<{ ok: boolean }>(`/appointments/${id}`, { method: 'DELETE' }),
  },
  timetable: {
    list: () => request<TimetableEntry[]>('/timetable'),
    create: (data: Omit<TimetableEntry, 'id' | 'user_id' | 'created_at'>) =>
      request<TimetableEntry>('/timetable', { method: 'POST', body: JSON.stringify(data) }),
    remove: (id: string) => request<{ ok: boolean }>(`/timetable/${id}`, { method: 'DELETE' }),
  },
};
