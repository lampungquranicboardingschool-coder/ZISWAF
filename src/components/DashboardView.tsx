import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ArrowRight,
  Database,
  Sparkles,
  Calculator,
  Plus,
  Scale,
  HandHeart,
  BookmarkCheck,
  Briefcase,
} from 'lucide-react';
import { formatDateID, formatRupiah, todayISO } from '../lib/format';
import {
  ASNAF_LABELS,
  FUND_LABELS,
  RECEIPT_CATEGORY_LABELS,
  type AppPage,
  type Disbursement,
  type FundAccount,
  type FundAccountId,
  type Mustahik,
  type Muzakki,
  type Receipt,
  type UserProfile,
} from '../types/zis';
import { btnPrimary, btnSecondary, DisbursementStatusText, ReceiptStatusText } from './CommonUI';

interface Props {
  user: UserProfile;
  funds: FundAccount[];
  receipts: Receipt[];
  disbursements: Disbursement[];
  muzakki: Muzakki[];
  mustahik: Mustahik[];
  onNavigate: (page: AppPage) => void;
  onInitializeSystem: () => Promise<void>;
  onSeedSampleData: () => Promise<void>;
  busyAction: boolean;
}

const FUND_META: Record<FundAccountId, { icon: React.ComponentType<{ className?: string }>; color: string; bg: string }> = {
  zakat: { icon: Scale, color: '#0F5132', bg: 'bg-[#E6F0EB] text-[#0F5132]' },
  infak_tidak_terikat: { icon: HandHeart, color: '#2D8A62', bg: 'bg-[#E9F5EF] text-[#1E6A49]' },
  infak_terikat: { icon: BookmarkCheck, color: '#A67C37', bg: 'bg-[#F7F1E3] text-[#8B621B]' },
  amil: { icon: Briefcase, color: '#5B6B64', bg: 'bg-[#EFECE4] text-[#4D5E57]' },
};

export function DashboardView({
  user,
  funds,
  receipts,
  disbursements,
  muzakki,
  mustahik,
  onNavigate,
  onInitializeSystem,
  onSeedSampleData,
  busyAction,
}: Props) {
  const needsInit = funds.length === 0;
  const canInit = user.role === 'admin';

  const summary = useMemo(() => {
    const totalBalance = funds.reduce((s, f) => s + (f.balance || 0), 0);
    const totalIn = receipts
      .filter((r) => r.status === 'verified')
      .reduce((s, r) => s + r.grossAmount, 0);
    const totalOut = disbursements
      .filter((d) => d.status === 'dicairkan')
      .reduce((s, d) => s + d.amount, 0);
    const pendingReceipts = receipts.filter((r) => r.status === 'pending');
    const pendingVerifyDisb = disbursements.filter((d) => d.status === 'diajukan');
    const pendingApproveDisb = disbursements.filter((d) => d.status === 'diverifikasi');
    const pendingPayoutDisb = disbursements.filter((d) => d.status === 'disetujui');
    return {
      totalBalance,
      totalIn,
      totalOut,
      pendingReceipts,
      pendingVerifyDisb,
      pendingApproveDisb,
      pendingPayoutDisb,
    };
  }, [funds, receipts, disbursements]);

  const fundChartData = useMemo(() => {
    const order: FundAccountId[] = ['zakat', 'infak_tidak_terikat', 'infak_terikat', 'amil'];
    return order.map((id) => {
      const f = funds.find((x) => x.id === id);
      return {
        id,
        label:
          id === 'infak_tidak_terikat'
            ? 'Infak Bebas'
            : id === 'infak_terikat'
            ? 'Infak Terikat'
            : id === 'amil'
            ? 'Dana Amil'
            : 'Dana Zakat',
        saldo: f?.balance || 0,
        masuk: f?.totalIn || 0,
        keluar: f?.totalOut || 0,
        color: FUND_META[id].color,
      };
    });
  }, [funds]);

  const pieData = useMemo(
    () => fundChartData.filter((d) => d.saldo > 0),
    [fundChartData]
  );

  const asnafStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of mustahik) {
      counts.set(m.asnaf, (counts.get(m.asnaf) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([asnaf, total]) => ({
        label: ASNAF_LABELS[asnaf as keyof typeof ASNAF_LABELS] || asnaf,
        total,
      }))
      .sort((a, b) => b.total - a.total);
  }, [mustahik]);

  const monthlyTrend = useMemo(() => {
    const bucket = new Map<string, { period: string; penerimaan: number; penyaluran: number }>();
    for (const r of receipts) {
      if (r.status !== 'verified') continue;
      const key = (r.transactionDate || '').slice(0, 7) || 'Lainnya';
      const entry = bucket.get(key) || { period: key, penerimaan: 0, penyaluran: 0 };
      entry.penerimaan += r.grossAmount;
      bucket.set(key, entry);
    }
    for (const d of disbursements) {
      if (d.status !== 'dicairkan') continue;
      const key = (d.handoverDate || d.requestDate || '').slice(0, 7) || 'Lainnya';
      const entry = bucket.get(key) || { period: key, penerimaan: 0, penyaluran: 0 };
      entry.penyaluran += d.amount;
      bucket.set(key, entry);
    }
    return Array.from(bucket.values())
      .sort((a, b) => a.period.localeCompare(b.period))
      .slice(-6);
  }, [receipts, disbursements]);

  return (
    <div className="space-y-6">
      {/* Executive Architectural Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden bg-[#0B3D26] min-h-[210px] flex items-end">
        <img
          src="/src/assets/images/dashboard_hero_banner_1798021381085.jpg"
          alt="Koridor arsitektur masjid dan pesantren bernuansa hijau zamrud dan krem"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B3D26]/95 via-[#0F5132]/78 to-[#0B3D26]/28" />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs text-[#E5C582] font-medium">
              Assalamu&apos;alaikum, {user.displayName} · {formatDateID(todayISO())}
            </p>
            <p className="text-xs text-white/75">Total Saldo Dana ZIS Terkelola (PSAK 409)</p>
            <h2 className="font-mono text-3xl sm:text-4xl font-semibold tracking-tight text-white tabular-nums">
              {formatRupiah(summary.totalBalance)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate('calculator')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-white/15 text-white border border-white/25 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              Hitung Zakat
            </button>
            <button
              onClick={() => onNavigate('receipts')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#E5C582] text-[#0B3D26] rounded-lg hover:bg-[#D4B064] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Penerimaan
            </button>
          </div>
        </div>
      </section>

      {/* First-run Admin Setup Banner */}
      {needsInit && (
        <div className="bg-white border border-[#0F5132]/30 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[#182420] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0F5132]" />
              Pos Dana & Parameter Awal Belum Diaktifkan
            </h3>
            <p className="text-sm text-[#4D5E57]">
              Aktifkan 4 pos dana terpisah sesuai PSAK 409, parameter nisab/kadar zakat dinamis, dan 5 program penyaluran agar sistem siap mencatat transaksi.
            </p>
          </div>
          {canInit ? (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button onClick={onInitializeSystem} disabled={busyAction} className={btnPrimary}>
                Aktifkan Pengaturan Awal
              </button>
              <button onClick={onSeedSampleData} disabled={busyAction} className={btnSecondary}>
                <Sparkles className="w-4 h-4" />
                Muat Data Contoh
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#6E7E77]">Menunggu Admin mengaktifkan pos dana awal.</p>
          )}
        </div>
      )}

      {/* Optional Sample Data CTA when initialized but empty */}
      {!needsInit && receipts.length === 0 && muzakki.length === 0 && canInit && (
        <div className="bg-[#EFF4F1] border border-[#D3CEC0] rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-[#182420]">
            Sistem sudah aktif. Anda dapat langsung mencatat transaksi pertama atau memuat data contoh untuk uji coba.
          </p>
          <button onClick={onSeedSampleData} disabled={busyAction} className={btnSecondary}>
            <Sparkles className="w-4 h-4" />
            Muat Data Contoh
          </button>
        </div>
      )}

      {/* Segregated Fund Balances (PSAK 409) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-base font-semibold text-[#182420]">Saldo per Pos Dana</h3>
          <span className="text-xs text-[#6E7E77]">Terpisah · Tidak Boleh Tercampur</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {(['zakat', 'infak_tidak_terikat', 'infak_terikat', 'amil'] as FundAccountId[]).map((id) => {
            const f = funds.find((x) => x.id === id);
            const meta = FUND_META[id];
            const Icon = meta.icon;
            const totalIn = f?.totalIn || 0;
            const totalOut = f?.totalOut || 0;
            const utilization = totalIn > 0 ? Math.min(100, Math.round((totalOut / totalIn) * 100)) : 0;

            return (
              <div
                key={id}
                className="bg-white border border-[#E6E2D8] hover:border-[#0F5132]/35 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs text-[#6E7E77]">{f?.code || 'BELUM AKTIF'}</p>
                    <p className="text-sm font-semibold text-[#182420] truncate">{FUND_LABELS[id]}</p>
                  </div>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${meta.bg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                <p className="font-mono text-2xl font-semibold tracking-tight text-[#182420] tabular-nums">
                  {formatRupiah(f?.balance || 0)}
                </p>

                <div className="space-y-2 pt-3 border-t border-[#F1EFE9]">
                  <div className="w-full h-1.5 bg-[#F1EFE9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${utilization}%`, backgroundColor: meta.color }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#6E7E77] tabular-nums">
                    <span>Masuk: {formatRupiah(totalIn)}</span>
                    <span>Keluar: {formatRupiah(totalOut)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Operational KPI Strip */}
      <section className="bg-white border border-[#E6E2D8] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E6E2D8]">
        <div className="p-5 space-y-1">
          <p className="text-xs text-[#6E7E77]">Penerimaan Terverifikasi</p>
          <p className="font-mono text-xl font-semibold text-[#0F5132] tabular-nums">{formatRupiah(summary.totalIn)}</p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-[#6E7E77]">Penyaluran Dicairkan</p>
          <p className="font-mono text-xl font-semibold text-[#182420] tabular-nums">{formatRupiah(summary.totalOut)}</p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-[#6E7E77]">Muzakki / Donatur</p>
          <p className="font-mono text-xl font-semibold text-[#182420] tabular-nums">{muzakki.length}</p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-[#6E7E77]">Mustahik Terdaftar</p>
          <p className="font-mono text-xl font-semibold text-[#182420] tabular-nums">{mustahik.length}</p>
        </div>
      </section>

      {/* Charts & Composition Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bar Chart */}
        <div className="lg:col-span-5 bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#182420]">Arus Dana ZIS</h3>
              <p className="text-xs text-[#6E7E77]">Penerimaan vs penyaluran</p>
            </div>
            <button onClick={() => onNavigate('reports')} className="text-xs font-medium text-[#0F5132] hover:underline whitespace-nowrap shrink-0 cursor-pointer">
              Laporan
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={
                  monthlyTrend.length > 0
                    ? monthlyTrend
                    : fundChartData.map((d) => ({
                        period: d.label,
                        penerimaan: d.masuk,
                        penyaluran: d.keluar,
                      }))
                }
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E2D8" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#4D5E57' }} axisLine={{ stroke: '#E6E2D8' }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#6E7E77' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) =>
                    v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}jt` : v >= 1000 ? `${Math.round(v / 1000)}rb` : String(v)
                  }
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value) || 0)}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E6E2D8', fontSize: 12 }}
                />
                <Bar dataKey="penerimaan" name="Penerimaan" fill="#0F5132" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="penyaluran" name="Penyaluran" fill="#C9A25B" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut Chart: Komposisi Saldo */}
        <div className="lg:col-span-4 bg-white border border-[#E6E2D8] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#182420]">Komposisi Saldo</h3>
            <p className="text-xs text-[#6E7E77]">Proporsi 4 pos dana aktif</p>
          </div>

          {pieData.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-[#6E7E77]">
              Belum ada saldo aktif untuk divisualisasikan.
            </div>
          ) : (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="saldo"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={74}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatRupiah(Number(value) || 0)}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E6E2D8', fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs pt-2 border-t border-[#F1EFE9]">
            {fundChartData.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[#4D5E57] truncate">
                  <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: d.color }} />
                  {d.label}
                </span>
                <span className="font-mono text-[#182420] tabular-nums">
                  {summary.totalBalance > 0 ? `${Math.round((d.saldo / summary.totalBalance) * 100)}%` : '0%'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Queue */}
        <div className="lg:col-span-3 bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-[#182420]">Antrean Tindakan</h3>
            <p className="text-xs text-[#6E7E77]">Menunggu otorisasi</p>
          </div>

          <div className="divide-y divide-[#F1EFE9]">
            {[
              { label: 'Verifikasi Penerimaan', sub: 'Bendahara', count: summary.pendingReceipts.length, page: 'receipts' as AppPage, accent: 'text-[#0F5132]' },
              { label: 'Verifikasi Penyaluran', sub: 'Bendahara', count: summary.pendingVerifyDisb.length, page: 'disbursements' as AppPage, accent: 'text-[#0F5132]' },
              { label: 'Persetujuan Pimpinan', sub: 'Pimpinan', count: summary.pendingApproveDisb.length, page: 'disbursements' as AppPage, accent: 'text-[#A67C37]' },
              { label: 'Siap Dicairkan', sub: 'Serah terima', count: summary.pendingPayoutDisb.length, page: 'disbursements' as AppPage, accent: 'text-[#0F5132]' },
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => onNavigate(item.page)}
                className="w-full py-2.5 flex items-center justify-between text-left hover:bg-[#F8F7F3] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#182420] truncate">{item.label}</p>
                  <p className="text-[11px] text-[#6E7E77]">{item.sub}</p>
                </div>
                <span className={`flex items-center gap-1 font-mono text-sm font-semibold tabular-nums shrink-0 ${item.accent}`}>
                  {item.count}
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>

          {asnafStats.length > 0 && (
            <div className="pt-3 border-t border-[#E6E2D8] space-y-1.5">
              <p className="text-xs font-medium text-[#4D5E57]">Mustahik per Asnaf</p>
              {asnafStats.slice(0, 3).map((a) => (
                <div key={a.label} className="flex items-center justify-between text-xs text-[#4D5E57]">
                  <span>{a.label}</span>
                  <span className="font-mono font-medium text-[#182420] tabular-nums">{a.total}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E2D8] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#182420]">Penerimaan Terbaru</h3>
            <button onClick={() => onNavigate('receipts')} className="text-xs font-medium text-[#0F5132] hover:underline whitespace-nowrap cursor-pointer">
              Lihat Semua
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#F1EFE9] text-left text-xs text-[#6E7E77]">
                  <th className="py-2.5 px-6 font-medium">Muzakki & Jenis</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-6 font-medium text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE9]">
                {receipts.slice(0, 5).map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8F7F3]/70">
                    <td className="py-3 px-6">
                      <p className="font-medium text-[#182420]">{r.muzakkiName}</p>
                      <p className="text-xs text-[#6E7E77]">
                        {RECEIPT_CATEGORY_LABELS[r.category]} · {formatDateID(r.transactionDate)}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <ReceiptStatusText status={r.status} />
                    </td>
                    <td className="py-3 px-6 text-right font-mono font-medium text-[#182420] tabular-nums whitespace-nowrap">
                      {formatRupiah(r.grossAmount)}
                    </td>
                  </tr>
                ))}
                {receipts.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-xs text-[#6E7E77]">
                      Belum ada transaksi penerimaan tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E2D8] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#182420]">Penyaluran Terbaru</h3>
            <button onClick={() => onNavigate('disbursements')} className="text-xs font-medium text-[#0F5132] hover:underline whitespace-nowrap cursor-pointer">
              Lihat Semua
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#F1EFE9] text-left text-xs text-[#6E7E77]">
                  <th className="py-2.5 px-6 font-medium">Mustahik & Program</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-6 font-medium text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE9]">
                {disbursements.slice(0, 5).map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8F7F3]/70">
                    <td className="py-3 px-6">
                      <p className="font-medium text-[#182420]">{d.mustahikName}</p>
                      <p className="text-xs text-[#6E7E77]">
                        {ASNAF_LABELS[d.asnaf]} · {d.programName}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <DisbursementStatusText status={d.status} />
                    </td>
                    <td className="py-3 px-6 text-right font-mono font-medium text-[#182420] tabular-nums whitespace-nowrap">
                      {formatRupiah(d.amount)}
                    </td>
                  </tr>
                ))}
                {disbursements.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-xs text-[#6E7E77]">
                      Belum ada pengajuan penyaluran tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
