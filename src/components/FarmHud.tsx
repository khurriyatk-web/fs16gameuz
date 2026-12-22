import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  CloudSnow,
  Fuel,
  Link2,
  Map as MapIcon,
  ShoppingCart,
  Sun,
  Tractor,
  TrendingUp,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
} from 'lucide-react';
import { CROPS, CROP_ORDER } from '../game/constants';
import { VirtualInputState } from '../game/engine';
import { CropType, DisasterType, HudSnapshot, SurfaceType, ToastMessage } from '../types/game';
import { ActiveModalType } from './ManagementModals';

const WEATHER_OPTIONS: Array<{ type: DisasterType; label: string; short: string }> = [
  { type: 'clear', label: 'Ochiq havo', short: 'Ochiq' },
  { type: 'storm', label: 'Jala va Momaqaldiroq', short: 'Jala' },
  { type: 'sandstorm', label: "Qum Bo'roni", short: 'Qum' },
  { type: 'drought', label: "Qurg'oqchilik", short: 'Issiq' },
  { type: 'wind', label: 'Kuchli Shamol', short: 'Shamol' },
  { type: 'hail', label: "Do'l", short: "Do'l" },
];

function WeatherIcon({ type, className }: { type: DisasterType; className?: string }) {
  if (type === 'storm') return <CloudLightning className={className} />;
  if (type === 'hail') return <CloudSnow className={className} />;
  if (type === 'wind' || type === 'sandstorm') return <Wind className={className} />;
  return <Sun className={className} />;
}

const SURFACE_LABELS: Record<SurfaceType, string> = {
  asphalt: "Asfalt yo'l",
  dirt: "Tuproq yo'l",
  field: "Dala tuprog'i",
  grass: 'Maysazor',
};

interface FarmHudProps {
  hud: HudSnapshot;
  toasts: ToastMessage[];
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onSwitchVehicle: () => void;
  onToggleWork: () => void;
  onToggleAttach: () => void;
  onToggle4WD: () => void;
  onToggleDiffLock: () => void;
  onToggleAi: () => void;
  onToggleCamera: () => void;
  onSelectSeed: (crop: CropType) => void;
  onSetTimeScale: (scale: 1 | 5 | 15) => void;
  onToggleMute: () => void;
  onSellNow: () => void;
  onDumpToSilo: () => void;
  onLoadFromSilo: (crop: CropType) => void;
  onRefuel: () => void;
  onFeedCows: () => void;
  onSellMilk: () => void;
  onFeedHorses: () => void;
  onCollectHorseIncome: () => void;
  onOpenModal: (modal: ActiveModalType) => void;
  onVirtualInput: (input: VirtualInputState) => void;
  onSetDisaster: (type: DisasterType) => void;
  onToggleAutoDisasters: () => void;
}

function formatClock(hoursFloat: number): string {
  const h = Math.floor(hoursFloat) % 24;
  const m = Math.floor((hoursFloat - Math.floor(hoursFloat)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const FarmHud: React.FC<FarmHudProps> = ({
  hud,
  toasts,
  dockCollapsed,
  onToggleDock,
  onSwitchVehicle,
  onToggleWork,
  onToggleAttach,
  onToggle4WD,
  onToggleDiffLock,
  onToggleAi,
  onToggleCamera,
  onSelectSeed,
  onSetTimeScale,
  onToggleMute,
  onSellNow,
  onDumpToSilo,
  onLoadFromSilo,
  onRefuel,
  onFeedCows,
  onSellMilk,
  onFeedHorses,
  onCollectHorseIncome,
  onOpenModal,
  onVirtualInput,
  onSetDisaster,
  onToggleAutoDisasters,
}) => {
  const activeInputRef = React.useRef<VirtualInputState>({ throttle: 0, steer: 0 });
  const [weatherOpen, setWeatherOpen] = React.useState(false);

  const updateDrivePad = (patch: Partial<VirtualInputState>) => {
    activeInputRef.current = { ...activeInputRef.current, ...patch };
    onVirtualInput(activeInputRef.current);
  };

  const activeFillLevel =
    hud.activeVehicleKind === 'harvester' ? hud.vehicleFillLevel : hud.attachedFillLevel;
  const activeCapacity =
    hud.activeVehicleKind === 'harvester' ? hud.vehicleCapacity : hud.attachedCapacity;
  const activeFillCrop =
    hud.activeVehicleKind === 'harvester' ? hud.vehicleFillCrop : hud.attachedFillCrop;
  const fillPct = activeCapacity > 0 ? Math.min(100, Math.round((activeFillLevel / activeCapacity) * 100)) : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4">
      {/* Top Bar: Minimal Unobtrusive Telemetry Strip */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Farm Economy & Clock */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-4 px-4 py-2.5 rounded-lg bg-[#12171c]/92 border border-white/12 shadow-lg">
          <span className="font-display font-bold text-sm text-white whitespace-nowrap">
            FS 16 Ferma
          </span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono-num text-sm font-semibold text-emerald-400 whitespace-nowrap">
            ${hud.balance.toLocaleString()}
          </span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono-num text-xs text-slate-300 whitespace-nowrap">
            {hud.dayNumber}-kun {formatClock(hud.timeOfDayHours)}
          </span>
          <div className="flex items-center gap-0.5 p-0.5 rounded bg-[#0a0d10] border border-white/10">
            {([1, 5, 15] as const).map((spd) => (
              <button
                key={spd}
                onClick={() => onSetTimeScale(spd)}
                className={`px-2 py-0.5 text-[11px] font-mono-num rounded transition-colors cursor-pointer whitespace-nowrap ${
                  hud.timeScale === spd
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <div className="relative">
            <button
              onClick={() => setWeatherOpen((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                hud.disaster.type === 'clear'
                  ? 'bg-[#0a0d10] border-white/12 text-sky-200 hover:text-white'
                  : 'bg-amber-600/25 border-amber-400/50 text-amber-200 hover:bg-amber-600/35'
              }`}
              title="Ob-havo va tabiiy ofatlar"
            >
              <WeatherIcon
                type={hud.disaster.type}
                className={`w-3.5 h-3.5 ${
                  hud.disaster.type === 'storm'
                    ? 'text-sky-300'
                    : hud.disaster.type === 'sandstorm'
                      ? 'text-amber-300'
                      : hud.disaster.type === 'hail'
                        ? 'text-slate-200'
                        : hud.disaster.type === 'wind'
                          ? 'text-teal-300'
                          : 'text-amber-300'
                }`}
              />
              <span>
                {WEATHER_OPTIONS.find((w) => w.type === hud.disaster.type)?.short ?? 'Ob-havo'}
                {hud.disaster.type !== 'clear' && hud.disaster.remainingSec > 0
                  ? ` ${hud.disaster.remainingSec}s`
                  : ''}
              </span>
            </button>

            {weatherOpen && (
              <div className="absolute left-0 top-full mt-2 w-56 rounded-lg bg-[#12171c]/98 border border-white/15 shadow-2xl p-2 z-30">
                <div className="flex items-center justify-between px-2 pb-1.5 mb-1.5 border-b border-white/10">
                  <span className="text-[11px] font-semibold text-slate-200">Ob-havo / Ofatlar</span>
                  <button
                    onClick={onToggleAutoDisasters}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer border transition-colors ${
                      hud.disaster.autoEnabled
                        ? 'bg-emerald-600/30 border-emerald-400/40 text-emerald-200'
                        : 'bg-[#1c232b] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Avtomatik: {hud.disaster.autoEnabled ? 'Yoq' : "O'ch"}
                  </button>
                </div>
                <div className="flex flex-col gap-1">
                  {WEATHER_OPTIONS.map((opt) => (
                    <button
                      key={opt.type}
                      onClick={() => {
                        onSetDisaster(opt.type);
                        setWeatherOpen(false);
                      }}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left transition-colors cursor-pointer ${
                        hud.disaster.type === opt.type
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <WeatherIcon type={opt.type} className="w-3.5 h-3.5 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top-Right: Active Vehicle, Road Telemetry & Bunker Status */}
        <div className="pointer-events-auto flex items-center gap-4 px-4 py-2.5 rounded-lg bg-[#12171c]/92 border border-white/12 shadow-lg">
          <div className="text-right">
            <div className="flex items-center justify-end gap-2 text-xs text-slate-200 whitespace-nowrap">
              {hud.frontImplementName && (
                <>
                  <span className="text-amber-300">{hud.frontImplementName}</span>
                  <span className="text-slate-500">+</span>
                </>
              )}
              <span className="font-semibold text-white">{hud.activeVehicleName}</span>
              {hud.attachedImplementName && (
                <>
                  <span className="text-slate-500">+</span>
                  <span className="text-sky-300">{hud.attachedImplementName}</span>
                </>
              )}
              <span className="text-slate-500">·</span>
              <span className="font-mono-num text-slate-300">Vites: {hud.gearLabel}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono-num text-slate-300">{hud.rpm} RPM</span>
              <span className="text-slate-500">·</span>
              <span
                className={`font-mono-num font-semibold ${
                  hud.speedViolation ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {hud.speedKmh} km/soat
              </span>
            </div>

            <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-slate-300 whitespace-nowrap">
              <span>{SURFACE_LABELS[hud.surface]}</span>
              {hud.roadDefect !== 'none' && (
                <>
                  <span className="text-slate-600">·</span>
                  <span
                    className={`font-semibold ${
                      hud.roadDefect === 'pothole' ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {hud.roadDefect === 'pothole' ? 'Chuqur!' : 'Yama'}
                  </span>
                </>
              )}
              {(hud.surface === 'asphalt' || hud.surface === 'dirt') && (
                <>
                  <span className="text-slate-600">·</span>
                  <span
                    className={`font-mono-num ${
                      hud.speedViolation ? 'text-rose-400 font-semibold' : 'text-slate-300'
                    }`}
                  >
                    Chegara: {hud.speedLimitKmh} km/soat
                  </span>
                </>
              )}
              <span className="text-slate-600">·</span>
              <span className="font-mono-num text-slate-300">
                Yuklama: {hud.engineLoadPct}%
              </span>
              {hud.activeVehicleKind === 'tractor' && (
                <>
                  <span className="text-slate-600">·</span>
                  <span
                    className={`font-mono-num ${
                      hud.wheelSlipPct > 20 ? 'text-amber-400 font-semibold' : 'text-slate-300'
                    }`}
                  >
                    Sirpanish: {hud.wheelSlipPct}%
                  </span>
                </>
              )}
              <span className="text-slate-600">·</span>
              <span
                className={`font-mono-num ${
                  hud.fuelPct <= 20 ? 'text-rose-400 font-semibold' : 'text-emerald-400'
                }`}
              >
                Yoqilg'i: {hud.fuelPct}%
              </span>
            </div>

            {activeCapacity > 0 && (
              <div className="mt-1.5 flex items-center justify-end gap-2.5">
                <span className="text-[11px] text-slate-300 whitespace-nowrap">
                  {activeFillCrop ? CROPS[activeFillCrop].nameUz : "Bo'sh"}
                </span>
                <div className="w-28 h-2 rounded-sm bg-[#0a0d10] overflow-hidden border border-white/10">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${fillPct}%`,
                      backgroundColor: activeFillCrop
                        ? CROPS[activeFillCrop].uiColor
                        : '#22c55e',
                    }}
                  />
                </div>
                <span className="font-mono-num text-[11px] text-slate-200 whitespace-nowrap">
                  {fillPct}% ({activeFillLevel} L)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Center-Top Toasts */}
      <div className="pointer-events-none fixed top-18 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-20">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2 rounded-lg text-xs font-medium border shadow-lg whitespace-nowrap ${
              t.tone === 'success'
                ? 'bg-[#112419]/95 border-emerald-500/40 text-emerald-200'
                : t.tone === 'warning'
                  ? 'bg-[#261b0e]/95 border-amber-500/45 text-amber-200'
                  : 'bg-[#14191f]/95 border-white/15 text-slate-100'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* Contextual Silo / Sell Point / Fuel / Livestock Quick Bar */}
      {(hud.canSellNow ||
        hud.canLoadFromSilo ||
        hud.canDumpToSilo ||
        hud.canRefuel ||
        hud.nearCowFarm ||
        hud.nearHorseFarm) && (
        <div className="pointer-events-auto self-center mb-2 flex flex-wrap items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#14191f]/95 border border-emerald-500/40 shadow-xl">
          <span className="text-xs font-semibold text-emerald-300 mr-1">
            {hud.nearbyZoneLabel}:
          </span>
          {hud.canSellNow && (
            <button
              onClick={onSellNow}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Hosilni sotish ({hud.attachedFillLevel} L)
            </button>
          )}
          {hud.canDumpToSilo && (
            <button
              onClick={onDumpToSilo}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Silosga saqlash
            </button>
          )}
          {hud.canLoadFromSilo &&
            CROP_ORDER.filter((c) => hud.siloInventory[c] > 0).map((c) => (
              <button
                key={c}
                onClick={() => onLoadFromSilo(c)}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#1f2937] hover:bg-[#334155] text-slate-100 border border-white/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                + {CROPS[c].nameUz} ({Math.round(hud.siloInventory[c])} L)
              </button>
            ))}
          {hud.canRefuel && (
            <button
              onClick={onRefuel}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-amber-600 hover:bg-amber-500 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Fuel className="w-3.5 h-3.5" />
              Yoqilg'i quyish
            </button>
          )}
          {hud.nearCowFarm && (
            <>
              <span className="text-xs font-mono-num text-slate-300">
                Yem: {hud.livestock.cowFeedPct}%
              </span>
              <button
                onClick={onFeedCows}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-amber-600 hover:bg-amber-500 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Sigirlarga yem ($120)
              </button>
              <button
                onClick={onSellMilk}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Sut sotish ({hud.livestock.milkLiters} L)
              </button>
            </>
          )}
          {hud.nearHorseFarm && (
            <>
              <span className="text-xs font-mono-num text-slate-300">
                Ozuqa: {hud.livestock.horseFeedPct}%
              </span>
              <button
                onClick={onFeedHorses}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-amber-600 hover:bg-amber-500 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Otlarga suli ($150)
              </button>
              <button
                onClick={onCollectHorseIncome}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Daromad olish (${hud.livestock.horseTrainingIncome})
              </button>
            </>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div className="pointer-events-none flex flex-col items-center">
        {/* Collapse Toggle Handle */}
        <button
          onClick={onToggleDock}
          className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1 rounded-t-lg bg-[#12171c]/95 border border-b-0 border-white/15 text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Boshqaruv paneli (H)
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Yashirish (H)
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[960px] rounded-xl bg-[#12171c]/94 border border-white/14 shadow-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            {/* Compact On-Screen Steering & Throttle Pad */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1">
                <button
                  onPointerDown={() => updateDrivePad({ steer: 1 })}
                  onPointerUp={() => updateDrivePad({ steer: 0 })}
                  onPointerLeave={() => updateDrivePad({ steer: 0 })}
                  onPointerCancel={() => updateDrivePad({ steer: 0 })}
                  className="w-9 h-9 rounded-lg bg-[#1c232b] hover:bg-[#27313c] active:bg-emerald-600 flex items-center justify-center text-slate-200 border border-white/10 cursor-pointer"
                  title="Chapga (A)"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="flex flex-col gap-1">
                  <button
                    onPointerDown={() => updateDrivePad({ throttle: 1 })}
                    onPointerUp={() => updateDrivePad({ throttle: 0 })}
                    onPointerLeave={() => updateDrivePad({ throttle: 0 })}
                    onPointerCancel={() => updateDrivePad({ throttle: 0 })}
                    className="w-9 h-7 rounded-md bg-[#1c232b] hover:bg-[#27313c] active:bg-emerald-600 flex items-center justify-center text-slate-200 border border-white/10 cursor-pointer"
                    title="Oldinga (W)"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    onPointerDown={() => updateDrivePad({ throttle: -1 })}
                    onPointerUp={() => updateDrivePad({ throttle: 0 })}
                    onPointerLeave={() => updateDrivePad({ throttle: 0 })}
                    onPointerCancel={() => updateDrivePad({ throttle: 0 })}
                    className="w-9 h-7 rounded-md bg-[#1c232b] hover:bg-[#27313c] active:bg-rose-600 flex items-center justify-center text-slate-200 border border-white/10 cursor-pointer"
                    title="Orqaga (S)"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onPointerDown={() => updateDrivePad({ steer: -1 })}
                  onPointerUp={() => updateDrivePad({ steer: 0 })}
                  onPointerLeave={() => updateDrivePad({ steer: 0 })}
                  onPointerCancel={() => updateDrivePad({ steer: 0 })}
                  className="w-9 h-9 rounded-lg bg-[#1c232b] hover:bg-[#27313c] active:bg-emerald-600 flex items-center justify-center text-slate-200 border border-white/10 cursor-pointer"
                  title="O'ngga (D)"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Core Machinery Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={onSwitchVehicle}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1c232b] hover:bg-[#27313c] border border-white/10 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                title="Keyingi texnika (Tab)"
              >
                <Tractor className="w-4 h-4 text-emerald-400" />
                Texnika (Tab)
              </button>

              {(hud.activeVehicleKind === 'harvester' ||
                (hud.attachedImplementKind &&
                  hud.attachedImplementKind !== 'tipper' &&
                  hud.attachedImplementKind !== 'weight') ||
                (hud.frontImplementKind && hud.frontImplementKind !== 'weight')) && (
                <button
                  onClick={onToggleWork}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.isWorking
                      ? 'bg-emerald-600 border-emerald-400/50 text-white'
                      : 'bg-[#1c232b] hover:bg-[#27313c] border-white/10 text-slate-200'
                  }`}
                  title="Agregat/Jatkani tushirish (Space)"
                >
                  <Wrench className="w-4 h-4" />
                  {hud.isWorking ? 'Ishlamoqda' : "Ishga tushir"}
                </button>
              )}

              {hud.activeVehicleKind === 'tractor' && (
                <>
                  <button
                    onClick={onToggleAttach}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      hud.nearbyImplementName
                        ? 'bg-amber-600 border-amber-400 text-white'
                        : hud.attachedImplementName || hud.frontImplementName
                          ? 'bg-sky-700/80 border-sky-400/50 text-white'
                          : 'bg-[#1c232b] hover:bg-[#27313c] border-white/10 text-slate-300'
                    }`}
                    title="Old/Orqa agregatni ulash / uzish (E)"
                  >
                    <Link2 className="w-4 h-4" />
                    {hud.nearbyImplementName
                      ? `${hud.nearbyHitchSide === 'front' ? 'Old' : 'Orqa'} ulash: ${hud.nearbyImplementName}`
                      : hud.attachedImplementName || hud.frontImplementName
                        ? 'Uzish (E)'
                        : 'Ulash (E)'}
                  </button>

                  <button
                    onClick={onToggle4WD}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-mono-num font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      hud.fourWheelDrive
                        ? 'bg-emerald-600 border-emerald-400/50 text-white'
                        : 'bg-[#1c232b] hover:bg-[#27313c] border-white/10 text-slate-300'
                    }`}
                    title="4WD / 2WD tortish rejimi (F)"
                  >
                    {hud.fourWheelDrive ? '4WD' : '2WD'}
                  </button>

                  <button
                    onClick={onToggleDiffLock}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-mono-num font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      hud.diffLock
                        ? 'bg-amber-600 border-amber-400 text-white'
                        : 'bg-[#1c232b] hover:bg-[#27313c] border-white/10 text-slate-300'
                    }`}
                    title="Differensial blokirovka (L)"
                  >
                    Diff
                  </button>
                </>
              )}

              <button
                onClick={onToggleAi}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  hud.aiActive
                    ? 'bg-amber-600 border-amber-400 text-white'
                    : 'bg-[#1c232b] hover:bg-[#27313c] border-white/10 text-slate-200'
                }`}
                title="Yollanma AI ishchi (Q)"
              >
                <Bot className="w-4 h-4" />
                {hud.aiActive ? 'AI: Faol' : 'AI Ishchi'}
              </button>

              <button
                onClick={onToggleCamera}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  hud.cameraMode !== 'chase'
                    ? 'bg-sky-600 border-sky-400/50 text-white'
                    : 'bg-[#1c232b] hover:bg-[#27313c] border-white/10 text-slate-200'
                }`}
                title="Kamera rejimi (C)"
              >
                <Camera className="w-4 h-4" />
                {hud.cameraMode === 'chase'
                  ? '3-shaxs'
                  : hud.cameraMode === 'cockpit'
                    ? 'Kabina'
                    : 'Orbit'}
              </button>
            </div>

            {/* Seed Selector (Shown when Seeder attached) + Management Drawers */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(hud.attachedImplementKind === 'seeder' || hud.frontImplementKind === 'seeder') && (
                <select
                  value={hud.selectedSeed}
                  onChange={(e) => onSelectSeed(e.target.value as CropType)}
                  className="px-2.5 py-2 rounded-lg bg-[#1c232b] border border-emerald-500/50 text-xs font-medium text-emerald-300 outline-none cursor-pointer"
                  aria-label="Urug' turini tanlash"
                >
                  {CROP_ORDER.map((c) => (
                    <option key={c} value={c} className="bg-[#14191f] text-white">
                      Urug': {CROPS[c].nameUz}
                    </option>
                  ))}
                </select>
              )}

              <button
                onClick={() => onOpenModal('map')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1c232b] hover:bg-[#27313c] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
              >
                <MapIcon className="w-4 h-4 text-sky-400" />
                Xarita
              </button>

              <button
                onClick={() => onOpenModal('market')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1c232b] hover:bg-[#27313c] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
              >
                <TrendingUp className="w-4 h-4 text-amber-400" />
                Bozor
              </button>

              <button
                onClick={() => onOpenModal('shop')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                Do'kon
              </button>

              <button
                onClick={onToggleMute}
                className="p-2 rounded-lg bg-[#1c232b] hover:bg-[#27313c] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                aria-label={hud.muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
                title={hud.muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
