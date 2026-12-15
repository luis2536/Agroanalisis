import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const app = express();
const port = Number(process.env.PORT || 4174);
const dataDirectory = path.resolve(process.cwd(), '.agroai-data');
const dataFile = path.join(dataDirectory, 'process-events.json');
const apiToken = process.env.AGROAI_API_TOKEN?.trim();
const host = process.env.HOST || '127.0.0.1';
const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
const defaultModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const allowedOrigins = new Set(
  (process.env.AGROAI_ALLOWED_ORIGINS || 'capacitor://localhost,http://localhost,https://localhost,http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
);
const aiRequestTimes = new Map<string, number[]>();
const supportedModels = new Set(['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite']);

fs.mkdirSync(dataDirectory, { recursive: true });
app.use(express.json({ limit: '10mb' }));

app.use('/api', (request, response, next) => {
  const origin = request.get('Origin');
  const sameOrigin = origin && (() => {
    try {
      return new URL(origin).host === request.get('host');
    } catch {
      return false;
    }
  })();
  if (origin && (allowedOrigins.has(origin) || sameOrigin)) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-AgroAI-Token');
  }
  if (request.method === 'OPTIONS') {
    response.sendStatus(204);
    return;
  }
  if (request.path.startsWith('/ai/')) {
    const now = Date.now();
    const key = request.ip || 'unknown';
    const recent = (aiRequestTimes.get(key) || []).filter(time => now - time < 60_000);
    if (recent.length >= 20) {
      response.setHeader('Retry-After', '60');
      response.status(429).json({ error: 'Se alcanzó el límite temporal de solicitudes de IA. Espere un minuto y vuelva a intentar.' });
      return;
    }
    recent.push(now);
    aiRequestTimes.set(key, recent);
  }
  next();
});

function getGemini(model?: string): GoogleGenAI {
  if (!geminiApiKey) {
    throw new Error('La IA no está configurada en el servidor. Configure GEMINI_API_KEY en su entorno de servidor.');
  }
  const requestedModel = model?.trim() || defaultModel;
  if (!supportedModels.has(requestedModel)) {
    throw new Error('Modelo no compatible. Seleccione Gemini 3.5 Flash Lite o Gemini 2.5 Flash Lite.');
  }
  return new GoogleGenAI({ apiKey: geminiApiKey });
}

function getRequestImage(body: { imageBase64?: unknown; mimeType?: unknown }): { imageBase64: string; mimeType: string } {
  if (typeof body.imageBase64 !== 'string' || body.imageBase64.length < 20 || body.imageBase64.length > 9_000_000) {
    throw new Error('La imagen falta o supera el tamaño máximo permitido.');
  }
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    throw new Error('Formato de imagen no compatible. Use JPG, PNG o WebP.');
  }
  return { imageBase64: body.imageBase64, mimeType };
}

function parseModelJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('La IA devolvió una respuesta que no se pudo interpretar. Intente nuevamente.');
  return JSON.parse(cleaned.slice(start, end + 1));
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('API key') || error.message.includes('API_KEY_INVALID') || error.message.includes('PERMISSION_DENIED')) {
      return 'La credencial de Gemini del servidor no es válida o no tiene permisos. Revise GEMINI_API_KEY.';
    }
    if (error.message.includes('NOT_FOUND') || error.message.includes('not found')) {
      return 'El modelo seleccionado no está disponible para esta cuenta. Cambie el modelo en Conexión IA.';
    }
  }
  return 'No se pudo completar la solicitud de IA. Verifique la conexión, el modelo y la configuración del servidor.';
}

app.use('/api/process-events', (request, response, next) => {
  if (!apiToken) {
    next();
    return;
  }
  if (request.get('X-AgroAI-Token') === apiToken) {
    next();
    return;
  }
  response.status(401).json({ error: 'No autorizado.' });
});

app.get('/api/ai/status', async (request, response) => {
  if (!geminiApiKey) {
    response.status(503).json({
      connected: false,
      model: defaultModel,
      message: 'El servidor no tiene GEMINI_API_KEY configurada. La clave no debe introducirse en la APK.',
    });
    return;
  }
  try {
    const model = typeof request.query.model === 'string' ? request.query.model : defaultModel;
    if (!supportedModels.has(model)) throw new Error('Modelo no compatible. Seleccione Gemini 3.5 Flash Lite o Gemini 2.5 Flash Lite.');
    const ai = getGemini(model);
    const result = await ai.models.generateContent({
      model,
      contents: 'Responde únicamente: OK',
    });
    if (!result.text?.trim()) throw new Error('Respuesta vacía de Gemini.');
    response.json({ connected: true, model, message: `Conectada y verificada con ${model}.` });
  } catch (error) {
    response.status(502).json({ connected: false, model: defaultModel, message: errorMessage(error), error: errorMessage(error) });
  }
});

app.post('/api/ai/chat', async (request, response) => {
  const { model = defaultModel, userQuestion, tickets } = request.body ?? {};
  if (typeof userQuestion !== 'string' || !userQuestion.trim() || userQuestion.length > 4000 || !Array.isArray(tickets)) {
    response.status(400).json({ error: 'Incluya una consulta válida y los registros de lotes.' });
    return;
  }
  try {
    const context = JSON.stringify(tickets.slice(0, 100).map((ticket: Record<string, unknown>) => ({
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
    const result = await getGemini(model).models.generateContent({
      model,
      contents: `Eres un asistente de control de calidad avícola. Analiza solo los datos proporcionados, indica incertidumbres y no inventes mediciones.\nDatos: ${context}\nConsulta: ${userQuestion.trim()}`,
    });
    response.json({ answer: result.text || 'No se recibió una respuesta del modelo.' });
  } catch (error) {
    response.status(502).json({ error: errorMessage(error) });
  }
});

app.post('/api/ai/count-birds', async (request, response) => {
  try {
    const { imageBase64, mimeType } = getRequestImage(request.body ?? {});
    const model = typeof request.body.model === 'string' ? request.body.model : defaultModel;
    const result = await getGemini(model).models.generateContent({
      model,
      contents: [
        { inlineData: { data: imageBase64, mimeType } },
        'Analiza esta imagen avícola y estima el número de aves claramente visibles, no aves fuera de cuadro. No inventes si no es posible verlas. Devuelve únicamente JSON: {"count":0,"confidence":0,"observations":"breve explicación"}. confidence es entero de 0 a 100.',
      ],
    });
    const parsed = parseModelJson(result.text || '') as { count?: unknown; confidence?: unknown; observations?: unknown };
    response.json({
      count: Math.max(0, Math.round(Number(parsed.count) || 0)),
      confidence: Math.min(100, Math.max(0, Math.round(Number(parsed.confidence) || 0))),
      observations: String(parsed.observations || 'Conteo visual asistido por IA; confirme el resultado antes de usarlo.'),
    });
  } catch (error) {
    response.status(502).json({ error: errorMessage(error) });
  }
});

app.post('/api/ai/extract-ticket', async (request, response) => {
  try {
    const { imageBase64, mimeType } = getRequestImage(request.body ?? {});
    const model = typeof request.body.model === 'string' ? request.body.model : defaultModel;
    const result = await getGemini(model).models.generateContent({
      model,
      contents: [
        { inlineData: { data: imageBase64, mimeType } },
        'Lee esta boleta de recepción avícola. Extrae solo datos legibles, no inventes los que falten. Devuelve JSON con ticketNumber,date (YYYY-MM-DD),farm,driver,plate,cagesCount,birdsCount,mortalityCount,grossWeight,tareWeight,notes. Si un dato no es legible usa null.',
      ],
    });
    const parsed = parseModelJson(result.text || '') as Record<string, unknown>;
    const gross = Number(parsed.grossWeight);
    const tare = Number(parsed.tareWeight);
    if (Number.isFinite(gross) && Number.isFinite(tare) && gross >= tare && tare >= 0) {
      const net = gross - tare;
      parsed.farmNetWeight = net;
      parsed.plantNetWeight = net;
      parsed.shrinkageKg = 0;
      parsed.shrinkagePercentage = 0;
      parsed.operationalYield = 100;
    }
    parsed.status = 'Revisión IA';
    response.json(parsed);
  } catch (error) {
    response.status(502).json({ error: errorMessage(error) });
  }
});

app.post('/api/ai/extract-cestas', async (request, response) => {
  try {
    const { imageBase64, mimeType } = getRequestImage(request.body ?? {});
    const model = typeof request.body.model === 'string' ? request.body.model : defaultModel;
    const result = await getGemini(model).models.generateContent({
      model,
      contents: [
        { inlineData: { data: imageBase64, mimeType } },
        'Extrae filas legibles de esta planilla de inventario de cestas. No inventes datos; conserva solo filas visibles. Devuelve JSON: {"rows":[{"fecha":"","entrada":0,"salida":0,"enCava":0,"saldo":0,"observaciones":""}]}',
      ],
    });
    const parsed = parseModelJson(result.text || '') as { rows?: unknown };
    response.json({ rows: Array.isArray(parsed.rows) ? parsed.rows : [] });
  } catch (error) {
    response.status(502).json({ error: errorMessage(error) });
  }
});

app.get('/api/health', (_request, response) => {
  response.json({
    status: 'ok',
    service: 'AgroAI Internal Server',
    time: new Date().toISOString(),
  });
});

app.get('/api/process-events', (_request, response) => {
  const events = fs.existsSync(dataFile)
    ? JSON.parse(fs.readFileSync(dataFile, 'utf8'))
    : [];
  response.json(events);
});

app.post('/api/process-events', (request, response) => {
  const event = request.body;
  if (!event?.lotNumber || !event?.truckPlate || !event?.stage) {
    response.status(400).json({ error: 'lotNumber, truckPlate y stage son obligatorios.' });
    return;
  }
  const events = fs.existsSync(dataFile)
    ? JSON.parse(fs.readFileSync(dataFile, 'utf8'))
    : [];
  const updated = [event, ...events.filter((item: { id?: string }) => item.id !== event.id)];
  fs.writeFileSync(dataFile, JSON.stringify(updated, null, 2), 'utf8');
  response.status(201).json(event);
});

app.delete('/api/process-events/:id', (request, response) => {
  const events = fs.existsSync(dataFile)
    ? JSON.parse(fs.readFileSync(dataFile, 'utf8'))
    : [];
  const updated = events.filter((item: { id?: string }) => item.id !== request.params.id);
  fs.writeFileSync(dataFile, JSON.stringify(updated, null, 2), 'utf8');
  response.status(204).send();
});

const distDirectory = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDirectory)) {
  app.use(express.static(distDirectory));
  app.get('*', (_request, response) => response.sendFile(path.join(distDirectory, 'index.html')));
}

app.listen(port, host, () => {
  console.log(`AgroAI internal server listening at http://${host}:${port}`);
});
