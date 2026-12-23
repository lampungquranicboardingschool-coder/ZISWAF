import React from 'react';
import { X, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  DISBURSEMENT_STATUS_LABELS,
  ELIGIBILITY_LABELS,
  RECEIPT_STATUS_LABELS,
  type DisbursementStatus,
  type EligibilityStatus,
  type ReceiptStatus,
} from '../types/zis';

export interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

export function ToastBanner({
  toast,
  onClose,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
}) {
  if (!toast) return null;
  const isSuccess = toast.type === 'success';
  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-lg border text-sm max-w-md transition-all no-print ${
        isSuccess
          ? 'bg-white border-[#0F5132]/30 text-[#182420] shadow-sm'
          : 'bg-white border-red-300 text-red-900 shadow-sm'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-4 h-4 text-[#0F5132] shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
      )}
      <span className="leading-snug">{toast.text}</span>
      <button
        onClick={onClose}
        className="ml-1 text-[#6E7E77] hover:text-[#182420] shrink-0 cursor-pointer"
        aria-label="Tutup notifikasi"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#182420]/40 p-4 overflow-y-auto no-print">
      <div className={`w-full ${maxWidth} bg-white border border-[#E6E2D8] rounded-xl my-8 overflow-hidden`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E6E2D8]">
          <div>
            <h3 className="text-lg font-semibold text-[#182420]">{title}</h3>
            {subtitle && <p className="text-xs text-[#6E7E77] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#6E7E77] hover:text-[#182420] rounded-lg hover:bg-[#F1EFE9] transition-colors cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-14 px-6 text-center border border-dashed border-[#D3CEC0] rounded-xl bg-white/60">
      <h4 className="text-base font-semibold text-[#182420]">{title}</h4>
      <p className="text-sm text-[#6E7E77] max-w-md mx-auto mt-1.5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-5 px-4 py-2 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3D26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ReceiptStatusText({ status }: { status: ReceiptStatus }) {
  const color =
    status === 'verified'
      ? 'text-[#0F5132]'
      : status === 'reversed'
      ? 'text-red-700'
      : 'text-[#8B621B]';
  return <span className={`text-xs font-medium ${color}`}>{RECEIPT_STATUS_LABELS[status]}</span>;
}

export function DisbursementStatusText({ status }: { status: DisbursementStatus }) {
  const color =
    status === 'dicairkan'
      ? 'text-[#0F5132]'
      : status === 'disetujui'
      ? 'text-[#146C43]'
      : status === 'diverifikasi'
      ? 'text-[#1D4E89]'
      : status === 'ditolak' || status === 'dibalik'
      ? 'text-red-700'
      : 'text-[#8B621B]';
  return <span className={`text-xs font-medium ${color}`}>{DISBURSEMENT_STATUS_LABELS[status]}</span>;
}

export function EligibilityStatusText({ status }: { status: EligibilityStatus }) {
  const color =
    status === 'layak'
      ? 'text-[#0F5132]'
      : status === 'tidak_layak'
      ? 'text-red-700'
      : status === 'ditangguhkan'
      ? 'text-[#8B621B]'
      : 'text-[#4D5E57]';
  return <span className={`text-xs font-medium ${color}`}>{ELIGIBILITY_LABELS[status]}</span>;
}

export const inputClass =
  'w-full px-3 py-2 text-sm bg-white border border-[#D3CEC0] rounded-lg text-[#182420] placeholder:text-[#6E7E77] focus:outline-none focus:border-[#0F5132] focus:ring-2 focus:ring-[#0F5132]/15 transition-colors';

export const labelClass = 'block text-xs font-medium text-[#4D5E57] mb-1.5';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3D26] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-white text-[#182420] border border-[#D3CEC0] rounded-lg hover:bg-[#F1EFE9] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-white text-red-700 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer';
