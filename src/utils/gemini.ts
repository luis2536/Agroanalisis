import { BenefitTicket, CameraCountResult } from '../types';

const ENV_API_BASE_URL = (import.meta.env.VITE_AGROAI_API_URL as string | undefined)?.replace(/\/$/, '') || '';

async function requestAI<T>(path: string, init?: RequestInit, apiUrl = ENV_API_BASE_URL): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl.replace(/\/$/, '')}/api/ai${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new Error('No se pudo contactar el servidor de IA. Revise la conexión a internet o la URL del servidor.');
  }

  const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
  if (!response.ok) {
    throw new Error(body.error || body.message || `El servidor de IA respondió con error ${response.status}.`);
  }
  return body as T;
}

export async function testGeminiConnection(model = 'gemini-3.5-flash-lite', apiUrl = ENV_API_BASE_URL): Promise<{ success: boolean; message: string }> {
  try {
    const result = await requestAI<{ connected: boolean; model: string; message: string }>(
      `/status?model=${encodeURIComponent(model)}`,
      undefined,
      apiUrl
    );
    return { success: result.connected, message: result.message };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'No fue posible verificar la conexión.',
    };
  }
}

export async function countBirdsFromImage(
  model: string,
  imageBase64: string,
  mimeType = 'image/jpeg',
  apiUrl = ENV_API_BASE_URL
): Promise<CameraCountResult> {
  return requestAI<CameraCountResult>('/count-birds', {
    method: 'POST',
    body: JSON.stringify({ model, imageBase64, mimeType }),
  }, apiUrl);
}

export async function extractTicketFromImage(
  model: string,
  imageBase64: string,
  mimeType = 'image/jpeg',
  apiUrl = ENV_API_BASE_URL
): Promise<Partial<BenefitTicket>> {
  return requestAI<Partial<BenefitTicket>>('/extract-ticket', {
    method: 'POST',
    body: JSON.stringify({ model, imageBase64, mimeType }),
  }, apiUrl);
}

export async function queryAIChatWithContext(
  model: string,
  userQuestion: string,
  tickets: BenefitTicket[],
  apiUrl = ENV_API_BASE_URL
): Promise<string> {
  const result = await requestAI<{ answer: string }>('/chat', {
    method: 'POST',
    body: JSON.stringify({ model, userQuestion, tickets }),
  }, apiUrl);
  return result.answer;
}

export interface ExtractedCestaRow {
  fecha: string;
  entrada: number;
  salida: number;
  enCava: number;
  saldo: number;
  observaciones: string;
}

export async function extractCestasFromImage(
  model: string,
  imageBase64: string,
  mimeType = 'image/jpeg',
  apiUrl = ENV_API_BASE_URL
): Promise<ExtractedCestaRow[]> {
  const result = await requestAI<{ rows: ExtractedCestaRow[] }>('/extract-cestas', {
    method: 'POST',
    body: JSON.stringify({ model, imageBase64, mimeType }),
  }, apiUrl);
  return result.rows;
}
