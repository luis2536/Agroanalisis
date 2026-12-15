import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { Building2, MapPin, ClipboardCheck, Save, FileText, FileSpreadsheet, AlertTriangle, Truck, Route, Weight, Loader2 } from 'lucide-react';
import { CompanyProfile, ProcessEvent, ProcessStage } from '../types';
import { exportFile } from '../utils/exportFile';
import { TruckRouteMap } from './TruckRouteMap';
import 'leaflet/dist/leaflet.css';

interface ProcessControlModuleProps {
  companyProfile: CompanyProfile;
  events: ProcessEvent[];
  onUpdateProfile: (profile: CompanyProfile) => void;
  onAddEvent: (event: ProcessEvent) => void;
  onDeleteEvent: (id: string) => void;
}

type RoutePoint = [number, number];
const stages: ProcessStage[] = ['Recepción', 'Inspección', 'Cava', 'Sacrificio', 'Beneficio', 'Embolsado', 'Salida'];
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const todayLot = () => `LOTE-${localDate(new Date()).replaceAll('-', '')}`;
const num = (value: string) => value === '' ? undefined : Number(value);
const validPoint = (latitude?: number, longitude?: number): RoutePoint | null =>
  Number.isFinite(latitude) && Number.isFinite(longitude) && latitude! >= -90 && latitude! <= 90 && longitude! >= -180 && longitude! <= 180
    ? [latitude!, longitude!]
    : null;

export const ProcessControlModule: React.FC<ProcessControlModuleProps> = ({
  companyProfile,
  events,
  onUpdateProfile,
  onAddEvent,
  onDeleteEvent,
}) => {
  const [profile, setProfile] = useState(companyProfile);
  const [lotNumber, setLotNumber] = useState(todayLot);
  const [stage, setStage] = useState<ProcessStage>('Recepción');
  const [truckPlate, setTruckPlate] = useState('');
  const [driver, setDriver] = useState('');
  const [farm, setFarm] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [weightTicket, setWeightTicket] = useState('');
  const [grossWeightKg, setGrossWeightKg] = useState('');
  const [netWeightKg, setNetWeightKg] = useState('');
  const [cagesCount, setCagesCount] = useState(0);
  const [birdsCount, setBirdsCount] = useState(0);
  const [mortalityCount, setMortalityCount] = useState(0);
  const [temperatureC, setTemperatureC] = useState(0);
  const [qualityStatus, setQualityStatus] = useState<ProcessEvent['qualityStatus']>('Aprobado');
  const [notes, setNotes] = useState('');
  const [location, setLocation] = useState<{ latitude?: number; longitude?: number }>({});
  const [originPoint, setOriginPoint] = useState<RoutePoint | null>(null);
  const [destinationPoint, setDestinationPoint] = useState<RoutePoint | null>(null);
  const [selectionMode, setSelectionMode] = useState<'origin' | 'destination'>('origin');
  const [locationMessage, setLocationMessage] = useState('Ubicación GPS no capturada');
  const [saved, setSaved] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => setProfile(companyProfile), [companyProfile]);

  const truckCount = useMemo(() => new Set(events.map(event => event.truckPlate).filter(Boolean)).size, [events]);

  const selectMapPoint = (point: RoutePoint) => {
    if (selectionMode === 'origin') {
      setOriginPoint(point);
      setLocationMessage(`Origen seleccionado en mapa: ${point[0].toFixed(5)}, ${point[1].toFixed(5)}`);
    } else {
      setDestinationPoint(point);
      setLocationMessage(`Destino seleccionado en mapa: ${point[0].toFixed(5)}, ${point[1].toFixed(5)}`);
    }
  };

  const getGps = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Este dispositivo no ofrece GPS.');
      return;
    }
    setLocationMessage('Obteniendo ubicación GPS…');
    navigator.geolocation.getCurrentPosition(
      position => {
        const point: RoutePoint = [position.coords.latitude, position.coords.longitude];
        setLocation({ latitude: point[0], longitude: point[1] });
        if (selectionMode === 'origin') setOriginPoint(point);
        else setDestinationPoint(point);
        setLocationMessage(`GPS actual · ${point[0].toFixed(5)}, ${point[1].toFixed(5)} · precisión ±${Math.round(position.coords.accuracy)} m`);
      },
      error => {
        setLocationMessage(error.code === error.PERMISSION_DENIED
          ? 'Permiso GPS denegado. Habilítelo en ajustes o seleccione el punto en el mapa.'
          : 'No se obtuvo GPS. Compruebe ubicación e internet o marque el punto en el mapa.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  };

  const saveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (mortalityCount > birdsCount) {
      setExportMessage('La mortalidad no puede superar la cantidad de aves.');
      return;
    }
    const gross = num(grossWeightKg);
    const net = num(netWeightKg);
    if ((gross !== undefined && gross < 0) || (net !== undefined && net < 0) || (gross !== undefined && net !== undefined && net > gross)) {
      setExportMessage('Revise el peso: el peso neto debe ser positivo y no superar el peso bruto.');
      return;
    }
    const now = new Date();
    onAddEvent({
      id: `PROC-${Date.now()}`,
      lotNumber: lotNumber.trim(),
      date: localDate(now),
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stage,
      truckPlate: truckPlate.trim().toUpperCase(),
      driver: driver.trim(),
      farm: farm.trim(),
      origin: origin.trim(),
      destination: destination.trim(),
      originLatitude: originPoint?.[0],
      originLongitude: originPoint?.[1],
      destinationLatitude: destinationPoint?.[0],
      destinationLongitude: destinationPoint?.[1],
      weightTicket: weightTicket.trim(),
      grossWeightKg: gross,
      netWeightKg: net,
      cagesCount,
      birdsCount,
      mortalityCount,
      temperatureC,
      latitude: location.latitude,
      longitude: location.longitude,
      qualityStatus,
      notes: notes.trim(),
      createdAt: Date.now(),
    });
    setSaved(true);
    setExportMessage('');
    window.setTimeout(() => setSaved(false), 3500);
  };

  const exportPdf = async () => {
    setExporting(true);
    setExportMessage('');
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;
      const bottom = pageHeight - 15;
      const title = 'Informe de trazabilidad y logística avícola';
      doc.setProperties({ title, subject: `${profile.companyName} · ${profile.plantName}`, author: profile.supervisor || 'AgroAI' });
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 38, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(profile.companyName || 'Empresa avícola', margin, 16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`${title} · ${profile.plantName}`, margin, 24);
      doc.text(`Turno: ${profile.shift} · Supervisor: ${profile.supervisor || 'No registrado'} · Emitido: ${new Date().toLocaleString()}`, margin, 31);
      let y = 48;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      const totals = [
        `Registros: ${events.length}`,
        `Camiones: ${truckCount}`,
        `Aves: ${events.reduce((sum, event) => sum + event.birdsCount, 0).toLocaleString()}`,
        `Mortalidad: ${events.reduce((sum, event) => sum + event.mortalityCount, 0).toLocaleString()}`,
      ].join('   |   ');
      doc.text(totals, margin, y);
      y += 10;

      const addText = (text: string, bold = false) => {
        const lines = doc.splitTextToSize(text, pageWidth - margin * 2);
        const height = lines.length * 5;
        if (y + height > bottom) {
          doc.addPage();
          y = 18;
        }
        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.text(lines, margin, y);
        y += height + 2;
      };

      if (!events.length) addText('No hay puntos de control registrados en el período.', true);
      events.forEach((event, index) => {
        addText(`${index + 1}. Lote ${event.lotNumber} · ${event.stage} · ${event.date} ${event.time}`, true);
        addText(`Camión ${event.truckPlate} · Conductor: ${event.driver || 'No indicado'} · Granja: ${event.farm || 'No indicada'}`);
        addText(`Ruta: ${event.origin || 'Origen no indicado'} → ${event.destination || 'Destino no indicado'} · Ticket de peso: ${event.weightTicket || 'No indicado'}`);
        addText(`Jaulas: ${event.cagesCount} · Aves: ${event.birdsCount} · Mortalidad: ${event.mortalityCount} · Bruto: ${event.grossWeightKg ?? '—'} kg · Neto: ${event.netWeightKg ?? '—'} kg`);
        addText(`Calidad: ${event.qualityStatus} · Temperatura: ${event.temperatureC} °C · GPS registrado: ${validPoint(event.latitude, event.longitude)?.map(value => value.toFixed(5)).join(', ') || 'No'}`);
        if (event.notes) addText(`Observaciones: ${event.notes}`);
        y += 3;
      });
      const date = localDate(new Date());
      const result = await exportFile(doc.output('blob'), `trazabilidad_${date}.pdf`);
      setExportMessage(result);
    } catch (error) {
      setExportMessage(error instanceof Error ? `No se pudo guardar el PDF: ${error.message}` : 'No se pudo guardar el PDF.');
    } finally {
      setExporting(false);
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    setExportMessage('');
    try {
      const rows = events.map(event => ({
        Lote: event.lotNumber,
        Fecha: event.date,
        Hora: event.time,
        Etapa: event.stage,
        Empresa: profile.companyName,
        Planta: profile.plantName,
        Granja: event.farm,
        Origen: event.origin,
        Destino: event.destination,
        Conductor: event.driver,
        Placa: event.truckPlate,
        TicketPeso: event.weightTicket,
        PesoBrutoKg: event.grossWeightKg ?? '',
        PesoNetoKg: event.netWeightKg ?? '',
        Jaulas: event.cagesCount,
        Aves: event.birdsCount,
        Mortalidad: event.mortalityCount,
        TemperaturaC: event.temperatureC,
        EstadoCalidad: event.qualityStatus,
        GPSLatitud: event.latitude ?? '',
        GPSLongitud: event.longitude ?? '',
        OrigenLatitud: event.originLatitude ?? '',
        OrigenLongitud: event.originLongitude ?? '',
        DestinoLatitud: event.destinationLatitude ?? '',
        DestinoLongitud: event.destinationLongitude ?? '',
        ConteoCamara: event.cameraCount ?? '',
        ConfianzaCamara: event.cameraConfidence ?? '',
        Notas: event.notes,
      }));
      const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Mensaje: 'No hay registros para el período.' }]);
      sheet['!cols'] = Object.keys(rows[0] || { Mensaje: '' }).map(() => ({ wch: 20 }));
      sheet['!autofilter'] = { ref: sheet['!ref'] || 'A1:A1' };
      sheet['!freeze'] = { xSplit: 0, ySplit: 1 };
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Trazabilidad');
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
        ['Informe de trazabilidad y logística'],
        ['Empresa', profile.companyName],
        ['Planta', profile.plantName],
        ['Supervisor', profile.supervisor || 'No registrado'],
        ['Turno', profile.shift],
        ['Fecha de emisión', new Date().toLocaleString()],
        ['Puntos de control', events.length],
        ['Camiones únicos', truckCount],
        ['Total de aves', events.reduce((sum, event) => sum + event.birdsCount, 0)],
        ['Mortalidad', events.reduce((sum, event) => sum + event.mortalityCount, 0)],
      ]), 'Resumen');
      const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const result = await exportFile(blob, `trazabilidad_${localDate(new Date())}.xlsx`);
      setExportMessage(result);
    } catch (error) {
      setExportMessage(error instanceof Error ? `No se pudo guardar Excel: ${error.message}` : 'No se pudo guardar Excel.');
    } finally {
      setExporting(false);
    }
  };

  const saveProfile = () => {
    onUpdateProfile(profile);
    setExportMessage('Configuración de empresa guardada en este dispositivo.');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-slate-900 p-6 text-white md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/20 p-3"><ClipboardCheck className="h-7 w-7 text-emerald-400" /></div>
          <div><h1 className="text-2xl font-bold">Control de proceso y logística</h1><p className="text-sm text-slate-300">Rutas, camiones, tickets de peso y calidad de cada lote.</p></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportPdf} disabled={exporting} className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold disabled:opacity-60"><FileText className="h-4 w-4" /> PDF</button>
          <button type="button" onClick={exportExcel} disabled={exporting} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold disabled:opacity-60"><FileSpreadsheet className="h-4 w-4" /> Excel</button>
        </div>
      </div>

      {exportMessage && <div role="status" className={`rounded-xl border p-3 text-sm font-semibold ${exportMessage.startsWith('No se pudo') || exportMessage.startsWith('La ') || exportMessage.startsWith('Revise') ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>{exportMessage}</div>}
      {exporting && <div className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Preparando archivo…</div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-1">
          <div className="mb-4 flex items-center gap-2 font-bold text-slate-800"><Building2 className="h-5 w-5 text-emerald-600" /> Datos de la empresa</div>
          <div className="space-y-3">
            <input aria-label="Empresa" value={profile.companyName} onChange={e => setProfile({...profile, companyName: e.target.value})} placeholder="Nombre de la empresa" className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <input aria-label="Planta" value={profile.plantName} onChange={e => setProfile({...profile, plantName: e.target.value})} placeholder="Planta" className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <input aria-label="Supervisor" value={profile.supervisor} onChange={e => setProfile({...profile, supervisor: e.target.value})} placeholder="Supervisor responsable" className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <select aria-label="Turno" value={profile.shift} onChange={e => setProfile({...profile, shift: e.target.value as CompanyProfile['shift']})} className="w-full rounded-xl border border-slate-300 px-3 py-2.5"><option>Matutino</option><option>Vespertino</option><option>Nocturno</option></select>
            <input aria-label="Capacidad" type="number" min="0" value={profile.slaughterCapacity} onChange={e => setProfile({...profile, slaughterCapacity: Number(e.target.value)})} className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <button type="button" onClick={saveProfile} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white"><Save className="h-4 w-4" /> Guardar configuración</button>
          </div>
        </section>

        <form onSubmit={saveEvent} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="mb-1 flex items-center gap-2 font-bold text-slate-800"><Truck className="h-5 w-5 text-emerald-600" /> Registro de camión y ruta</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold uppercase text-slate-600">Lote<input required value={lotNumber} onChange={e => setLotNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Etapa<select value={stage} onChange={e => setStage(e.target.value as ProcessStage)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5">{stages.map(item => <option key={item}>{item}</option>)}</select></label>
            <label className="text-xs font-bold uppercase text-slate-600">Placa camión<input required value={truckPlate} onChange={e => setTruckPlate(e.target.value.toUpperCase())} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Conductor<input value={driver} onChange={e => setDriver(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Granja de origen<input value={farm} onChange={e => setFarm(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Destino / planta<input value={destination} onChange={e => setDestination(e.target.value)} placeholder="Nombre de planta o destino" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Origen / punto de carga<input value={origin} onChange={e => setOrigin(e.target.value)} placeholder="Granja, ciudad o dirección" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Ticket de peso / báscula<input value={weightTicket} onChange={e => setWeightTicket(e.target.value)} placeholder="Folio de báscula" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="flex items-center gap-2 text-xs font-bold uppercase text-slate-600"><Weight className="h-4 w-4" /> Peso bruto (kg)<input type="number" min="0" step="0.1" value={grossWeightKg} onChange={e => setGrossWeightKg(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="flex items-center gap-2 text-xs font-bold uppercase text-slate-600"><Weight className="h-4 w-4" /> Peso neto (kg)<input type="number" min="0" step="0.1" value={netWeightKg} onChange={e => setNetWeightKg(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Jaulas<input type="number" min="0" value={cagesCount} onChange={e => setCagesCount(Math.max(0, Number(e.target.value)))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Aves<input type="number" min="0" value={birdsCount} onChange={e => setBirdsCount(Math.max(0, Number(e.target.value)))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Mortalidad<input type="number" min="0" max={birdsCount} value={mortalityCount} onChange={e => setMortalityCount(Math.max(0, Number(e.target.value)))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Temperatura °C<input type="number" step="0.1" value={temperatureC} onChange={e => setTemperatureC(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Estado de calidad<select value={qualityStatus} onChange={e => setQualityStatus(e.target.value as ProcessEvent['qualityStatus'])} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5"><option>Aprobado</option><option>Observado</option><option>Rechazado</option></select></label>
          </div>
          <div className="flex flex-wrap gap-2 rounded-xl bg-slate-50 p-3">
            <button type="button" onClick={() => setSelectionMode('origin')} className={`rounded-lg px-3 py-2 text-xs font-bold ${selectionMode === 'origin' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700'}`}>Marcar origen en mapa</button>
            <button type="button" onClick={() => setSelectionMode('destination')} className={`rounded-lg px-3 py-2 text-xs font-bold ${selectionMode === 'destination' ? 'bg-rose-600 text-white' : 'bg-white text-slate-700'}`}>Marcar destino en mapa</button>
            <span className="flex items-center gap-1 text-xs text-slate-600"><Route className="h-4 w-4" /> {locationMessage}</span>
          </div>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observaciones, incidencias de ruta y acciones de calidad" className="h-20 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white"><Save className="h-5 w-5" /> Registrar punto de control y ruta</button>
          {saved && <div role="status" className="rounded-xl bg-emerald-100 p-3 text-center text-sm font-bold text-emerald-800">Punto de control y datos del camión guardados en este dispositivo.</div>}
        </form>
      </div>

      <TruckRouteMap
        events={events}
        origin={originPoint}
        destination={destinationPoint}
        selectionMode={selectionMode}
        onSelectPoint={selectMapPoint}
        onUseCurrentLocation={getGps}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200 p-4 font-bold text-slate-800">
          <span>Historial trazable · {events.length} controles / {truckCount} camiones</span>
          <span className="text-sm text-slate-500">Aves: {events.reduce((sum, event) => sum + event.birdsCount, 0).toLocaleString()} · Mortalidad: {events.reduce((sum, event) => sum + event.mortalityCount, 0).toLocaleString()}</span>
        </div>
        {events.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500"><AlertTriangle className="mx-auto mb-2 h-6 w-6" />Aún no hay registros. Complete el formulario y guarde el primer punto de ruta.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Lote / fecha</th><th className="px-4 py-3">Etapa</th><th className="px-4 py-3">Camión / chofer</th><th className="px-4 py-3">Ruta / ticket</th><th className="px-4 py-3">Aves / peso</th><th className="px-4 py-3">Calidad</th><th className="px-4 py-3"></th></tr></thead>
              <tbody>{events.map(event => (
                <tr key={event.id} className="border-t border-slate-100">
                  <td className="px-4 py-3"><strong className="font-mono">{event.lotNumber}</strong><div className="text-xs text-slate-500">{event.date} {event.time}</div></td>
                  <td className="px-4 py-3">{event.stage}</td>
                  <td className="px-4 py-3">{event.truckPlate}<div className="text-xs text-slate-500">{event.driver || 'Sin conductor'}</div></td>
                  <td className="px-4 py-3">{event.origin || event.farm || '—'} → {event.destination || '—'}<div className="text-xs text-slate-500">Ticket: {event.weightTicket || '—'}</div></td>
                  <td className="px-4 py-3">{event.birdsCount} aves<div className="text-xs text-slate-500">{event.netWeightKg ?? '—'} kg netos · {event.cagesCount} jaulas</div></td>
                  <td className="px-4 py-3">{event.qualityStatus}</td>
                  <td className="px-4 py-3"><button type="button" onClick={() => onDeleteEvent(event.id)} className="text-rose-600">Eliminar</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
