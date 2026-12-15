import React, { useEffect, useRef, useState } from 'react';
import { AIConfig, CameraCountResult, ProcessEvent } from '../types';
import { countBirdsFromImage } from '../utils/gemini';
import { Camera, ScanLine, Save, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface CameraCountingModuleProps {
  aiConfig: AIConfig;
  onAddProcessEvent: (event: ProcessEvent) => void;
}

export const CameraCountingModule: React.FC<CameraCountingModuleProps> = ({ aiConfig, onAddProcessEvent }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CameraCountResult | null>(null);
  const [lotNumber, setLotNumber] = useState(() => {
    const now = new Date();
    return `LOTE-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  });
  const [plate, setPlate] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    return () => stream?.getTracks().forEach(track => track.stop());
  }, [stream]);

  const startCamera = async () => {
    setError('');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      setStream(media);
      if (videoRef.current) {
        videoRef.current.srcObject = media;
        await videoRef.current.play();
      }
    } catch {
      setError('No se pudo abrir la cámara. Permita el acceso o use una foto desde el dispositivo.');
    }
  };

  const stopCamera = () => {
    stream?.getTracks().forEach(track => track.stop());
    setStream(null);
  };

  const captureAndAnalyze = async () => {
    setSaved(false);
    if (!aiConfig.apiKey) {
      setError('Configure primero Gemini en el módulo Config IA.');
      return;
    }
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || video.readyState < 2) {
      setError('Aún no hay una imagen disponible. Espere a que la cámara esté lista.');
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    setPreview(dataUrl);
    setLoading(true);
    setError('');
    try {
      const base64 = dataUrl.split(',')[1];
      setResult(await countBirdsFromImage(aiConfig.apiKey, aiConfig.model, base64, 'image/jpeg'));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Error al analizar la imagen.');
    } finally {
      setLoading(false);
    }
  };

  const saveResult = () => {
    if (!result || saved) return;
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    onAddProcessEvent({
      id: `CAM-${Date.now()}`,
      lotNumber,
      date: localDate,
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stage: 'Beneficio',
      truckPlate: plate || 'SIN-PLACA',
      driver: '',
      farm: '',
      cagesCount: 0,
      birdsCount: result.count,
      mortalityCount: 0,
      temperatureC: 0,
      qualityStatus: result.confidence >= 75 ? 'Aprobado' : 'Observado',
      cameraCount: result.count,
      cameraConfidence: result.confidence,
      notes: result.observations,
      createdAt: Date.now(),
    });
    setSaved(true);
    setResult(null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div className="rounded-2xl bg-slate-900 p-6 text-white">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/20 p-3"><ScanLine className="h-7 w-7 text-emerald-400" /></div>
          <div>
            <h1 className="text-2xl font-bold">Conteo visual inteligente</h1>
            <p className="text-sm text-slate-300">Cuenta aves visibles desde la cámara y conserva una evidencia vinculada al lote.</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0" /> <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <video ref={videoRef} muted playsInline className="aspect-video w-full rounded-xl bg-slate-950 object-contain" />
          <canvas ref={canvasRef} className="hidden" />
          <div className="mt-4 flex gap-3">
            {!stream ? (
              <button type="button" onClick={startCamera} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white">
                <Camera className="h-5 w-5" /> Abrir cámara
              </button>
            ) : (
              <>
                <button type="button" onClick={captureAndAnalyze} disabled={loading} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white disabled:opacity-60">
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ScanLine className="h-5 w-5" />}
                  Analizar conteo
                </button>
                <button type="button" onClick={stopCamera} className="rounded-xl border border-slate-300 px-4 py-3 font-bold text-slate-700">Cerrar</button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          {preview && <img src={preview} alt="Fotografía analizada" className="aspect-video w-full rounded-xl object-cover" />}
          <label className="block text-xs font-bold uppercase text-slate-600">Número de lote
            <input value={lotNumber} onChange={e => setLotNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="block text-xs font-bold uppercase text-slate-600">Placa del camión
            <input value={plate} onChange={e => setPlate(e.target.value.toUpperCase())} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono" />
          </label>
          {result && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-emerald-900">Aves detectadas</span>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <div className="mt-1 text-4xl font-black text-emerald-700">{result.count}</div>
              <div className="mt-1 text-sm text-emerald-800">Confianza: {result.confidence}%</div>
              <p className="mt-2 text-xs text-slate-600">{result.observations}</p>
              <button type="button" onClick={saveResult} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 font-bold text-white">
                <Save className="h-4 w-4" /> Guardar en control
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
