import type { ReceiptCategory, ZisParameter } from '../types/zis';

export interface ZisParamMap {
  nisab_emas_gram: number;
  harga_emas_per_gram: number;
  nisab_perak_gram: number;
  harga_perak_per_gram: number;
  harga_beras_per_kg: number;
  fitrah_beras_kg: number;
  nisab_pertanian_kg: number;
  kadar_zakat_maal: number;
  kadar_zakat_penghasilan: number;
  kadar_zakat_pertanian_tadah: number;
  kadar_zakat_pertanian_irigasi: number;
  porsi_amil_zakat: number;
  porsi_amil_infak: number;
}

export const DEFAULT_PARAMETERS: Omit<ZisParameter, 'id' | 'updatedByUid' | 'updatedAt'>[] = [
  {
    paramKey: 'nisab_emas_gram',
    label: 'Nisab Emas',
    numericValue: 85,
    unit: 'gram',
    description: 'Batas minimum harta wajib zakat maal, penghasilan, dan perdagangan (SK BAZNAS).',
  },
  {
    paramKey: 'harga_emas_per_gram',
    label: 'Harga Emas Murni',
    numericValue: 1650000,
    unit: 'Rp/gram',
    description: 'Acuan harga emas 24 karat per gram untuk konversi nisab.',
  },
  {
    paramKey: 'nisab_perak_gram',
    label: 'Nisab Perak',
    numericValue: 595,
    unit: 'gram',
    description: 'Batas minimum kepemilikan perak wajib zakat.',
  },
  {
    paramKey: 'harga_perak_per_gram',
    label: 'Harga Perak Murni',
    numericValue: 18000,
    unit: 'Rp/gram',
    description: 'Acuan harga perak murni per gram.',
  },
  {
    paramKey: 'harga_beras_per_kg',
    label: 'Harga Beras Konsumsi',
    numericValue: 15000,
    unit: 'Rp/kg',
    description: 'Harga beras rata-rata per kg untuk konversi zakat fitrah uang.',
  },
  {
    paramKey: 'fitrah_beras_kg',
    label: 'Takaran Zakat Fitrah',
    numericValue: 2.5,
    unit: 'kg/jiwa',
    description: 'Takaran beras zakat fitrah per jiwa (2,5 kg atau 3,5 liter).',
  },
  {
    paramKey: 'nisab_pertanian_kg',
    label: 'Nisab Pertanian',
    numericValue: 653,
    unit: 'kg gabah',
    description: 'Batas minimum hasil panen wajib zakat (setara 5 wasaq / 653 kg gabah).',
  },
  {
    paramKey: 'kadar_zakat_maal',
    label: 'Kadar Zakat Maal & Perdagangan',
    numericValue: 2.5,
    unit: '%',
    description: 'Persentase zakat harta, emas/perak, dan perdagangan setelah haul 1 tahun.',
  },
  {
    paramKey: 'kadar_zakat_penghasilan',
    label: 'Kadar Zakat Penghasilan',
    numericValue: 2.5,
    unit: '%',
    description: 'Persentase zakat penghasilan/profesi dari penghasilan bersih.',
  },
  {
    paramKey: 'kadar_zakat_pertanian_tadah',
    label: 'Kadar Pertanian (Tadah Hujan)',
    numericValue: 10,
    unit: '%',
    description: 'Kadar zakat panen yang diairi air hujan atau mata air alami.',
  },
  {
    paramKey: 'kadar_zakat_pertanian_irigasi',
    label: 'Kadar Pertanian (Irigasi Berbiaya)',
    numericValue: 5,
    unit: '%',
    description: 'Kadar zakat panen yang diairi irigasi buatan/pompa berbiaya.',
  },
  {
    paramKey: 'porsi_amil_zakat',
    label: 'Porsi Hak Amil (Zakat)',
    numericValue: 12.5,
    unit: '%',
    description: 'Alokasi dana amil dari penerimaan zakat sesuai ketentuan BAZNAS (maks. 12,5% / 1/8).',
  },
  {
    paramKey: 'porsi_amil_infak',
    label: 'Porsi Hak Amil (Infak/Sedekah)',
    numericValue: 20,
    unit: '%',
    description: 'Alokasi operasional amil dari penerimaan infak/sedekah (maks. 20%).',
  },
];

export function toParamMap(params: ZisParameter[]): ZisParamMap {
  const map = DEFAULT_PARAMETERS.reduce((acc, p) => {
    acc[p.paramKey as keyof ZisParamMap] = p.numericValue;
    return acc;
  }, {} as ZisParamMap);
  for (const p of params) {
    if (p.paramKey in map) {
      map[p.paramKey as keyof ZisParamMap] = Number(p.numericValue) || 0;
    }
  }
  return map;
}

export interface CalcResult {
  category: ReceiptCategory;
  title: string;
  isWajib: boolean;
  baseAmount: number;
  nisabValue: number;
  ratePercent: number;
  zakatAmount: number;
  riceEquivalentKg?: number;
  explanation: string;
}

export function calcFitrah(jiwa: number, p: ZisParamMap): CalcResult {
  const count = Math.max(1, Math.floor(jiwa || 0));
  const riceTotal = count * p.fitrah_beras_kg;
  const amount = Math.round(riceTotal * p.harga_beras_per_kg);
  return {
    category: 'zakat_fitrah',
    title: 'Zakat Fitrah',
    isWajib: count > 0,
    baseAmount: count,
    nisabValue: 1,
    ratePercent: 100,
    zakatAmount: amount,
    riceEquivalentKg: riceTotal,
    explanation: `${count} jiwa × ${p.fitrah_beras_kg} kg beras (${riceTotal} kg) × Rp ${p.harga_beras_per_kg.toLocaleString('id-ID')}.`,
  };
}

export function calcPenghasilan(
  mode: 'bulanan' | 'tahunan',
  income: number,
  bonus: number,
  livingDebt: number,
  p: ZisParamMap
): CalcResult {
  const nisabYearly = p.nisab_emas_gram * p.harga_emas_per_gram;
  const nisab = mode === 'bulanan' ? Math.round(nisabYearly / 12) : nisabYearly;
  const base = Math.max(0, (income || 0) + (bonus || 0) - (livingDebt || 0));
  const isWajib = base >= nisab && nisab > 0;
  const zakatAmount = isWajib ? Math.round(base * (p.kadar_zakat_penghasilan / 100)) : 0;
  return {
    category: 'zakat_penghasilan',
    title: `Zakat Penghasilan (${mode === 'bulanan' ? 'Bulanan' : 'Tahunan'})`,
    isWajib,
    baseAmount: base,
    nisabValue: nisab,
    ratePercent: p.kadar_zakat_penghasilan,
    zakatAmount,
    explanation: isWajib
      ? `Penghasilan bersih telah mencapai nisab ${mode === 'bulanan' ? 'bulanan' : 'tahunan'} (${p.nisab_emas_gram} gr emas).`
      : `Penghasilan bersih belum mencapai nisab ${mode === 'bulanan' ? 'bulanan' : 'tahunan'}. Dianjurkan bersedekah.`,
  };
}

export function calcMaal(savings: number, investments: number, receivables: number, shortDebt: number, p: ZisParamMap): CalcResult {
  const nisab = p.nisab_emas_gram * p.harga_emas_per_gram;
  const base = Math.max(0, (savings || 0) + (investments || 0) + (receivables || 0) - (shortDebt || 0));
  const isWajib = base >= nisab && nisab > 0;
  const zakatAmount = isWajib ? Math.round(base * (p.kadar_zakat_maal / 100)) : 0;
  return {
    category: 'zakat_maal',
    title: 'Zakat Maal',
    isWajib,
    baseAmount: base,
    nisabValue: nisab,
    ratePercent: p.kadar_zakat_maal,
    zakatAmount,
    explanation: isWajib
      ? `Total harta bersih (setelah dikurangi utang jatuh tempo) mencapai nisab ${p.nisab_emas_gram} gr emas.`
      : `Harta bersih belum mencapai nisab ${p.nisab_emas_gram} gr emas (syarat haul 1 tahun).`,
  };
}

export function calcEmasPerak(metal: 'emas' | 'perak', weightGram: number, wornGram: number, p: ZisParamMap): CalcResult {
  const netGram = Math.max(0, (weightGram || 0) - (wornGram || 0));
  const nisabGram = metal === 'emas' ? p.nisab_emas_gram : p.nisab_perak_gram;
  const price = metal === 'emas' ? p.harga_emas_per_gram : p.harga_perak_per_gram;
  const nisabValue = nisabGram * price;
  const baseValue = netGram * price;
  const isWajib = netGram >= nisabGram && nisabGram > 0;
  const zakatAmount = isWajib ? Math.round(baseValue * (p.kadar_zakat_maal / 100)) : 0;
  return {
    category: 'zakat_emas_perak',
    title: metal === 'emas' ? 'Zakat Emas' : 'Zakat Perak',
    isWajib,
    baseAmount: baseValue,
    nisabValue,
    ratePercent: p.kadar_zakat_maal,
    zakatAmount,
    explanation: isWajib
      ? `Simpanan bersih ${netGram} gr ${metal} mencapai nisab ${nisabGram} gr (kadar ${p.kadar_zakat_maal}%).`
      : `Simpanan bersih ${netGram} gr ${metal} belum mencapai nisab ${nisabGram} gr.`,
  };
}

export function calcPerdagangan(
  capital: number,
  profit: number,
  receivable: number,
  debt: number,
  loss: number,
  p: ZisParamMap
): CalcResult {
  const nisab = p.nisab_emas_gram * p.harga_emas_per_gram;
  const base = Math.max(0, (capital || 0) + (profit || 0) + (receivable || 0) - (debt || 0) - (loss || 0));
  const isWajib = base >= nisab && nisab > 0;
  const zakatAmount = isWajib ? Math.round(base * (p.kadar_zakat_maal / 100)) : 0;
  return {
    category: 'zakat_perdagangan',
    title: 'Zakat Perdagangan',
    isWajib,
    baseAmount: base,
    nisabValue: nisab,
    ratePercent: p.kadar_zakat_maal,
    zakatAmount,
    explanation: isWajib
      ? `Aset lancar perdagangan mencapai nisab ${p.nisab_emas_gram} gr emas (wajib setelah haul 1 tahun).`
      : `Aset bersih perdagangan belum mencapai nisab ${p.nisab_emas_gram} gr emas.`,
  };
}

export function calcPertanian(
  harvestKg: number,
  pricePerKg: number,
  irrigation: 'tadah' | 'irigasi',
  p: ZisParamMap
): CalcResult {
  const kg = Math.max(0, harvestKg || 0);
  const price = Math.max(0, pricePerKg || 0);
  const rate = irrigation === 'tadah' ? p.kadar_zakat_pertanian_tadah : p.kadar_zakat_pertanian_irigasi;
  const isWajib = kg >= p.nisab_pertanian_kg && p.nisab_pertanian_kg > 0;
  const zakatKg = isWajib ? kg * (rate / 100) : 0;
  const zakatAmount = Math.round(zakatKg * price);
  return {
    category: 'zakat_pertanian',
    title: 'Zakat Pertanian',
    isWajib,
    baseAmount: kg * price,
    nisabValue: p.nisab_pertanian_kg * price,
    ratePercent: rate,
    zakatAmount,
    riceEquivalentKg: Number(zakatKg.toFixed(2)),
    explanation: isWajib
      ? `Hasil panen ${kg.toLocaleString('id-ID')} kg mencapai nisab ${p.nisab_pertanian_kg} kg (${zakatKg.toFixed(1)} kg pada kadar ${rate}%).`
      : `Hasil panen ${kg.toLocaleString('id-ID')} kg belum mencapai nisab ${p.nisab_pertanian_kg} kg gabah.`,
  };
}
