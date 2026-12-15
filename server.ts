import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

const app = express();
const port = Number(process.env.PORT || 4174);
const dataDirectory = path.resolve(process.cwd(), '.agroai-data');
const dataFile = path.join(dataDirectory, 'process-events.json');
const apiToken = process.env.AGROAI_API_TOKEN?.trim();
const host = process.env.HOST || '127.0.0.1';

fs.mkdirSync(dataDirectory, { recursive: true });
app.use(express.json({ limit: '10mb' }));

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
