import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  MapPin,
  Minus,
  RotateCcw,
  ShoppingCart,
  Sprout,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CITY_CENTER_POS,
  CROPS,
  CROP_ORDER,
  LIVESTOCK_COW_POS,
  LIVESTOCK_HORSE_POS,
  SELL_POINTS,
  SHOP_CATALOG,
  WORLD_HALF_SIZE,
} from '../game/constants';
import {
  CITY_DISTRICTS,
  LIVESTOCK_ZONES,
  POND_POS,
  ROAD_SEGMENTS,
  TOWN_BUILDINGS,
  VALLEY_LAKES,
} from '../game/roads';
import { CropType, FieldId, HudSnapshot } from '../types/game';

export type ActiveModalType = 'shop' | 'market' | 'map' | null;

interface ManagementModalsProps {
  modal: ActiveModalType;
  hud: HudSnapshot;
  onClose: () => void;
  onBuyItem: (catalogId: string) => void;
  onBuyField: (fieldId: FieldId) => void;
  onFocusField: (fieldId: FieldId) => void;
  onFocusPoint: (x: number, z: number) => void;
  onSwitchVehicle: (uid: string) => void;
  onFeedCows: () => void;
  onSellMilk: () => void;
  onFeedHorses: () => void;
  onCollectHorseIncome: () => void;
  onResetGame: () => void;
}

export const ManagementModals: React.FC<ManagementModalsProps> = ({
  modal,
  hud,
  onClose,
  onBuyItem,
  onBuyField,
  onFocusField,
  onFocusPoint,
  onSwitchVehicle,
  onFeedCows,
  onSellMilk,
  onFeedHorses,
  onCollectHorseIncome,
  onResetGame,
}) => {
  const [shopTab, setShopTab] = React.useState<
    'all' | 'tractor' | 'harvester' | 'supercar' | 'implement' | 'livestock'
  >('all');
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [mapScope, setMapScope] = React.useState<'valley' | 'center'>('valley');
  const mapHalf = mapScope === 'valley' ? WORLD_HALF_SIZE : 195;

  if (!modal) return null;

  const filteredCatalog = SHOP_CATALOG.filter((item) =>
    shopTab === 'all' ? true : item.category === shopTab,
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-xl bg-[#14191f] border border-white/15 shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            {modal === 'shop' && <ShoppingCart className="w-5 h-5 text-emerald-400" />}
            {modal === 'market' && <TrendingUp className="w-5 h-5 text-amber-400" />}
            {modal === 'map' && <MapPin className="w-5 h-5 text-sky-400" />}
            <h2 className="font-display text-lg font-semibold tracking-tight">
              {modal === 'shop' && "Texnika va Dalalar Do'koni"}
              {modal === 'market' && 'Bozor Narxlari va Ferma Silosi'}
              {modal === 'map' && 'Vodiy Xaritasi va Dalalar Holati'}
            </h2>
          </div>

          <div className="flex items-center gap-5">
            <div className="text-sm text-slate-300">
              Balans:{' '}
              <span className="font-mono-num font-semibold text-emerald-400">
                ${hud.balance.toLocaleString()}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto fs-scroll p-6">
          {modal === 'shop' && (
            <div className="space-y-6">
              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0d1115] border border-white/10">
                  {(
                    [
                      ['all', 'Barchasi'],
                      ['tractor', 'Traktorlar'],
                      ['harvester', 'Kombaynlar'],
                      ['supercar', 'Supercar'],
                      ['implement', 'Agregatlar'],
                      ['livestock', 'Chorva (Ot/Sigir)'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setShopTab(id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        shopTab === id
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {!confirmReset ? (
                  <button
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-400 hover:text-rose-400 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Yangi o'yin boshlash
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-rose-300">Progress o'chirilsinmi?</span>
                    <button
                      onClick={() => {
                        setConfirmReset(false);
                        onResetGame();
                        onClose();
                      }}
                      className="px-2.5 py-1 text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white rounded cursor-pointer"
                    >
                      Ha, tiklash
                    </button>
                    <button
                      onClick={() => setConfirmReset(false)}
                      className="px-2.5 py-1 text-xs bg-white/10 hover:bg-white/20 text-slate-200 rounded cursor-pointer"
                    >
                      Bekor
                    </button>
                  </div>
                )}
              </div>

              {/* Machinery Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredCatalog.map((item) => {
                  const ownedCount = hud.ownedCatalogCounts[item.id] || 0;
                  const isUniqueOwned = Boolean(item.uniqueMasterpiece && ownedCount >= 1);
                  const canAfford = hud.balance >= item.price && !isUniqueOwned;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-4 p-4 rounded-lg border ${
                        item.uniqueMasterpiece
                          ? 'bg-gradient-to-br from-[#1f261e] via-[#1b222a] to-[#262015] border-amber-400/50'
                          : (item.tier || 0) >= 5
                            ? 'bg-gradient-to-br from-[#1c232d] to-[#171d25] border-slate-400/30'
                            : 'bg-[#1b222a] border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="inline-block w-3 h-3 rounded-sm shrink-0"
                            style={{ backgroundColor: `#${item.colorHex.toString(16).padStart(6, '0')}` }}
                          />
                          <h3 className="font-display font-semibold text-sm text-white truncate">
                            {item.nameUz}
                          </h3>
                          {item.tier && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded bg-white/10 text-slate-200 border border-white/15 shrink-0">
                              Daraja {item.tier}/7
                            </span>
                          )}
                          {item.uniqueMasterpiece && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 shrink-0">
                              1/1 Yagona Durdona
                            </span>
                          )}
                          {ownedCount > 0 && !item.uniqueMasterpiece && (
                            <span className="text-xs text-emerald-400 font-mono-num shrink-0">
                              · {ownedCount} dona bor
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{item.subtitleUz}</p>
                        <div className="text-xs text-slate-300 mt-2 font-mono-num">
                          Narxi: ${item.price.toLocaleString()}
                        </div>
                      </div>

                      <button
                        onClick={() => onBuyItem(item.id)}
                        disabled={!canAfford}
                        className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          isUniqueOwned
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30 cursor-not-allowed'
                            : canAfford
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isUniqueOwned ? 'Mavjud (1/1)' : 'Sotib olish'}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Purchasable Fields Section */}
              <div className="pt-2 border-t border-white/10">
                <h3 className="font-display text-sm font-semibold text-slate-200 mb-3">
                  Yer maydonlari
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {hud.fields.map((f) => {
                    const canAfford = hud.balance >= f.price;
                    return (
                      <div
                        key={f.id}
                        className="p-3.5 rounded-lg bg-[#1b222a] border border-white/10 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-white">{f.nameUz}</div>
                          <div className="text-xs text-slate-400 mt-0.5 font-mono-num">
                            {f.width}m × {f.depth}m
                          </div>
                        </div>
                        {f.owned ? (
                          <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                            <Check className="w-3.5 h-3.5" />
                            Sizga tegishli
                          </div>
                        ) : (
                          <button
                            onClick={() => onBuyField(f.id)}
                            disabled={!canAfford}
                            className={`w-full py-2 text-xs font-semibold rounded-lg transition-colors ${
                              canAfford
                                ? 'bg-amber-600 hover:bg-amber-500 text-white cursor-pointer'
                                : 'bg-white/5 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            Sotib olish (${f.price.toLocaleString()})
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {modal === 'market' && (
            <div className="space-y-6">
              {/* Livestock Farm Summary */}
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-200 mb-3">
                  Chorvachilik va Otchilik Fermasi
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded-lg bg-[#1b222a] border border-sky-500/25 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">Sut Fermasi (Sigirlar)</span>
                        <span className="font-mono-num text-xs text-sky-300">
                          {hud.livestock.cowsCount} / {hud.livestock.maxCows} bosh
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-4 text-xs text-slate-300 font-mono-num">
                        <span>Yem: {hud.livestock.cowFeedPct}%</span>
                        <span>·</span>
                        <span className="text-emerald-300">Sut: {hud.livestock.milkLiters} L</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={onFeedCows}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                      >
                        Yem solish ($120)
                      </button>
                      <button
                        onClick={onSellMilk}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                      >
                        Sut sotish
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg bg-[#1b222a] border border-amber-500/25 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">Otxona va Yaylov</span>
                        <span className="font-mono-num text-xs text-amber-300">
                          {hud.livestock.horsesCount} / {hud.livestock.maxHorses} ot
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-4 text-xs text-slate-300 font-mono-num">
                        <span>Ozuqa: {hud.livestock.horseFeedPct}%</span>
                        <span>·</span>
                        <span className="text-emerald-300">
                          Daromad: ${hud.livestock.horseTrainingIncome.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={onFeedHorses}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                      >
                        Suli berish ($150)
                      </button>
                      <button
                        onClick={onCollectHorseIncome}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                      >
                        Daromadni olish
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Silo Storage Summary */}
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-200 mb-3">
                  Ferma Silosi Zaxirasi
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {CROP_ORDER.map((crop) => (
                    <div
                      key={crop}
                      className="p-3 rounded-lg bg-[#1b222a] border border-white/10"
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: CROPS[crop].uiColor }}
                        />
                        {CROPS[crop].nameUz}
                      </div>
                      <div className="font-mono-num text-base font-semibold text-white mt-1.5">
                        {Math.round(hud.siloInventory[crop]).toLocaleString()} L
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dynamic Prices Table */}
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-200 mb-3">
                  Savdo Nuqtalaridagi Joriy Narxlar ($ / 1,000 L)
                </h3>
                <div className="overflow-x-auto rounded-lg border border-white/10">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#0d1115] text-xs text-slate-400 border-b border-white/10">
                        <th className="py-3 px-4 font-medium">Ekin turi</th>
                        {SELL_POINTS.map((sp) => (
                          <th key={sp.id} className="py-3 px-4 font-medium">
                            {sp.nameUz}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 bg-[#1b222a]">
                      {CROP_ORDER.map((crop) => {
                        const rowEntries = SELL_POINTS.map((sp) =>
                          hud.marketPrices.find(
                            (m) => m.sellPointId === sp.id && m.crop === crop,
                          ),
                        );
                        const maxRate = Math.max(
                          ...rowEntries.map((e) => e?.pricePer1000L || 0),
                        );
                        return (
                          <tr key={crop}>
                            <td className="py-3 px-4 font-medium text-white">
                              <span className="inline-flex items-center gap-2">
                                <Sprout
                                  className="w-4 h-4"
                                  style={{ color: CROPS[crop].uiColor }}
                                />
                                {CROPS[crop].nameUz}
                              </span>
                            </td>
                            {rowEntries.map((entry, idx) => {
                              const isBest = entry && entry.pricePer1000L === maxRate;
                              return (
                                <td
                                  key={SELL_POINTS[idx].id}
                                  className="py-3 px-4 font-mono-num"
                                >
                                  <span
                                    className={`inline-flex items-center gap-1.5 ${
                                      isBest ? 'text-emerald-400 font-semibold' : 'text-slate-200'
                                    }`}
                                  >
                                    ${entry?.pricePer1000L ?? '-'}
                                    {entry?.trend === 'up' && (
                                      <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                                    )}
                                    {entry?.trend === 'down' && (
                                      <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
                                    )}
                                    {entry?.trend === 'stable' && (
                                      <Minus className="w-3 h-3 text-slate-500" />
                                    )}
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {modal === 'map' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Interactive Top-Down Valley Map */}
              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex items-center justify-between max-w-[440px] mx-auto">
                  <div className="inline-flex rounded-lg bg-[#1b222a] p-1 border border-white/10">
                    <button
                      onClick={() => setMapScope('valley')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        mapScope === 'valley'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Butun vodiy (2.7 km)
                    </button>
                    <button
                      onClick={() => setMapScope('center')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        mapScope === 'center'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Markaziy ferma (Yaqin)
                    </button>
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {mapScope === 'valley' ? '2,700 × 2,700 m' : '390 × 390 m'}
                  </span>
                </div>

                <div className="relative aspect-square w-full max-w-[440px] mx-auto rounded-lg bg-[#2e4727] border border-white/15 overflow-hidden">
                  {/* Valley Lakes & Pond */}
                  {[...VALLEY_LAKES, { id: 'pond', ...POND_POS }].map((lake) => {
                    const lw = lake.rx * 2;
                    const lh = lake.rz * 2;
                    const left = ((lake.x - lake.rx + mapHalf) / (mapHalf * 2)) * 100;
                    const top = ((lake.z - lake.rz + mapHalf) / (mapHalf * 2)) * 100;
                    return (
                      <div
                        key={lake.id}
                        className="absolute rounded-full bg-sky-600/65 border border-sky-300/35"
                        style={{
                          left: `${left}%`,
                          top: `${top}%`,
                          width: `${(lw / (mapHalf * 2)) * 100}%`,
                          height: `${(lh / (mapHalf * 2)) * 100}%`,
                        }}
                      />
                    );
                  })}

                  {/* Live Roads & Town Overlay */}
                  {ROAD_SEGMENTS.map((seg) => {
                    const rw = seg.orientation === 'ns' ? seg.width : seg.length;
                    const rd = seg.orientation === 'ns' ? seg.length : seg.width;
                    const left = ((seg.x - rw / 2 + mapHalf) / (mapHalf * 2)) * 100;
                    const top = ((seg.z - rd / 2 + mapHalf) / (mapHalf * 2)) * 100;
                    const w = Math.max(0.5, (rw / (mapHalf * 2)) * 100);
                    const h = Math.max(0.5, (rd / (mapHalf * 2)) * 100);
                    return (
                      <div
                        key={seg.id}
                        className={`absolute ${seg.surface === 'dirt' ? 'bg-amber-800/75' : 'bg-slate-600/85'}`}
                        style={{ left: `${left}%`, top: `${top}%`, width: `${w}%`, height: `${h}%` }}
                      />
                    );
                  })}
                  {/* Farmyard Pad & Town Buildings */}
                  <div
                    className="absolute bg-slate-400/35 border border-white/20 rounded-xs flex items-center justify-center text-[9px] font-medium text-slate-200"
                    style={{
                      left: `${((2 + mapHalf) / (mapHalf * 2)) * 100}%`,
                      top: `${((14 + mapHalf) / (mapHalf * 2)) * 100}%`,
                      width: `${(28 / (mapHalf * 2)) * 100}%`,
                      height: `${(32 / (mapHalf * 2)) * 100}%`,
                    }}
                  >
                    {mapScope === 'center' ? 'Ferma' : ''}
                  </div>
                  {TOWN_BUILDINGS.map((b) => (
                    <div
                      key={b.id}
                      className={`absolute rounded-xs border ${
                        b.style === 'mosque'
                          ? 'bg-cyan-400/90 border-cyan-100'
                          : b.style === 'bazaar'
                            ? 'bg-teal-400/85 border-teal-100'
                            : 'bg-amber-300/75 border-amber-900/50'
                      }`}
                      style={{
                        left: `${((b.x - b.width / 2 + mapHalf) / (mapHalf * 2)) * 100}%`,
                        top: `${((b.z - b.depth / 2 + mapHalf) / (mapHalf * 2)) * 100}%`,
                        width: `${Math.max(0.5, (b.width / (mapHalf * 2)) * 100)}%`,
                        height: `${Math.max(0.5, (b.depth / (mapHalf * 2)) * 100)}%`,
                      }}
                      title={b.labelUz}
                    />
                  ))}
                  {mapScope === 'center' &&
                    Object.entries(CITY_DISTRICTS).map(([key, dist]) => {
                      const left = ((dist.x + mapHalf) / (mapHalf * 2)) * 100;
                      const top = ((dist.z + mapHalf) / (mapHalf * 2)) * 100;
                      return (
                        <button
                          key={key}
                          onClick={() => {
                            onFocusPoint(dist.x, dist.z);
                            onClose();
                          }}
                          style={{ left: `${left}%`, top: `${top}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#0d1115]/90 border border-cyan-400/60 text-[8px] font-semibold text-cyan-200 whitespace-nowrap hover:border-white cursor-pointer"
                        >
                          {dist.nameUz.split(' ')[0]}
                        </button>
                      );
                    })}
                  {/* Livestock Paddocks (Otxona & Molxona) */}
                  <button
                    onClick={() => {
                      onFocusPoint(LIVESTOCK_HORSE_POS.x, LIVESTOCK_HORSE_POS.z + 8);
                      onClose();
                    }}
                    style={{
                      left: `${((LIVESTOCK_ZONES.horsePaddock.minX + mapHalf) / (mapHalf * 2)) * 100}%`,
                      top: `${((LIVESTOCK_ZONES.horsePaddock.minZ + mapHalf) / (mapHalf * 2)) * 100}%`,
                      width: `${((LIVESTOCK_ZONES.horsePaddock.maxX - LIVESTOCK_ZONES.horsePaddock.minX) / (mapHalf * 2)) * 100}%`,
                      height: `${((LIVESTOCK_ZONES.horsePaddock.maxZ - LIVESTOCK_ZONES.horsePaddock.minZ) / (mapHalf * 2)) * 100}%`,
                    }}
                    className="absolute bg-amber-500/35 border border-amber-300/70 rounded-xs flex items-center justify-center text-[9px] font-semibold text-amber-100 hover:border-white cursor-pointer"
                    title="Otxona va yaylovni ko'rish"
                  >
                    {mapScope === 'center' ? 'Otxona' : ''}
                  </button>
                  <button
                    onClick={() => {
                      onFocusPoint(LIVESTOCK_COW_POS.x, LIVESTOCK_COW_POS.z + 8);
                      onClose();
                    }}
                    style={{
                      left: `${((LIVESTOCK_ZONES.cowPasture.minX + mapHalf) / (mapHalf * 2)) * 100}%`,
                      top: `${((LIVESTOCK_ZONES.cowPasture.minZ + mapHalf) / (mapHalf * 2)) * 100}%`,
                      width: `${((LIVESTOCK_ZONES.cowPasture.maxX - LIVESTOCK_ZONES.cowPasture.minX) / (mapHalf * 2)) * 100}%`,
                      height: `${((LIVESTOCK_ZONES.cowPasture.maxZ - LIVESTOCK_ZONES.cowPasture.minZ) / (mapHalf * 2)) * 100}%`,
                    }}
                    className="absolute bg-sky-500/35 border border-sky-300/70 rounded-xs flex items-center justify-center text-[9px] font-semibold text-sky-100 hover:border-white cursor-pointer"
                    title="Sut fermasini ko'rish"
                  >
                    {mapScope === 'center' ? 'Molxona' : ''}
                  </button>

                  {/* Fields */}
                  {hud.fields.map((f) => {
                    const left = ((f.centerX - f.width / 2 + mapHalf) / (mapHalf * 2)) * 100;
                    const top = ((f.centerZ - f.depth / 2 + mapHalf) / (mapHalf * 2)) * 100;
                    const w = (f.width / (mapHalf * 2)) * 100;
                    const h = (f.depth / (mapHalf * 2)) * 100;
                    if (left + w < 0 || left > 100 || top + h < 0 || top > 100) return null;
                    const bg = !f.owned
                      ? 'rgba(100,116,139,0.55)'
                      : f.readyRatio > 0.4
                        ? 'rgba(227,179,76,0.82)'
                        : f.seededRatio > 0.3
                          ? 'rgba(74,160,64,0.82)'
                          : f.cultivatedRatio > 0.3
                            ? 'rgba(84,56,36,0.88)'
                            : 'rgba(156,134,89,0.82)';

                    return (
                      <button
                        key={f.id}
                        onClick={() => {
                          onFocusField(f.id);
                          onClose();
                        }}
                        style={{ left: `${left}%`, top: `${top}%`, width: `${w}%`, height: `${h}%`, backgroundColor: bg }}
                        className="absolute border border-white/30 rounded-sm flex items-center justify-center text-[10px] font-semibold text-white hover:border-white transition-colors cursor-pointer"
                        title={`${f.nameUz}ga kamerani qaratish`}
                      >
                        {f.nameUz.split(' ')[0]}
                      </button>
                    );
                  })}

                  {/* Sell Points */}
                  {SELL_POINTS.map((sp) => {
                    const left = ((sp.x + mapHalf) / (mapHalf * 2)) * 100;
                    const top = ((sp.z + mapHalf) / (mapHalf * 2)) * 100;
                    if (left < 0 || left > 100 || top < 0 || top > 100) return null;
                    return (
                      <button
                        key={sp.id}
                        onClick={() => {
                          onFocusPoint(sp.x, sp.z);
                          onClose();
                        }}
                        style={{ left: `${left}%`, top: `${top}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#0d1115] border border-amber-400/60 text-[9px] font-medium text-amber-300 whitespace-nowrap hover:border-white cursor-pointer"
                      >
                        {sp.nameUz}
                      </button>
                    );
                  })}

                  {/* Vehicles */}
                  {hud.vehicles.map((v) => {
                    const left = ((v.x + mapHalf) / (mapHalf * 2)) * 100;
                    const top = ((v.z + mapHalf) / (mapHalf * 2)) * 100;
                    if (left < 0 || left > 100 || top < 0 || top > 100) return null;
                    const isActive = v.uid === hud.activeVehicleUid;
                    return (
                      <button
                        key={v.uid}
                        onClick={() => {
                          onSwitchVehicle(v.uid);
                          onClose();
                        }}
                        style={{ left: `${left}%`, top: `${top}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-sm border cursor-pointer ${
                          isActive
                            ? 'bg-emerald-400 border-white scale-125'
                            : 'bg-sky-400 border-slate-900'
                        }`}
                        title={v.nameUz}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Field Status, City & Livestock Jump, & Vehicle Jump List */}
              <div className="lg:col-span-5 space-y-4">
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        onFocusPoint(CITY_CENTER_POS.x, CITY_CENTER_POS.z);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1b222a] hover:bg-[#26303c] border border-amber-400/35 text-xs font-semibold text-amber-200 cursor-pointer"
                    >
                      Markaz (Hokimiyat)
                    </button>
                    <button
                      onClick={() => {
                        onFocusPoint(CITY_DISTRICTS.bozor.x, CITY_DISTRICTS.bozor.z);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1b222a] hover:bg-[#26303c] border border-teal-400/35 text-xs font-semibold text-teal-200 cursor-pointer"
                    >
                      Bozor Tumani
                    </button>
                    <button
                      onClick={() => {
                        onFocusPoint(CITY_DISTRICTS.masjid.x, CITY_DISTRICTS.masjid.z);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1b222a] hover:bg-[#26303c] border border-cyan-400/35 text-xs font-semibold text-cyan-200 cursor-pointer"
                    >
                      Jome Masjidi
                    </button>
                    <button
                      onClick={() => {
                        onFocusPoint(CITY_DISTRICTS.turarJoy.x, CITY_DISTRICTS.turarJoy.z);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1b222a] hover:bg-[#26303c] border border-orange-400/35 text-xs font-semibold text-orange-200 cursor-pointer"
                    >
                      Turar-joy &amp; Hovlilar
                    </button>
                    <button
                      onClick={() => {
                        onFocusPoint(CITY_DISTRICTS.bog.x, CITY_DISTRICTS.bog.z);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1b222a] hover:bg-[#26303c] border border-emerald-400/35 text-xs font-semibold text-emerald-200 cursor-pointer"
                    >
                      Istirohat Bog&apos;i
                    </button>
                    <button
                      onClick={() => {
                        onFocusPoint(-43, 84);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1b222a] hover:bg-[#26303c] border border-sky-400/35 text-xs font-semibold text-sky-200 cursor-pointer"
                    >
                      Ot va Sigir Fermasi
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-200 mb-2">
                    Dalalar holati
                  </h3>
                  <div className="space-y-2.5">
                    {hud.fields.map((f) => (
                      <div
                        key={f.id}
                        className="p-3 rounded-lg bg-[#1b222a] border border-white/10 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-white">{f.nameUz}</span>
                          <button
                            onClick={() => {
                              onFocusField(f.id);
                              onClose();
                            }}
                            className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                          >
                            Ko'rish
                          </button>
                        </div>
                        {f.owned ? (
                          <div className="text-xs text-slate-300 flex flex-wrap gap-x-3 gap-y-1 font-mono-num">
                            <span>
                              Ekin: {f.dominantCrop ? CROPS[f.dominantCrop].nameUz : "Bo'sh"}
                            </span>
                            <span>·</span>
                            <span>Pishgan: {Math.round(f.readyRatio * 100)}%</span>
                            <span>·</span>
                            <span>Shudgor: {Math.round(f.cultivatedRatio * 100)}%</span>
                          </div>
                        ) : (
                          <button
                            onClick={() => onBuyField(f.id)}
                            disabled={hud.balance < f.price}
                            className="w-full py-1.5 text-xs font-semibold rounded bg-amber-600 hover:bg-amber-500 disabled:bg-white/5 disabled:text-slate-500 text-white cursor-pointer"
                          >
                            Sotib olish (${f.price.toLocaleString()})
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-200 mb-2">
                    Texnikalar parki
                  </h3>
                  <div className="space-y-1.5">
                    {hud.vehicles.map((v) => (
                      <button
                        key={v.uid}
                        onClick={() => {
                          onSwitchVehicle(v.uid);
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                          v.uid === hud.activeVehicleUid
                            ? 'bg-emerald-600/20 border-emerald-500/60 text-white'
                            : 'bg-[#1b222a] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span className="font-medium">{v.nameUz}</span>
                        <span className="text-slate-400">
                          {v.aiActive ? 'AI Ishlamoqda' : 'Kutish holati'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
