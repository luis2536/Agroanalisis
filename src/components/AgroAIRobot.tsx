import React from 'react';

interface AgroAIRobotProps {
  connected: boolean;
}

export const AgroAIRobot: React.FC<AgroAIRobotProps> = ({ connected }) => (
  <div className="relative mx-auto h-52 w-48 [perspective:700px]" aria-label="Robot AgroAI">
    <div className="absolute inset-x-7 bottom-2 h-5 rounded-[50%] bg-emerald-950/20 blur-md" />
    <div className="agroai-robot absolute inset-0">
      <div className="absolute left-1/2 top-1 h-7 w-2 -translate-x-1/2 rounded-full bg-slate-400" />
      <div className={`absolute left-1/2 top-0 h-3 w-3 -translate-x-1/2 rounded-full ${connected ? 'bg-emerald-400 shadow-[0_0_16px_5px_rgba(52,211,153,.65)]' : 'bg-amber-400'}`} />
      <div className="absolute left-1/2 top-6 h-[5.5rem] w-32 -translate-x-1/2 rounded-[2rem] border-4 border-slate-300 bg-gradient-to-br from-white via-slate-100 to-slate-300 shadow-[inset_-8px_-8px_16px_rgba(15,23,42,.16),8px_12px_18px_rgba(15,23,42,.2)] [transform:rotateY(-12deg)]">
        <div className="absolute inset-x-3 top-4 h-10 rounded-2xl border border-slate-600 bg-slate-900 shadow-inner">
          <div className="flex h-full items-center justify-center gap-5">
            <span className={`h-3 w-3 rounded-full ${connected ? 'bg-emerald-300 shadow-[0_0_10px_3px_rgba(52,211,153,.7)]' : 'bg-amber-300'}`} />
            <span className={`h-3 w-3 rounded-full ${connected ? 'bg-emerald-300 shadow-[0_0_10px_3px_rgba(52,211,153,.7)]' : 'bg-amber-300'}`} />
          </div>
          <div className="absolute left-1/2 top-12 h-1 w-8 -translate-x-1/2 rounded-full bg-emerald-500/80" />
        </div>
        <div className="absolute -left-5 top-8 h-8 w-5 rounded-l-xl border-2 border-slate-300 bg-emerald-500" />
        <div className="absolute -right-5 top-8 h-8 w-5 rounded-r-xl border-2 border-slate-300 bg-emerald-500" />
        <div className="absolute -left-9 top-[4.3rem] h-14 w-4 rounded-full bg-gradient-to-b from-slate-200 to-slate-400" />
        <div className="absolute -right-9 top-[4.3rem] h-14 w-4 rounded-full bg-gradient-to-b from-slate-200 to-slate-400" />
      </div>
      <div className="absolute left-1/2 top-[7.1rem] h-14 w-24 -translate-x-1/2 rounded-[1.4rem] border-4 border-slate-300 bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-[inset_-7px_-6px_12px_rgba(6,78,59,.3),6px_8px_16px_rgba(15,23,42,.2)]">
        <div className="absolute left-1/2 top-2 h-6 w-6 -translate-x-1/2 rounded-lg border-2 border-emerald-100/80 bg-white/20" />
        <div className="absolute -bottom-3 left-4 h-4 w-4 rounded-b-lg bg-slate-500" />
        <div className="absolute -bottom-3 right-4 h-4 w-4 rounded-b-lg bg-slate-500" />
      </div>
      <div className="absolute left-1/2 top-[8.1rem] -translate-x-1/2 text-[9px] font-black tracking-[.18em] text-white">MAXIPOLLO</div>
    </div>
  </div>
);
