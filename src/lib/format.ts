import * as XLSX from 'xlsx';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatNumber(val: number, maxDecimals = 2): string {
  const safe = Number.isFinite(val) ? val : 0;
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: maxDecimals,
  }).format(safe);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateID(dateStr?: string | Date | null): string {
  if (!dateStr) return '-';
  const d = typeof dateStr === 'string' ? new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr) : dateStr;
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeID(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ts.toDate());
}

/**
 * Mask sensitive Indonesian NIK per UU PDP so raw NIK is never displayed or stored unmasked.
 */
export function maskNik(rawNik: string): string {
  const digits = rawNik.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 8) return `${digits.slice(0, 2)}****`;
  return `${digits.slice(0, 4)}${'*'.repeat(Math.max(4, digits.length - 8))}${digits.slice(-4)}`;
}

/**
 * Mask phone number for restricted previews.
 */
export function maskPhone(phone?: string): string {
  if (!phone) return '-';
  const clean = phone.replace(/\s+/g, '');
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 4)}****${clean.slice(-3)}`;
}

export function normalizeWaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeWaPhone(phone);
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  const safeEmail = email.trim().replace(/[^\w.@+-]/g, '');
  return `mailto:${safeEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function generateDocNo(prefix: string): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function sanitizeDocId(prefix: string): string {
  const rand = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${rand}`;
}

/**
 * Convert numeric Rupiah into Indonesian words (Terbilang) for official ZIS receipts.
 */
export function terbilang(n: number): string {
  const angka = Math.floor(Math.abs(n));
  if (angka === 0) return 'Nol Rupiah';
  const satuan = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];

  const convert = (x: number): string => {
    if (x < 12) return satuan[x];
    if (x < 20) return `${convert(x - 10)} Belas`;
    if (x < 100) return `${convert(Math.floor(x / 10))} Puluh ${convert(x % 10)}`.trim();
    if (x < 200) return `Seratus ${convert(x - 100)}`.trim();
    if (x < 1000) return `${convert(Math.floor(x / 100))} Ratus ${convert(x % 100)}`.trim();
    if (x < 2000) return `Seribu ${convert(x - 1000)}`.trim();
    if (x < 1_000_000) return `${convert(Math.floor(x / 1000))} Ribu ${convert(x % 1000)}`.trim();
    if (x < 1_000_000_000) return `${convert(Math.floor(x / 1_000_000))} Juta ${convert(x % 1_000_000)}`.trim();
    if (x < 1_000_000_000_000) return `${convert(Math.floor(x / 1_000_000_000))} Miliar ${convert(x % 1_000_000_000)}`.trim();
    return `${convert(Math.floor(x / 1_000_000_000_000))} Triliun ${convert(x % 1_000_000_000_000)}`.trim();
  };

  return `${convert(angka).replace(/\s+/g, ' ').trim()} Rupiah`;
}

export function exportRowsToExcel(
  rows: Record<string, string | number>[],
  sheetName: string,
  fileName: string
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}
