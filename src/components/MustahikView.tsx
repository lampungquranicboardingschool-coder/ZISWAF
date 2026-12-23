import React, { useMemo, useState } from 'react';
import { Plus, Search, ClipboardCheck, Pencil } from 'lucide-react';
import { formatDateID, formatRupiah, todayISO } from '../lib/format';
import {
  ASNAF_LABELS,
  ASNAF_LIST,
  type AsnafType,
  type EligibilityStatus,
  type HousingCondition,
  type Mustahik,
  type MustahikSurvey,
  type UserProfile,
} from '../types/zis';
import {
  btnPrimary,
  btnSecondary,
  EligibilityStatusText,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
} from './CommonUI';

interface Props {
  user: UserProfile;
  mustahik: Mustahik[];
  surveys: MustahikSurvey[];
  onSave: (input: {
    id?: string;
    fullName: string;
    rawNik?: string;
    phone?: string;
    address?: string;
    asnaf: AsnafType;
    eligibilityStatus: EligibilityStatus;
    notes?: string;
  }) => Promise<void>;
  onRecordSurvey: (input: {
    mustahikId: string;
    mustahikName: string;
    surveyDate: string;
    dependents: number;
    monthlyIncome: number;
    housingCondition: HousingCondition;
    score: number;
    recommendation: 'layak' | 'tidak_layak' | 'ditangguhkan';
    notes: string;
  }) => Promise<void>;
  busy: boolean;
}

export function MustahikView({ user, mustahik, surveys, onSave, onRecordSurvey, busy }: Props) {
  const canEdit = user.role === 'admin' || user.role === 'amil';

  const [search, setSearch] = useState('');
  const [asnafFilter, setAsnafFilter] = useState<'all' | AsnafType>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Mustahik | null>(null);

  const [fullName, setFullName] = useState('');
  const [rawNik, setRawNik] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [asnaf, setAsnaf] = useState<AsnafType>('fakir');
  const [eligibility, setEligibility] = useState<EligibilityStatus>('calon');
  const [notes, setNotes] = useState('');

  // Survey Modal
  const [surveyTarget, setSurveyTarget] = useState<Mustahik | null>(null);
  const [surveyDate, setSurveyDate] = useState(todayISO());
  const [dependents, setDependents] = useState(3);
  const [income, setIncome] = useState(1200000);
  const [housing, setHousing] = useState<HousingCondition>('sederhana');
  const [surveyNotes, setSurveyNotes] = useState('');

  const computedScore = useMemo(() => {
    let s = 40;
    if (income <= 1000000) s += 30;
    else if (income <= 2000000) s += 20;
    else if (income <= 3000000) s += 10;
    s += Math.min(15, dependents * 4);
    if (housing === 'kurang_layak') s += 15;
    else if (housing === 'sederhana') s += 8;
    return Math.min(100, s);
  }, [income, dependents, housing]);

  const recommendation: 'layak' | 'tidak_layak' | 'ditangguhkan' =
    computedScore >= 70 ? 'layak' : computedScore >= 50 ? 'ditangguhkan' : 'tidak_layak';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mustahik.filter((m) => {
      if (asnafFilter !== 'all' && m.asnaf !== asnafFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.address || '').toLowerCase().includes(q)
      );
    });
  }, [mustahik, search, asnafFilter]);

  const openEdit = (item?: Mustahik) => {
    if (item) {
      setEditing(item);
      setFullName(item.fullName);
      setRawNik('');
      setPhone(item.phone || '');
      setAddress(item.address || '');
      setAsnaf(item.asnaf);
      setEligibility(item.eligibilityStatus);
      setNotes(item.notes || '');
    } else {
      setEditing(null);
      setFullName('');
      setRawNik('');
      setPhone('');
      setAddress('');
      setAsnaf('fakir');
      setEligibility('calon');
      setNotes('');
    }
    setModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* 8 Asnaf Quick Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => setAsnafFilter('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
            asnafFilter === 'all'
              ? 'bg-[#0F5132] text-white border-[#0F5132]'
              : 'bg-white text-[#4D5E57] border-[#E6E2D8] hover:bg-[#F1EFE9]'
          }`}
        >
          Semua Asnaf ({mustahik.length})
        </button>
        {ASNAF_LIST.map((a) => {
          const count = mustahik.filter((m) => m.asnaf === a.value).length;
          return (
            <button
              key={a.value}
              onClick={() => setAsnafFilter(a.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                asnafFilter === a.value
                  ? 'bg-[#0F5132] text-white border-[#0F5132]'
                  : 'bg-white text-[#4D5E57] border-[#E6E2D8] hover:bg-[#F1EFE9]'
              }`}
              title={a.desc}
            >
              {a.label} {count > 0 ? `(${count})` : ''}
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#6E7E77] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama, kode, atau wilayah mustahik..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputClass} pl-9`}
          />
        </div>
        {canEdit && (
          <button onClick={() => openEdit()} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Tambah Mustahik
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data mustahik"
          description="Kelompokkan penerima manfaat berdasarkan 8 golongan asnaf dan lakukan survei kelayakan sebelum penyaluran."
          actionLabel={canEdit ? 'Tambah Mustahik' : undefined}
          onAction={canEdit ? () => openEdit() : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-xs text-[#6E7E77]">
                  <th className="py-3 px-5 font-medium">Kode & Nama</th>
                  <th className="py-3 px-4 font-medium">Golongan Asnaf</th>
                  <th className="py-3 px-4 font-medium">Kelayakan & Skor</th>
                  <th className="py-3 px-4 font-medium text-right">Riwayat Bantuan</th>
                  <th className="py-3 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE9]">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F8F7F3]/60">
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#182420]">{m.fullName}</p>
                      <p className="text-xs text-[#6E7E77]">
                        {m.code} · {m.address || '-'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#182420] whitespace-nowrap">
                      {ASNAF_LABELS[m.asnaf]}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <EligibilityStatusText status={m.eligibilityStatus} />
                      <p className="text-xs text-[#6E7E77] font-mono tabular-nums">
                        Skor survei: {m.latestSurveyScore || 0}/100
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <p className="font-mono font-medium text-[#182420] tabular-nums">{formatRupiah(m.totalReceived || 0)}</p>
                      <p className="text-xs text-[#6E7E77] tabular-nums">{m.assistanceCount || 0} kali diterima</p>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canEdit && (
                          <>
                            <button
                              onClick={() => {
                                setSurveyTarget(m);
                                setSurveyDate(todayISO());
                                setSurveyNotes('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F5132] bg-[#E6F0EB] rounded-md hover:bg-[#0F5132] hover:text-white transition-colors cursor-pointer"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              Survei
                            </button>
                            <button
                              onClick={() => openEdit(m)}
                              className="p-1.5 text-[#4D5E57] hover:bg-[#F1EFE9] rounded-md cursor-pointer"
                              title="Ubah data"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </>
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

      {/* Recent Survey History */}
      {surveys.length > 0 && (
        <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E2D8]">
            <h3 className="text-sm font-semibold text-[#182420]">Riwayat Survei Kelayakan Terbaru</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#F1EFE9] text-left text-[#6E7E77]">
                  <th className="py-2.5 px-6 font-medium">Tanggal</th>
                  <th className="py-2.5 px-4 font-medium">Mustahik</th>
                  <th className="py-2.5 px-4 font-medium">Tanggungan</th>
                  <th className="py-2.5 px-4 font-medium text-right">Penghasilan</th>
                  <th className="py-2.5 px-4 font-medium text-right">Skor</th>
                  <th className="py-2.5 px-6 font-medium">Rekomendasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE9]">
                {surveys.slice(0, 8).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-6 text-[#6E7E77]">{formatDateID(s.surveyDate)}</td>
                    <td className="py-2.5 px-4 font-medium text-[#182420]">{s.mustahikName}</td>
                    <td className="py-2.5 px-4 text-[#4D5E57] tabular-nums">{s.dependents} jiwa</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatRupiah(s.monthlyIncome)}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-medium tabular-nums">{s.score}</td>
                    <td className="py-2.5 px-6">
                      <EligibilityStatusText status={s.recommendation} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Tambah/Ubah Mustahik */}
      <Modal open={modalOpen} title={editing ? 'Ubah Data Mustahik' : 'Tambah Mustahik Baru'} onClose={() => setModalOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSave({
              id: editing?.id,
              fullName,
              rawNik: rawNik || undefined,
              phone,
              address,
              asnaf,
              eligibilityStatus: eligibility,
              notes,
            });
            setModalOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className={labelClass}>Nama Lengkap</label>
            <input required type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Golongan Asnaf (8 Asnaf)</label>
              <select value={asnaf} onChange={(e) => setAsnaf(e.target.value as AsnafType)} className={inputClass}>
                {ASNAF_LIST.map((a) => (
                  <option key={a.value} value={a.value}>{a.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Status Kelayakan</label>
              <select value={eligibility} onChange={(e) => setEligibility(e.target.value as EligibilityStatus)} className={inputClass}>
                <option value="calon">Calon Mustahik</option>
                <option value="layak">Layak Dibantu</option>
                <option value="ditangguhkan">Ditangguhkan</option>
                <option value="tidak_layak">Tidak Layak</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>NIK (Akan disamarkan)</label>
              <input type="text" value={rawNik} onChange={(e) => setRawNik(e.target.value)} className={inputClass} placeholder={editing?.nikMasked || '16 digit NIK'} />
            </div>
            <div>
              <label className={labelClass}>No. Telepon</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Alamat Domisili</label>
            <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Catatan Kondisi</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={busy} className={btnPrimary}>Simpan Mustahik</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Survei Kelayakan */}
      <Modal
        open={Boolean(surveyTarget)}
        title="Survei Kelayakan Mustahik"
        subtitle={surveyTarget ? `${surveyTarget.fullName} · ${ASNAF_LABELS[surveyTarget.asnaf]}` : ''}
        onClose={() => setSurveyTarget(null)}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!surveyTarget) return;
            await onRecordSurvey({
              mustahikId: surveyTarget.id,
              mustahikName: surveyTarget.fullName,
              surveyDate,
              dependents,
              monthlyIncome: income,
              housingCondition: housing,
              score: computedScore,
              recommendation,
              notes: surveyNotes,
            });
            setSurveyTarget(null);
          }}
          className="space-y-4"
        >
          <div>
            <label className={labelClass}>Tanggal Survei</label>
            <input type="date" required value={surveyDate} onChange={(e) => setSurveyDate(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Jumlah Tanggungan</label>
              <input type="number" min={0} value={dependents} onChange={(e) => setDependents(Number(e.target.value))} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Penghasilan / Bulan (Rp)</label>
              <input type="number" min={0} value={income} onChange={(e) => setIncome(Number(e.target.value))} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Kondisi Hunian</label>
            <select value={housing} onChange={(e) => setHousing(e.target.value as HousingCondition)} className={inputClass}>
              <option value="kurang_layak">Kurang Layak</option>
              <option value="sederhana">Sederhana</option>
              <option value="cukup">Cukup</option>
            </select>
          </div>
          <div className="p-3.5 rounded-lg bg-[#F8F7F3] border border-[#E6E2D8] flex items-center justify-between text-sm">
            <div>
              <p className="text-xs text-[#6E7E77]">Rekomendasi Otomatis</p>
              <EligibilityStatusText status={recommendation} />
            </div>
            <p className="font-mono text-2xl font-semibold text-[#0F5132] tabular-nums">{computedScore}</p>
          </div>
          <div>
            <label className={labelClass}>Catatan Surveyor</label>
            <textarea rows={2} value={surveyNotes} onChange={(e) => setSurveyNotes(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSurveyTarget(null)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={busy} className={btnPrimary}>Simpan Survei</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
