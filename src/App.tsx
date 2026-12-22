import { useEffect, useRef, useState } from 'react';
import { FarmHud } from './components/FarmHud';
import { ActiveModalType, ManagementModals } from './components/ManagementModals';
import { FarmSimulationEngine } from './game/engine';
import { HudSnapshot, ToastMessage } from './types/game';

const INITIAL_HUD: HudSnapshot = {
  balance: 1000000,
  dayNumber: 1,
  timeOfDayHours: 9.0,
  timeScale: 1,
  cameraMode: 'chase',
  activeVehicleUid: '',
  activeVehicleName: 'Imperator X-10000 Durdona',
  activeVehicleKind: 'harvester',
  speedKmh: 0,
  fuelPct: 100,
  surface: 'field',
  speedLimitKmh: 35,
  speedViolation: false,
  engineLoadPct: 12,
  gearLabel: 'N',
  rpm: 900,
  fourWheelDrive: true,
  diffLock: false,
  wheelSlipPct: 0,
  isWorking: true,
  aiActive: false,
  vehicleFillLevel: 0,
  vehicleCapacity: 28000,
  vehicleFillCrop: null,
  attachedImplementName: null,
  attachedImplementKind: null,
  frontImplementName: null,
  frontImplementKind: null,
  attachedFillLevel: 0,
  attachedCapacity: 0,
  attachedFillCrop: null,
  selectedSeed: 'wheat',
  nearbyImplementName: null,
  nearbyHitchSide: null,
  nearbyZoneLabel: null,
  canSellNow: false,
  canLoadFromSilo: false,
  canDumpToSilo: false,
  canRefuel: false,
  nearCowFarm: false,
  nearHorseFarm: false,
  livestock: {
    cowsCount: 4,
    maxCows: 10,
    cowFeedPct: 80,
    milkLiters: 180,
    horsesCount: 3,
    maxHorses: 8,
    horseFeedPct: 85,
    horseTrainingIncome: 450,
  },
  siloInventory: { wheat: 850, canola: 450, corn: 0, beet: 0, potato: 0 },
  vehicles: [],
  fields: [],
  marketPrices: [],
  ownedCatalogCounts: {},
  muted: false,
  disaster: {
    type: 'clear',
    nameUz: 'Ochiq havo',
    intensity: 0,
    remainingSec: 0,
    autoEnabled: true,
  },
  roadDefect: 'none',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FarmSimulationEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    let engine: FarmSimulationEngine | null = null;
    try {
      engine = new FarmSimulationEngine(container, {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onToast: (toast) => {
          setToasts((prev) => [...prev.slice(-2), toast]);
          window.setTimeout(() => {
            setToasts((prev) => prev.filter((item) => item.id !== toast.id));
          }, 3600);
        },
        onWebglError: (msg) => {
          setWebglError(msg);
        },
      });
      engineRef.current = engine;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL 3D dvigateli ishga tushmadi.';
      setWebglError(`3D sahna ishga tushirishda xatolik: ${msg}`);
    }

    const onKeyToggleHud = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'Escape') {
        setActiveModal(null);
      }
    };
    window.addEventListener('keydown', onKeyToggleHud);

    return () => {
      window.removeEventListener('keydown', onKeyToggleHud);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#11161b]">
      {/* Isolated WebGL Mount Container (never re-rendered on HUD state updates) */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11161b] p-6 text-center">
          <div className="max-w-md rounded-xl bg-[#182028] border border-white/15 p-6">
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              3D Sahna Yuklanmadi
            </h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      <FarmHud
        hud={hud}
        toasts={toasts}
        dockCollapsed={dockCollapsed}
        onToggleDock={() => setDockCollapsed((p) => !p)}
        onSwitchVehicle={() => engineRef.current?.switchVehicle()}
        onToggleWork={() => engineRef.current?.toggleWorkOrLower()}
        onToggleAttach={() => engineRef.current?.toggleAttachNearby()}
        onToggle4WD={() => engineRef.current?.toggleFourWheelDrive()}
        onToggleDiffLock={() => engineRef.current?.toggleDiffLock()}
        onToggleAi={() => engineRef.current?.toggleAiWorker()}
        onToggleCamera={() => engineRef.current?.toggleCameraMode()}
        onSelectSeed={(crop) => engineRef.current?.setSelectedSeed(crop)}
        onSetTimeScale={(scale) => engineRef.current?.setTimeScale(scale)}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onSellNow={() => engineRef.current?.sellAtCurrentPoint()}
        onDumpToSilo={() => engineRef.current?.dumpToSilo()}
        onLoadFromSilo={(crop) => engineRef.current?.loadFromSilo(crop)}
        onRefuel={() => engineRef.current?.refuelActiveVehicle()}
        onFeedCows={() => engineRef.current?.feedCows()}
        onSellMilk={() => engineRef.current?.sellMilk()}
        onFeedHorses={() => engineRef.current?.feedHorses()}
        onCollectHorseIncome={() => engineRef.current?.collectHorseIncome()}
        onOpenModal={(m) => setActiveModal(m)}
        onVirtualInput={(input) => engineRef.current?.setVirtualInput(input)}
        onSetDisaster={(type) => engineRef.current?.setDisaster(type)}
        onToggleAutoDisasters={() => engineRef.current?.toggleAutoDisasters()}
      />

      <ManagementModals
        modal={activeModal}
        hud={hud}
        onClose={() => setActiveModal(null)}
        onBuyItem={(id) => engineRef.current?.buyCatalogItem(id)}
        onBuyField={(id) => engineRef.current?.buyField(id)}
        onFocusField={(id) => engineRef.current?.focusCameraOnField(id)}
        onFocusPoint={(x, z) => engineRef.current?.focusCameraOnPoint(x, z, 32)}
        onSwitchVehicle={(uid) => engineRef.current?.switchVehicle(uid)}
        onFeedCows={() => engineRef.current?.feedCows()}
        onSellMilk={() => engineRef.current?.sellMilk()}
        onFeedHorses={() => engineRef.current?.feedHorses()}
        onCollectHorseIncome={() => engineRef.current?.collectHorseIncome()}
        onResetGame={() => engineRef.current?.resetGame()}
      />
    </div>
  );
}
