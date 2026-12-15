import { GoogleGenAI } from '@google/genai';
import { BenefitTicket, CameraCountResult } from '../types';

function createGeminiClient(apiKey: string): GoogleGenAI {
  if (!apiKey.trim()) {
    throw new Error('Añade una clave Gemini nueva en Conexión AI para activar esta función.');
  }
  return new GoogleGenAI({ apiKey: apiKey.trim() });
}

function parseModelJson<T>(text: string): T {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) {
    throw new Error('Gemini devolvió una respuesta ilegible. Intenta de nuevo o captura los datos manualmente.');
  }
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    throw new Error('Gemini devolvió datos que no se pudieron interpretar. Intenta otra vez.');
  }
}

function getErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'No se pudo conectar con Gemini. Revisa internet y vuelve a probar.';
  if (error.message.includes('API_KEY_INVALID') || error.message.toLowerCase().includes('api key not valid')) {
    return 'La clave Gemini no es válida. Revisa que la hayas copiado correctamente o genera una nueva.';
  }
  if (error.message.includes('NOT_FOUND') || error.message.toLowerCase().includes('not found')) {
    return 'Ese modelo no está disponible para esta clave. Prueba Gemini 2.5 Flash Lite.';
  }
  if (error.message.includes('429') || error.message.toLowerCase().includes('resource_exhausted')) {
    return 'Se alcanzó el límite gratuito temporal de Gemini. Espera un momento y vuelve a intentar.';
  }
  return error.message;
}

export async function testGeminiConnection(
  apiKey: string,
  model = 'gemini-3.5-flash-lite'
): Promise<{ success: boolean; message: string }> {
  if (!apiKey.trim()) {
    return { success: false, message: 'Introduce tu clave Gemini para probar la conexión.' };
  }
  try {
    const result = await createGeminiClient(apiKey).models.generateContent({
      model,
      contents: 'Responde únicamente: OK',
    });
    if (!result.text?.trim()) throw new Error('Gemini respondió sin contenido.');
    return { success: true, message: `Conectado correctamente con ${model}.` };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function countBirdsFromImage(
  apiKey: string,
  model: string,
  imageBase64: string,
  mimeType = 'image/jpeg'
): Promise<CameraCountResult> {
  const result = await createGeminiClient(apiKey).models.generateContent({
    model,
    contents: [
      { inlineData: { data: imageBase64, mimeType } },
      'Analiza esta imagen avícola y estima el número de aves claramente visibles. No inventes aves fuera de cuadro. Devuelve únicamente JSON: {"count":0,"confidence":0,"observations":"breve explicación"}. confidence es entero de 0 a 100.',
    ],
  });
  const parsed = parseModelJson<{ count?: unknown; confidence?: unknown; observations?: unknown }>(result.text || '');
  return {
    count: Math.max(0, Math.round(Number(parsed.count) || 0)),
    confidence: Math.min(100, Math.max(0, Math.round(Number(parsed.confidence) || 0))),
    observations: String(parsed.observations || 'Conteo asistido por IA; confirme el resultado antes de usarlo.'),
  };
}

export async function extractTicketFromImage(
  apiKey: string,
  model: string,
  imageBase64: string,
  mimeType = 'image/jpeg'
): Promise<Partial<BenefitTicket>> {
  const result = await createGeminiClient(apiKey).models.generateContent({
    model,
    contents: [
      { inlineData: { data: imageBase64, mimeType } },
      'Lee esta boleta de recepción avícola. Extrae solo datos legibles, no inventes los que falten. Devuelve JSON con ticketNumber,date (YYYY-MM-DD),farm,driver,plate,cagesCount,birdsCount,mortalityCount,grossWeight,tareWeight,notes. Si un dato no es legible usa null.',
    ],
  });
  const parsed = parseModelJson<Partial<BenefitTicket>>(result.text || '');
  const gross = Number(parsed.grossWeight);
  const tare = Number(parsed.tareWeight);
  if (Number.isFinite(gross) && Number.isFinite(tare) && gross >= tare && tare >= 0) {
    parsed.farmNetWeight = gross - tare;
    parsed.plantNetWeight = 0;
    parsed.shrinkageKg = 0;
    parsed.shrinkagePercentage = 0;
    parsed.operationalYield = 0;
  }
  parsed.status = 'Revisión IA';
  return parsed;
}

export async function queryAIChatWithContext(
  apiKey: string,
  model: string,
  userQuestion: string,
  tickets: BenefitTicket[]
): Promise<string> {
  const context = JSON.stringify(tickets.slice(0, 100).map(ticket => ({
    ticket: ticket.ticketNumber,
    fecha: ticket.date,
    granja: ticket.farm,
    aves: ticket.birdsCount,
    mortalidad: ticket.mortalityCount,
    pesoNetoGranja: ticket.farmNetWeight,
    pesoNetoPlanta: ticket.plantNetWeight,
    mermaKg: ticket.shrinkageKg,
    mermaPct: ticket.shrinkagePercentage,
    rendimiento: ticket.operationalYield,
  })));
  const result = await createGeminiClient(apiKey).models.generateContent({
    model,
    contents: `Eres un asistente de control de calidad avícola. Analiza solo los datos proporcionados, indica incertidumbres y no inventes mediciones.\nDatos: ${context}\nConsulta: ${userQuestion.trim()}`,
  });
  return result.text || 'Gemini no devolvió una respuesta.';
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
  apiKey: string,
  model: string,
  imageBase64: string,
  mimeType = 'image/jpeg'
): Promise<ExtractedCestaRow[]> {
  const result = await createGeminiClient(apiKey).models.generateContent({
    model,
    contents: [
      { inlineData: { data: imageBase64, mimeType } },
      'Extrae las filas legibles de esta planilla de inventario de cestas. No inventes datos; conserva solo las filas visibles. Devuelve JSON: {"rows":[{"fecha":"","entrada":0,"salida":0,"enCava":0,"saldo":0,"observaciones":""}]}',
    ],
  });
  const parsed = parseModelJson<{ rows?: unknown }>(result.text || '');
  if (!Array.isArray(parsed.rows)) throw new Error('Gemini no encontró filas legibles en la imagen.');
  return parsed.rows as ExtractedCestaRow[];
}
