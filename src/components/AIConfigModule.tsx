import React, { useEffect, useState } from 'react';
import { AIConfig, AIConnectionStatus } from '../types';
import { testGeminiConnection } from '../utils/gemini';
import { AgroAIRobot } from './AgroAIRobot';
import { Cpu, CheckCircle2, AlertCircle, Loader2, Save, ShieldCheck, Sparkles, Lightbulb, RefreshCw, KeyRound, Eye, EyeOff } from 'lucide-react';

interface AIConfigModuleProps {
  aiConfig: AIConfig;
  status: AIConnectionStatus;
  onStatusChange: (status: AIConnectionStatus) => void;
  onSaveConfig: (config: AIConfig) => void;
}

export const AIConfigModule: React.FC<AIConfigModuleProps> = ({ aiConfig, status, onStatusChange, onSaveConfig }) => {
  const [apiKey, setApiKey] = useState(aiConfig.apiKey);
  const [model, setModel] = useState(aiConfig.model || 'gemini-3.5-flash-lite');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [savedMessage, setSavedMessage] = useState(false);

  useEffect(() => {
    setApiKey(aiConfig.apiKey);
    setModel(aiConfig.model);
  }, [aiConfig]);

  const checkConnection = async () => {
    setTesting(true);
    onStatusChange('checking');
    setTestResult(null);
    const result = await testGeminiConnection(apiKey, model);
    setTestResult(result);
    onStatusChange(result.success ? 'connected' : 'disconnected');
    setTesting(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = { apiKey: apiKey.trim(), model };
    onSaveConfig(updated);
    setSavedMessage(true);
    setTimeout(() => setSavedMessage(false), 3500);
    await checkConnection();
  };

  const removeKey = () => {
    setApiKey('');
    setTestResult(null);
    onStatusChange('disconnected');
    onSaveConfig({ apiKey: '', model });
  };

  const statusLabel = status === 'connected' ? 'IA activa y verificada' : status === 'checking' ? 'Verificando conexión…' : 'Sin conexión con Gemini';

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid items-center gap-2 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-6 py-7 text-white md:grid-cols-[1fr_auto] md:px-10">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/15 p-3"><Cpu className="h-8 w-8 text-emerald-300" /></div>
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-[.2em] text-emerald-300">Centro de conexión</p>
              <h1 className="text-2xl font-black sm:text-3xl">Conexión de AI</h1>
              <p className="mt-1 max-w-xl text-sm text-slate-300">Asistente agroindustrial para tus controles, informes y análisis.</p>
            </div>
          </div>
          <div className={`mt-4 flex w-fit items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold md:mt-0 ${
            status === 'connected' ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200' :
            status === 'checking' ? 'border-amber-300/40 bg-amber-300/10 text-amber-200' :
            'border-slate-500/50 bg-slate-800 text-slate-200'
          }`}>
            <span className={`h-3 w-3 rounded-full ${status === 'connected' ? 'animate-pulse bg-emerald-400 shadow-[0_0_12px_4px_rgba(52,211,153,.7)]' : status === 'checking' ? 'animate-pulse bg-amber-300' : 'bg-slate-500'}`} />
            {statusLabel}
          </div>
        </div>

        <div className="grid gap-4 border-b border-slate-100 bg-slate-50/80 px-5 py-5 sm:grid-cols-[190px_1fr] sm:items-center sm:px-8">
          <AgroAIRobot connected={status === 'connected'} />
          <div className="space-y-2 text-center sm:text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-800 shadow-sm">
              <Sparkles className="h-4 w-4" /> AgroAI · Maxipollo
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">Hola, soy tu asistente de planta</h2>
            <p className="max-w-2xl text-sm leading-6 text-slate-600">Puedo apoyar con lectura de boletas, conteo visual y consultas de lotes. La luz verde se enciende cuando Gemini responde correctamente desde este teléfono.</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6 p-5 sm:p-8">
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-950">
            <div className="mb-1 flex items-center gap-2 font-extrabold"><ShieldCheck className="h-5 w-5" /> Conexión directa y sencilla</div>
            <p>La clave se guarda en este dispositivo y Gemini recibe directamente las consultas e imágenes. No se incluye dentro del instalador, pero alguien con acceso al teléfono podría extraerla. Para mayor protección, usa un bloqueo de pantalla y no compartas este dispositivo.</p>
          </div>

          <div className="space-y-5">
            <label className="block text-sm font-bold text-slate-800">
              <span className="mb-2 flex items-center gap-2"><KeyRound className="h-4 w-4 text-emerald-700" /> Clave nueva de Google Gemini</span>
              <span className="relative block">
              <input
                type={showKey ? 'text' : 'password'}
                autoComplete="new-password"
                value={apiKey}
                onChange={event => { setApiKey(event.target.value); onStatusChange('disconnected'); }}
                placeholder="Pega aquí la clave nueva"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-12 font-mono font-medium shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
              <button type="button" onClick={() => setShowKey(value => !value)} aria-label={showKey ? 'Ocultar clave' : 'Mostrar clave'} className="absolute inset-y-0 right-3 text-slate-500">
                {showKey ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
              </span>
              <span className="mt-1 block text-xs font-normal text-slate-500">Genera una clave en Google AI Studio. No uses la que compartiste en la captura; revócala primero.</span>
            </label>

            <label className="block text-sm font-bold text-slate-800">
              <span className="mb-2 flex items-center gap-2"><Cpu className="h-4 w-4 text-emerald-700" /> Modelo Gemini</span>
              <select value={model} onChange={event => { setModel(event.target.value); onStatusChange('disconnected'); }} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200">
                <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite · rápido y recomendado</option>
                <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash Lite · alternativa ligera</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-slate-500">La conexión se verifica con una consulta real. Si el modelo no está habilitado, verás el motivo.</span>
            </label>
          </div>

          {testResult && (
            <div role="status" className={`flex items-start gap-3 rounded-xl border p-4 text-sm font-semibold ${
              testResult.success ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}>
              {testResult.success ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />}
              <span>{testResult.message}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row">
            <button type="button" onClick={checkConnection} disabled={testing || !apiKey.trim()} className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-5 py-3 font-bold text-slate-800 shadow-sm hover:border-emerald-400 disabled:opacity-60">
              {testing ? <Loader2 className="h-5 w-5 animate-spin text-emerald-600" /> : <RefreshCw className="h-5 w-5 text-emerald-700" />}
              {testing ? 'Comprobando Gemini…' : 'Probar conexión real'}
            </button>
            <button type="submit" disabled={testing} className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-extrabold text-white shadow-lg shadow-emerald-700/20 hover:bg-emerald-700 disabled:opacity-60">
              <Save className="h-5 w-5" /> Guardar y verificar
            </button>
          </div>
          {apiKey && (
            <button type="button" onClick={removeKey} className="text-sm font-bold text-rose-700 underline decoration-rose-300 underline-offset-4">
              Borrar la clave guardada en este teléfono
            </button>
          )}
          {savedMessage && <div role="status" className="rounded-xl bg-emerald-100 p-3 text-center text-sm font-bold text-emerald-900">Preferencias guardadas en este dispositivo.</div>}
        </form>
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p><strong>Primer uso:</strong> crea una clave nueva en Google AI Studio, pégala aquí una sola vez y pulsa <strong>Guardar y verificar</strong>. El uso gratuito depende de los límites vigentes de Google; no hay una clave universal gratuita que se pueda instalar para todos.</p>
      </div>
    </div>
  );
};
