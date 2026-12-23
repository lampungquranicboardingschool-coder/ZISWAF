import React from 'react';
import { Printer, MessageCircle, Mail, X } from 'lucide-react';
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  formatDateID,
  formatRupiah,
  terbilang,
} from '../lib/format';
import {
  FUND_LABELS,
  METHOD_LABELS,
  RECEIPT_CATEGORY_LABELS,
  RECEIPT_STATUS_LABELS,
  type InstitutionSetting,
  type Muzakki,
  type Receipt,
} from '../types/zis';

export function ReceiptPrintModal({
  receipt,
  institution,
  muzakki,
  onClose,
}: {
  receipt: Receipt | null;
  institution: InstitutionSetting | null;
  muzakki?: Muzakki | null;
  onClose: () => void;
}) {
  if (!receipt) return null;

  const orgName = institution?.name || 'Lembaga ZIS Yayasan & Pesantren';
  const orgSub = institution?.subtitle || 'Unit Pengumpul Zakat & Pengelola Dana Sosial';
  const message = `Assalamu'alaikum Wr. Wb.\n\nTerima kasih kepada *${receipt.muzakkiName}* telah menunaikan ${RECEIPT_CATEGORY_LABELS[receipt.category]} melalui ${orgName}.\n\nNo. Kuitansi: ${receipt.receiptNo}\nTanggal: ${formatDateID(receipt.transactionDate)}\nNominal: ${formatRupiah(receipt.grossAmount)}\nMetode: ${METHOD_LABELS[receipt.method]}\nStatus: ${RECEIPT_STATUS_LABELS[receipt.status]}\n\nSemoga Allah SWT menerima amal ibadah dan melimpahkan keberkahan. Jazakumullahu khairan katsiran.`;

  const waUrl = buildWhatsAppUrl(muzakki?.phone || '', message);
  const mailUrl = buildMailtoUrl(
    muzakki?.email || '',
    `Bukti Penerimaan ZIS — ${receipt.receiptNo} (${orgName})`,
    message.replace(/\*/g, '')
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182420]/50 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white border border-[#E6E2D8] rounded-xl my-6 overflow-hidden print-clean">
        {/* Controls (hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-b border-[#E6E2D8] bg-[#F8F7F3] no-print">
          <p className="text-sm font-medium text-[#182420]">Pratinjau Kuitansi Resmi</p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#0F5132] border border-[#0F5132]/30 rounded-lg hover:bg-[#E6F0EB] whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Kirim WA
            </a>
            <a
              href={mailUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#182420] border border-[#D3CEC0] rounded-lg hover:bg-[#F1EFE9] whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              Email
            </a>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3D26] whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-[#6E7E77] hover:text-[#182420] rounded-lg cursor-pointer"
              aria-label="Tutup pratinjau kuitansi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document */}
        <div className="p-8 space-y-6 text-[#182420]">
          <div className="flex items-start justify-between gap-4 pb-5 border-b-2 border-[#0F5132]">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F5132]">{orgName}</h2>
              <p className="text-xs text-[#4D5E57] mt-0.5">{orgSub}</p>
              {institution?.address && (
                <p className="text-xs text-[#6E7E77] mt-1">{institution.address}</p>
              )}
              {(institution?.phone || institution?.email) && (
                <p className="text-xs text-[#6E7E77]">
                  {[institution?.phone, institution?.email].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-[#6E7E77]">Bukti Setoran ZIS</p>
              <p className="font-mono text-base font-semibold text-[#182420] tabular-nums">{receipt.receiptNo}</p>
              <p className="text-xs text-[#4D5E57] mt-0.5">{formatDateID(receipt.transactionDate)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#6E7E77]">Telah diterima dari</p>
              <p className="font-semibold mt-0.5">{receipt.muzakkiName}</p>
              {muzakki?.nikMasked && (
                <p className="text-xs text-[#6E7E77] font-mono">NIK: {muzakki.nikMasked}</p>
              )}
            </div>
            <div>
              <p className="text-xs text-[#6E7E77]">Status & Metode</p>
              <p className="font-medium mt-0.5">
                {RECEIPT_STATUS_LABELS[receipt.status]} · {METHOD_LABELS[receipt.method]}
              </p>
              {receipt.paymentReference && (
                <p className="text-xs text-[#6E7E77] font-mono">Ref: {receipt.paymentReference}</p>
              )}
            </div>
          </div>

          <div className="bg-[#F8F7F3] border border-[#E6E2D8] rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#4D5E57]">Jenis Dana</span>
              <span className="font-medium">
                {RECEIPT_CATEGORY_LABELS[receipt.category]} ({FUND_LABELS[receipt.fundAccountId]})
              </span>
            </div>
            {receipt.programName && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#4D5E57]">Program Peruntukan</span>
                <span className="font-medium">{receipt.programName}</span>
              </div>
            )}
            {receipt.goodsDescription && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#4D5E57]">Rincian Barang (Nilai Wajar)</span>
                <span className="font-medium">{receipt.goodsDescription}</span>
              </div>
            )}
            <div className="pt-2 border-t border-[#E6E2D8] flex items-center justify-between">
              <span className="text-sm font-medium">Total Penerimaan</span>
              <span className="font-mono text-xl font-semibold text-[#0F5132] tabular-nums">
                {formatRupiah(receipt.grossAmount)}
              </span>
            </div>
            <p className="text-xs italic text-[#4D5E57]">
              Terbilang: {terbilang(receipt.grossAmount)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs text-[#4D5E57] pt-1 border-t border-[#E6E2D8]">
            <div>
              <p>Alokasi Hak Amil ({receipt.amilRateSnapshot}%)</p>
              <p className="font-mono font-medium text-[#182420] tabular-nums mt-0.5">
                {formatRupiah(receipt.amilAmount)}
              </p>
            </div>
            <div className="text-right">
              <p>Masuk {FUND_LABELS[receipt.fundAccountId]}</p>
              <p className="font-mono font-medium text-[#182420] tabular-nums mt-0.5">
                {formatRupiah(receipt.netAmount)}
              </p>
            </div>
          </div>

          {receipt.status === 'reversed' && receipt.reversalReason && (
            <div className="p-3 border border-red-200 bg-red-50 rounded-lg text-xs text-red-800">
              Transaksi ini telah dikoreksi melalui jurnal pembalik: {receipt.reversalReason}
            </div>
          )}

          <div className="pt-6 grid grid-cols-2 gap-8 text-xs text-center">
            <div>
              <p className="text-[#6E7E77]">Muzakki / Donatur</p>
              <div className="h-14" />
              <p className="font-medium border-t border-[#D3CEC0] pt-1.5 inline-block px-6">
                {receipt.muzakkiName}
              </p>
            </div>
            <div>
              <p className="text-[#6E7E77]">Petugas / Bendahara</p>
              <div className="h-14" />
              <p className="font-medium border-t border-[#D3CEC0] pt-1.5 inline-block px-6">
                {receipt.verifiedByName || institution?.treasurerName || 'Bendahara ZIS'}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-[#6E7E77] text-center pt-2 border-t border-[#E6E2D8]">
            Dicatat sesuai PSAK 409 · Semoga Allah memberi pahala atas apa yang telah ditunaikan dan memberkahi harta yang tersisa.
          </p>
        </div>
      </div>
    </div>
  );
}
