import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

const app = express();
const port = Number(process.env.PORT || 4174);
const dataDirectory = path.resolve(process.cwd(), '.agroai-data');
const dataFile = path.join(dataDirectory, 'process-events.json');
const apiToken = process.env.AGROAI_API_TOKEN?.trim();
const host = process.env.HOST || '127.0.0.1';
const allowedOrigins = new Set(
  (process.env.AGROAI_ALLOWED_ORIGINS || 'capacitor://localhost,http://localhost,https://localhost,http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
);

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
  next();
});

app.use('/api/process-events', (request, response, next) => {
  if (!apiToken || request.get('X-AgroAI-Token') === apiToken) {
    next();
    return;
  }
  response.status(401).json({ error: 'No autorizado.' });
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
