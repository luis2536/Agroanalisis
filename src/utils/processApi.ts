import { ProcessEvent } from '../types';

const baseUrl = (import.meta.env.VITE_AGROAI_API_URL as string | undefined)?.replace(/\/$/, '') || '';
const apiHeaders = () => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = import.meta.env.VITE_AGROAI_API_TOKEN as string | undefined;
  if (token) headers['X-AgroAI-Token'] = token;
  return headers;
};

export async function loadProcessEventsFromApi(): Promise<ProcessEvent[] | null> {
  try {
    const response = await fetch(`${baseUrl}/api/process-events`, { headers: apiHeaders() });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

export async function saveProcessEventToApi(event: ProcessEvent): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/api/process-events`, {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify(event),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function deleteProcessEventFromApi(id: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/api/process-events/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: apiHeaders(),
    });
    return response.ok;
  } catch {
    return false;
  }
}
