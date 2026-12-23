import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { formatNumber, formatRupiah } from '../lib/format';
import {
  calcEmasPerak,
  calcFitrah,
  calcMaal,
  calcPenghasilan,
  calcPerdagangan,
  calcPertanian,
  toParamMap,
  type CalcResult,
} from '../lib/zakatCalculator';
import type { ReceiptCategory, ZisParameter } from '../types/zis';
import { btnPrimary, inputClass, labelClass } from './CommonUI';

type CalcTab = 'fitrah' | 'penghasilan' | 'maal' | 'emas' | 'perdagangan' | 'pertanian';

const TABS: { id: CalcTab; label: string }[] = [
  { id: 'fitrah', label: 'Fitrah' },
  { id: 'penghasilan', label: 'Penghasilan' },
  { id: 'maal', label: 'Maal' },
  { id: 'emas', label: 'Emas / Perak' },
  { id: 'perdagangan', label: 'Perdagangan' },
  { id: 'pertanian', label: 'Pertanian' },
];

export function CalculatorView({
  parameters,
  onUseResult,
}: {
  parameters: ZisParameter[];
  onUseResult: (category: ReceiptCategory, amount: number, notes: string) => void;
}) {
  const p = useMemo(() => toParamMap(parameters), [parameters]);
  const [tab, setTab] = useState<CalcTab>('penghasilan');

  // Fitrah
  const [jiwa, setJiwa] = useState(1);

  // Penghasilan
  const [modePeng, setModePeng] = useState<'bulanan' | 'tahunan'>('bulanan');
  const [gaji, setGaji] = useState(15000000);
  const [bonus, setBonus] = useState(0);
  const [beban, setBeban] = useState(0);

  // Maal
  const [tabungan, setTabungan] = useState(160000000);
  const [investasi, setInvestasi] = useState(0);
  const [piutang, setPiutang] = useState(0);
  const [hutangMaal, setHutangMaal] = useState(0);

  // Emas / Perak
  const [metal, setMetal] = useState<'emas' | 'perak'>('emas');
  const [berat, setBerat] = useState(100);
  const [dipakai, setDipakai] = useState(0);

  // Perdagangan
  const [modal, setModal] = useState(120000000);
  const [laba, setLaba] = useState(40000000);
  const [piutangDagang, setPiutangDagang] = useState(0);
  const [hutangDagang, setHutangDagang] = useState(0);
  const [rugiDagang, setRugiDagang] = useState(0);

  // Pertanian
  const [panenKg, setPanenKg] = useState(1000);
  const [hargaGabah, setHargaGabah] = useState(7000);
  const [irigasi, setIrigasi] = useState<'tadah' | 'irigasi'>('tadah');

  const result: CalcResult = useMemo(() => {
    switch (tab) {
      case 'fitrah':
        return calcFitrah(jiwa, p);
      case 'penghasilan':
        return calcPenghasilan(modePeng, gaji, bonus, beban, p);
      case 'maal':
        return calcMaal(tabungan, investasi, piutang, hutangMaal, p);
      case 'emas':
        return calcEmasPerak(metal, berat, dipakai, p);
      case 'perdagangan':
        return calcPerdagangan(modal, laba, piutangDagang, hutangDagang, rugiDagang, p);
      case 'pertanian':
        return calcPertanian(panenKg, hargaGabah, irigasi, p);
    }
  }, [tab, jiwa, modePeng, gaji, bonus, beban, tabungan, investasi, piutang, hutangMaal, metal, berat, dipakai, modal, laba, piutangDagang, hutangDagang, rugiDagang, panenKg, hargaGabah, irigasi, p]);

  const nisabRatio = result.nisabValue > 0 && tab !== 'fitrah'
    ? Math.min(100, Math.round((result.baseAmount / result.nisabValue) * 100))
    : 100;

  return (
    <div className="space-y-6">
      {/* Live Dynamic Parameter Strip */}
      <div className="bg-white border border-[#E6E2D8] rounded-xl px-5 py-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#4D5E57]">
        <span>Acuan Parameter Aktif:</span>
        <span className="tabular-nums">
          Emas: <strong className="font-mono text-[#182420]">{formatRupiah(p.harga_emas_per_gram)}/gr</strong>
        </span>
        <span className="tabular-nums">
          Nisab Tahunan: <strong className="font-mono text-[#182420]">{formatRupiah(p.nisab_emas_gram * p.harga_emas_per_gram)}</strong> ({p.nisab_emas_gram} gr)
        </span>
        <span className="tabular-nums">
          Beras Fitrah: <strong className="font-mono text-[#182420]">{formatRupiah(p.harga_beras_per_kg)}/kg</strong> ({p.fitrah_beras_kg} kg/jiwa)
        </span>
        <span className="tabular-nums">
          Nisab Pertanian: <strong className="font-mono text-[#182420]">{p.nisab_pertanian_kg} kg</strong>
        </span>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE4] rounded-lg w-fit">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-white text-[#0F5132] shadow-xs' : 'text-[#4D5E57] hover:text-[#182420]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Form Panel */}
        <div className="lg:col-span-3 bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-[#182420]">{result.title}</h3>
            <p className="text-xs text-[#6E7E77] mt-0.5">
              Seluruh batas nisab dan kadar zakat ditarik langsung dari pengaturan parameter Admin.
            </p>
          </div>

          {tab === 'fitrah' && (
            <div className="space-y-4">
              <div>
                <label className={labelClass}>Jumlah Jiwa (Tanggungan Keluarga)</label>
                <input
                  type="number"
                  min={1}
                  value={jiwa}
                  onChange={(e) => setJiwa(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <p className="text-xs text-[#6E7E77] leading-relaxed">
                Takaran aktif: {p.fitrah_beras_kg} kg beras/jiwa × harga beras {formatRupiah(p.harga_beras_per_kg)}/kg. Pembayaran juga dapat dicatat sebagai barang (beras) pada formulir penerimaan.
              </p>
            </div>
          )}

          {tab === 'penghasilan' && (
            <div className="space-y-4">
              <div className="flex items-center gap-1 p-1 bg-[#F1EFE9] rounded-lg w-fit">
                <button
                  onClick={() => setModePeng('bulanan')}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${modePeng === 'bulanan' ? 'bg-white text-[#182420]' : 'text-[#6E7E77]'}`}
                >
                  Bulanan
                </button>
                <button
                  onClick={() => setModePeng('tahunan')}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${modePeng === 'tahunan' ? 'bg-white text-[#182420]' : 'text-[#6E7E77]'}`}
                >
                  Tahunan
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Gaji / Penghasilan Pokok (Rp)</label>
                  <input type="number" min={0} value={gaji} onChange={(e) => setGaji(Number(e.target.value))} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Bonus / Penghasilan Tambahan (Rp)</label>
                  <input type="number" min={0} value={bonus} onChange={(e) => setBonus(Number(e.target.value))} className={inputClass} />
                </div>
              </div>
              <div>
                <label className={labelClass}>Cicilan Hutang Pokok / Kebutuhan Mendesak (Rp)</label>
                <input type="number" min={0} value={beban} onChange={(e) => setBeban(Number(e.target.value))} className={inputClass} />
              </div>
            </div>
          )}

          {tab === 'maal' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Uang Tunai / Tabungan / Deposito (Rp)</label>
                <input type="number" min={0} value={tabungan} onChange={(e) => setTabungan(Number(e.target.value))} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Saham / Reksa Dana / Aset Lain (Rp)</label>
                <input type="number" min={0} value={investasi} onChange={(e) => setInvestasi(Number(e.target.value))} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Piutang yang Pasti Kembali (Rp)</label>
                <input type="number" min={0} value={piutang} onChange={(e) => setPiutang(Number(e.target.value))} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Hutang Jatuh Tempo (Rp)</label>
                <input type="number" min={0} value={hutangMaal} onChange={(e) => setHutangMaal(Number(e.target.value))} className={inputClass} />
              </div>
            </div>
          )}

          {tab === 'emas' && (
            <div className="space-y-4">
              <div className="flex items-center gap-1 p-1 bg-[#F1EFE9] rounded-lg w-fit">
                <button
                  onClick={() => setMetal('emas')}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${metal === 'emas' ? 'bg-white text-[#182420]' : 'text-[#6E7E77]'}`}
                >
                  Emas ({p.nisab_emas_gram} gr)
                </button>
                <button
                  onClick={() => setMetal('perak')}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${metal === 'perak' ? 'bg-white text-[#182420]' : 'text-[#6E7E77]'}`}
                >
                  Perak ({p.nisab_perak_gram} gr)
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Total Berat {metal === 'emas' ? 'Emas' : 'Perak'} (gram)</label>
                  <input type="number" min={0} step="0.1" value={berat} onChange={(e) => setBerat(Number(e.target.value))} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Perhiasan Dipakai Wajar (gram)</label>
                  <input type="number" min={0} step="0.1" value={dipakai} onChange={(e) => setDipakai(Number(e.target.value))} className={inputClass} />
                </div>
              </div>
            </div>
          )}

          {tab === 'perdagangan' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Modal Diputar / Nilai Persediaan (Rp)</label>
                <input type="number" min={0} value={modal} onChange={(e) => setModal(Number(e.target.value))} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Keuntungan / Kas Usaha (Rp)</label>
                <input type="number" min={0} value={laba} onChange={(e) => setLaba(Number(e.target.value))} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Piutang Usaha Lancar (Rp)</label>
                <input type="number" min={0} value={piutangDagang} onChange={(e) => setPiutangDagang(Number(e.target.value))} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Hutang Jatuh Tempo (Rp)</label>
                <input type="number" min={0} value={hutangDagang} onChange={(e) => setHutangDagang(Number(e.target.value))} className={inputClass} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Kerugian Usaha (Rp)</label>
                <input type="number" min={0} value={rugiDagang} onChange={(e) => setRugiDagang(Number(e.target.value))} className={inputClass} />
              </div>
            </div>
          )}

          {tab === 'pertanian' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Hasil Panen Bersih (kg gabah/beras)</label>
                  <input type="number" min={0} value={panenKg} onChange={(e) => setPanenKg(Number(e.target.value))} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Estimasi Harga per kg (Rp)</label>
                  <input type="number" min={0} value={hargaGabah} onChange={(e) => setHargaGabah(Number(e.target.value))} className={inputClass} />
                </div>
              </div>
              <div>
                <label className={labelClass}>Jenis Pengairan</label>
                <select value={irigasi} onChange={(e) => setIrigasi(e.target.value as 'tadah' | 'irigasi')} className={inputClass}>
                  <option value="tadah">Tadah Hujan / Alami ({p.kadar_zakat_pertanian_tadah}%)</option>
                  <option value="irigasi">Irigasi Berbiaya / Pompa ({p.kadar_zakat_pertanian_irigasi}%)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Result Panel */}
        <div className="lg:col-span-2 bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <p className="text-xs text-[#6E7E77]">Status Kewajiban</p>
            <p className={`text-base font-semibold ${result.isWajib ? 'text-[#0F5132]' : 'text-[#8B621B]'}`}>
              {result.isWajib ? 'Wajib Menunaikan Zakat' : 'Belum Mencapai Nisab'}
            </p>
          </div>

          <div className="py-4 border-y border-[#E6E2D8] space-y-1">
            <p className="text-xs text-[#6E7E77]">Estimasi Kewajiban Zakat</p>
            <p className="font-mono text-3xl font-semibold text-[#0F5132] tabular-nums">
              {formatRupiah(result.zakatAmount)}
            </p>
            {result.riceEquivalentKg !== undefined && (
              <p className="text-xs text-[#4D5E57] tabular-nums">
                Setara {formatNumber(result.riceEquivalentKg, 2)} kg beras/gabah
              </p>
            )}
          </div>

          {tab !== 'fitrah' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#4D5E57] tabular-nums">
                <span>Dasar Hitung: {formatRupiah(result.baseAmount)}</span>
                <span>Nisab: {formatRupiah(result.nisabValue)}</span>
              </div>
              <div className="w-full h-2 bg-[#F1EFE9] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${result.isWajib ? 'bg-[#0F5132]' : 'bg-[#A67C37]'}`}
                  style={{ width: `${nisabRatio}%` }}
                />
              </div>
              <p className="text-[11px] text-[#6E7E77] tabular-nums">
                Kadar zakat: {result.ratePercent}% · Capaian nisab: {nisabRatio}%
              </p>
            </div>
          )}

          <p className="text-xs text-[#4D5E57] leading-relaxed">{result.explanation}</p>

          <button
            disabled={result.zakatAmount <= 0}
            onClick={() =>
              onUseResult(
                result.category,
                result.zakatAmount,
                `Hasil kalkulator ${result.title}${result.riceEquivalentKg ? ` (${result.riceEquivalentKg} kg)` : ''}`
              )
            }
            className={`${btnPrimary} w-full`}
          >
            <span>Lanjut Catat Penerimaan</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
