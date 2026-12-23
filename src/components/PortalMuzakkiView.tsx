import React, { useState } from 'react';
import { Printer, Plus, Calculator } from 'lucide-react';
import { formatDateID, formatRupiah, todayISO } from '../lib/format';
import {
  METHOD_LABELS,
  RECEIPT_CATEGORY_LABELS,
  type AppPage,
  type InstitutionSetting,
  type Muzakki,
  type PaymentMethod,
  type Program,
  type Receipt,
  type ReceiptCategory,
  type UserProfile,
} from '../types/zis';
import {
  btnPrimary,
  btnSecondary,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  ReceiptStatusText,
} from './CommonUI';
import { ReceiptPrintModal } from './ReceiptPrintModal';
import type { PrefillReceipt } from './ReceiptsView';

interface Props {
  user: UserProfile;
  muzakkiProfile: Muzakki | null;
  receipts: Receipt[];
  programs: Program[];
  institution: InstitutionSetting | null;
  prefill: PrefillReceipt | null;
  onClearPrefill: () => void;
  onEnsureMuzakki: (phone: string, address: string) => Promise<Muzakki>;
  onSubmitPayment: (input: {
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
  onNavigate: (page: AppPage) => void;
  busy: boolean;
}

export function PortalMuzakkiView({
  user,
  muzakkiProfile,
  receipts,
  programs,
  institution,
  prefill,
  onClearPrefill,
  onEnsureMuzakki,
  onSubmitPayment,
  onNavigate,
  busy,
}: Props) {
  const [modalOpen, setModalOpen] = useState(Boolean(prefill));
  const [printTarget, setPrintTarget] = useState<Receipt | null>(null);

  const [category, setCategory] = useState<ReceiptCategory>(prefill?.category || 'zakat_penghasilan');
  const [method, setMethod] = useState<PaymentMethod>('transfer');
  const [amount, setAmount] = useState(prefill?.amount || 0);
  const [programId, setProgramId] = useState('');
  const [phone, setPhone] = useState(muzakkiProfile?.phone || user.phone || '');
  const [address, setAddress] = useState(muzakkiProfile?.address || '');
  const [refNo, setRefNo] = useState('');
  const [notes, setNotes] = useState(prefill?.notes || '');

  React.useEffect(() => {
    if (prefill) {
      setCategory(prefill.category);
      setAmount(prefill.amount);
      setNotes(prefill.notes);
      setModalOpen(true);
    }
  }, [prefill]);

  const totalVerified = receipts
    .filter((r) => r.status === 'verified')
    .reduce((s, r) => s + r.grossAmount, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mProfile = muzakkiProfile || (await onEnsureMuzakki(phone, address));
    const prg = programs.find((p) => p.id === programId);
    await onSubmitPayment({
      transactionDate: todayISO(),
      muzakkiId: mProfile.id,
      muzakkiName: mProfile.fullName,
      ownerUid: user.uid,
      category,
      programId: prg?.id || '',
      programName: prg?.name || '',
      method,
      grossAmount: Number(amount),
      paymentReference: refNo,
      notes,
    });
    setModalOpen(false);
    onClearPrefill();
  };

  const [copiedBank, setCopiedBank] = useState(false);

  const handleCopyBank = async () => {
    if (!institution?.bankSummary) return;
    try {
      await navigator.clipboard.writeText(institution.bankSummary);
      setCopiedBank(true);
      window.setTimeout(() => setCopiedBank(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative rounded-2xl overflow-hidden bg-[#0B3D26] min-h-[190px] flex items-end">
        <img
          src="/src/assets/images/dashboard_hero_banner_1798021381085.jpg"
          alt="Halaman masjid dan pesantren"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B3D26]/95 via-[#0F5132]/78 to-[#0B3D26]/30" />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col md:flex-row md:items-end md:justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs text-[#E5C582] font-medium">Assalamu&apos;alaikum, {user.displayName}</p>
            <h2 className="text-2xl font-semibold text-white">Portal Muzakki & Donatur</h2>
            <p className="text-sm text-white/85">
              Total ZIS terverifikasi:{' '}
              <strong className="font-mono text-white tabular-nums">{formatRupiah(totalVerified)}</strong>
            </p>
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
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#E5C582] text-[#0B3D26] rounded-lg hover:bg-[#D4B064] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tunaikan / Konfirmasi ZIS
            </button>
          </div>
        </div>
      </div>

      {institution?.bankSummary && (
        <div className="bg-white border border-[#E6E2D8] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0F5132]">Rekening Resmi & QRIS ({institution.name})</p>
            <p className="text-sm text-[#182420] leading-relaxed">{institution.bankSummary}</p>
            {institution.qrisLabel && <p className="text-xs text-[#6E7E77]">{institution.qrisLabel}</p>}
          </div>
          <button
            onClick={handleCopyBank}
            className="px-3.5 py-2 text-xs font-medium bg-[#EFF4F1] text-[#0F5132] rounded-lg hover:bg-[#0F5132] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedBank ? 'Rekening Disalin' : 'Salin Rekening'}
          </button>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-base font-semibold text-[#182420]">Riwayat Donasi & Bukti Bayar</h3>
        {receipts.length === 0 ? (
          <EmptyState
            title="Belum ada riwayat donasi"
            description="Gunakan kalkulator zakat atau konfirmasi pembayaran Anda untuk mendapatkan kuitansi otomatis."
            actionLabel="Konfirmasi Pembayaran"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-xs text-[#6E7E77]">
                    <th className="py-3 px-6 font-medium">No. Kuitansi</th>
                    <th className="py-3 px-4 font-medium">Jenis & Metode</th>
                    <th className="py-3 px-4 font-medium text-right">Nominal</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-6 font-medium text-right">Bukti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  {receipts.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-6 whitespace-nowrap">
                        <p className="font-mono text-xs font-medium text-[#182420] tabular-nums">{r.receiptNo}</p>
                        <p className="text-xs text-[#6E7E77]">{formatDateID(r.transactionDate)}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#182420]">{RECEIPT_CATEGORY_LABELS[r.category]}</p>
                        <p className="text-xs text-[#6E7E77]">{METHOD_LABELS[r.method]}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-[#182420] tabular-nums whitespace-nowrap">
                        {formatRupiah(r.grossAmount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <ReceiptStatusText status={r.status} />
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          onClick={() => setPrintTarget(r)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#0F5132] bg-[#E6F0EB] rounded-md hover:bg-[#0F5132] hover:text-white transition-colors cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Unduh Bukti
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title="Konfirmasi Pembayaran ZIS"
        subtitle="Bukti akan diverifikasi oleh Bendahara lembaga sebelum masuk buku besar resmi."
        onClose={() => {
          setModalOpen(false);
          onClearPrefill();
        }}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Jenis ZIS</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as ReceiptCategory)} className={inputClass}>
                {Object.entries(RECEIPT_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Metode Pembayaran</label>
              <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputClass}>
                <option value="transfer">Transfer Bank</option>
                <option value="qris">QRIS</option>
                <option value="tunai">Tunai</option>
                <option value="barang">Barang / Beras</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Nominal (Rp)</label>
            <input type="number" required min={1} value={amount || ''} onChange={(e) => setAmount(Number(e.target.value))} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Program Tujuan (Opsional)</label>
            <select value={programId} onChange={(e) => setProgramId(e.target.value)} className={inputClass}>
              <option value="">Umum</option>
              {programs.filter((p) => p.isActive).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          {!muzakkiProfile && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>No. WhatsApp</label>
                <input required type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="08xxxxxxxxxx" />
              </div>
              <div>
                <label className={labelClass}>Kota / Alamat</label>
                <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
              </div>
            </div>
          )}
          <div>
            <label className={labelClass}>No. Referensi Transfer / QRIS</label>
            <input type="text" value={refNo} onChange={(e) => setRefNo(e.target.value)} className={inputClass} placeholder="Opsional" />
          </div>
          <div>
            <label className={labelClass}>Catatan / Niat</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={busy || amount <= 0} className={btnPrimary}>Kirim Konfirmasi</button>
          </div>
        </form>
      </Modal>

      <ReceiptPrintModal
        receipt={printTarget}
        institution={institution}
        muzakki={muzakkiProfile}
        onClose={() => setPrintTarget(null)}
      />
    </div>
  );
}
