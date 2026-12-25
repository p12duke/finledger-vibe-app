import type { ElectricConfig, ElectricSlab } from '../types';

export interface SlabBreakdownRow {
  label: string;
  units: number;
  rate: number;
  cost: number;
}

export interface ElectricCalculation {
  unitsUsed: number;
  energyCharge: number;
  fixedCharge: number;
  taxAmount: number;
  totalBill: number;
  daysElapsed: number;
  daysRemaining: number;
  cycleDays: number;
  dailyAvgUnits: number;
  projectedMonthlyUnits: number;
  projectedMonthlyBill: number;
  slabRows: SlabBreakdownRow[];
}

export function calculateSlabEnergy(
  units: number,
  slabs: ElectricSlab[],
): { energyCharge: number; slabRows: SlabBreakdownRow[] } {
  const safeUnits = Math.max(0, Number.isFinite(units) ? units : 0);
  if (!slabs || slabs.length === 0) {
    return { energyCharge: 0, slabRows: [] };
  }

  let remaining = safeUnits;
  let prevLimit = 0;
  let energyCharge = 0;
  const slabRows: SlabBreakdownRow[] = [];

  for (const slab of slabs) {
    if (remaining <= 0) break;
    const isTop = slab.uptoUnits <= 0;
    const bandWidth = isTop ? remaining : Math.max(0, slab.uptoUnits - prevLimit);
    const bandUnits = Math.min(remaining, bandWidth);
    const cost = bandUnits * Math.max(0, slab.rate);

    slabRows.push({
      label: isTop ? `Above ${prevLimit} kWh` : `${prevLimit + 1}–${slab.uptoUnits} kWh`,
      units: Number(bandUnits.toFixed(2)),
      rate: slab.rate,
      cost: Number(cost.toFixed(2)),
    });

    energyCharge += cost;
    remaining -= bandUnits;
    if (!isTop) prevLimit = slab.uptoUnits;
  }

  return { energyCharge: Number(energyCharge.toFixed(2)), slabRows };
}

export function getCycleProgress(billingStartDay: number, now = new Date()) {
  const safeStart = Math.min(28, Math.max(1, Math.round(billingStartDay || 1)));
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  let cycleStart: Date;
  let cycleEnd: Date;
  if (day >= safeStart) {
    cycleStart = new Date(year, month, safeStart);
    cycleEnd = new Date(year, month + 1, safeStart);
  } else {
    cycleStart = new Date(year, month - 1, safeStart);
    cycleEnd = new Date(year, month, safeStart);
  }

  const msPerDay = 86400000;
  const cycleDays = Math.max(28, Math.round((cycleEnd.getTime() - cycleStart.getTime()) / msPerDay));
  const daysElapsed = Math.max(1, Math.min(cycleDays, Math.floor((now.getTime() - cycleStart.getTime()) / msPerDay) + 1));
  const daysRemaining = Math.max(0, cycleDays - daysElapsed);

  return { cycleDays, daysElapsed, daysRemaining, cycleStart, cycleEnd };
}

export function computeElectricBill(
  config: ElectricConfig,
  liveUnitsOverride?: number,
): ElectricCalculation {
  const current = liveUnitsOverride ?? config.currentReading;
  const unitsUsed = Math.max(0, Number((current - config.previousReading).toFixed(2)));
  const { energyCharge, slabRows } = calculateSlabEnergy(unitsUsed, config.slabs);
  const fixedCharge = Math.max(0, config.fixedCharge || 0);
  const taxPct = Math.max(0, config.taxPercent || 0);
  const subtotal = energyCharge + fixedCharge;
  const taxAmount = Number(((subtotal * taxPct) / 100).toFixed(2));
  const totalBill = Number((subtotal + taxAmount).toFixed(2));

  const { cycleDays, daysElapsed, daysRemaining } = getCycleProgress(config.billingStartDay);
  const dailyAvgUnits = Number((unitsUsed / daysElapsed).toFixed(2));
  const projectedMonthlyUnits = Number((dailyAvgUnits * cycleDays).toFixed(1));
  const projEnergy = calculateSlabEnergy(projectedMonthlyUnits, config.slabs).energyCharge;
  const projectedMonthlyBill = Number(((projEnergy + fixedCharge) * (1 + taxPct / 100)).toFixed(2));

  return {
    unitsUsed,
    energyCharge,
    fixedCharge,
    taxAmount,
    totalBill,
    daysElapsed,
    daysRemaining,
    cycleDays,
    dailyAvgUnits,
    projectedMonthlyUnits,
    projectedMonthlyBill,
    slabRows,
  };
}
