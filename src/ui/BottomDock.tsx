import React, { useState } from 'react';
import {
  Calendar,
  FastForward,
  Pause,
  Play,
  Radio,
  Rewind,
  X,
} from 'lucide-react';
import { ALL_BODIES, BodyId } from '../astronomy/planetsData';

interface BottomDockProps {
  selectedBody: BodyId;
  isPlaying: boolean;
  isReverse: boolean;
  speedSlider: number; // 0..100 logarithmic slider
  speedMultiplier: number; // absolute simulated seconds / real second
  simTimeMs: number;
  isLive: boolean;
  onSelectBody: (id: BodyId) => void;
  onTogglePlay: () => void;
  onToggleReverse: () => void;
  onSpeedSliderChange: (val: number) => void;
  onJumpToNow: () => void;
  onSetCustomDate: (isoString: string) => void;
}

/**
 * Logarithmic mapping from slider [0..100] -> [1 sec/sec .. 31,557,600 sec/sec (1 yr/sec)]
 */
export function sliderToSpeed(slider: number): number {
  const minLog = 0; // log10(1) = 0
  const maxLog = Math.log10(31557600); // ~7.4991
  const val = Math.pow(10, minLog + (slider / 100) * (maxLog - minLog));
  return slider <= 0.5 ? 1 : val;
}

export function formatSpeedLabel(absSpeed: number, isReverse: boolean): string {
  const prefix = isReverse ? '−' : '';
  if (absSpeed < 1.5) return `${prefix}1 s/s`;
  if (absSpeed < 60) return `${prefix}${Math.round(absSpeed)} s/s`;
  if (absSpeed < 3600) return `${prefix}${(absSpeed / 60).toFixed(1)} min/s`;
  if (absSpeed < 86400) return `${prefix}${(absSpeed / 3600).toFixed(1)} hr/s`;
  if (absSpeed < 86400 * 30) return `${prefix}${(absSpeed / 86400).toFixed(1)} d/s`;
  if (absSpeed < 86400 * 365.25) return `${prefix}${(absSpeed / (86400 * 30.44)).toFixed(1)} mo/s`;
  return `${prefix}${(absSpeed / 31557600).toFixed(2)} yr/s`;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  selectedBody,
  isPlaying,
  isReverse,
  speedSlider,
  speedMultiplier,
  simTimeMs,
  isLive,
  onSelectBody,
  onTogglePlay,
  onToggleReverse,
  onSpeedSliderChange,
  onJumpToNow,
  onSetCustomDate,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dateInput, setDateInput] = useState('');

  const openPicker = () => {
    const cur = new Date(simTimeMs);
    setDateInput(cur.toISOString().slice(0, 16));
    setPickerOpen(true);
  };

  const handleApplyDate = (e: React.FormEvent) => {
    e.preventDefault();
    if (dateInput) {
      onSetCustomDate(dateInput + ':00Z');
      setPickerOpen(false);
    }
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none px-2.5 pb-3 sm:px-5 sm:pb-4">
      <div className="max-w-3xl mx-auto flex flex-col items-center gap-2">
        {/* Custom Date/Time Picker Popover */}
        {pickerOpen && (
          <form
            onSubmit={handleApplyDate}
            className="pointer-events-auto glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2.5 shadow-2xl"
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Jump to UTC
            </span>
            <input
              type="datetime-local"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="font-mono-tabular text-xs bg-slate-950/80 border border-white/15 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-100 text-xs font-medium hover:bg-sky-500/35 cursor-pointer"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Row 1: Time Travel Deck */}
        <div className="pointer-events-auto glass-panel rounded-2xl px-2.5 py-2 sm:px-4 flex items-center gap-1.5 sm:gap-3 w-full sm:w-auto max-w-full overflow-hidden">
          {/* Play / Pause */}
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause simulation' : 'Play simulation'}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>

          {/* Reverse / Forward */}
          <button
            type="button"
            onClick={onToggleReverse}
            title={isReverse ? 'Direction: Reverse (click for Forward)' : 'Direction: Forward (click for Reverse)'}
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isReverse
                ? 'bg-amber-400/20 border-amber-300/45 text-amber-200'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
            }`}
          >
            {isReverse ? <Rewind className="w-3.5 h-3.5" /> : <FastForward className="w-3.5 h-3.5" />}
          </button>

          {/* Logarithmic Speed Scrubber */}
          <div className="flex items-center flex-1 sm:flex-initial sm:w-44 min-w-[55px]">
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={speedSlider}
              onChange={(e) => onSpeedSliderChange(Number(e.target.value))}
              aria-label="Simulation speed"
              className="observatory-slider w-full"
            />
          </div>

          <span className="font-mono-tabular text-[10.5px] sm:text-[11px] text-sky-200 min-w-[50px] sm:min-w-[66px] text-right shrink-0">
            {formatSpeedLabel(speedMultiplier, isReverse)}
          </span>

          <div className="h-5 w-px bg-white/10 shrink-0 hidden sm:block" />

          {/* Custom Date Picker Button */}
          <button
            type="button"
            onClick={openPicker}
            title="Pick custom date & time"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/5 hover:bg-white/12 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
          </button>

          {/* Jump to Now */}
          <button
            type="button"
            onClick={onJumpToNow}
            title="Jump to real-time Now"
            className={`px-2 sm:px-2.5 py-1.5 rounded-xl text-[10px] font-semibold uppercase tracking-[0.12em] flex items-center gap-1 border transition-all shrink-0 cursor-pointer ${
              isLive
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : 'bg-white/6 hover:bg-white/12 border-white/12 text-slate-200 hover:text-white'
            }`}
          >
            <Radio className="w-3 h-3" />
            <span>Now</span>
          </button>
        </div>

        {/* Row 2: Planet Selector Dock */}
        <nav
          aria-label="Solar System bodies"
          className="pointer-events-auto glass-panel rounded-2xl p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
        >
          {ALL_BODIES.map((body) => {
            const active = selectedBody === body.id;
            return (
              <button
                key={body.id}
                type="button"
                onClick={() => onSelectBody(body.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                  active
                    ? 'bg-white/12 border-white/25 text-white shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                    : 'bg-transparent border-transparent text-slate-300/85 hover:text-white hover:bg-white/6'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 transition-transform"
                  style={{
                    backgroundColor: body.accentColor,
                    boxShadow: active ? `0 0 10px ${body.accentColor}` : 'none',
                  }}
                />
                <span>{body.id === 'sun' ? 'Sun' : body.name}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
