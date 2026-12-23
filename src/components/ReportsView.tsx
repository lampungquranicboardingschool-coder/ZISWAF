import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { exportRowsToExcel, formatDateID, formatRupiah, todayISO } from '../lib/format';
import {
  FUND_LABELS,
  type FundAccount,
  type FundAccountId,
  type InstitutionSetting,
  type LedgerEntry,
} from '../types/zis';
import { btnPrimary, btnSecondary, EmptyState, inputClass } from './CommonUI';

type PeriodMode = 'harian' | 'bulanan' | 'tahunan' | 'semua';

export function ReportsView({
  funds,
  ledger,
  institution,
}: {
  funds: FundAccount[];
  ledger: LedgerEntry[];
  institution: InstitutionSetting | null;
}) {
  const [period, setPeriod] = useState<PeriodMode>('bulanan');
  const [refDate, setRefDate] = useState(todayISO());
  const [fundFilter, setFundFilter] = useState<'all' | FundAccountId>('all');

  const filteredLedger = useMemo(() => {
    return ledger.filter((e) => {
      if (fundFilter !== 'all' && e.fundAccountId !== fundFilter) return false;
      if (period === 'semua') return true;
      if (period === 'harian') return e.entryDate === refDate;
      if (period === 'bulanan') return (e.entryDate || '').slice(0, 7) === refDate.slice(0, 7);
      if (period === 'tahunan') return (e.entryDate || '').slice(0, 4) === refDate.slice(0, 4);
      return true;
    });
  }, [ledger, period, refDate, fundFilter]);

  const fundChanges = useMemo(() => {
    const ids: FundAccountId[] = ['zakat', 'infak_tidak_terikat', 'infak_terikat', 'amil'];
    return ids.map((id) => {
      const f = funds.find((x) => x.id === id);
      const rows = filteredLedger.filter((e) => e.fundAccountId === id);
      const masuk = rows.filter((e) => e.direction === 'in').reduce((s, e) => s + e.amount, 0);
      const keluar = rows.filter((e) => e.direction === 'out').reduce((s, e) => s + e.amount, 0);
      return {
        id,
        name: FUND_LABELS[id],
        masuk,
        keluar,
        surplus: masuk - keluar,
        saldoAkhir: f?.balance || 0,
      };
    });
  }, [funds, filteredLedger]);

  const periodLabel =
    period === 'harian'
      ? `Harian (${formatDateID(refDate)})`
      : period === 'bulanan'
      ? `Bulanan (${refDate.slice(0, 7)})`
      : period === 'tahunan'
      ? `Tahunan (${refDate.slice(0, 4)})`
      : 'Semua Periode';

  const handleExportExcel = () => {
    const rows = filteredLedger.map((e) => ({
      No_Jurnal: e.entryNo,
      Tanggal: e.entryDate,
      Pos_Dana: FUND_LABELS[e.fundAccountId],
      Referensi: e.refNo,
      Jenis: e.refType,
      Arah: e.direction === 'in' ? 'Masuk' : 'Keluar',
      Nominal: e.amount,
      Saldo_Setelah: e.balanceAfter,
      Keterangan: e.note,
      Petugas: e.createdByName || '',
    }));
    exportRowsToExcel(rows, 'Buku Besar ZIS', `Laporan-ZIS-${period}-${refDate}.xlsx`);
  };

  const handleExportSummary = () => {
    const rows = fundChanges.map((fc) => ({
      Pos_Dana: fc.name,
      Penerimaan_Periode: fc.masuk,
      Penyaluran_Koreksi_Periode: fc.keluar,
      Surplus_Defisit: fc.surplus,
      Saldo_Akhir: fc.saldoAkhir,
    }));
    exportRowsToExcel(rows, 'Perubahan Dana PSAK 409', `Perubahan-Dana-PSAK409-${refDate}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg">
            {(['harian', 'bulanan', 'tahunan', 'semua'] as PeriodMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setPeriod(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap cursor-pointer ${
                  period === mode ? 'bg-white text-[#0F5132] shadow-xs' : 'text-[#4D5E57]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
          {period !== 'semua' && (
            <input
              type={period === 'harian' ? 'date' : period === 'bulanan' ? 'month' : 'number'}
              value={period === 'harian' ? refDate : period === 'bulanan' ? refDate.slice(0, 7) : refDate.slice(0, 4)}
              onChange={(e) => {
                const val = e.target.value;
                if (period === 'harian') setRefDate(val);
                else if (period === 'bulanan') setRefDate(`${val}-01`);
                else setRefDate(`${val}-01-01`);
              }}
              className={`${inputClass} w-auto`}
            />
          )}
          <select value={fundFilter} onChange={(e) => setFundFilter(e.target.value as typeof fundFilter)} className={`${inputClass} w-auto`}>
            <option value="all">Semua Pos Dana</option>
            <option value="zakat">Dana Zakat</option>
            <option value="infak_tidak_terikat">Infak Tidak Terikat</option>
            <option value="infak_terikat">Infak Terikat</option>
            <option value="amil">Dana Amil</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExportSummary} className={btnSecondary}>
            <FileSpreadsheet className="w-4 h-4" />
            Excel Rekap
          </button>
          <button onClick={handleExportExcel} className={btnSecondary}>
            <FileSpreadsheet className="w-4 h-4" />
            Excel Jurnal
          </button>
          <button onClick={() => window.print()} className={btnPrimary}>
            <Printer className="w-4 h-4" />
            Cetak / PDF
          </button>
        </div>
      </div>

      {/* Printable Header */}
      <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden print-clean">
        <div className="p-6 border-b border-[#E6E2D8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#182420]">
              Laporan Perubahan Dana (PSAK 409)
            </h2>
            <p className="text-xs text-[#6E7E77]">
              {institution?.name || 'Lembaga ZIS Yayasan & Pesantren'} · Periode: {periodLabel}
            </p>
          </div>
          <p className="text-xs text-[#6E7E77] tabular-nums">
            Dicetak: {formatDateID(todayISO())}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-xs text-[#6E7E77]">
                <th className="py-3 px-6 font-medium">Pos Dana</th>
                <th className="py-3 px-4 font-medium text-right">Penerimaan</th>
                <th className="py-3 px-4 font-medium text-right">Penyaluran / Koreksi</th>
                <th className="py-3 px-4 font-medium text-right">Surplus / (Defisit)</th>
                <th className="py-3 px-6 font-medium text-right">Saldo Saat Ini</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFE9] tabular-nums">
              {fundChanges.map((fc) => (
                <tr key={fc.id}>
                  <td className="py-3.5 px-6 font-medium text-[#182420]">{fc.name}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-[#0F5132]">{formatRupiah(fc.masuk)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-[#4D5E57]">{formatRupiah(fc.keluar)}</td>
                  <td className={`py-3.5 px-4 text-right font-mono ${fc.surplus >= 0 ? 'text-[#0F5132]' : 'text-red-700'}`}>
                    {formatRupiah(fc.surplus)}
                  </td>
                  <td className="py-3.5 px-6 text-right font-mono font-semibold text-[#182420]">
                    {formatRupiah(fc.saldoAkhir)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#E6E2D8] bg-[#FAF9F5] font-semibold tabular-nums">
                <td className="py-3.5 px-6">Total Gabungan</td>
                <td className="py-3.5 px-4 text-right font-mono text-[#0F5132]">
                  {formatRupiah(fundChanges.reduce((s, x) => s + x.masuk, 0))}
                </td>
                <td className="py-3.5 px-4 text-right font-mono">
                  {formatRupiah(fundChanges.reduce((s, x) => s + x.keluar, 0))}
                </td>
                <td className="py-3.5 px-4 text-right font-mono">
                  {formatRupiah(fundChanges.reduce((s, x) => s + x.surplus, 0))}
                </td>
                <td className="py-3.5 px-6 text-right font-mono text-[#0F5132]">
                  {formatRupiah(fundChanges.reduce((s, x) => s + x.saldoAkhir, 0))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Buku Besar / Ledger Entries */}
      <div className="space-y-3">
        <h3 className="text-base font-semibold text-[#182420]">
          Buku Besar & Jurnal Mutasi ({filteredLedger.length})
        </h3>
        {filteredLedger.length === 0 ? (
          <EmptyState
            title="Belum ada jurnal pada periode ini"
            description="Jurnal otomatis tercatat setiap kali Bendahara memverifikasi penerimaan, mencairkan penyaluran, atau membuat jurnal pembalik."
          />
        ) : (
          <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden print-clean">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-[#6E7E77]">
                    <th className="py-3 px-5 font-medium">No. Jurnal & Tanggal</th>
                    <th className="py-3 px-4 font-medium">Pos Dana</th>
                    <th className="py-3 px-4 font-medium">Keterangan</th>
                    <th className="py-3 px-4 font-medium text-right">Masuk</th>
                    <th className="py-3 px-4 font-medium text-right">Keluar</th>
                    <th className="py-3 px-5 font-medium text-right">Saldo Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  {filteredLedger.map((e) => (
                    <tr key={e.id} className="hover:bg-[#F8F7F3]/60">
                      <td className="py-2.5 px-5 whitespace-nowrap">
                        <p className="font-mono font-medium text-[#182420] tabular-nums">{e.entryNo}</p>
                        <p className="text-[#6E7E77]">{formatDateID(e.entryDate)} · {e.refNo}</p>
                      </td>
                      <td className="py-2.5 px-4 text-[#4D5E57] whitespace-nowrap">{FUND_LABELS[e.fundAccountId]}</td>
                      <td className="py-2.5 px-4 text-[#182420] max-w-sm">{e.note}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#0F5132] tabular-nums whitespace-nowrap">
                        {e.direction === 'in' ? formatRupiah(e.amount) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-red-700 tabular-nums whitespace-nowrap">
                        {e.direction === 'out' ? formatRupiah(e.amount) : '-'}
                      </td>
                      <td className="py-2.5 px-5 text-right font-mono font-medium text-[#182420] tabular-nums whitespace-nowrap">
                        {formatRupiah(e.balanceAfter)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
