import React, { useMemo, useState } from 'react';
import { Plus, CheckCircle2, XCircle, Banknote, RotateCcw } from 'lucide-react';
import { formatDateID, formatRupiah, todayISO } from '../lib/format';
import {
  ASNAF_LABELS,
  FUND_LABELS,
  PROGRAM_CATEGORY_LABELS,
  type AsnafType,
  type Disbursement,
  type FundAccount,
  type FundAccountId,
  type Mustahik,
  type Program,
  type ProgramCategory,
  type UserProfile,
} from '../types/zis';
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  DisbursementStatusText,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
} from './CommonUI';

interface Props {
  user: UserProfile;
  funds: FundAccount[];
  programs: Program[];
  mustahik: Mustahik[];
  disbursements: Disbursement[];
  onCreateRequest: (input: {
    requestDate: string;
    fundAccountId: FundAccountId;
    programId: string;
    programName: string;
    mustahikId: string;
    mustahikName: string;
    asnaf: AsnafType;
    amount: number;
    purpose: string;
  }) => Promise<void>;
  onVerify: (id: string, approve: boolean, reason?: string) => Promise<void>;
  onApprove: (id: string, approve: boolean, reason?: string) => Promise<void>;
  onDisburse: (id: string, handoverNote: string, handoverDate: string) => Promise<void>;
  onReverse: (id: string, reason: string) => Promise<void>;
  onSaveProgram: (input: {
    id?: string;
    name: string;
    category: ProgramCategory;
    fundAccountId: FundAccountId;
    isRestricted: boolean;
    targetAmount: number;
    description: string;
    isActive: boolean;
  }) => Promise<void>;
  busy: boolean;
}

export function DisbursementsView({
  user,
  funds,
  programs,
  mustahik,
  disbursements,
  onCreateRequest,
  onVerify,
  onApprove,
  onDisburse,
  onReverse,
  onSaveProgram,
  busy,
}: Props) {
  const canCreateReq = user.role === 'admin' || user.role === 'amil' || user.role === 'bendahara';
  const canVerify = user.role === 'admin' || user.role === 'bendahara';
  const canApprove = user.role === 'admin' || user.role === 'pimpinan';
  const canManageProgram = user.role === 'admin' || user.role === 'amil' || user.role === 'bendahara';

  const [tab, setTab] = useState<'penyaluran' | 'program'>('penyaluran');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create Disbursement modal
  const [reqOpen, setReqOpen] = useState(false);
  const [reqDate, setReqDate] = useState(todayISO());
  const [fundId, setFundId] = useState<FundAccountId>('zakat');
  const [programId, setProgramId] = useState('');
  const [mustahikId, setMustahikId] = useState('');
  const [amount, setAmount] = useState(0);
  const [purpose, setPurpose] = useState('');

  // Handover / Payout modal
  const [payoutTarget, setPayoutTarget] = useState<Disbursement | null>(null);
  const [handoverNote, setHandoverNote] = useState('');
  const [handoverDate, setHandoverDate] = useState(todayISO());

  // Reject / Reverse modal
  const [actionModal, setActionModal] = useState<{
    kind: 'reject_verify' | 'reject_approve' | 'reverse';
    target: Disbursement;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');

  // Program modal
  const [progOpen, setProgOpen] = useState(false);
  const [editProg, setEditProg] = useState<Program | null>(null);
  const [progName, setProgName] = useState('');
  const [progCat, setProgCat] = useState<ProgramCategory>('pendidikan');
  const [progFund, setProgFund] = useState<FundAccountId>('zakat');
  const [progRestricted, setProgRestricted] = useState(false);
  const [progTarget, setProgTarget] = useState(50000000);
  const [progDesc, setProgDesc] = useState('');
  const [progActive, setProgActive] = useState(true);

  const activeFund = funds.find((f) => f.id === fundId);
  const eligiblePrograms = useMemo(
    () => programs.filter((p) => p.isActive && p.fundAccountId === fundId),
    [programs, fundId]
  );
  const fallbackPrograms = useMemo(() => programs.filter((p) => p.isActive), [programs]);
  const shownPrograms = eligiblePrograms.length > 0 ? eligiblePrograms : fallbackPrograms;

  const filteredDisb = useMemo(() => {
    if (statusFilter === 'all') return disbursements;
    return disbursements.filter((d) => d.status === statusFilter);
  }, [disbursements, statusFilter]);

  const handleOpenProg = (prg?: Program) => {
    if (prg) {
      setEditProg(prg);
      setProgName(prg.name);
      setProgCat(prg.category);
      setProgFund(prg.fundAccountId);
      setProgRestricted(prg.isRestricted);
      setProgTarget(prg.targetAmount);
      setProgDesc(prg.description || '');
      setProgActive(prg.isActive);
    } else {
      setEditProg(null);
      setProgName('');
      setProgCat('pendidikan');
      setProgFund('zakat');
      setProgRestricted(false);
      setProgTarget(50000000);
      setProgDesc('');
      setProgActive(true);
    }
    setProgOpen(true);
  };

  const handleReqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenPrg = programs.find((p) => p.id === (programId || shownPrograms[0]?.id));
    const chosenMst = mustahik.find((m) => m.id === (mustahikId || mustahik[0]?.id));
    if (!chosenPrg || !chosenMst) return;
    await onCreateRequest({
      requestDate: reqDate,
      fundAccountId: fundId,
      programId: chosenPrg.id,
      programName: chosenPrg.name,
      mustahikId: chosenMst.id,
      mustahikName: chosenMst.fullName,
      asnaf: chosenMst.asnaf,
      amount: Number(amount),
      purpose,
    });
    setReqOpen(false);
    setAmount(0);
    setPurpose('');
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation + action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg w-fit">
          <button
            onClick={() => setTab('penyaluran')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              tab === 'penyaluran' ? 'bg-white text-[#0F5132] shadow-xs' : 'text-[#4D5E57]'
            }`}
          >
            Alur Penyaluran ({disbursements.length})
          </button>
          <button
            onClick={() => setTab('program')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              tab === 'program' ? 'bg-white text-[#0F5132] shadow-xs' : 'text-[#4D5E57]'
            }`}
          >
            Program Penyaluran ({programs.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'penyaluran' && (
            <>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputClass} w-auto`}>
                <option value="all">Semua Tahap</option>
                <option value="diajukan">Diajukan</option>
                <option value="diverifikasi">Diverifikasi Bendahara</option>
                <option value="disetujui">Disetujui Pimpinan</option>
                <option value="dicairkan">Dicairkan</option>
                <option value="ditolak">Ditolak</option>
                <option value="dibalik">Dikoreksi (Pembalik)</option>
              </select>
              {canCreateReq && (
                <button
                  onClick={() => {
                    setReqDate(todayISO());
                    setMustahikId(mustahik[0]?.id || '');
                    setProgramId(shownPrograms[0]?.id || '');
                    setReqOpen(true);
                  }}
                  className={btnPrimary}
                >
                  <Plus className="w-4 h-4" />
                  Ajukan Penyaluran
                </button>
              )}
            </>
          )}
          {tab === 'program' && canManageProgram && (
            <button onClick={() => handleOpenProg()} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              Tambah Program
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Penyaluran Workflow */}
      {tab === 'penyaluran' && (
        <>
          {filteredDisb.length === 0 ? (
            <EmptyState
              title="Belum ada pengajuan penyaluran"
              description="Ajukan penyaluran dengan memilih pos dana, program, dan mustahik (khusus Dana Zakat hanya untuk 8 golongan asnaf)."
              actionLabel={canCreateReq ? 'Buat Pengajuan Baru' : undefined}
              onAction={canCreateReq ? () => setReqOpen(true) : undefined}
            />
          ) : (
            <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-xs text-[#6E7E77]">
                      <th className="py-3 px-5 font-medium">No. Pengajuan</th>
                      <th className="py-3 px-4 font-medium">Mustahik & Asnaf</th>
                      <th className="py-3 px-4 font-medium">Program & Pos Dana</th>
                      <th className="py-3 px-4 font-medium text-right">Nominal</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-5 font-medium text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EFE9]">
                    {filteredDisb.map((d) => (
                      <tr key={d.id} className="hover:bg-[#F8F7F3]/60">
                        <td className="py-3 px-5 whitespace-nowrap">
                          <p className="font-mono text-xs font-medium text-[#182420] tabular-nums">{d.requestNo}</p>
                          <p className="text-xs text-[#6E7E77]">{formatDateID(d.requestDate)}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#182420]">{d.mustahikName}</p>
                          <p className="text-xs text-[#6E7E77]">{ASNAF_LABELS[d.asnaf]}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-[#182420]">{d.programName}</p>
                          <p className="text-xs text-[#6E7E77]">{FUND_LABELS[d.fundAccountId]}</p>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium text-[#182420] tabular-nums whitespace-nowrap">
                          {formatRupiah(d.amount)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <DisbursementStatusText status={d.status} />
                          {d.handoverNote && d.status === 'dicairkan' && (
                            <p className="text-[11px] text-[#6E7E77] max-w-[180px] truncate">{d.handoverNote}</p>
                          )}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canVerify && d.status === 'diajukan' && (
                              <>
                                <button
                                  disabled={busy}
                                  onClick={() => onVerify(d.id, true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F5132] bg-[#E6F0EB] rounded-md hover:bg-[#0F5132] hover:text-white cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Verifikasi
                                </button>
                                <button
                                  disabled={busy}
                                  onClick={() => {
                                    setActionModal({ kind: 'reject_verify', target: d });
                                    setActionReason('');
                                  }}
                                  className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                                  title="Tolak pengajuan"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            {canApprove && d.status === 'diverifikasi' && (
                              <>
                                <button
                                  disabled={busy}
                                  onClick={() => onApprove(d.id, true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F5132] bg-[#E6F0EB] rounded-md hover:bg-[#0F5132] hover:text-white cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Setujui
                                </button>
                                <button
                                  disabled={busy}
                                  onClick={() => {
                                    setActionModal({ kind: 'reject_approve', target: d });
                                    setActionReason('');
                                  }}
                                  className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                                  title="Tolak pengajuan"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            {canVerify && d.status === 'disetujui' && (
                              <button
                                disabled={busy}
                                onClick={() => {
                                  setPayoutTarget(d);
                                  setHandoverDate(todayISO());
                                  setHandoverNote('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#0F5132] rounded-md hover:bg-[#0B3D26] cursor-pointer"
                              >
                                <Banknote className="w-3.5 h-3.5" />
                                Cairkan
                              </button>
                            )}
                            {canVerify && d.status === 'dicairkan' && (
                              <button
                                disabled={busy}
                                onClick={() => {
                                  setActionModal({ kind: 'reverse', target: d });
                                  setActionReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer"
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
        </>
      )}

      {/* Tab 2: Programs */}
      {tab === 'program' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {programs.map((pr) => {
            const pct = pr.targetAmount > 0 ? Math.min(100, Math.round((pr.disbursedAmount / pr.targetAmount) * 100)) : 0;
            const coverImg =
              pr.category === 'pendidikan'
                ? '/src/assets/images/program_education_photo_1798021381240.jpg'
                : pr.category === 'dakwah'
                ? '/src/assets/images/dashboard_hero_banner_1798021381085.jpg'
                : '/src/assets/images/program_aid_photo_1798021379975.jpg';

            return (
              <div
                key={pr.id}
                className="bg-white border border-[#E6E2D8] hover:border-[#0F5132]/35 rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
              >
                <div className="relative h-40 bg-[#0F5132] overflow-hidden">
                  <img
                    src={coverImg}
                    alt={pr.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B3D26]/75 via-[#0B3D26]/20 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] text-white/90">
                    <span>{PROGRAM_CATEGORY_LABELS[pr.category]} · {FUND_LABELS[pr.fundAccountId]}</span>
                    <span>{pr.isActive ? 'Aktif' : 'Nonaktif'}</span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h4 className="text-base font-semibold text-[#182420]">{pr.name}</h4>
                    <p className="text-xs text-[#4D5E57] leading-relaxed">{pr.description || '-'}</p>
                  </div>
                  <div className="space-y-2 pt-3 border-t border-[#F1EFE9]">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="text-[#6E7E77]">Tersalur: {formatRupiah(pr.disbursedAmount)}</span>
                      <span className="font-mono font-medium text-[#0F5132]">{pct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#F1EFE9] rounded-full overflow-hidden">
                      <div className="h-full bg-[#0F5132] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#6E7E77] tabular-nums">
                      <span>Target: {formatRupiah(pr.targetAmount)}</span>
                      {canManageProgram && (
                        <button onClick={() => handleOpenProg(pr)} className="text-[#0F5132] font-medium hover:underline cursor-pointer">
                          Ubah
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Ajukan Penyaluran */}
      <Modal
        open={reqOpen}
        title="Ajukan Penyaluran ZIS"
        subtitle="Sistem otomatis memvalidasi saldo dana terkait agar tidak pernah minus."
        onClose={() => setReqOpen(false)}
      >
        {mustahik.length === 0 || programs.length === 0 ? (
          <p className="text-sm text-[#4D5E57]">
            Pastikan data mustahik dan program penyaluran sudah tersedia sebelum membuat pengajuan.
          </p>
        ) : (
          <form onSubmit={handleReqSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Tanggal Pengajuan</label>
                <input type="date" required value={reqDate} onChange={(e) => setReqDate(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Sumber Pos Dana</label>
                <select value={fundId} onChange={(e) => setFundId(e.target.value as FundAccountId)} className={inputClass}>
                  {(['zakat', 'infak_tidak_terikat', 'infak_terikat', 'amil'] as FundAccountId[]).map((id) => (
                    <option key={id} value={id}>
                      {FUND_LABELS[id]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F8F7F3] border border-[#E6E2D8] flex items-center justify-between text-xs tabular-nums">
              <span className="text-[#4D5E57]">Saldo tersedia {FUND_LABELS[fundId]}</span>
              <span className="font-mono font-semibold text-[#0F5132]">{formatRupiah(activeFund?.balance || 0)}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Program Penyaluran</label>
                <select required value={programId || shownPrograms[0]?.id || ''} onChange={(e) => setProgramId(e.target.value)} className={inputClass}>
                  {shownPrograms.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Mustahik (8 Asnaf)</label>
                <select required value={mustahikId || mustahik[0]?.id || ''} onChange={(e) => setMustahikId(e.target.value)} className={inputClass}>
                  {mustahik.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} — {ASNAF_LABELS[m.asnaf]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Nominal Bantuan (Rp)</label>
              <input type="number" required min={1} value={amount || ''} onChange={(e) => setAmount(Number(e.target.value))} className={inputClass} />
              {amount > (activeFund?.balance || 0) && (
                <p className="text-xs text-red-700 mt-1">Nominal melebihi saldo dana yang tersedia.</p>
              )}
            </div>

            <div>
              <label className={labelClass}>Peruntukan / Uraian Kebutuhan</label>
              <textarea required minLength={3} rows={3} value={purpose} onChange={(e) => setPurpose(e.target.value)} className={inputClass} placeholder="Jelaskan tujuan bantuan dan kondisi penerima..." />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReqOpen(false)} className={btnSecondary}>Batal</button>
              <button type="submit" disabled={busy || amount <= 0 || amount > (activeFund?.balance || 0)} className={btnPrimary}>
                Kirim Pengajuan
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Pencairan & Bukti Serah Terima */}
      <Modal
        open={Boolean(payoutTarget)}
        title="Pencairan & Bukti Serah Terima"
        subtitle={payoutTarget ? `${payoutTarget.requestNo} · ${payoutTarget.mustahikName} (${formatRupiah(payoutTarget.amount)})` : ''}
        onClose={() => setPayoutTarget(null)}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!payoutTarget) return;
            await onDisburse(payoutTarget.id, handoverNote, handoverDate);
            setPayoutTarget(null);
          }}
          className="space-y-4"
        >
          <div>
            <label className={labelClass}>Tanggal Serah Terima</label>
            <input type="date" required value={handoverDate} onChange={(e) => setHandoverDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Catatan / Nomor Bukti Serah Terima</label>
            <textarea
              required
              rows={3}
              value={handoverNote}
              onChange={(e) => setHandoverNote(e.target.value)}
              className={inputClass}
              placeholder="Contoh: Diterima langsung oleh mustahik dengan berita acara No. BA-012."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayoutTarget(null)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={busy} className={btnPrimary}>Konfirmasi Pencairan</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Tolak / Pembalik */}
      <Modal
        open={Boolean(actionModal)}
        title={actionModal?.kind === 'reverse' ? 'Jurnal Pembalik Penyaluran' : 'Tolak Pengajuan Penyaluran'}
        subtitle={actionModal?.target.requestNo}
        onClose={() => setActionModal(null)}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!actionModal) return;
            if (actionModal.kind === 'reject_verify') {
              await onVerify(actionModal.target.id, false, actionReason);
            } else if (actionModal.kind === 'reject_approve') {
              await onApprove(actionModal.target.id, false, actionReason);
            } else {
              await onReverse(actionModal.target.id, actionReason);
            }
            setActionModal(null);
          }}
          className="space-y-4"
        >
          <div>
            <label className={labelClass}>Alasan (Wajib)</label>
            <textarea required minLength={5} rows={3} value={actionReason} onChange={(e) => setActionReason(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActionModal(null)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={busy || actionReason.trim().length < 5} className={btnDanger}>
              Konfirmasi
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Tambah/Ubah Program */}
      <Modal open={progOpen} title={editProg ? 'Ubah Program Penyaluran' : 'Tambah Program Penyaluran'} onClose={() => setProgOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSaveProgram({
              id: editProg?.id,
              name: progName,
              category: progCat,
              fundAccountId: progFund,
              isRestricted: progRestricted,
              targetAmount: Number(progTarget),
              description: progDesc,
              isActive: progActive,
            });
            setProgOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className={labelClass}>Nama Program</label>
            <input required type="text" value={progName} onChange={(e) => setProgName(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Pilar Program</label>
              <select value={progCat} onChange={(e) => setProgCat(e.target.value as ProgramCategory)} className={inputClass}>
                {Object.entries(PROGRAM_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Sumber Pos Dana</label>
              <select value={progFund} onChange={(e) => setProgFund(e.target.value as FundAccountId)} className={inputClass}>
                {(['zakat', 'infak_tidak_terikat', 'infak_terikat', 'amil'] as FundAccountId[]).map((id) => (
                  <option key={id} value={id}>{FUND_LABELS[id]}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Target Penghimpunan / Pagu (Rp)</label>
            <input type="number" min={0} value={progTarget} onChange={(e) => setProgTarget(Number(e.target.value))} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Deskripsi</label>
            <textarea rows={2} value={progDesc} onChange={(e) => setProgDesc(e.target.value)} className={inputClass} />
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-[#4D5E57]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={progRestricted} onChange={(e) => setProgRestricted(e.target.checked)} className="accent-[#0F5132]" />
              Dana terikat sesuai peruntukan
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={progActive} onChange={(e) => setProgActive(e.target.checked)} className="accent-[#0F5132]" />
              Program aktif
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setProgOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={busy} className={btnPrimary}>Simpan Program</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
