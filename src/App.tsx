import { useState, useEffect } from 'react';
import { ActiveModule, AIConfig, AIConnectionStatus, BenefitTicket, CestaRecord, CestasInventoryConfig, CompanyProfile, ProcessEvent } from './types';
import { 
  getStoredAIConfig, 
  saveStoredAIConfig, 
  getStoredTickets, 
  saveStoredTickets,
  getStoredCestas,
  saveStoredCestas,
  getStoredCestasConfig,
  saveStoredCestasConfig,
  getStoredCompanyProfile,
  saveStoredCompanyProfile,
  getStoredProcessEvents,
  saveStoredProcessEvents,
  DEFAULT_AI_CONFIG
} from './utils/storage';
import { loadProcessEventsFromApi, saveProcessEventToApi, deleteProcessEventFromApi } from './utils/processApi';
import { testGeminiConnection } from './utils/gemini';
import { Navbar } from './components/Navbar';
import { AIConfigModule } from './components/AIConfigModule';
import { DashboardModule } from './components/DashboardModule';
import { CestasMaxipollosModule } from './components/CestasMaxipollosModule';
import { IntelligentCaptureModule } from './components/IntelligentCaptureModule';
import { DocumentImporterModule } from './components/DocumentImporterModule';
import { ScaleFormModule } from './components/ScaleFormModule';
import { DidacticGuideModule } from './components/DidacticGuideModule';
import { GitHubDeploymentModule } from './components/GitHubDeploymentModule';
import { AIChatReportModule } from './components/AIChatReportModule';
import { CameraCountingModule } from './components/CameraCountingModule';
import { ProcessControlModule } from './components/ProcessControlModule';

export default function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('cestas');
  const [aiConfig, setAiConfig] = useState<AIConfig>(DEFAULT_AI_CONFIG);
  const [aiConnectionStatus, setAIConnectionStatus] = useState<AIConnectionStatus>('checking');
  const [tickets, setTickets] = useState<BenefitTicket[]>([]);
  const [cestasRecords, setCestasRecords] = useState<CestaRecord[]>([]);
  const [cestasConfig, setCestasConfig] = useState<CestasInventoryConfig>({
    titulo: 'Cestas Maxipollos',
    subtitulo: 'Inv. General: Saldo anterior',
    fechaInicial: '11/9/26',
    saldoInicial: 16,
    conteoPatioBase: 1456,
    actualizadoPatio: 1503,
    alertaStockMinimo: 100,
  });
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile>({
    companyName: 'Agroindustria Avícola',
    plantName: 'Planta de Beneficio',
    supervisor: '',
    shift: 'Matutino',
    slaughterCapacity: 5000,
  });
  const [processEvents, setProcessEvents] = useState<ProcessEvent[]>([]);

  useEffect(() => {
    const storedAIConfig = getStoredAIConfig();
    setAiConfig(storedAIConfig);
    void testGeminiConnection(storedAIConfig.apiKey, storedAIConfig.model).then(result => {
      setAIConnectionStatus(result.success ? 'connected' : 'disconnected');
    });
    setTickets(getStoredTickets());
    setCestasRecords(getStoredCestas());
    setCestasConfig(getStoredCestasConfig());
    setCompanyProfile(getStoredCompanyProfile());
    const localEvents = getStoredProcessEvents();
    setProcessEvents(localEvents);
    void loadProcessEventsFromApi().then(remoteEvents => {
      if (remoteEvents) {
        setProcessEvents(remoteEvents);
        saveStoredProcessEvents(remoteEvents);
      }
    });
  }, []);

  const handleSaveAIConfig = (newConfig: AIConfig) => {
    setAiConfig(newConfig);
    saveStoredAIConfig(newConfig);
  };

  const handleAddTicket = (ticket: BenefitTicket) => {
    const updated = [ticket, ...tickets];
    setTickets(updated);
    saveStoredTickets(updated);
  };

  const handleAddMultipleTickets = (newTickets: BenefitTicket[]) => {
    const updated = [...newTickets, ...tickets];
    setTickets(updated);
    saveStoredTickets(updated);
  };

  const handleDeleteTicket = (id: string) => {
    const updated = tickets.filter(t => t.id !== id);
    setTickets(updated);
    saveStoredTickets(updated);
  };

  const handleUpdateCestasRecords = (updated: CestaRecord[]) => {
    setCestasRecords(updated);
    saveStoredCestas(updated);
  };

  const handleUpdateCestasConfig = (updated: CestasInventoryConfig) => {
    setCestasConfig(updated);
    saveStoredCestasConfig(updated);
  };

  const handleUpdateCompanyProfile = (updated: CompanyProfile) => {
    setCompanyProfile(updated);
    saveStoredCompanyProfile(updated);
  };

  const handleAddProcessEvent = (event: ProcessEvent) => {
    const updated = [event, ...processEvents];
    setProcessEvents(updated);
    saveStoredProcessEvents(updated);
    void saveProcessEventToApi(event);
  };

  const handleDeleteProcessEvent = (id: string) => {
    const updated = processEvents.filter(event => event.id !== id);
    setProcessEvents(updated);
    saveStoredProcessEvents(updated);
    void deleteProcessEventFromApi(id);
  };

  const currentCestasSaldo = cestasRecords.length > 0 
    ? cestasRecords[cestasRecords.length - 1].saldo 
    : cestasConfig.saldoInicial;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans selection:bg-emerald-500 selection:text-white">
      <Navbar
        activeModule={activeModule}
        setActiveModule={setActiveModule}
        aiConfig={aiConfig}
        aiConnectionStatus={aiConnectionStatus}
        tickets={tickets}
        cestasSaldo={currentCestasSaldo}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {activeModule === 'cestas' && (
          <CestasMaxipollosModule
            records={cestasRecords}
            config={cestasConfig}
            aiConfig={aiConfig}
            onUpdateRecords={handleUpdateCestasRecords}
            onUpdateConfig={handleUpdateCestasConfig}
            onNavigateToCapture={() => setActiveModule('capture')}
          />
        )}

        {activeModule === 'dashboard' && (
          <DashboardModule
            tickets={tickets}
          />
        )}

        {activeModule === 'scale' && (
          <ScaleFormModule
            tickets={tickets}
            onAddTicket={handleAddTicket}
            onDeleteTicket={handleDeleteTicket}
          />
        )}

        {activeModule === 'didactic' && (
          <DidacticGuideModule />
        )}

        {activeModule === 'github' && (
          <GitHubDeploymentModule />
        )}

        {activeModule === 'capture' && (
          <IntelligentCaptureModule
            aiConfig={aiConfig}
            onAddTicket={handleAddTicket}
            onNavigateToScale={() => setActiveModule('scale')}
          />
        )}

        {activeModule === 'camera' && (
          <CameraCountingModule
            aiConfig={aiConfig}
            onAddProcessEvent={handleAddProcessEvent}
          />
        )}

        {activeModule === 'control' && (
          <ProcessControlModule
            companyProfile={companyProfile}
            events={processEvents}
            onUpdateProfile={handleUpdateCompanyProfile}
            onAddEvent={handleAddProcessEvent}
            onDeleteEvent={handleDeleteProcessEvent}
          />
        )}

        {activeModule === 'importer' && (
          <DocumentImporterModule
            onAddMultipleTickets={handleAddMultipleTickets}
            onNavigateToDashboard={() => setActiveModule('dashboard')}
          />
        )}

        {activeModule === 'chat' && (
          <AIChatReportModule
            aiConfig={aiConfig}
            tickets={tickets}
          />
        )}

        {activeModule === 'config' && (
          <AIConfigModule
            aiConfig={aiConfig}
            status={aiConnectionStatus}
            onStatusChange={setAIConnectionStatus}
            onSaveConfig={handleSaveAIConfig}
          />
        )}
      </main>
    </div>
  );
}

