import React, { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { Building2, MapPin, ClipboardCheck, Save, FileText, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import { CompanyProfile, ProcessEvent, ProcessStage } from '../types';

interface ProcessControlModuleProps {
  companyProfile: CompanyProfile;
  events: ProcessEvent[];
  onUpdateProfile: (profile: CompanyProfile) => void;
  onAddEvent: (event: ProcessEvent) => void;
  onDeleteEvent: (id: string) => void;
}

const stages: ProcessStage[] = ['Recepción', 'Inspección', 'Cava', 'Sacrificio', 'Beneficio', 'Embolsado', 'Salida'];

export const ProcessControlModule: React.FC<ProcessControlModuleProps> = ({
  companyProfile,
  events,
  onUpdateProfile,
  onAddEvent,
  onDeleteEvent,
}) => {
  const [profile, setProfile] = useState(companyProfile);
  const [lotNumber, setLotNumber] = useState(() => {
    const now = new Date();
    return `LOTE-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  });
  const [stage, setStage] = useState<ProcessStage>('Recepción');
  const [truckPlate, setTruckPlate] = useState('');
  const [driver, setDriver] = useState('');
  const [farm, setFarm] = useState('');
  const [cagesCount, setCagesCount] = useState(0);
  const [birdsCount, setBirdsCount] = useState(0);
  const [mortalityCount, setMortalityCount] = useState(0);
  const [temperatureC, setTemperatureC] = useState(0);
  const [qualityStatus, setQualityStatus] = useState<ProcessEvent['qualityStatus']>('Aprobado');
  const [notes, setNotes] = useState('');
  const [location, setLocation] = useState<{ latitude?: number; longitude?: number }>({});
  const [locationMessage, setLocationMessage] = useState('GPS no obtenido');
  const [saved, setSaved] = useState(false);

  useEffect(() => setProfile(companyProfile), [companyProfile]);

  const getGps = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Este dispositivo no ofrece ubicación.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      position => {
        setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setLocationMessage(`${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)} · ±${Math.round(position.coords.accuracy)} m`);
      },
      () => setLocationMessage('No fue posible obtener la ubicación. Revise los permisos.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const saveProfile = () => onUpdateProfile(profile);

  const saveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    onAddEvent({
      id: `PROC-${Date.now()}`,
      lotNumber,
      date: localDate,
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stage,
      truckPlate: truckPlate.toUpperCase(),
      driver,
      farm,
      cagesCount,
      birdsCount,
      mortalityCount,
      temperatureC,
      latitude: location.latitude,
      longitude: location.longitude,
      qualityStatus,
      notes,
      createdAt: Date.now(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const exportPdf = () => {
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(profile.companyName, 14, 18);
    doc.setFontSize(11);
    doc.text(`Informe de trazabilidad - ${profile.plantName}`, 14, 26);
    doc.text(`Turno: ${profile.shift} | Supervisor: ${profile.supervisor || 'No registrado'}`, 14, 34);
    let y = 44;
    events.forEach((event, index) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold');
      doc.text(`${index + 1}. ${event.lotNumber} - ${event.stage}`, 14, y);
      doc.setFont('helvetica', 'normal');
      doc.text(`${event.date} ${event.time} | Camión ${event.truckPlate} | Aves ${event.birdsCount}`, 14, y + 6);
      doc.text(`Estado: ${event.qualityStatus} | Mortalidad: ${event.mortalityCount} | Temperatura: ${event.temperatureC} C`, 14, y + 12);
      y += 20;
    });
    doc.save(`trazabilidad_${profile.plantName}_${localDate}.pdf`);
  };

  const exportExcel = () => {
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const rows = events.map(event => ({
      Lote: event.lotNumber,
      Fecha: event.date,
      Hora: event.time,
      Etapa: event.stage,
      Empresa: profile.companyName,
      Planta: profile.plantName,
      Granja: event.farm,
      Chofer: event.driver,
      Placa: event.truckPlate,
      Jaulas: event.cagesCount,
      Aves: event.birdsCount,
      Mortalidad: event.mortalityCount,
      TemperaturaC: event.temperatureC,
      EstadoCalidad: event.qualityStatus,
      ConteoCamara: event.cameraCount ?? '',
      ConfianzaCamara: event.cameraConfidence ?? '',
      Latitud: event.latitude ?? '',
      Longitud: event.longitude ?? '',
      Notas: event.notes,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Trazabilidad');
    XLSX.writeFile(workbook, `trazabilidad_${localDate}.xlsx`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-slate-900 p-6 text-white md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/20 p-3"><ClipboardCheck className="h-7 w-7 text-emerald-400" /></div>
          <div><h1 className="text-2xl font-bold">Control integral de proceso</h1><p className="text-sm text-slate-300">Recepción, sacrificio, beneficio, embolsado y salida.</p></div>
        </div>
        <div className="flex gap-2">
          <button onClick={exportPdf} className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold"><FileText className="h-4 w-4" /> PDF</button>
          <button onClick={exportExcel} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold"><FileSpreadsheet className="h-4 w-4" /> Excel</button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-1">
          <div className="mb-4 flex items-center gap-2 font-bold text-slate-800"><Building2 className="h-5 w-5 text-emerald-600" /> Datos de la empresa</div>
          <div className="space-y-3">
            <input aria-label="Empresa" value={profile.companyName} onChange={e => setProfile({...profile, companyName: e.target.value})} placeholder="Nombre de la empresa" className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <input aria-label="Planta" value={profile.plantName} onChange={e => setProfile({...profile, plantName: e.target.value})} placeholder="Planta" className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <input aria-label="Supervisor" value={profile.supervisor} onChange={e => setProfile({...profile, supervisor: e.target.value})} placeholder="Supervisor responsable" className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <select aria-label="Turno" value={profile.shift} onChange={e => setProfile({...profile, shift: e.target.value as CompanyProfile['shift']})} className="w-full rounded-xl border border-slate-300 px-3 py-2.5">
              <option>Matutino</option><option>Vespertino</option><option>Nocturno</option>
            </select>
            <input aria-label="Capacidad" type="number" value={profile.slaughterCapacity} onChange={e => setProfile({...profile, slaughterCapacity: Number(e.target.value)})} className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <button onClick={saveProfile} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white"><Save className="h-4 w-4" /> Guardar configuración</button>
          </div>
        </section>

        <form onSubmit={saveEvent} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold uppercase text-slate-600">Lote<input required value={lotNumber} onChange={e => setLotNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Etapa<select value={stage} onChange={e => setStage(e.target.value as ProcessStage)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5">{stages.map(item => <option key={item}>{item}</option>)}</select></label>
            <label className="text-xs font-bold uppercase text-slate-600">Placa camión<input required value={truckPlate} onChange={e => setTruckPlate(e.target.value.toUpperCase())} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Conductor<input value={driver} onChange={e => setDriver(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Granja<input value={farm} onChange={e => setFarm(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Estado calidad<select value={qualityStatus} onChange={e => setQualityStatus(e.target.value as ProcessEvent['qualityStatus'])} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5"><option>Aprobado</option><option>Observado</option><option>Rechazado</option></select></label>
            <label className="text-xs font-bold uppercase text-slate-600">Jaulas<input type="number" min="0" value={cagesCount} onChange={e => setCagesCount(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Aves<input type="number" min="0" value={birdsCount} onChange={e => setBirdsCount(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Mortalidad<input type="number" min="0" value={mortalityCount} onChange={e => setMortalityCount(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-xs font-bold uppercase text-slate-600">Temperatura °C<input type="number" step="0.1" value={temperatureC} onChange={e => setTemperatureC(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
          </div>
          <button type="button" onClick={getGps} className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-800"><MapPin className="h-4 w-4" /> {locationMessage}</button>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observaciones, hallazgos o acciones correctivas" className="h-20 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white"><Save className="h-5 w-5" /> Registrar punto de control</button>
          {saved && <div className="rounded-xl bg-emerald-100 p-3 text-center text-sm font-bold text-emerald-800">Registro guardado en el dispositivo.</div>}
        </form>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4 font-bold text-slate-800">Historial trazable ({events.length})</div>
        {events.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500"><AlertTriangle className="mx-auto mb-2 h-6 w-6" />No hay registros. Comience con el primer punto de recepción.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Lote</th>
                  <th className="px-4 py-3">Etapa</th>
                  <th className="px-4 py-3">Camión</th>
                  <th className="px-4 py-3">Aves</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {events.map(event => (
                  <tr key={event.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono font-bold">{event.lotNumber}</td>
                    <td className="px-4 py-3">{event.stage}</td>
                    <td className="px-4 py-3">{event.truckPlate}</td>
                    <td className="px-4 py-3">{event.birdsCount}</td>
                    <td className="px-4 py-3">{event.qualityStatus}</td>
                    <td className="px-4 py-3"><button onClick={() => onDeleteEvent(event.id)} className="text-rose-600">Eliminar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
