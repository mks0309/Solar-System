import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import * as THREE from 'three';
import { computeTelemetry, getAllPlanetPositions, LiveTelemetry } from './astronomy/ephemeris';
import {
  computeMissionTelemetry,
  getMissionProgressFromTime,
  getMissionTimeMs,
  MARS_MISSIONS,
  MissionAgency,
  MissionCameraMode,
  MissionLiveTelemetry,
} from './astronomy/marsMission';
import { BodyId } from './astronomy/planetsData';
import { CelestialPreset } from './astronomy/presets';
import { spaceAudio } from './audio/spaceAudio';
import { SolarSystemScene } from './scene/SolarSystemScene';
import { CameraPreset, ScaleMode, SceneSettings, SimulationRefs } from './scene/types';
import { BottomDock, sliderToSpeed } from './ui/BottomDock';
import { MarsMissionPanel } from './ui/MarsMissionPanel';
import { TelemetryDrawer } from './ui/TelemetryDrawer';
import { TopBar } from './ui/TopBar';

// Slider value ~80 corresponds to ~12 days/sec — ideal cinematic pace for 180-259d Mars transit
const MISSION_DEFAULT_SLIDER = 80;

export function App() {
  const initialNow = useRef<number>(Date.now());

  const simRefs = useRef<SimulationRefs>({
    simTimeMs: initialNow.current,
    scaleMix: 0,
    planetPositions: getAllPlanetPositions(new Date(initialNow.current), 0),
    missionCraftPosition: new THREE.Vector3(),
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
  const [speedSlider, setSpeedSlider] = useState(0);
  const [isLive, setIsLive] = useState(true);
  const [activePresetId, setActivePresetId] = useState('live');
  const [audioEnabled, setAudioEnabled] = useState(false);

  // Guided Earth -> Mars Mission State
  const [missionActive, setMissionActive] = useState(false);
  const [missionAgency, setMissionAgency] = useState<MissionAgency>('spacex');
  const [missionCameraMode, setMissionCameraMode] = useState<MissionCameraMode>('arc');
  const [missionCameraTrigger, setMissionCameraTrigger] = useState(0);

  const [hudTimeMs, setHudTimeMs] = useState<number>(initialNow.current);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>(() =>
    computeTelemetry('sun', new Date(initialNow.current))
  );
  const [missionTelemetry, setMissionTelemetry] = useState<MissionLiveTelemetry>(() =>
    computeMissionTelemetry(MARS_MISSIONS.spacex, 0, 0)
  );

  const absSpeed = sliderToSpeed(speedSlider);
  const signedSpeed = isReverse ? -absSpeed : absSpeed;

  useEffect(() => {
    const id = window.setInterval(() => {
      const t = simRefs.current.simTimeMs;
      setHudTimeMs(t);
      if (missionActive) {
        const profile = MARS_MISSIONS[missionAgency];
        const prog = getMissionProgressFromTime(profile, t);
        setMissionTelemetry(computeMissionTelemetry(profile, prog, simRefs.current.scaleMix));
      } else {
        setTelemetry(computeTelemetry(selectedBody, new Date(t)));
      }
    }, 125);
    return () => window.clearInterval(id);
  }, [selectedBody, missionActive, missionAgency]);

  useEffect(() => {
    return () => {
      spaceAudio.dispose();
    };
  }, []);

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

  const enterMissionMode = useCallback((agency: MissionAgency) => {
    const profile = MARS_MISSIONS[agency];
    const startMs = Date.parse(profile.launchIso);
    simRefs.current.simTimeMs = startMs;
    setHudTimeMs(startMs);
    setMissionAgency(agency);
    setMissionActive(true);
    setMissionCameraMode('arc');
    setMissionCameraTrigger((c) => c + 1);
    setIsLive(false);
    setIsReverse(false);
    setSpeedSlider(MISSION_DEFAULT_SLIDER);
    setIsPlaying(true);
    setShowOrbits(true);
    setMissionTelemetry(computeMissionTelemetry(profile, 0, simRefs.current.scaleMix));
    spaceAudio.playSelectChime(1.18);
  }, []);

  const exitMissionMode = useCallback(() => {
    setMissionActive(false);
    const now = Date.now();
    simRefs.current.simTimeMs = now;
    setHudTimeMs(now);
    setSpeedSlider(0);
    setIsReverse(false);
    setIsPlaying(true);
    setIsLive(true);
    setActivePresetId('live');
    setSelectedBody('sun');
    setCameraPreset('overview');
    setCameraTrigger((c) => c + 1);
    spaceAudio.playToggleTick();
  }, []);

  const handleToggleMission = useCallback(() => {
    if (missionActive) {
      exitMissionMode();
    } else {
      enterMissionMode(missionAgency);
    }
  }, [missionActive, missionAgency, enterMissionMode, exitMissionMode]);

  const handleSelectMissionAgency = useCallback(
    (agency: MissionAgency) => {
      enterMissionMode(agency);
    },
    [enterMissionMode]
  );

  const handleJumpToMissionStage = useCallback(
    (stageIndex: number) => {
      const profile = MARS_MISSIONS[missionAgency];
      const stage = profile.stages[stageIndex];
      if (!stage) return;
      const ts = getMissionTimeMs(profile, stage.focusProgress);
      simRefs.current.simTimeMs = ts;
      setHudTimeMs(ts);
      setIsReverse(false);
      setMissionCameraMode(stage.recommendedCamera);
      setMissionCameraTrigger((c) => c + 1);
      setMissionTelemetry(
        computeMissionTelemetry(profile, stage.focusProgress, simRefs.current.scaleMix)
      );
      spaceAudio.playSelectChime(0.95 + stageIndex * 0.06);
    },
    [missionAgency]
  );

  const handleScrubMission = useCallback(
    (progress: number) => {
      const profile = MARS_MISSIONS[missionAgency];
      const ts = getMissionTimeMs(profile, progress);
      simRefs.current.simTimeMs = ts;
      setHudTimeMs(ts);
      setMissionTelemetry(computeMissionTelemetry(profile, progress, simRefs.current.scaleMix));
    },
    [missionAgency]
  );

  const handleRestartMission = useCallback(() => {
    const profile = MARS_MISSIONS[missionAgency];
    const startMs = Date.parse(profile.launchIso);
    simRefs.current.simTimeMs = startMs;
    setHudTimeMs(startMs);
    setIsReverse(false);
    setSpeedSlider(MISSION_DEFAULT_SLIDER);
    setIsPlaying(true);
    setMissionCameraMode('arc');
    setMissionCameraTrigger((c) => c + 1);
    setMissionTelemetry(computeMissionTelemetry(profile, 0, simRefs.current.scaleMix));
    spaceAudio.playToggleTick();
  }, [missionAgency]);

  const handleSelectBody = useCallback((id: BodyId) => {
    setMissionActive(false);
    setSelectedBody(id);
    setCameraTrigger((c) => c + 1);
    setTelemetry(computeTelemetry(id, new Date(simRefs.current.simTimeMs)));
    spaceAudio.playSelectChime(id === 'sun' ? 0.85 : 1.0);
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setMissionActive(false);
    setSelectedBody('sun');
    setCameraPreset(preset);
    setCameraTrigger((c) => c + 1);
    spaceAudio.playToggleTick();
  }, []);

  const handleJumpToNow = useCallback(() => {
    setMissionActive(false);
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
    setMissionActive(false);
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
    missionActive,
    missionAgency,
    missionCameraMode,
    missionCameraTrigger,
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#020308]">
      <SolarSystemScene
        settings={settings}
        simRefs={simRefs}
        onSelectBody={handleSelectBody}
      />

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
          onToggleMission={handleToggleMission}
        />

        {missionActive ? (
          <MarsMissionPanel
            agency={missionAgency}
            telemetry={missionTelemetry}
            isPlaying={isPlaying}
            cameraMode={missionCameraMode}
            onSelectAgency={handleSelectMissionAgency}
            onJumpToStage={handleJumpToMissionStage}
            onScrubProgress={handleScrubMission}
            onTogglePlay={handleTogglePlay}
            onRestart={handleRestartMission}
            onCameraModeChange={(m) => {
              setMissionCameraMode(m);
              setMissionCameraTrigger((c) => c + 1);
              spaceAudio.playToggleTick();
            }}
            onClose={exitMissionMode}
          />
        ) : (
          <TelemetryDrawer selectedBody={selectedBody} telemetry={telemetry} />
        )}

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
