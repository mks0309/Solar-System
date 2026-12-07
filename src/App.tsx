import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { computeTelemetry, getAllPlanetPositions, LiveTelemetry } from './astronomy/ephemeris';
import { BodyId } from './astronomy/planetsData';
import { CelestialPreset } from './astronomy/presets';
import { spaceAudio } from './audio/spaceAudio';
import { SolarSystemScene } from './scene/SolarSystemScene';
import { CameraPreset, ScaleMode, SceneSettings, SimulationRefs } from './scene/types';
import { BottomDock, sliderToSpeed } from './ui/BottomDock';
import { TelemetryDrawer } from './ui/TelemetryDrawer';
import { TopBar } from './ui/TopBar';

export function App() {
  const initialNow = useRef<number>(Date.now());

  const simRefs = useRef<SimulationRefs>({
    simTimeMs: initialNow.current,
    scaleMix: 0,
    planetPositions: getAllPlanetPositions(new Date(initialNow.current), 0),
  });

  const [selectedBody, setSelectedBody] = useState<BodyId>('sun');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [scaleMode, setScaleMode] = useState<ScaleMode>('cinematic');
  const [showOrbits, setShowOrbits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isReverse, setIsReverse] = useState(false);
  const [speedSlider, setSpeedSlider] = useState(0); // 0 = exact 1 sec/sec real-time
  const [isLive, setIsLive] = useState(true);
  const [activePresetId, setActivePresetId] = useState('live');
  const [audioEnabled, setAudioEnabled] = useState(false);

  // Throttled HUD state (~8 Hz) so the 3D scene runs at locked 60 FPS with zero React overhead
  const [hudTimeMs, setHudTimeMs] = useState<number>(initialNow.current);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>(() =>
    computeTelemetry('sun', new Date(initialNow.current))
  );

  const absSpeed = sliderToSpeed(speedSlider);
  const signedSpeed = isReverse ? -absSpeed : absSpeed;

  useEffect(() => {
    const id = window.setInterval(() => {
      const t = simRefs.current.simTimeMs;
      setHudTimeMs(t);
      setTelemetry(computeTelemetry(selectedBody, new Date(t)));
    }, 125);
    return () => window.clearInterval(id);
  }, [selectedBody]);

  // Clean up procedural audio on unmount
  useEffect(() => {
    return () => {
      spaceAudio.dispose();
    };
  }, []);

  // Keyboard shortcuts: H = Cinema Mode, Space = Play/Pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'h' || e.key === 'H') {
        setCinemaMode((v) => !v);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((v) => !v);
        setIsLive(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectBody = useCallback((id: BodyId) => {
    setSelectedBody(id);
    setCameraTrigger((c) => c + 1);
    setTelemetry(computeTelemetry(id, new Date(simRefs.current.simTimeMs)));
    spaceAudio.playSelectChime(id === 'sun' ? 0.85 : 1.0);
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setSelectedBody('sun');
    setCameraPreset(preset);
    setCameraTrigger((c) => c + 1);
    spaceAudio.playToggleTick();
  }, []);

  const handleJumpToNow = useCallback(() => {
    const now = Date.now();
    simRefs.current.simTimeMs = now;
    setHudTimeMs(now);
    setSpeedSlider(0);
    setIsReverse(false);
    setIsPlaying(true);
    setIsLive(true);
    setActivePresetId('live');
    setTelemetry(computeTelemetry(selectedBody, new Date(now)));
    spaceAudio.playSelectChime(1.15);
  }, [selectedBody]);

  const handleSelectPreset = useCallback((preset: CelestialPreset) => {
    setActivePresetId(preset.id);
    if (preset.isoDate === null) {
      const now = Date.now();
      simRefs.current.simTimeMs = now;
      setHudTimeMs(now);
      setSpeedSlider(0);
      setIsReverse(false);
      setIsPlaying(true);
      setIsLive(true);
    } else {
      const ts = Date.parse(preset.isoDate);
      simRefs.current.simTimeMs = ts;
      setHudTimeMs(ts);
      setIsLive(false);
      setIsPlaying(true);
      setSpeedSlider(0);
      setIsReverse(false);
    }
    if (preset.focusBody) {
      setSelectedBody(preset.focusBody);
      setCameraPreset('overview');
      setCameraTrigger((c) => c + 1);
      setTelemetry(computeTelemetry(preset.focusBody, new Date(simRefs.current.simTimeMs)));
    }
    spaceAudio.playSelectChime(1.08);
  }, []);

  const handleSetCustomDate = useCallback(
    (isoString: string) => {
      const ts = Date.parse(isoString);
      if (Number.isNaN(ts)) return;
      simRefs.current.simTimeMs = ts;
      setHudTimeMs(ts);
      setIsLive(false);
      setActivePresetId('custom');
      setTelemetry(computeTelemetry(selectedBody, new Date(ts)));
      spaceAudio.playToggleTick();
    },
    [selectedBody]
  );

  const handleSpeedChange = useCallback((val: number) => {
    setSpeedSlider(val);
    if (val > 0.5) {
      setIsLive(false);
    }
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((p) => {
      if (p) setIsLive(false);
      return !p;
    });
    spaceAudio.playToggleTick();
  }, []);

  const handleToggleReverse = useCallback(() => {
    setIsReverse((r) => !r);
    setIsLive(false);
    spaceAudio.playToggleTick();
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      spaceAudio.setEnabled(next);
      if (next) {
        setTimeout(() => spaceAudio.playSelectChime(1.0), 80);
      }
      return next;
    });
  }, []);

  const settings: SceneSettings = {
    selectedBody,
    cameraPreset,
    cameraTrigger,
    scaleMode,
    showOrbits,
    showLabels,
    showGrid,
    cinemaMode,
    isPlaying,
    speedMultiplier: signedSpeed,
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#020308]">
      {/* Full-viewport WebGL Solar System Canvas */}
      <SolarSystemScene
        settings={settings}
        simRefs={simRefs}
        onSelectBody={handleSelectBody}
      />

      {/* Observatory HUD — gracefully fades out in Cinema Mode (H) */}
      <div
        className={`transition-opacity duration-500 ${
          cinemaMode ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <TopBar
          settings={settings}
          simTimeMs={hudTimeMs}
          isLive={isLive}
          audioEnabled={audioEnabled}
          activePresetId={activePresetId}
          onSelectPreset={handleSelectPreset}
          onCameraPreset={handleCameraPreset}
          onToggleScale={(m) => {
            setScaleMode(m);
            spaceAudio.playToggleTick();
          }}
          onToggleOrbits={() => {
            setShowOrbits((v) => !v);
            spaceAudio.playToggleTick();
          }}
          onToggleLabels={() => {
            setShowLabels((v) => !v);
            spaceAudio.playToggleTick();
          }}
          onToggleGrid={() => {
            setShowGrid((v) => !v);
            spaceAudio.playToggleTick();
          }}
          onToggleAudio={handleToggleAudio}
          onToggleCinema={() => setCinemaMode((v) => !v)}
        />

        <TelemetryDrawer selectedBody={selectedBody} telemetry={telemetry} />

        <BottomDock
          selectedBody={selectedBody}
          isPlaying={isPlaying}
          isReverse={isReverse}
          speedSlider={speedSlider}
          speedMultiplier={absSpeed}
          simTimeMs={hudTimeMs}
          isLive={isLive}
          onSelectBody={handleSelectBody}
          onTogglePlay={handleTogglePlay}
          onToggleReverse={handleToggleReverse}
          onSpeedSliderChange={handleSpeedChange}
          onJumpToNow={handleJumpToNow}
          onSetCustomDate={handleSetCustomDate}
        />
      </div>

      {/* Subtle Cinema Mode Exit Pill */}
      {cinemaMode && (
        <button
          type="button"
          onClick={() => setCinemaMode(false)}
          className="fixed bottom-4 right-4 z-40 glass-pill rounded-full px-3.5 py-2 flex items-center gap-2 text-xs text-slate-300/80 hover:text-white hover:border-white/30 transition-all opacity-45 hover:opacity-100 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Exit Cinema Mode (H)</span>
        </button>
      )}
    </main>
  );
}

export default App;
