import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  MARS_MISSIONS,
  MissionAgency,
  MissionCameraMode,
  MissionLiveTelemetry,
} from '../astronomy/marsMission';

interface MarsMissionPanelProps {
  agency: MissionAgency;
  telemetry: MissionLiveTelemetry;
  isPlaying: boolean;
  cameraMode: MissionCameraMode;
  onSelectAgency: (agency: MissionAgency) => void;
  onJumpToStage: (stageIndex: number) => void;
  onScrubProgress: (progress: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onCameraModeChange: (mode: MissionCameraMode) => void;
  onClose: () => void;
}

const CAMERA_MODES: Array<{ id: MissionCameraMode; label: string }> = [
  { id: 'arc', label: 'Transfer Arc' },
  { id: 'craft', label: 'Follow Craft' },
  { id: 'earth', label: 'Earth' },
  { id: 'mars', label: 'Mars' },
];

export const MarsMissionPanel: React.FC<MarsMissionPanelProps> = ({
  agency,
  telemetry,
  isPlaying,
  cameraMode,
  onSelectAgency,
  onJumpToStage,
  onScrubProgress,
  onTogglePlay,
  onRestart,
  onCameraModeChange,
  onClose,
}) => {
  const [mobileOpen, setMobileOpen] = useState(true);
  const profile = MARS_MISSIONS[agency];
  const stage = telemetry.stage;
  const stageCount = profile.stages.length;

  const panelBody = (
    <div className="glass-panel rounded-2xl p-4 w-[316px] sm:w-[344px] text-slate-100 max-h-[calc(100vh-175px)] overflow-y-auto no-scrollbar">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span
            className="w-6 h-6 rounded-lg flex items-center justify-center border border-white/15"
            style={{ backgroundColor: `${profile.accentColor}22` }}
          >
            <Rocket className="w-3.5 h-3.5" style={{ color: profile.accentColor }} />
          </span>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white leading-none">
              Earth → Mars Mission
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">{profile.transferType}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Exit Mars Mission Simulation"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* SpaceX vs NASA Architecture Toggle */}
      <div className="grid grid-cols-2 gap-1 bg-slate-950/65 p-1 rounded-xl border border-white/8 mt-3">
        {(['spacex', 'nasa'] as MissionAgency[]).map((id) => {
          const active = agency === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectAgency(id)}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold tracking-wide transition-all cursor-pointer border ${
                active
                  ? id === 'spacex'
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.25)]'
                    : 'bg-amber-500/25 border-amber-400/50 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {id === 'spacex' ? 'SpaceX Starship' : 'NASA DRA'}
            </button>
          );
        })}
      </div>

      {/* 6-Stage Interactive Guided Stepper */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-[9.5px] uppercase tracking-[0.15em] text-slate-400 mb-1.5">
          <span>Guided Stages</span>
          <span className="font-mono-tabular text-sky-300">
            Stage {stage.index + 1} / {stageCount}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {profile.stages.map((s) => {
            const isCurrent = s.index === stage.index;
            const isDone = s.index < stage.index;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onJumpToStage(s.index)}
                title={s.title}
                className={`group flex flex-col items-center gap-1 py-1 rounded-lg transition-all cursor-pointer ${
                  isCurrent ? 'bg-white/10' : 'hover:bg-white/5'
                }`}
              >
                <span
                  className="h-1.5 w-full rounded-full transition-all"
                  style={{
                    backgroundColor: isCurrent
                      ? profile.secondaryColor
                      : isDone
                        ? profile.accentColor
                        : 'rgba(148,163,184,0.22)',
                  }}
                />
                <span
                  className={`text-[8.5px] truncate max-w-full px-0.5 ${
                    isCurrent ? 'text-white font-semibold' : 'text-slate-400'
                  }`}
                >
                  {s.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Stage Briefing Card */}
      <div className="mt-3 rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-white leading-snug">{stage.title}</h3>
          {telemetry.isBurning && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-orange-500/20 border border-orange-400/50 text-[9px] font-semibold uppercase tracking-wider text-orange-200 shrink-0 animate-pulse">
              <Flame className="w-2.5 h-2.5" /> Burn
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          <span className="font-mono-tabular text-[10px] px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/30 text-sky-200">
            Δv {stage.deltaV}
          </span>
          <span className="font-mono-tabular text-[10px] px-2 py-0.5 rounded-md bg-white/6 border border-white/10 text-slate-300">
            {stage.durationLabel}
          </span>
        </div>

        <p className="text-[11.5px] leading-relaxed text-slate-300/95 mt-2">{stage.summary}</p>

        <div className="mt-2 pt-2 border-t border-white/8 text-[10.5px] text-emerald-300/95 font-medium">
          {stage.highlight}
        </div>
      </div>

      {/* Prev / Play / Next Guided Navigation */}
      <div className="mt-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onJumpToStage(Math.max(0, stage.index - 1))}
          disabled={stage.index === 0}
          className="px-2.5 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 disabled:opacity-35 border border-white/10 text-xs text-slate-200 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          className="flex-1 py-1.5 px-3 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/45 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? 'Pause Transit' : 'Play Transit'}</span>
        </button>

        <button
          type="button"
          onClick={onRestart}
          title="Restart from Launch"
          className="p-1.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onJumpToStage(Math.min(stageCount - 1, stage.index + 1))}
          disabled={stage.index === stageCount - 1}
          className="px-2.5 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 disabled:opacity-35 border border-white/10 text-xs text-slate-200 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mission Timeline Scrubber */}
      <div className="mt-2.5 flex items-center gap-2">
        <span className="font-mono-tabular text-[10px] text-slate-400 shrink-0">
          Day {Math.round(telemetry.metDays)}
        </span>
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(telemetry.progress * 1000)}
          onChange={(e) => onScrubProgress(Number(e.target.value) / 1000)}
          aria-label="Mission progress"
          className="observatory-slider flex-1"
        />
        <span className="font-mono-tabular text-[10px] text-slate-400 shrink-0">
          {telemetry.totalDays}d
        </span>
      </div>

      {/* Camera Focus Switcher */}
      <div className="mt-3 grid grid-cols-4 gap-1">
        {CAMERA_MODES.map((m) => {
          const active = cameraMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onCameraModeChange(m.id)}
              className={`py-1 px-1.5 rounded-lg text-[10px] font-medium transition-all cursor-pointer border truncate ${
                active
                  ? 'bg-sky-400/20 border-sky-300/45 text-sky-100'
                  : 'bg-white/[0.03] border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Live Spacecraft Telemetry Grid */}
      <div className="grid grid-cols-2 gap-1.5 mt-3 pt-2.5 border-t border-white/10">
        <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1.5">
          <div className="text-[8.5px] uppercase tracking-[0.14em] text-slate-400">To Mars</div>
          <div className="font-mono-tabular text-xs font-medium text-orange-200">
            {telemetry.marsDistanceMKm.toFixed(1)} M km
          </div>
        </div>
        <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1.5">
          <div className="text-[8.5px] uppercase tracking-[0.14em] text-slate-400">
            Comms Delay
          </div>
          <div className="font-mono-tabular text-xs font-medium text-sky-200">
            {telemetry.commsDelayMinutes.toFixed(2)} min
          </div>
        </div>
        <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1.5">
          <div className="text-[8.5px] uppercase tracking-[0.14em] text-slate-400">
            Helio Speed
          </div>
          <div className="font-mono-tabular text-xs font-medium text-white">
            {telemetry.heliocentricSpeedKmS.toFixed(2)} km/s
          </div>
        </div>
        <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1.5">
          <div className="text-[8.5px] uppercase tracking-[0.14em] text-slate-400">
            Sun Distance
          </div>
          <div className="font-mono-tabular text-xs font-medium text-white">
            {telemetry.sunDistanceAU.toFixed(3)} AU
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block fixed right-5 top-20 z-20 pointer-events-auto">
        {panelBody}
      </aside>

      <div className="md:hidden fixed right-2.5 top-[62px] z-20 pointer-events-auto flex flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="glass-panel rounded-full px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-medium text-sky-100 border-sky-400/40 cursor-pointer"
        >
          <Rocket className="w-3.5 h-3.5 text-sky-300" />
          <span>
            Stage {stage.index + 1}: {stage.shortLabel}
          </span>
        </button>
        {mobileOpen && panelBody}
      </div>
    </>
  );
};
