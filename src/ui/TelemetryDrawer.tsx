import React, { useState } from 'react';
import { ChevronRight, Info, RotateCcw } from 'lucide-react';
import { LiveTelemetry } from '../astronomy/ephemeris';
import { BODY_MAP, BodyId } from '../astronomy/planetsData';

interface TelemetryDrawerProps {
  selectedBody: BodyId;
  telemetry: LiveTelemetry;
}

function formatDayLength(hours: number): string {
  const absH = Math.abs(hours);
  if (absH >= 48) {
    return `${(absH / 24).toFixed(1)} d`;
  }
  return `${absH.toFixed(2)} h`;
}

function formatOrbitalPeriod(days: number): string {
  if (days === 0) return '230 Myr';
  if (days >= 700) return `${(days / 365.256).toFixed(2)} yr`;
  return `${days.toFixed(1)} d`;
}

export const TelemetryDrawer: React.FC<TelemetryDrawerProps> = ({
  selectedBody,
  telemetry,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const spec = BODY_MAP[selectedBody];

  const cardContent = (
    <div className="glass-panel rounded-2xl p-4 w-[304px] sm:w-[320px] text-slate-100">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: spec.accentColor,
                boxShadow: `0 0 12px ${spec.accentColor}`,
              }}
            />
            <h2 className="text-lg font-semibold tracking-tight text-white leading-none">
              {spec.name}
            </h2>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">{spec.subtitle}</p>
        </div>

        <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-[0.14em] bg-white/6 border border-white/10 text-slate-300 shrink-0">
          {spec.category}
        </span>
      </div>

      {/* Concise Description */}
      <p className="text-[11.5px] leading-relaxed text-slate-300/90 mt-2.5 mb-3">
        {spec.description}
      </p>

      {/* Live Ephemeris Telemetry Grid */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.15em] text-slate-400">
            Sun Distance
          </div>
          <div className="font-mono-tabular text-xs font-medium text-white mt-0.5">
            {selectedBody === 'sun' ? '0.000 AU' : `${telemetry.sunDistanceAU.toFixed(3)} AU`}
          </div>
          <div className="font-mono-tabular text-[10px] text-slate-400">
            {selectedBody === 'sun'
              ? 'Barycenter'
              : `${telemetry.sunDistanceMKm.toFixed(1)} M km`}
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.15em] text-slate-400">
            Earth Distance
          </div>
          <div className="font-mono-tabular text-xs font-medium text-white mt-0.5">
            {selectedBody === 'earth' ? '0.000 AU' : `${telemetry.earthDistanceAU.toFixed(3)} AU`}
          </div>
          <div className="font-mono-tabular text-[10px] text-sky-300/90">
            {selectedBody === 'earth'
              ? 'Observer'
              : `${telemetry.lightTimeMinutes.toFixed(2)} light-min`}
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.15em] text-slate-400">
            {selectedBody === 'sun' ? 'Galactic Speed' : 'Orbital Speed'}
          </div>
          <div className="font-mono-tabular text-xs font-medium text-white mt-0.5">
            {telemetry.orbitalVelocityKmS.toFixed(2)} km/s
          </div>
          <div className="font-mono-tabular text-[10px] text-slate-400">
            Period: {formatOrbitalPeriod(telemetry.orbitalPeriodDays)}
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.15em] text-slate-400">
            Ecliptic Lon
          </div>
          <div className="font-mono-tabular text-xs font-medium text-white mt-0.5">
            {selectedBody === 'sun' ? 'Origin' : `${telemetry.heliocentricLonDeg.toFixed(2)}°`}
          </div>
          <div className="font-mono-tabular text-[10px] text-slate-400">
            {selectedBody === 'sun'
              ? 'J2000 Ecliptic'
              : `Lat ${telemetry.heliocentricLatDeg >= 0 ? '+' : ''}${telemetry.heliocentricLatDeg.toFixed(2)}°`}
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.15em] text-slate-400">
            Axial Tilt
          </div>
          <div className="font-mono-tabular text-xs font-medium text-white mt-0.5">
            {telemetry.axialTiltDeg.toFixed(2)}°
          </div>
          <div className="text-[10px] text-slate-400">{spec.surfaceTemp}</div>
        </div>

        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.15em] text-slate-400">
            Sidereal Day
          </div>
          <div className="font-mono-tabular text-xs font-medium text-white mt-0.5">
            {formatDayLength(telemetry.rotationPeriodHours)}
          </div>
          {telemetry.isRetrograde ? (
            <div className="flex items-center gap-1 text-[10px] text-amber-300 font-medium">
              <RotateCcw className="w-2.5 h-2.5" /> Retrograde
            </div>
          ) : (
            <div className="text-[10px] text-slate-400">Prograde</div>
          )}
        </div>
      </div>

      {/* Major Moons Strip */}
      {spec.moons.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-white/10">
          <div className="text-[9px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
            Major Moons ({spec.moons.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {spec.moons.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] bg-white/5 border border-white/10 text-slate-200"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: m.color }}
                />
                {m.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop right-side floating observatory telemetry card */}
      <aside className="hidden md:block fixed right-5 top-20 z-20 pointer-events-auto">
        {cardContent}
      </aside>

      {/* Mobile compact toggle pill & expandable drawer so viewport stays clean */}
      <div className="md:hidden fixed right-3 top-[66px] z-20 pointer-events-auto flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="glass-panel rounded-full px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-100 cursor-pointer"
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: spec.accentColor }}
          />
          <span>{spec.name}</span>
          {mobileOpen ? (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 rotate-90 transition-transform" />
          ) : (
            <Info className="w-3.5 h-3.5 text-sky-300" />
          )}
        </button>

        {mobileOpen && (
          <div className="max-h-[55vh] overflow-y-auto rounded-2xl shadow-2xl">
            {cardContent}
          </div>
        )}
      </div>
    </>
  );
};
