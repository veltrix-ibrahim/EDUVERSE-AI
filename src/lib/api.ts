import { auth } from './firebase';

async function getAuthHeaders(isFormData = false): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to use EDUVERSE AI services.');
  }
  const token = await user.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export async function apiPostJson<TResponse>(url: string, body: unknown): Promise<TResponse> {
  const headers = await getAuthHeaders(false);
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<TResponse>;
}

export async function apiUploadDocument<TResponse>(file: File): Promise<TResponse> {
  const headers = await getAuthHeaders(true);
  const form = new FormData();
  form.append('file', file);

  const res = await fetch('/api/documents/extract', {
    method: 'POST',
    headers,
    body: form,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: `Upload failed (${res.status})` }));
    throw new Error(errBody.error || `Upload failed (${res.status})`);
  }
  return res.json() as Promise<TResponse>;
}

export async function apiDownloadNoteExport(
  title: string,
  subject: string,
  content: string,
  format: 'pdf' | 'docx' | 'txt',
): Promise<void> {
  const headers = await getAuthHeaders(false);
  const res = await fetch('/api/notes/export', {
    method: 'POST',
    headers,
    body: JSON.stringify({ title, subject, content, format }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: `Export failed (${res.status})` }));
    throw new Error(errBody.error || `Export failed (${res.status})`);
  }

  const blob = await res.blob();
  const safeName =
    title
      .replace(/[^a-zA-Z0-9_\- ]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'study_notes';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
