import React, { useMemo, useState } from 'react';
import { Plus, Search, Printer, CheckCircle2, RotateCcw } from 'lucide-react';
import { formatDateID, formatRupiah, todayISO } from '../lib/format';
import { toParamMap } from '../lib/zakatCalculator';
import {
  FUND_LABELS,
  isZakatCategory,
  METHOD_LABELS,
  RECEIPT_CATEGORY_LABELS,
  type InstitutionSetting,
  type Muzakki,
  type PaymentMethod,
  type Program,
  type Receipt,
  type ReceiptCategory,
  type UserProfile,
  type ZisParameter,
} from '../types/zis';
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  ReceiptStatusText,
} from './CommonUI';
import { ReceiptPrintModal } from './ReceiptPrintModal';

export interface PrefillReceipt {
  category: ReceiptCategory;
  amount: number;
  notes: string;
}

interface Props {
  user: UserProfile;
  receipts: Receipt[];
  muzakki: Muzakki[];
  programs: Program[];
  parameters: ZisParameter[];
  institution: InstitutionSetting | null;
  prefill: PrefillReceipt | null;
  onClearPrefill: () => void;
  onCreate: (input: {
    transactionDate: string;
    muzakkiId: string;
    muzakkiName: string;
    ownerUid: string;
    category: ReceiptCategory;
    programId?: string;
    programName?: string;
    method: PaymentMethod;
    grossAmount: number;
    goodsDescription?: string;
    paymentReference?: string;
    notes?: string;
  }) => Promise<void>;
  onVerify: (id: string) => Promise<void>;
  onReverse: (id: string, reason: string) => Promise<void>;
  busy: boolean;
}

export function ReceiptsView({
  user,
  receipts,
  muzakki,
  programs,
  parameters,
  institution,
  prefill,
  onClearPrefill,
  onCreate,
  onVerify,
  onReverse,
  busy,
}: Props) {
  const canCreate = user.role === 'admin' || user.role === 'amil' || user.role === 'bendahara';
  const canVerify = user.role === 'admin' || user.role === 'bendahara';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified' | 'reversed'>('all');
  const [fundFilter, setFundFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(Boolean(prefill));
  const [printTarget, setPrintTarget] = useState<Receipt | null>(null);
  const [reverseTarget, setReverseTarget] = useState<Receipt | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  // Form state
  const [txDate, setTxDate] = useState(todayISO());
  const [muzakkiId, setMuzakkiId] = useState('');
  const [category, setCategory] = useState<ReceiptCategory>(prefill?.category || 'zakat_penghasilan');
  const [programId, setProgramId] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('transfer');
  const [grossAmount, setGrossAmount] = useState<number>(prefill?.amount || 0);
  const [goodsDescription, setGoodsDescription] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState(prefill?.notes || '');

  React.useEffect(() => {
    if (prefill) {
      setCategory(prefill.category);
      setGrossAmount(prefill.amount);
      setNotes(prefill.notes);
      setModalOpen(true);
    }
  }, [prefill]);

  const pMap = useMemo(() => toParamMap(parameters), [parameters]);
  const amilRate = isZakatCategory(category) ? pMap.porsi_amil_zakat : pMap.porsi_amil_infak;
  const estAmil = Math.round((Number(grossAmount) || 0) * (amilRate / 100));
  const estNet = Math.max(0, (Number(grossAmount) || 0) - estAmil);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return receipts.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (fundFilter !== 'all' && r.fundAccountId !== fundFilter) return false;
      if (!q) return true;
      return (
        r.receiptNo.toLowerCase().includes(q) ||
        r.muzakkiName.toLowerCase().includes(q) ||
        (r.paymentReference || '').toLowerCase().includes(q) ||
        RECEIPT_CATEGORY_LABELS[r.category].toLowerCase().includes(q)
      );
    });
  }, [receipts, search, statusFilter, fundFilter]);

  const availablePrograms = useMemo(() => {
    if (category === 'infak_terikat') {
      return programs.filter((prg) => prg.isActive && prg.fundAccountId === 'infak_terikat');
    }
    return programs.filter((prg) => prg.isActive);
  }, [programs, category]);

  const handleOpenNew = () => {
    setTxDate(todayISO());
    setMuzakkiId(muzakki[0]?.id || '');
    setProgramId('');
    setMethod('transfer');
    setGoodsDescription('');
    setPaymentReference('');
    if (!prefill) {
      setGrossAmount(0);
      setNotes('');
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenMzk = muzakki.find((m) => m.id === (muzakkiId || muzakki[0]?.id));
    if (!chosenMzk) return;
    const chosenPrg = programs.find((pr) => pr.id === programId);
    await onCreate({
      transactionDate: txDate,
      muzakkiId: chosenMzk.id,
      muzakkiName: chosenMzk.fullName,
      ownerUid: chosenMzk.ownerUid,
      category,
      programId: chosenPrg?.id || '',
      programName: chosenPrg?.name || '',
      method,
      grossAmount: Number(grossAmount),
      goodsDescription,
      paymentReference,
      notes,
    });
    setModalOpen(false);
    onClearPrefill();
  };

  const handleReverseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget) return;
    await onReverse(reverseTarget.id, reverseReason);
    setReverseTarget(null);
    setReverseReason('');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#6E7E77] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari kuitansi, muzakki, referensi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} pl-9`}
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className={`${inputClass} w-auto`}>
            <option value="all">Semua Status</option>
            <option value="pending">Menunggu Verifikasi</option>
            <option value="verified">Terverifikasi</option>
            <option value="reversed">Dikoreksi (Pembalik)</option>
          </select>
          <select value={fundFilter} onChange={(e) => setFundFilter(e.target.value)} className={`${inputClass} w-auto`}>
            <option value="all">Semua Pos Dana</option>
            <option value="zakat">Dana Zakat</option>
            <option value="infak_tidak_terikat">Infak Tidak Terikat</option>
            <option value="infak_terikat">Infak Terikat</option>
          </select>
        </div>

        {canCreate && (
          <button onClick={handleOpenNew} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Catat Penerimaan
          </button>
        )}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi penerimaan"
          description="Catat penerimaan zakat, infak, atau sedekah (tunai, transfer, QRIS, maupun barang) untuk menerbitkan kuitansi otomatis."
          actionLabel={canCreate ? 'Catat Penerimaan Pertama' : undefined}
          onAction={canCreate ? handleOpenNew : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-xs text-[#6E7E77]">
                  <th className="py-3 px-5 font-medium">No. Kuitansi</th>
                  <th className="py-3 px-4 font-medium">Muzakki & Jenis</th>
                  <th className="py-3 px-4 font-medium">Metode</th>
                  <th className="py-3 px-4 font-medium text-right">Bruto</th>
                  <th className="py-3 px-4 font-medium text-right">Amil</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE9]">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8F7F3]/60">
                    <td className="py-3 px-5 whitespace-nowrap">
                      <p className="font-mono text-xs font-medium text-[#182420] tabular-nums">{r.receiptNo}</p>
                      <p className="text-xs text-[#6E7E77]">{formatDateID(r.transactionDate)}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#182420]">{r.muzakkiName}</p>
                      <p className="text-xs text-[#6E7E77]">
                        {RECEIPT_CATEGORY_LABELS[r.category]} · {FUND_LABELS[r.fundAccountId]}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4D5E57] whitespace-nowrap">
                      {METHOD_LABELS[r.method]}
                      {r.paymentReference ? ` · ${r.paymentReference}` : ''}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-[#182420] tabular-nums whitespace-nowrap">
                      {formatRupiah(r.grossAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-[#6E7E77] tabular-nums whitespace-nowrap">
                      {formatRupiah(r.amilAmount)} ({r.amilRateSnapshot}%)
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <ReceiptStatusText status={r.status} />
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setPrintTarget(r)}
                          className="p-1.5 text-[#4D5E57] hover:text-[#0F5132] hover:bg-[#E6F0EB] rounded-md cursor-pointer"
                          title="Cetak Kuitansi / Kirim WA"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        {canVerify && r.status === 'pending' && (
                          <button
                            disabled={busy}
                            onClick={() => onVerify(r.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F5132] bg-[#E6F0EB] rounded-md hover:bg-[#0F5132] hover:text-white transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verifikasi
                          </button>
                        )}
                        {canVerify && r.status === 'verified' && (
                          <button
                            disabled={busy}
                            onClick={() => {
                              setReverseTarget(r);
                              setReverseReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Pembalik
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Receipt Modal */}
      <Modal
        open={modalOpen}
        title="Catat Penerimaan ZIS"
        subtitle="Transaksi disimpan dengan status menunggu verifikasi Bendahara."
        onClose={() => {
          setModalOpen(false);
          onClearPrefill();
        }}
      >
        {muzakki.length === 0 ? (
          <p className="text-sm text-[#4D5E57]">
            Belum ada data muzakki terdaftar. Silakan tambahkan muzakki terlebih dahulu di menu <strong>Data Muzakki</strong>.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Tanggal Transaksi</label>
                <input type="date" required value={txDate} onChange={(e) => setTxDate(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Muzakki / Donatur</label>
                <select required value={muzakkiId || muzakki[0]?.id || ''} onChange={(e) => setMuzakkiId(e.target.value)} className={inputClass}>
                  {muzakki.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Kategori ZIS</label>
                <select value={category} onChange={(e) => setCategory(e.target.value as ReceiptCategory)} className={inputClass}>
                  {Object.entries(RECEIPT_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Metode Pembayaran</label>
                <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputClass}>
                  {Object.entries(METHOD_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>
                  {method === 'barang' ? 'Nilai Wajar Barang (Rp)' : 'Nominal Penerimaan (Rp)'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={grossAmount || ''}
                  onChange={(e) => setGrossAmount(Number(e.target.value))}
                  className={inputClass}
                  placeholder="Contoh: 1500000"
                />
              </div>
              <div>
                <label className={labelClass}>
                  {category === 'infak_terikat' ? 'Program Peruntukan (Wajib)' : 'Program (Opsional)'}
                </label>
                <select
                  required={category === 'infak_terikat'}
                  value={programId}
                  onChange={(e) => setProgramId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Umum / Tanpa Program Khusus</option>
                  {availablePrograms.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {method === 'barang' && (
              <div>
                <label className={labelClass}>Rincian Barang (mis. 50 kg beras kualitas medium)</label>
                <input
                  type="text"
                  required
                  value={goodsDescription}
                  onChange={(e) => setGoodsDescription(e.target.value)}
                  className={inputClass}
                  placeholder="Jenis, berat/jumlah, dan acuan harga wajar"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>No. Referensi Transfer / QRIS</label>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  className={inputClass}
                  placeholder="Opsional"
                />
              </div>
              <div>
                <label className={labelClass}>Catatan Tambahan</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={inputClass}
                  placeholder="Opsional"
                />
              </div>
            </div>

            {/* Live Amil Split Preview */}
            <div className="p-3.5 rounded-lg bg-[#F8F7F3] border border-[#E6E2D8] text-xs space-y-1 tabular-nums">
              <div className="flex justify-between text-[#4D5E57]">
                <span>Alokasi Hak Amil ({amilRate}%)</span>
                <span className="font-mono">{formatRupiah(estAmil)}</span>
              </div>
              <div className="flex justify-between font-medium text-[#182420]">
                <span>Bersih Masuk Pos Dana</span>
                <span className="font-mono text-[#0F5132]">{formatRupiah(estNet)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
                Batal
              </button>
              <button type="submit" disabled={busy || grossAmount <= 0} className={btnPrimary}>
                Simpan Penerimaan
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reversal Modal (Jurnal Pembalik) */}
      <Modal
        open={Boolean(reverseTarget)}
        title="Jurnal Pembalik Penerimaan"
        subtitle={reverseTarget ? `Koreksi untuk ${reverseTarget.receiptNo} (${formatRupiah(reverseTarget.grossAmount)})` : ''}
        onClose={() => setReverseTarget(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReverseSubmit} className="space-y-4">
          <p className="text-xs text-[#4D5E57] leading-relaxed">
            Transaksi yang sudah diverifikasi tidak boleh dihapus. Sistem akan membuat entri jurnal pembalik otomatis untuk mengembalikan saldo pos dana terkait.
          </p>
          <div>
            <label className={labelClass}>Alasan Koreksi (Wajib)</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              className={inputClass}
              placeholder="Contoh: Salah input nominal transfer / duplikasi pencatatan."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReverseTarget(null)} className={btnSecondary}>
              Batal
            </button>
            <button type="submit" disabled={busy || reverseReason.trim().length < 5} className={btnDanger}>
              Proses Jurnal Pembalik
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Official Receipt */}
      <ReceiptPrintModal
        receipt={printTarget}
        institution={institution}
        muzakki={muzakki.find((m) => m.id === printTarget?.muzakkiId)}
        onClose={() => setPrintTarget(null)}
      />
    </div>
  );
}
