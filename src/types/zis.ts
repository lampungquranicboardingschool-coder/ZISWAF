import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'amil' | 'bendahara' | 'pimpinan' | 'muzakki';

export type FundAccountId = 'zakat' | 'infak_tidak_terikat' | 'infak_terikat' | 'amil';

export type ProgramCategory = 'pendidikan' | 'kesehatan' | 'ekonomi' | 'kemanusiaan' | 'dakwah';

export type AsnafType =
  | 'fakir'
  | 'miskin'
  | 'amil'
  | 'muallaf'
  | 'riqab'
  | 'gharim'
  | 'fisabilillah'
  | 'ibnu_sabil';

export type EligibilityStatus = 'calon' | 'layak' | 'tidak_layak' | 'ditangguhkan';

export type ReceiptCategory =
  | 'zakat_fitrah'
  | 'zakat_penghasilan'
  | 'zakat_maal'
  | 'zakat_emas_perak'
  | 'zakat_perdagangan'
  | 'zakat_pertanian'
  | 'infak_bebas'
  | 'infak_terikat'
  | 'sedekah';

export type PaymentMethod = 'tunai' | 'transfer' | 'qris' | 'barang';

export type ReceiptStatus = 'pending' | 'verified' | 'reversed';

export type DisbursementStatus =
  | 'diajukan'
  | 'diverifikasi'
  | 'disetujui'
  | 'dicairkan'
  | 'ditolak'
  | 'dibalik';

export type HousingCondition = 'kurang_layak' | 'sederhana' | 'cukup';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface InstitutionSetting {
  name: string;
  subtitle?: string;
  address?: string;
  phone?: string;
  email?: string;
  npwp?: string;
  registrationNo?: string;
  bankSummary?: string;
  qrisLabel?: string;
  leaderName?: string;
  treasurerName?: string;
  updatedByUid: string;
  updatedAt: Timestamp | null;
}

export interface ZisParameter {
  id: string;
  paramKey: string;
  label: string;
  numericValue: number;
  unit: string;
  description?: string;
  updatedByUid: string;
  updatedByName?: string;
  updatedAt: Timestamp | null;
}

export interface ZisParameterHistory {
  id: string;
  paramKey: string;
  label: string;
  oldValue: number;
  newValue: number;
  unit: string;
  reason: string;
  changedByUid: string;
  changedByName?: string;
  createdAt: Timestamp | null;
}

export interface FundAccount {
  id: FundAccountId;
  code: string;
  name: string;
  fundType: FundAccountId;
  balance: number;
  totalIn: number;
  totalOut: number;
  description?: string;
  updatedAt: Timestamp | null;
}

export interface Program {
  id: string;
  code: string;
  name: string;
  category: ProgramCategory;
  fundAccountId: FundAccountId;
  isRestricted: boolean;
  targetAmount: number;
  disbursedAmount: number;
  description?: string;
  isActive: boolean;
  createdByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Muzakki {
  id: string;
  code: string;
  fullName: string;
  muzakkiType: 'individu' | 'lembaga';
  nikMasked?: string;
  phone?: string;
  email?: string;
  address?: string;
  ownerUid: string;
  consentAccepted: boolean;
  totalDonated: number;
  createdByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Mustahik {
  id: string;
  code: string;
  fullName: string;
  nikMasked?: string;
  phone?: string;
  address?: string;
  asnaf: AsnafType;
  eligibilityStatus: EligibilityStatus;
  latestSurveyScore: number;
  totalReceived: number;
  assistanceCount: number;
  notes?: string;
  createdByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MustahikSurvey {
  id: string;
  mustahikId: string;
  mustahikName?: string;
  surveyDate: string;
  surveyorUid: string;
  surveyorName?: string;
  dependents: number;
  monthlyIncome: number;
  housingCondition: HousingCondition;
  score: number;
  recommendation: 'layak' | 'tidak_layak' | 'ditangguhkan';
  notes?: string;
  createdAt: Timestamp | null;
}

export interface Receipt {
  id: string;
  receiptNo: string;
  transactionDate: string;
  muzakkiId: string;
  muzakkiName: string;
  ownerUid: string;
  fundAccountId: FundAccountId;
  programId?: string;
  programName?: string;
  category: ReceiptCategory;
  method: PaymentMethod;
  grossAmount: number;
  amilRateSnapshot: number;
  amilAmount: number;
  netAmount: number;
  goodsDescription?: string;
  paymentReference?: string;
  notes?: string;
  status: ReceiptStatus;
  reversalOfId?: string;
  reversalReason?: string;
  createdByUid: string;
  verifiedByUid?: string;
  verifiedByName?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Disbursement {
  id: string;
  requestNo: string;
  requestDate: string;
  fundAccountId: FundAccountId;
  programId: string;
  programName: string;
  mustahikId: string;
  mustahikName: string;
  asnaf: AsnafType;
  amount: number;
  purpose: string;
  status: DisbursementStatus;
  handoverNote?: string;
  handoverDate?: string;
  rejectionReason?: string;
  reversalReason?: string;
  requestedByUid: string;
  requestedByName: string;
  verifiedByUid?: string;
  verifiedByName?: string;
  approvedByUid?: string;
  approvedByName?: string;
  disbursedByUid?: string;
  disbursedByName?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LedgerEntry {
  id: string;
  entryNo: string;
  entryDate: string;
  fundAccountId: FundAccountId;
  refType:
    | 'receipt'
    | 'amil_allocation'
    | 'disbursement'
    | 'reversal_receipt'
    | 'reversal_disbursement'
    | 'opening_balance';
  refId: string;
  refNo: string;
  direction: 'in' | 'out';
  amount: number;
  balanceAfter: number;
  note: string;
  createdByUid: string;
  createdByName?: string;
  createdAt: Timestamp | null;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: Timestamp | null;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  amil: 'Amil / Petugas',
  bendahara: 'Bendahara',
  pimpinan: 'Pimpinan',
  muzakki: 'Muzakki / Donatur',
};

export const FUND_LABELS: Record<FundAccountId, string> = {
  zakat: 'Dana Zakat',
  infak_tidak_terikat: 'Dana Infak Tidak Terikat',
  infak_terikat: 'Dana Infak Terikat',
  amil: 'Dana Amil',
};

export const ASNAF_LIST: { value: AsnafType; label: string; desc: string }[] = [
  { value: 'fakir', label: 'Fakir', desc: 'Tidak memiliki harta & penghasilan mencukupi kebutuhan dasar.' },
  { value: 'miskin', label: 'Miskin', desc: 'Memiliki penghasilan namun belum mencukupi kebutuhan pokok.' },
  { value: 'amil', label: 'Amil', desc: 'Pengelola zakat yang bertugas menghimpun dan menyalurkan.' },
  { value: 'muallaf', label: 'Muallaf', desc: 'Orang yang baru memeluk Islam dan membutuhkan penguatan.' },
  { value: 'riqab', label: 'Riqab', desc: 'Hamba sahaya atau korban perbudakan/perdagangan manusia.' },
  { value: 'gharim', label: 'Gharim', desc: 'Orang yang terlilit utang untuk kebutuhan mendesak/kebaikan.' },
  { value: 'fisabilillah', label: 'Fisabilillah', desc: 'Pejuang dakwah, pendidikan Islam, dan kepentingan umat.' },
  { value: 'ibnu_sabil', label: 'Ibnu Sabil', desc: 'Musafir/pelajar yang kehabisan bekal dalam perjalanan baik.' },
];

export const ASNAF_LABELS: Record<AsnafType, string> = ASNAF_LIST.reduce(
  (acc, item) => ({ ...acc, [item.value]: item.label }),
  {} as Record<AsnafType, string>
);

export const PROGRAM_CATEGORY_LABELS: Record<ProgramCategory, string> = {
  pendidikan: 'Pendidikan',
  kesehatan: 'Kesehatan',
  ekonomi: 'Ekonomi',
  kemanusiaan: 'Kemanusiaan',
  dakwah: 'Dakwah',
};

export const RECEIPT_CATEGORY_LABELS: Record<ReceiptCategory, string> = {
  zakat_fitrah: 'Zakat Fitrah',
  zakat_penghasilan: 'Zakat Penghasilan',
  zakat_maal: 'Zakat Maal',
  zakat_emas_perak: 'Zakat Emas & Perak',
  zakat_perdagangan: 'Zakat Perdagangan',
  zakat_pertanian: 'Zakat Pertanian',
  infak_bebas: 'Infak Tidak Terikat',
  infak_terikat: 'Infak Terikat',
  sedekah: 'Sedekah',
};

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  tunai: 'Tunai',
  transfer: 'Transfer Bank',
  qris: 'QRIS',
  barang: 'Barang / Beras',
};

export const ELIGIBILITY_LABELS: Record<EligibilityStatus, string> = {
  calon: 'Calon Mustahik',
  layak: 'Layak Dibantu',
  tidak_layak: 'Tidak Layak',
  ditangguhkan: 'Ditangguhkan',
};

export const RECEIPT_STATUS_LABELS: Record<ReceiptStatus, string> = {
  pending: 'Menunggu Verifikasi',
  verified: 'Terverifikasi',
  reversed: 'Dikoreksi (Pembalik)',
};

export const DISBURSEMENT_STATUS_LABELS: Record<DisbursementStatus, string> = {
  diajukan: 'Diajukan',
  diverifikasi: 'Diverifikasi Bendahara',
  disetujui: 'Disetujui Pimpinan',
  dicairkan: 'Dicairkan',
  ditolak: 'Ditolak',
  dibalik: 'Dikoreksi (Pembalik)',
};

export const DEFAULT_PARAM_KEYS = [
  'nisab_emas_gram',
  'harga_emas_per_gram',
  'nisab_perak_gram',
  'harga_perak_per_gram',
  'harga_beras_per_kg',
  'fitrah_beras_kg',
  'nisab_pertanian_kg',
  'kadar_zakat_maal',
  'kadar_zakat_penghasilan',
  'kadar_zakat_pertanian_tadah',
  'kadar_zakat_pertanian_irigasi',
  'porsi_amil_zakat',
  'porsi_amil_infak',
] as const;

export function isZakatCategory(cat: ReceiptCategory): boolean {
  return cat.startsWith('zakat_');
}

export function fundAccountForCategory(cat: ReceiptCategory): FundAccountId {
  if (isZakatCategory(cat)) return 'zakat';
  if (cat === 'infak_terikat') return 'infak_terikat';
  return 'infak_tidak_terikat';
}

export type AppPage =
  | 'dashboard'
  | 'calculator'
  | 'receipts'
  | 'disbursements'
  | 'muzakki'
  | 'mustahik'
  | 'reports'
  | 'settings'
  | 'portal';
