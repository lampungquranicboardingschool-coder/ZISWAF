import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { generateDocNo, maskNik, sanitizeDocId, todayISO } from './format';
import { DEFAULT_PARAMETERS, toParamMap } from './zakatCalculator';
import {
  fundAccountForCategory,
  isZakatCategory,
  type AsnafType,
  type AuditLog,
  type Disbursement,
  type EligibilityStatus,
  type FundAccount,
  type FundAccountId,
  type HousingCondition,
  type InstitutionSetting,
  type LedgerEntry,
  type Mustahik,
  type MustahikSurvey,
  type Muzakki,
  type PaymentMethod,
  type Program,
  type ProgramCategory,
  type Receipt,
  type ReceiptCategory,
  type UserProfile,
  type UserRole,
  type ZisParameter,
  type ZisParameterHistory,
} from '../types/zis';

// ---------------------------------------------------------------------------
// Audit log helper
// ---------------------------------------------------------------------------
export async function logAudit(
  actor: UserProfile,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
): Promise<void> {
  const id = sanitizeDocId('aud');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      actorUid: actor.uid,
      actorName: actor.displayName.slice(0, 120),
      actorRole: actor.role,
      action: action.slice(0, 80),
      entityType: entityType.slice(0, 64),
      entityId: entityId.slice(0, 128),
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

// ---------------------------------------------------------------------------
// User profile & RBAC sync
// ---------------------------------------------------------------------------
export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) };
    }
    const isAdminEmail = email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const role: UserRole = isAdminEmail ? 'admin' : 'muzakki';
    const payload = {
      uid,
      displayName: (displayName || email.split('@')[0] || 'Pengguna').slice(0, 120),
      email: email.slice(0, 160),
      phone: '',
      role,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return { id: created.id, ...(created.data() as Omit<UserProfile, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  displayName: string,
  phone: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.trim().slice(0, 120),
      phone: phone.trim().slice(0, 32),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleAndStatus(
  actor: UserProfile,
  targetUid: string,
  role: UserRole,
  isActive: boolean
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      isActive,
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      'ubah_peran_pengguna',
      'users',
      targetUid,
      `Memperbarui peran pengguna menjadi ${role} (${isActive ? 'aktif' : 'nonaktif'}).`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Foundation Reads
// ---------------------------------------------------------------------------
function mapDocs<T>(docs: DocumentData[]): T[] {
  return docs.map((d) => ({ id: d.id, ...d.data() }) as T);
}

export async function fetchInstitutionSettings(): Promise<InstitutionSetting | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'institution'));
    if (!snap.exists()) return null;
    return snap.data() as InstitutionSetting;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/institution');
  }
}

export async function saveInstitutionSettings(
  actor: UserProfile,
  data: Omit<InstitutionSetting, 'updatedByUid' | 'updatedAt'>
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'institution'), {
      name: data.name.trim().slice(0, 140),
      subtitle: (data.subtitle || '').trim().slice(0, 160),
      address: (data.address || '').trim().slice(0, 300),
      phone: (data.phone || '').trim().slice(0, 40),
      email: (data.email || '').trim().slice(0, 120),
      npwp: (data.npwp || '').trim().slice(0, 40),
      registrationNo: (data.registrationNo || '').trim().slice(0, 80),
      bankSummary: (data.bankSummary || '').trim().slice(0, 400),
      qrisLabel: (data.qrisLabel || '').trim().slice(0, 120),
      leaderName: (data.leaderName || '').trim().slice(0, 120),
      treasurerName: (data.treasurerName || '').trim().slice(0, 120),
      updatedByUid: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await logAudit(actor, 'perbarui_profil_lembaga', 'settings', 'institution', `Memperbarui profil lembaga: ${data.name}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/institution');
  }
}

export async function fetchZisParameters(): Promise<ZisParameter[]> {
  try {
    const q = query(collection(db, 'zisParameters'), limit(50));
    const snap = await getDocs(q);
    return mapDocs<ZisParameter>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'zisParameters');
  }
}

export async function fetchParameterHistory(): Promise<ZisParameterHistory[]> {
  try {
    const q = query(collection(db, 'zisParameterHistory'), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return mapDocs<ZisParameterHistory>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'zisParameterHistory');
  }
}

export async function updateZisParameter(
  actor: UserProfile,
  param: ZisParameter,
  newValue: number,
  reason: string
): Promise<void> {
  if (!Number.isFinite(newValue) || newValue < 0) {
    throw new Error('Nilai parameter harus berupa angka non-negatif.');
  }
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) {
    throw new Error('Alasan perubahan parameter wajib diisi (minimal 3 karakter).');
  }
  const batch = writeBatch(db);
  const paramRef = doc(db, 'zisParameters', param.paramKey);
  const histId = sanitizeDocId('ph');
  batch.set(paramRef, {
    paramKey: param.paramKey,
    label: param.label,
    numericValue: Number(newValue),
    unit: param.unit,
    description: param.description || '',
    updatedByUid: actor.uid,
    updatedByName: actor.displayName.slice(0, 120),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'zisParameterHistory', histId), {
    paramKey: param.paramKey,
    label: param.label,
    oldValue: Number(param.numericValue),
    newValue: Number(newValue),
    unit: param.unit,
    reason: cleanReason.slice(0, 280),
    changedByUid: actor.uid,
    changedByName: actor.displayName.slice(0, 120),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    await logAudit(
      actor,
      'ubah_parameter_zis',
      'zisParameters',
      param.paramKey,
      `Mengubah ${param.label} dari ${param.numericValue} menjadi ${newValue} ${param.unit}. Alasan: ${cleanReason}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `zisParameters/${param.paramKey}`);
  }
}

export async function fetchFundAccounts(): Promise<FundAccount[]> {
  try {
    const q = query(collection(db, 'fundAccounts'), limit(10));
    const snap = await getDocs(q);
    return mapDocs<FundAccount>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'fundAccounts');
  }
}

export async function fetchPrograms(onlyActive = false): Promise<Program[]> {
  try {
    const constraints: QueryConstraint[] = onlyActive ? [where('isActive', '==', true), limit(50)] : [limit(50)];
    const q = query(collection(db, 'programs'), ...constraints);
    const snap = await getDocs(q);
    return mapDocs<Program>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'programs');
  }
}

export async function saveProgram(
  actor: UserProfile,
  input: {
    id?: string;
    name: string;
    category: ProgramCategory;
    fundAccountId: FundAccountId;
    isRestricted: boolean;
    targetAmount: number;
    description: string;
    isActive: boolean;
  }
): Promise<string> {
  const isNew = !input.id;
  const id = input.id || sanitizeDocId('prg');
  try {
    if (isNew) {
      await setDoc(doc(db, 'programs', id), {
        code: generateDocNo('PRG'),
        name: input.name.trim().slice(0, 140),
        category: input.category,
        fundAccountId: input.fundAccountId,
        isRestricted: input.isRestricted,
        targetAmount: Math.max(0, Number(input.targetAmount) || 0),
        disbursedAmount: 0,
        description: input.description.trim().slice(0, 300),
        isActive: input.isActive,
        createdByUid: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAudit(actor, 'tambah_program', 'programs', id, `Menambahkan program penyaluran: ${input.name}`);
    } else {
      await updateDoc(doc(db, 'programs', id), {
        name: input.name.trim().slice(0, 140),
        category: input.category,
        fundAccountId: input.fundAccountId,
        isRestricted: input.isRestricted,
        targetAmount: Math.max(0, Number(input.targetAmount) || 0),
        description: input.description.trim().slice(0, 300),
        isActive: input.isActive,
        updatedAt: serverTimestamp(),
      });
      await logAudit(actor, 'ubah_program', 'programs', id, `Memperbarui program penyaluran: ${input.name}`);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `programs/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Muzakki
// ---------------------------------------------------------------------------
export async function fetchMuzakki(ownerUid?: string): Promise<Muzakki[]> {
  try {
    const constraints: QueryConstraint[] = ownerUid
      ? [where('ownerUid', '==', ownerUid), limit(20)]
      : [orderBy('createdAt', 'desc'), limit(150)];
    const q = query(collection(db, 'muzakki'), ...constraints);
    const snap = await getDocs(q);
    return mapDocs<Muzakki>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'muzakki');
  }
}

export async function createOrUpdateMuzakki(
  actor: UserProfile,
  input: {
    id?: string;
    fullName: string;
    muzakkiType: 'individu' | 'lembaga';
    rawNik?: string;
    phone?: string;
    email?: string;
    address?: string;
    consentAccepted: boolean;
    ownerUid?: string;
  }
): Promise<string> {
  const isNew = !input.id;
  const id = input.id || sanitizeDocId('mzk');
  try {
    if (isNew) {
      await setDoc(doc(db, 'muzakki', id), {
        code: generateDocNo('MZK'),
        fullName: input.fullName.trim().slice(0, 140),
        muzakkiType: input.muzakkiType,
        nikMasked: input.rawNik ? maskNik(input.rawNik) : '',
        phone: (input.phone || '').trim().slice(0, 32),
        email: (input.email || '').trim().slice(0, 160),
        address: (input.address || '').trim().slice(0, 280),
        ownerUid: input.ownerUid || actor.uid,
        consentAccepted: Boolean(input.consentAccepted),
        totalDonated: 0,
        createdByUid: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAudit(actor, 'tambah_muzakki', 'muzakki', id, `Mendaftarkan muzakki: ${input.fullName}`);
    } else {
      const updates: Record<string, unknown> = {
        fullName: input.fullName.trim().slice(0, 140),
        phone: (input.phone || '').trim().slice(0, 32),
        email: (input.email || '').trim().slice(0, 160),
        address: (input.address || '').trim().slice(0, 280),
        consentAccepted: Boolean(input.consentAccepted),
        updatedAt: serverTimestamp(),
      };
      if (actor.role === 'admin' || actor.role === 'amil') {
        updates.muzakkiType = input.muzakkiType;
        if (input.rawNik) {
          updates.nikMasked = maskNik(input.rawNik);
        }
      }
      await updateDoc(doc(db, 'muzakki', id), updates);
      await logAudit(actor, 'ubah_muzakki', 'muzakki', id, `Memperbarui data muzakki: ${input.fullName}`);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `muzakki/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Mustahik & Survei Kelayakan
// ---------------------------------------------------------------------------
export async function fetchMustahik(): Promise<Mustahik[]> {
  try {
    const q = query(collection(db, 'mustahik'), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return mapDocs<Mustahik>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mustahik');
  }
}

export async function fetchMustahikSurveys(): Promise<MustahikSurvey[]> {
  try {
    const q = query(collection(db, 'mustahikSurveys'), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return mapDocs<MustahikSurvey>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mustahikSurveys');
  }
}

export async function saveMustahik(
  actor: UserProfile,
  input: {
    id?: string;
    fullName: string;
    rawNik?: string;
    phone?: string;
    address?: string;
    asnaf: AsnafType;
    eligibilityStatus: EligibilityStatus;
    notes?: string;
  }
): Promise<string> {
  const isNew = !input.id;
  const id = input.id || sanitizeDocId('mst');
  try {
    if (isNew) {
      await setDoc(doc(db, 'mustahik', id), {
        code: generateDocNo('MST'),
        fullName: input.fullName.trim().slice(0, 140),
        nikMasked: input.rawNik ? maskNik(input.rawNik) : '',
        phone: (input.phone || '').trim().slice(0, 32),
        address: (input.address || '').trim().slice(0, 280),
        asnaf: input.asnaf,
        eligibilityStatus: input.eligibilityStatus,
        latestSurveyScore: 0,
        totalReceived: 0,
        assistanceCount: 0,
        notes: (input.notes || '').trim().slice(0, 300),
        createdByUid: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAudit(actor, 'tambah_mustahik', 'mustahik', id, `Mendaftarkan mustahik (${input.asnaf}): ${input.fullName}`);
    } else {
      const payload: Record<string, unknown> = {
        fullName: input.fullName.trim().slice(0, 140),
        phone: (input.phone || '').trim().slice(0, 32),
        address: (input.address || '').trim().slice(0, 280),
        asnaf: input.asnaf,
        eligibilityStatus: input.eligibilityStatus,
        notes: (input.notes || '').trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      };
      if (input.rawNik) payload.nikMasked = maskNik(input.rawNik);
      await updateDoc(doc(db, 'mustahik', id), payload);
      await logAudit(actor, 'ubah_mustahik', 'mustahik', id, `Memperbarui data mustahik: ${input.fullName}`);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `mustahik/${id}`);
  }
}

export async function recordMustahikSurvey(
  actor: UserProfile,
  input: {
    mustahikId: string;
    mustahikName: string;
    surveyDate: string;
    dependents: number;
    monthlyIncome: number;
    housingCondition: HousingCondition;
    score: number;
    recommendation: 'layak' | 'tidak_layak' | 'ditangguhkan';
    notes: string;
  }
): Promise<void> {
  const surveyId = sanitizeDocId('srv');
  const clampedScore = Math.max(0, Math.min(100, Math.round(input.score)));
  const batch = writeBatch(db);
  batch.set(doc(db, 'mustahikSurveys', surveyId), {
    mustahikId: input.mustahikId,
    mustahikName: input.mustahikName.slice(0, 140),
    surveyDate: input.surveyDate,
    surveyorUid: actor.uid,
    surveyorName: actor.displayName.slice(0, 120),
    dependents: Math.max(0, Math.floor(input.dependents)),
    monthlyIncome: Math.max(0, Number(input.monthlyIncome)),
    housingCondition: input.housingCondition,
    score: clampedScore,
    recommendation: input.recommendation,
    notes: input.notes.trim().slice(0, 400),
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'mustahik', input.mustahikId), {
    latestSurveyScore: clampedScore,
    eligibilityStatus: input.recommendation,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    await logAudit(
      actor,
      'survei_mustahik',
      'mustahikSurveys',
      surveyId,
      `Survei kelayakan ${input.mustahikName}: skor ${clampedScore}, rekomendasi ${input.recommendation}.`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `mustahikSurveys/${surveyId}`);
  }
}

// ---------------------------------------------------------------------------
// Receipts (Penerimaan ZIS) & Atomic Verification / Reversal
// ---------------------------------------------------------------------------
export async function fetchReceipts(ownerUid?: string): Promise<Receipt[]> {
  try {
    const constraints: QueryConstraint[] = ownerUid
      ? [where('ownerUid', '==', ownerUid), limit(100)]
      : [orderBy('createdAt', 'desc'), limit(200)];
    const q = query(collection(db, 'receipts'), ...constraints);
    const snap = await getDocs(q);
    const rows = mapDocs<Receipt>(snap.docs);
    if (ownerUid) {
      rows.sort((a, b) => (b.transactionDate || '').localeCompare(a.transactionDate || ''));
    }
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'receipts');
  }
}

export async function createReceipt(
  actor: UserProfile,
  paramsList: ZisParameter[],
  input: {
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
  }
): Promise<string> {
  const gross = Math.round(Number(input.grossAmount) || 0);
  if (gross <= 0) throw new Error('Nominal penerimaan harus lebih dari Rp 0.');

  const pMap = toParamMap(paramsList);
  const fundAccountId = fundAccountForCategory(input.category);
  const amilRate = isZakatCategory(input.category) ? pMap.porsi_amil_zakat : pMap.porsi_amil_infak;
  const amilAmount = Math.round(gross * (amilRate / 100));
  const netAmount = gross - amilAmount;
  const id = sanitizeDocId('rcp');
  const receiptNo = generateDocNo('KW');

  try {
    await setDoc(doc(db, 'receipts', id), {
      receiptNo,
      transactionDate: input.transactionDate || todayISO(),
      muzakkiId: input.muzakkiId,
      muzakkiName: input.muzakkiName.slice(0, 140),
      ownerUid: input.ownerUid,
      fundAccountId,
      programId: input.programId || '',
      programName: (input.programName || '').slice(0, 140),
      category: input.category,
      method: input.method,
      grossAmount: gross,
      amilRateSnapshot: amilRate,
      amilAmount,
      netAmount,
      goodsDescription: (input.goodsDescription || '').trim().slice(0, 240),
      paymentReference: (input.paymentReference || '').trim().slice(0, 120),
      notes: (input.notes || '').trim().slice(0, 320),
      status: 'pending',
      createdByUid: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      'catat_penerimaan',
      'receipts',
      id,
      `Mencatat penerimaan ${receiptNo} dari ${input.muzakkiName} sebesar Rp ${gross.toLocaleString('id-ID')} (${input.category}).`
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `receipts/${id}`);
  }
}

export async function verifyReceiptAtomic(actor: UserProfile, receiptId: string): Promise<void> {
  try {
    let summaryText = '';
    await runTransaction(db, async (tx) => {
      const rRef = doc(db, 'receipts', receiptId);
      const rSnap = await tx.get(rRef);
      if (!rSnap.exists()) throw new Error('Data penerimaan tidak ditemukan.');
      const r = rSnap.data() as Receipt;
      if (r.status !== 'pending') throw new Error('Transaksi ini sudah diproses sebelumnya.');

      const fRef = doc(db, 'fundAccounts', r.fundAccountId);
      const fSnap = await tx.get(fRef);
      if (!fSnap.exists()) throw new Error('Pos dana terkait belum diaktifkan.');
      const f = fSnap.data() as FundAccount;

      const amilRef = doc(db, 'fundAccounts', 'amil');
      const amilSnap = r.amilAmount > 0 ? await tx.get(amilRef) : null;
      if (r.amilAmount > 0 && (!amilSnap || !amilSnap.exists())) {
        throw new Error('Pos Dana Amil belum diaktifkan.');
      }

      const mRef = doc(db, 'muzakki', r.muzakkiId);
      const mSnap = await tx.get(mRef);

      const newFundBalance = f.balance + r.netAmount;
      const newFundIn = f.totalIn + r.netAmount;

      tx.update(rRef, {
        status: 'verified',
        verifiedByUid: actor.uid,
        verifiedByName: actor.displayName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      tx.update(fRef, {
        balance: newFundBalance,
        totalIn: newFundIn,
        totalOut: f.totalOut,
        updatedAt: serverTimestamp(),
      });

      const entryMainId = sanitizeDocId('ldg');
      tx.set(doc(db, 'ledgerEntries', entryMainId), {
        entryNo: generateDocNo('JRN'),
        entryDate: r.transactionDate,
        fundAccountId: r.fundAccountId,
        refType: 'receipt',
        refId: receiptId,
        refNo: r.receiptNo,
        direction: 'in',
        amount: r.netAmount,
        balanceAfter: newFundBalance,
        note: `Penerimaan bersih ${r.category} dari ${r.muzakkiName} (setelah alokasi amil ${r.amilRateSnapshot}%).`,
        createdByUid: actor.uid,
        createdByName: actor.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      if (r.amilAmount > 0 && amilSnap && amilSnap.exists()) {
        const amil = amilSnap.data() as FundAccount;
        const newAmilBalance = amil.balance + r.amilAmount;
        tx.update(amilRef, {
          balance: newAmilBalance,
          totalIn: amil.totalIn + r.amilAmount,
          totalOut: amil.totalOut,
          updatedAt: serverTimestamp(),
        });
        const entryAmilId = sanitizeDocId('ldg');
        tx.set(doc(db, 'ledgerEntries', entryAmilId), {
          entryNo: generateDocNo('JRN'),
          entryDate: r.transactionDate,
          fundAccountId: 'amil',
          refType: 'amil_allocation',
          refId: receiptId,
          refNo: r.receiptNo,
          direction: 'in',
          amount: r.amilAmount,
          balanceAfter: newAmilBalance,
          note: `Alokasi hak amil ${r.amilRateSnapshot}% dari kuitansi ${r.receiptNo} (${r.muzakkiName}).`,
          createdByUid: actor.uid,
          createdByName: actor.displayName.slice(0, 120),
          createdAt: serverTimestamp(),
        });
      }

      if (mSnap.exists()) {
        const m = mSnap.data() as Muzakki;
        tx.update(mRef, {
          totalDonated: (m.totalDonated || 0) + r.grossAmount,
          updatedAt: serverTimestamp(),
        });
      }

      summaryText = `Memverifikasi ${r.receiptNo} (${r.muzakkiName}) bruto Rp ${r.grossAmount.toLocaleString('id-ID')} -> bersih Rp ${r.netAmount.toLocaleString('id-ID')}, amil Rp ${r.amilAmount.toLocaleString('id-ID')}.`;
    });

    await logAudit(actor, 'verifikasi_penerimaan', 'receipts', receiptId, summaryText);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `receipts/${receiptId}`);
  }
}

export async function reverseReceiptAtomic(
  actor: UserProfile,
  receiptId: string,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5) {
    throw new Error('Alasan jurnal pembalik wajib diisi minimal 5 karakter.');
  }
  try {
    let summaryText = '';
    await runTransaction(db, async (tx) => {
      const rRef = doc(db, 'receipts', receiptId);
      const rSnap = await tx.get(rRef);
      if (!rSnap.exists()) throw new Error('Data penerimaan tidak ditemukan.');
      const r = rSnap.data() as Receipt;
      if (r.status !== 'verified') throw new Error('Hanya transaksi terverifikasi yang dapat dikoreksi dengan jurnal pembalik.');

      const fRef = doc(db, 'fundAccounts', r.fundAccountId);
      const fSnap = await tx.get(fRef);
      if (!fSnap.exists()) throw new Error('Pos dana tidak ditemukan.');
      const f = fSnap.data() as FundAccount;
      if (f.balance < r.netAmount) {
        throw new Error(`SALDO_TIDAK_CUKUP: Saldo ${f.name} tidak mencukupi untuk membalik penerimaan ini.`);
      }

      const amilRef = doc(db, 'fundAccounts', 'amil');
      const amilSnap = r.amilAmount > 0 ? await tx.get(amilRef) : null;
      if (r.amilAmount > 0 && amilSnap?.exists()) {
        const amil = amilSnap.data() as FundAccount;
        if (amil.balance < r.amilAmount) {
          throw new Error('SALDO_TIDAK_CUKUP: Saldo Dana Amil tidak mencukupi untuk membalik alokasi amil.');
        }
      }

      const mRef = doc(db, 'muzakki', r.muzakkiId);
      const mSnap = await tx.get(mRef);

      tx.update(rRef, {
        status: 'reversed',
        reversalReason: cleanReason.slice(0, 280),
        updatedAt: serverTimestamp(),
      });

      const nextFundBal = f.balance - r.netAmount;
      tx.update(fRef, {
        balance: nextFundBal,
        totalIn: f.totalIn,
        totalOut: f.totalOut + r.netAmount,
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(db, 'ledgerEntries', sanitizeDocId('ldg')), {
        entryNo: generateDocNo('REV'),
        entryDate: todayISO(),
        fundAccountId: r.fundAccountId,
        refType: 'reversal_receipt',
        refId: receiptId,
        refNo: r.receiptNo,
        direction: 'out',
        amount: r.netAmount,
        balanceAfter: nextFundBal,
        note: `Jurnal pembalik ${r.receiptNo}: ${cleanReason}`,
        createdByUid: actor.uid,
        createdByName: actor.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      if (r.amilAmount > 0 && amilSnap?.exists()) {
        const amil = amilSnap.data() as FundAccount;
        const nextAmilBal = amil.balance - r.amilAmount;
        tx.update(amilRef, {
          balance: nextAmilBal,
          totalIn: amil.totalIn,
          totalOut: amil.totalOut + r.amilAmount,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'ledgerEntries', sanitizeDocId('ldg')), {
          entryNo: generateDocNo('REV'),
          entryDate: todayISO(),
          fundAccountId: 'amil',
          refType: 'reversal_receipt',
          refId: receiptId,
          refNo: r.receiptNo,
          direction: 'out',
          amount: r.amilAmount,
          balanceAfter: nextAmilBal,
          note: `Pembalik alokasi amil ${r.receiptNo}: ${cleanReason}`,
          createdByUid: actor.uid,
          createdByName: actor.displayName.slice(0, 120),
          createdAt: serverTimestamp(),
        });
      }

      if (mSnap.exists()) {
        const m = mSnap.data() as Muzakki;
        tx.update(mRef, {
          totalDonated: Math.max(0, (m.totalDonated || 0) - r.grossAmount),
          updatedAt: serverTimestamp(),
        });
      }

      summaryText = `Jurnal pembalik penerimaan ${r.receiptNo} (Rp ${r.grossAmount.toLocaleString('id-ID')}). Alasan: ${cleanReason}`;
    });

    await logAudit(actor, 'jurnal_pembalik_penerimaan', 'receipts', receiptId, summaryText);
  } catch (error) {
    if (error instanceof Error && error.message.includes('SALDO_TIDAK_CUKUP')) throw error;
    handleFirestoreError(error, OperationType.WRITE, `receipts/${receiptId}`);
  }
}

// ---------------------------------------------------------------------------
// Disbursements (Penyaluran ZIS) Workflow
// ---------------------------------------------------------------------------
export async function fetchDisbursements(): Promise<Disbursement[]> {
  try {
    const q = query(collection(db, 'disbursements'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return mapDocs<Disbursement>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'disbursements');
  }
}

export async function createDisbursementRequest(
  actor: UserProfile,
  fundBalance: number,
  input: {
    requestDate: string;
    fundAccountId: FundAccountId;
    programId: string;
    programName: string;
    mustahikId: string;
    mustahikName: string;
    asnaf: AsnafType;
    amount: number;
    purpose: string;
  }
): Promise<string> {
  const amt = Math.round(Number(input.amount) || 0);
  if (amt <= 0) throw new Error('Nominal pengajuan penyaluran harus lebih dari Rp 0.');
  if (amt > fundBalance) {
    throw new Error(`SALDO_TIDAK_CUKUP: Nominal pengajuan melebihi saldo dana tersedia (Rp ${fundBalance.toLocaleString('id-ID')}).`);
  }
  const id = sanitizeDocId('dsb');
  const requestNo = generateDocNo('PYL');
  try {
    await setDoc(doc(db, 'disbursements', id), {
      requestNo,
      requestDate: input.requestDate || todayISO(),
      fundAccountId: input.fundAccountId,
      programId: input.programId,
      programName: input.programName.slice(0, 140),
      mustahikId: input.mustahikId,
      mustahikName: input.mustahikName.slice(0, 140),
      asnaf: input.asnaf,
      amount: amt,
      purpose: input.purpose.trim().slice(0, 320),
      status: 'diajukan',
      requestedByUid: actor.uid,
      requestedByName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      'ajukan_penyaluran',
      'disbursements',
      id,
      `Mengajukan penyaluran ${requestNo} sebesar Rp ${amt.toLocaleString('id-ID')} kepada ${input.mustahikName} (${input.asnaf}).`
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `disbursements/${id}`);
  }
}

export async function verifyDisbursement(
  actor: UserProfile,
  id: string,
  approve: boolean,
  rejectionReason = ''
): Promise<void> {
  try {
    await updateDoc(doc(db, 'disbursements', id), {
      status: approve ? 'diverifikasi' : 'ditolak',
      verifiedByUid: actor.uid,
      verifiedByName: actor.displayName.slice(0, 120),
      rejectionReason: approve ? '' : rejectionReason.trim().slice(0, 280),
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      approve ? 'verifikasi_penyaluran' : 'tolak_penyaluran_bendahara',
      'disbursements',
      id,
      approve ? 'Bendahara memverifikasi pengajuan penyaluran.' : `Bendahara menolak pengajuan: ${rejectionReason}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `disbursements/${id}`);
  }
}

export async function approveDisbursement(
  actor: UserProfile,
  id: string,
  approve: boolean,
  rejectionReason = ''
): Promise<void> {
  try {
    await updateDoc(doc(db, 'disbursements', id), {
      status: approve ? 'disetujui' : 'ditolak',
      approvedByUid: actor.uid,
      approvedByName: actor.displayName.slice(0, 120),
      rejectionReason: approve ? '' : rejectionReason.trim().slice(0, 280),
      updatedAt: serverTimestamp(),
    });
    await logAudit(
      actor,
      approve ? 'setujui_penyaluran' : 'tolak_penyaluran_pimpinan',
      'disbursements',
      id,
      approve ? 'Pimpinan menyetujui pengajuan penyaluran.' : `Pimpinan menolak pengajuan: ${rejectionReason}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `disbursements/${id}`);
  }
}

export async function disburseAtomic(
  actor: UserProfile,
  disbursementId: string,
  handoverNote: string,
  handoverDate: string
): Promise<void> {
  try {
    let summaryText = '';
    await runTransaction(db, async (tx) => {
      const dRef = doc(db, 'disbursements', disbursementId);
      const dSnap = await tx.get(dRef);
      if (!dSnap.exists()) throw new Error('Data penyaluran tidak ditemukan.');
      const d = dSnap.data() as Disbursement;
      if (d.status !== 'disetujui') throw new Error('Hanya penyaluran yang sudah disetujui Pimpinan yang dapat dicairkan.');

      const fRef = doc(db, 'fundAccounts', d.fundAccountId);
      const fSnap = await tx.get(fRef);
      if (!fSnap.exists()) throw new Error('Pos dana terkait tidak ditemukan.');
      const f = fSnap.data() as FundAccount;
      if (f.balance < d.amount) {
        throw new Error(`SALDO_TIDAK_CUKUP: Saldo ${f.name} (Rp ${f.balance.toLocaleString('id-ID')}) tidak cukup untuk mencairkan Rp ${d.amount.toLocaleString('id-ID')}.`);
      }

      const pRef = doc(db, 'programs', d.programId);
      const pSnap = await tx.get(pRef);

      const mstRef = doc(db, 'mustahik', d.mustahikId);
      const mstSnap = await tx.get(mstRef);

      const nextBal = f.balance - d.amount;
      tx.update(dRef, {
        status: 'dicairkan',
        disbursedByUid: actor.uid,
        disbursedByName: actor.displayName.slice(0, 120),
        handoverNote: handoverNote.trim().slice(0, 320),
        handoverDate: handoverDate || todayISO(),
        updatedAt: serverTimestamp(),
      });

      tx.update(fRef, {
        balance: nextBal,
        totalIn: f.totalIn,
        totalOut: f.totalOut + d.amount,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'ledgerEntries', sanitizeDocId('ldg')), {
        entryNo: generateDocNo('JRN'),
        entryDate: handoverDate || todayISO(),
        fundAccountId: d.fundAccountId,
        refType: 'disbursement',
        refId: disbursementId,
        refNo: d.requestNo,
        direction: 'out',
        amount: d.amount,
        balanceAfter: nextBal,
        note: `Penyaluran ${d.programName} kepada ${d.mustahikName} (${d.asnaf}).`,
        createdByUid: actor.uid,
        createdByName: actor.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      if (pSnap.exists()) {
        const prg = pSnap.data() as Program;
        tx.update(pRef, {
          disbursedAmount: (prg.disbursedAmount || 0) + d.amount,
          updatedAt: serverTimestamp(),
        });
      }

      if (mstSnap.exists()) {
        const mst = mstSnap.data() as Mustahik;
        tx.update(mstRef, {
          totalReceived: (mst.totalReceived || 0) + d.amount,
          assistanceCount: (mst.assistanceCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      }

      summaryText = `Mencairkan ${d.requestNo} sebesar Rp ${d.amount.toLocaleString('id-ID')} kepada ${d.mustahikName} (${d.asnaf}).`;
    });

    await logAudit(actor, 'pencairan_penyaluran', 'disbursements', disbursementId, summaryText);
  } catch (error) {
    if (error instanceof Error && error.message.includes('SALDO_TIDAK_CUKUP')) throw error;
    handleFirestoreError(error, OperationType.WRITE, `disbursements/${disbursementId}`);
  }
}

export async function reverseDisbursementAtomic(
  actor: UserProfile,
  disbursementId: string,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5) {
    throw new Error('Alasan jurnal pembalik wajib diisi minimal 5 karakter.');
  }
  try {
    let summaryText = '';
    await runTransaction(db, async (tx) => {
      const dRef = doc(db, 'disbursements', disbursementId);
      const dSnap = await tx.get(dRef);
      if (!dSnap.exists()) throw new Error('Data penyaluran tidak ditemukan.');
      const d = dSnap.data() as Disbursement;
      if (d.status !== 'dicairkan') throw new Error('Hanya penyaluran yang sudah dicairkan yang dapat dibalik.');

      const fRef = doc(db, 'fundAccounts', d.fundAccountId);
      const fSnap = await tx.get(fRef);
      if (!fSnap.exists()) throw new Error('Pos dana terkait tidak ditemukan.');
      const f = fSnap.data() as FundAccount;

      const pRef = doc(db, 'programs', d.programId);
      const pSnap = await tx.get(pRef);

      const mstRef = doc(db, 'mustahik', d.mustahikId);
      const mstSnap = await tx.get(mstRef);

      const nextBal = f.balance + d.amount;
      tx.update(dRef, {
        status: 'dibalik',
        reversalReason: cleanReason.slice(0, 280),
        updatedAt: serverTimestamp(),
      });

      tx.update(fRef, {
        balance: nextBal,
        totalIn: f.totalIn + d.amount,
        totalOut: f.totalOut,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'ledgerEntries', sanitizeDocId('ldg')), {
        entryNo: generateDocNo('REV'),
        entryDate: todayISO(),
        fundAccountId: d.fundAccountId,
        refType: 'reversal_disbursement',
        refId: disbursementId,
        refNo: d.requestNo,
        direction: 'in',
        amount: d.amount,
        balanceAfter: nextBal,
        note: `Jurnal pembalik penyaluran ${d.requestNo}: ${cleanReason}`,
        createdByUid: actor.uid,
        createdByName: actor.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      if (pSnap.exists()) {
        const prg = pSnap.data() as Program;
        tx.update(pRef, {
          disbursedAmount: Math.max(0, (prg.disbursedAmount || 0) - d.amount),
          updatedAt: serverTimestamp(),
        });
      }

      if (mstSnap.exists()) {
        const mst = mstSnap.data() as Mustahik;
        tx.update(mstRef, {
          totalReceived: Math.max(0, (mst.totalReceived || 0) - d.amount),
          assistanceCount: Math.max(0, (mst.assistanceCount || 0) - 1),
          updatedAt: serverTimestamp(),
        });
      }

      summaryText = `Jurnal pembalik penyaluran ${d.requestNo} (Rp ${d.amount.toLocaleString('id-ID')}). Alasan: ${cleanReason}`;
    });
    await logAudit(actor, 'jurnal_pembalik_penyaluran', 'disbursements', disbursementId, summaryText);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `disbursements/${disbursementId}`);
  }
}

// ---------------------------------------------------------------------------
// Ledger & Audit Logs
// ---------------------------------------------------------------------------
export async function fetchLedgerEntries(): Promise<LedgerEntry[]> {
  try {
    const q = query(collection(db, 'ledgerEntries'), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return mapDocs<LedgerEntry>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'ledgerEntries');
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return mapDocs<AuditLog>(snap.docs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

// ---------------------------------------------------------------------------
// Explicit First-Run Initialization (Admin action only)
// ---------------------------------------------------------------------------
export async function initializeSystemDefaults(actor: UserProfile): Promise<void> {
  const batch = writeBatch(db);

  // 1. Institution settings
  const instRef = doc(db, 'settings', 'institution');
  batch.set(instRef, {
    name: 'Lembaga ZIS Yayasan & Pesantren',
    subtitle: 'Unit Pengumpul Zakat (UPZ) & Pengelola Dana Sosial',
    address: 'Jl. Pendidikan Islam No. 1, Indonesia',
    phone: '0812-3456-7890',
    email: actor.email,
    npwp: '',
    registrationNo: '',
    bankSummary: 'BSI 7123-4567-89 a.n. Yayasan ZIS (Zakat) · BSI 7123-4567-90 a.n. Yayasan ZIS (Infak)',
    qrisLabel: 'QRIS Resmi Lembaga ZIS',
    leaderName: 'Pimpinan Yayasan',
    treasurerName: 'Bendahara ZIS',
    updatedByUid: actor.uid,
    updatedAt: serverTimestamp(),
  });

  // 2. Four strictly separated fund accounts (PSAK 409)
  const funds: { id: FundAccountId; code: string; name: string; desc: string }[] = [
    { id: 'zakat', code: 'DANA-ZKT', name: 'Dana Zakat', desc: 'Khusus disalurkan kepada 8 golongan asnaf sesuai syariat.' },
    { id: 'infak_tidak_terikat', code: 'DANA-INF', name: 'Dana Infak Tidak Terikat', desc: 'Infak/sedekah umum untuk kemaslahatan umat & program yayasan.' },
    { id: 'infak_terikat', code: 'DANA-INT', name: 'Dana Infak Terikat', desc: 'Infak/sedekah yang hanya disalurkan sesuai peruntukan donatur.' },
    { id: 'amil', code: 'DANA-AML', name: 'Dana Amil', desc: 'Alokasi operasional pengelolaan zakat dan infak (hak amil).' },
  ];
  for (const f of funds) {
    batch.set(doc(db, 'fundAccounts', f.id), {
      code: f.code,
      name: f.name,
      fundType: f.id,
      balance: 0,
      totalIn: 0,
      totalOut: 0,
      description: f.desc,
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Dynamic ZIS Parameters
  for (const p of DEFAULT_PARAMETERS) {
    batch.set(doc(db, 'zisParameters', p.paramKey), {
      paramKey: p.paramKey,
      label: p.label,
      numericValue: p.numericValue,
      unit: p.unit,
      description: p.description || '',
      updatedByUid: actor.uid,
      updatedByName: actor.displayName.slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Five Core Programs
  const programs: {
    id: string;
    code: string;
    name: string;
    category: ProgramCategory;
    fundAccountId: FundAccountId;
    isRestricted: boolean;
    targetAmount: number;
    description: string;
  }[] = [
    {
      id: 'prg_beasiswa_santri',
      code: 'PRG-PND-01',
      name: 'Beasiswa Santri & Yatim',
      category: 'pendidikan',
      fundAccountId: 'zakat',
      isRestricted: false,
      targetAmount: 100000000,
      description: 'Bantuan biaya pendidikan bagi santri dhuafa dan anak yatim berprestasi.',
    },
    {
      id: 'prg_kesehatan_umat',
      code: 'PRG-KES-01',
      name: 'Layanan Kesehatan Dhuafa',
      category: 'kesehatan',
      fundAccountId: 'zakat',
      isRestricted: false,
      targetAmount: 50000000,
      description: 'Bantuan biaya pengobatan dan pemeriksaan kesehatan bagi mustahik.',
    },
    {
      id: 'prg_ekonomi_mandiri',
      code: 'PRG-EKO-01',
      name: 'Pemberdayaan Ekonomi Mustahik',
      category: 'ekonomi',
      fundAccountId: 'zakat',
      isRestricted: false,
      targetAmount: 75000000,
      description: 'Modal usaha mikro produktif agar mustahik bertransformasi menjadi muzakki.',
    },
    {
      id: 'prg_kemanusiaan_darurat',
      code: 'PRG-KMN-01',
      name: 'Tanggap Darurat & Sembako',
      category: 'kemanusiaan',
      fundAccountId: 'infak_tidak_terikat',
      isRestricted: false,
      targetAmount: 60000000,
      description: 'Paket pangan pokok dan bantuan cepat tanggap bagi warga terdampak musibah.',
    },
    {
      id: 'prg_dakwah_pembangunan',
      code: 'PRG-DKW-01',
      name: 'Sarana Masjid & Dakwah Pesantren',
      category: 'dakwah',
      fundAccountId: 'infak_terikat',
      isRestricted: true,
      targetAmount: 150000000,
      description: 'Infak terikat khusus untuk renovasi ruang kelas, mushola, dan kegiatan dakwah.',
    },
  ];
  for (const prg of programs) {
    batch.set(doc(db, 'programs', prg.id), {
      ...prg,
      disbursedAmount: 0,
      isActive: true,
      createdByUid: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    await logAudit(
      actor,
      'inisialisasi_sistem',
      'settings',
      'system',
      'Mengaktifkan 4 pos dana PSAK 409, parameter zakat default, profil lembaga, dan 5 program penyaluran.'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system_init');
  }
}

export async function seedSampleOperationalData(actor: UserProfile): Promise<void> {
  const existingFunds = await fetchFundAccounts();
  if (existingFunds.length === 0) {
    await initializeSystemDefaults(actor);
  }
  const existingMuzakki = await fetchMuzakki();
  if (existingMuzakki.length > 0) {
    throw new Error('Data contoh sudah pernah ditambahkan.');
  }

  const batch = writeBatch(db);
  const mzk1 = 'mzk_sample_ahmad';
  const mzk2 = 'mzk_sample_siti';
  const mzk3 = 'mzk_sample_berkah';

  batch.set(doc(db, 'muzakki', mzk1), {
    code: 'MZK-2601-A1',
    fullName: 'H. Ahmad Fauzi',
    muzakkiType: 'individu',
    nikMasked: '1871********0142',
    phone: '081270001122',
    email: 'ahmad.fauzi@example.com',
    address: 'Bandar Lampung',
    ownerUid: actor.uid,
    consentAccepted: true,
    totalDonated: 0,
    createdByUid: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'muzakki', mzk2), {
    code: 'MZK-2601-B2',
    fullName: 'Ibu Siti Aminah',
    muzakkiType: 'individu',
    nikMasked: '1871********0389',
    phone: '081360002233',
    email: 'siti.aminah@example.com',
    address: 'Metro, Lampung',
    ownerUid: actor.uid,
    consentAccepted: true,
    totalDonated: 0,
    createdByUid: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'muzakki', mzk3), {
    code: 'MZK-2601-C3',
    fullName: 'CV Berkah Niaga Mandiri',
    muzakkiType: 'lembaga',
    nikMasked: '',
    phone: '081170003344',
    email: 'keuangan@berkahniaga.example.com',
    address: 'Lampung Selatan',
    ownerUid: actor.uid,
    consentAccepted: true,
    totalDonated: 0,
    createdByUid: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const mst1 = 'mst_sample_rahmad';
  const mst2 = 'mst_sample_fatimah';
  const mst3 = 'mst_sample_ridho';
  batch.set(doc(db, 'mustahik', mst1), {
    code: 'MST-2601-01',
    fullName: 'Pak Rahmad Hidayat',
    nikMasked: '1801********0051',
    phone: '085270009911',
    address: 'Desa Sukamaju',
    asnaf: 'fakir',
    eligibilityStatus: 'layak',
    latestSurveyScore: 86,
    totalReceived: 0,
    assistanceCount: 0,
    notes: 'Tulang punggung keluarga dengan 3 anak usia sekolah.',
    createdByUid: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'mustahik', mst2), {
    code: 'MST-2601-02',
    fullName: 'Ibu Fatimah Zahra',
    nikMasked: '1801********0088',
    phone: '085270008822',
    address: 'Kelurahan Rajabasa',
    asnaf: 'miskin',
    eligibilityStatus: 'layak',
    latestSurveyScore: 78,
    totalReceived: 0,
    assistanceCount: 0,
    notes: 'Pedagang kecil terdampak kenaikan harga bahan pokok.',
    createdByUid: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'mustahik', mst3), {
    code: 'MST-2601-03',
    fullName: 'Muhammad Ridho (Santri)',
    nikMasked: '1802********0119',
    phone: '082170007733',
    address: 'Asrama Pesantren',
    asnaf: 'fisabilillah',
    eligibilityStatus: 'layak',
    latestSurveyScore: 82,
    totalReceived: 0,
    assistanceCount: 0,
    notes: 'Penerima beasiswa tahfidz yatim.',
    createdByUid: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();

    // Route sample receipts & disbursements through the real atomic workflow
    const params = await fetchZisParameters();

    const r1 = await createReceipt(actor, params, {
      transactionDate: todayISO(),
      muzakkiId: mzk1,
      muzakkiName: 'H. Ahmad Fauzi',
      ownerUid: actor.uid,
      category: 'zakat_maal',
      programId: 'prg_beasiswa_santri',
      programName: 'Beasiswa Santri & Yatim',
      method: 'transfer',
      grossAmount: 12500000,
      paymentReference: 'BSI-TRF-99812',
      notes: 'Zakat maal tahunan',
    });
    const r2 = await createReceipt(actor, params, {
      transactionDate: todayISO(),
      muzakkiId: mzk2,
      muzakkiName: 'Ibu Siti Aminah',
      ownerUid: actor.uid,
      category: 'infak_bebas',
      programId: 'prg_kemanusiaan_darurat',
      programName: 'Tanggap Darurat & Sembako',
      method: 'qris',
      grossAmount: 4000000,
      paymentReference: 'QRIS-44210',
      notes: 'Infak umum bulanan',
    });
    const r3 = await createReceipt(actor, params, {
      transactionDate: todayISO(),
      muzakkiId: mzk3,
      muzakkiName: 'CV Berkah Niaga Mandiri',
      ownerUid: actor.uid,
      category: 'infak_terikat',
      programId: 'prg_dakwah_pembangunan',
      programName: 'Sarana Masjid & Dakwah Pesantren',
      method: 'transfer',
      grossAmount: 15000000,
      paymentReference: 'BSI-TRF-99888',
      notes: 'Khusus renovasi ruang kelas tahfidz',
    });

    await verifyReceiptAtomic(actor, r1);
    await verifyReceiptAtomic(actor, r2);
    await verifyReceiptAtomic(actor, r3);

    const d1 = await createDisbursementRequest(actor, 10937500, {
      requestDate: todayISO(),
      fundAccountId: 'zakat',
      programId: 'prg_beasiswa_santri',
      programName: 'Beasiswa Santri & Yatim',
      mustahikId: mst1,
      mustahikName: 'Pak Rahmad Hidayat',
      asnaf: 'fakir',
      amount: 2000000,
      purpose: 'Bantuan biaya pendidikan dan kebutuhan pangan keluarga.',
    });
    await verifyDisbursement(actor, d1, true);
    await approveDisbursement(actor, d1, true);
    await disburseAtomic(actor, d1, 'Diserahkan tunai di kantor sekretariat dengan tanda terima lengkap.', todayISO());

    const d2 = await createDisbursementRequest(actor, 3200000, {
      requestDate: todayISO(),
      fundAccountId: 'infak_tidak_terikat',
      programId: 'prg_kemanusiaan_darurat',
      programName: 'Tanggap Darurat & Sembako',
      mustahikId: mst2,
      mustahikName: 'Ibu Fatimah Zahra',
      asnaf: 'miskin',
      amount: 1500000,
      purpose: 'Paket sembako dan bantuan usaha kecil rumah tangga.',
    });
    await verifyDisbursement(actor, d2, true);
    await approveDisbursement(actor, d2, true);
    await disburseAtomic(actor, d2, 'Diterima langsung oleh yang bersangkutan di lokasi survei.', todayISO());

    const d3 = await createDisbursementRequest(actor, 8937500, {
      requestDate: todayISO(),
      fundAccountId: 'zakat',
      programId: 'prg_beasiswa_santri',
      programName: 'Beasiswa Santri & Yatim',
      mustahikId: mst3,
      mustahikName: 'Muhammad Ridho (Santri)',
      asnaf: 'fisabilillah',
      amount: 1200000,
      purpose: 'Subsidi SPP & kitab santri tahfidz semester ganjil.',
    });
    await verifyDisbursement(actor, d3, true);

    await logAudit(actor, 'tambah_data_contoh', 'system', 'sample_seed', 'Menambahkan data contoh muzakki, mustahik, penerimaan, penyaluran, dan jurnal awal.');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'sample_seed');
  }
}
