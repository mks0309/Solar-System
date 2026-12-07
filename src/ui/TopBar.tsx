import React, { useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  Grid,
  Orbit,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
  ChevronDown,
  Scale,
  X,
} from 'lucide-react';
import { CELESTIAL_PRESETS, CelestialPreset } from '../astronomy/presets';
import { CameraPreset, ScaleMode, SceneSettings } from '../scene/types';

interface TopBarProps {
  settings: SceneSettings;
  simTimeMs: number;
  isLive: boolean;
  audioEnabled: boolean;
  activePresetId: string;
  onSelectPreset: (preset: CelestialPreset) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onToggleScale: (mode: ScaleMode) => void;
  onToggleOrbits: () => void;
  onToggleLabels: () => void;
  onToggleGrid: () => void;
  onToggleAudio: () => void;
  onToggleCinema: () => void;
  onToggleMission: () => void;
}

const CAMERA_VIEWS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'topdown', label: 'Top-Down' },
  { id: 'inner', label: 'Inner' },
  { id: 'cinematic', label: 'Drift' },
];

export const TopBar: React.FC<TopBarProps> = ({
  settings,
  simTimeMs,
  isLive,
  audioEnabled,
  activePresetId,
  onSelectPreset,
  onCameraPreset,
  onToggleScale,
  onToggleOrbits,
  onToggleLabels,
  onToggleGrid,
  onToggleAudio,
  onToggleCinema,
  onToggleMission,
}) => {
  const [useUTC, setUseUTC] = useState(true);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);

  const dateObj = new Date(simTimeMs);
  const formattedDate = useUTC
    ? dateObj.toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
    : dateObj.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });

  const compactMobileDate = useUTC
    ? dateObj.toISOString().slice(5, 16).replace('T', ' ') + 'Z'
    : dateObj.toLocaleString(undefined, {
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

  const activePreset =
    CELESTIAL_PRESETS.find((p) => p.id === activePresetId) ?? CELESTIAL_PRESETS[0];

  return (
    <header className="fixed top-0 left-0 right-0 z-30 pointer-events-none px-2.5 pt-2.5 sm:px-5 sm:pt-4">
      <div className="max-w-[1680px] mx-auto flex items-start justify-between gap-2">
        {/* Left: Brand & Live Observatory Clock */}
        <div className="pointer-events-auto glass-panel rounded-2xl px-2.5 py-2 sm:px-4 sm:py-2.5 flex items-center gap-2 sm:gap-3 min-w-0 max-w-[calc(100vw-206px)] sm:max-w-none overflow-hidden">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-200 shadow-[0_0_12px_rgba(251,191,36,0.85)]" />
            <div className="leading-none">
              <div className="text-[11.5px] sm:text-sm font-semibold tracking-[0.18em] sm:tracking-[0.22em] text-white">
                HELIOS
              </div>
              <div className="hidden sm:block text-[9px] tracking-[0.2em] uppercase text-slate-400 mt-0.5">
                Observatory
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-white/10 shrink-0" />

          <button
            type="button"
            onClick={() => setUseUTC((v) => !v)}
            title="Switch between UTC and Local time"
            className="flex flex-col items-start text-left cursor-pointer group min-w-0 overflow-hidden"
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isLive
                    ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                    : 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]'
                }`}
              />
              <span
                className={`text-[9px] font-semibold tracking-[0.14em] sm:tracking-[0.18em] uppercase whitespace-nowrap ${
                  isLive ? 'text-emerald-300' : 'text-sky-300'
                }`}
              >
                <span className="sm:hidden">{isLive ? 'LIVE' : 'SIM'}</span>
                <span className="hidden sm:inline">
                  {isLive ? 'LIVE EPHEMERIS' : 'TIME TRAVEL'}
                </span>
              </span>
            </div>
            <span className="font-mono-tabular text-[10px] sm:text-xs text-slate-200 group-hover:text-white transition-colors whitespace-nowrap">
              <span className="sm:hidden">{compactMobileDate}</span>
              <span className="hidden sm:inline">{formattedDate}</span>
            </span>
          </button>
        </div>

        {/* Center (Desktop): Camera View Presets */}
        <div className="hidden lg:flex pointer-events-auto glass-panel rounded-full p-1 items-center gap-0.5">
          {CAMERA_VIEWS.map((view) => {
            const active = settings.cameraPreset === view.id && settings.selectedBody === 'sun';
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => onCameraPreset(view.id)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-medium tracking-wider uppercase transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-400/20 text-sky-100 border border-sky-300/40 shadow-[0_0_12px_rgba(56,189,248,0.25)]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                {view.label}
              </button>
            );
          })}
        </div>

        {/* Right: Mars Mission + Celestial Moments + Display Menu + Audio + Cinema Mode */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {/* Guided Earth -> Mars Mission Toggle */}
          <button
            type="button"
            onClick={onToggleMission}
            title="Guided Earth to Mars Mission (SpaceX & NASA)"
            className={`glass-panel rounded-xl p-2 sm:px-3 sm:py-2.5 flex items-center gap-1.5 text-xs font-medium transition-all cursor-pointer ${settings.missionActive ? 'border-orange-400/60 bg-orange-500/20 text-orange-100 shadow-[0_0_16px_rgba(249,115,22,0.35)]' : 'text-slate-100 hover:border-orange-300/45 hover:text-orange-100'}`}
          >
            <Rocket className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Mars Mission</span>
          </button>

          {/* Celestial Moments Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setPresetsOpen((o) => !o);
                setDisplayOpen(false);
              }}
              className="glass-panel rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex items-center gap-1.5 text-xs text-slate-100 hover:border-white/25 transition-colors cursor-pointer"
              title="Celestial Moments"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="hidden md:inline max-w-[130px] truncate font-medium">
                {activePreset.label}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {presetsOpen && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 glass-panel rounded-2xl p-2 z-50">
                <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-white/10 mb-1">
                  <span className="text-[10px] font-semibold tracking-[0.18em] uppercase text-slate-400">
                    Celestial Moments
                  </span>
                  <button
                    type="button"
                    onClick={() => setPresetsOpen(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1 max-h-80 overflow-y-auto">
                  {CELESTIAL_PRESETS.map((preset) => {
                    const isActive = preset.id === activePresetId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onSelectPreset(preset);
                          setPresetsOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl transition-all cursor-pointer border ${
                          isActive
                            ? 'bg-sky-400/15 border-sky-400/35'
                            : 'hover:bg-white/6 border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-white">{preset.label}</span>
                          <span className="font-mono-tabular text-[10px] text-sky-300">
                            {preset.dateLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Display & View Settings Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setDisplayOpen((o) => !o);
                setPresetsOpen(false);
              }}
              className={`glass-panel rounded-xl p-2 sm:px-3 sm:py-2.5 flex items-center gap-1.5 text-xs transition-colors cursor-pointer ${
                displayOpen
                  ? 'border-sky-400/50 text-sky-200'
                  : 'text-slate-200 hover:border-white/25 hover:text-white'
              }`}
              title="Display & Camera Options"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden xl:inline font-medium">View</span>
            </button>

            {displayOpen && (
              <div className="absolute right-0 mt-2 w-68 glass-panel rounded-2xl p-3 z-50 space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-[10px] font-semibold tracking-[0.18em] uppercase text-slate-400">
                    Observatory Controls
                  </span>
                  <button
                    type="button"
                    onClick={() => setDisplayOpen(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Scale Mode */}
                <div>
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-slate-400 mb-1.5">
                    <Scale className="w-3 h-3" /> Scale Proportions
                  </div>
                  <div className="grid grid-cols-2 gap-1 bg-slate-950/60 p-1 rounded-xl border border-white/8">
                    {(['cinematic', 'logarithmic'] as ScaleMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onToggleScale(m)}
                        className={`py-1.5 rounded-lg text-[11px] font-medium capitalize transition-all cursor-pointer ${
                          settings.scaleMode === m
                            ? 'bg-sky-400/25 text-white border border-sky-300/40'
                            : 'text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mobile/Tablet Camera Views */}
                <div className="lg:hidden">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-slate-400 mb-1.5">
                    <Compass className="w-3 h-3" /> Camera Views
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAMERA_VIEWS.map((view) => (
                      <button
                        key={view.id}
                        type="button"
                        onClick={() => {
                          onCameraPreset(view.id);
                          setDisplayOpen(false);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-medium transition-all cursor-pointer border ${
                          settings.cameraPreset === view.id && settings.selectedBody === 'sun'
                            ? 'bg-sky-400/20 border-sky-400/40 text-sky-100'
                            : 'bg-white/4 border-white/8 text-slate-300 hover:text-white'
                        }`}
                      >
                        {view.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Display Toggles */}
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={onToggleOrbits}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-white/6 text-xs text-slate-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Orbit className="w-3.5 h-3.5 text-sky-300" /> Orbit Trails
                    </span>
                    <span
                      className={`text-[10px] font-mono-tabular uppercase px-1.5 py-0.5 rounded ${
                        settings.showOrbits
                          ? 'bg-sky-400/20 text-sky-200'
                          : 'bg-white/5 text-slate-500'
                      }`}
                    >
                      {settings.showOrbits ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleLabels}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-white/6 text-xs text-slate-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-sky-300" /> Floating Labels
                    </span>
                    <span
                      className={`text-[10px] font-mono-tabular uppercase px-1.5 py-0.5 rounded ${
                        settings.showLabels
                          ? 'bg-sky-400/20 text-sky-200'
                          : 'bg-white/5 text-slate-500'
                      }`}
                    >
                      {settings.showLabels ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleGrid}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-white/6 text-xs text-slate-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Grid className="w-3.5 h-3.5 text-sky-300" /> Ecliptic Grid
                    </span>
                    <span
                      className={`text-[10px] font-mono-tabular uppercase px-1.5 py-0.5 rounded ${
                        settings.showGrid
                          ? 'bg-sky-400/20 text-sky-200'
                          : 'bg-white/5 text-slate-500'
                      }`}
                    >
                      {settings.showGrid ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Audio Toggle */}
          <button
            type="button"
            onClick={onToggleAudio}
            title={audioEnabled ? 'Mute Deep-Space Ambient Audio' : 'Enable Deep-Space Ambient Audio'}
            className={`glass-panel rounded-xl p-2 sm:p-2.5 transition-colors cursor-pointer ${
              audioEnabled
                ? 'border-sky-400/45 text-sky-200'
                : 'text-slate-400 hover:text-white hover:border-white/25'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Cinema Mode Toggle */}
          <button
            type="button"
            onClick={onToggleCinema}
            title="Cinema Mode (Shortcut: H)"
            className="glass-panel rounded-xl p-2 sm:p-2.5 text-slate-300 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            {settings.cinemaMode ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
