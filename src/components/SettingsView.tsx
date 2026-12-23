import React, { useState } from 'react';
import { formatDateTimeID, formatNumber } from '../lib/format';
import {
  ROLE_LABELS,
  type AuditLog,
  type InstitutionSetting,
  type UserProfile,
  type UserRole,
  type ZisParameter,
  type ZisParameterHistory,
} from '../types/zis';
import { btnPrimary, btnSecondary, inputClass, labelClass, Modal } from './CommonUI';

interface Props {
  user: UserProfile;
  institution: InstitutionSetting | null;
  parameters: ZisParameter[];
  paramHistory: ZisParameterHistory[];
  users: UserProfile[];
  auditLogs: AuditLog[];
  onSaveInstitution: (data: Omit<InstitutionSetting, 'updatedByUid' | 'updatedAt'>) => Promise<void>;
  onUpdateParameter: (param: ZisParameter, newValue: number, reason: string) => Promise<void>;
  onUpdateUserRole: (uid: string, role: UserRole, isActive: boolean) => Promise<void>;
  busy: boolean;
}

export function SettingsView({
  user,
  institution,
  parameters,
  paramHistory,
  users,
  auditLogs,
  onSaveInstitution,
  onUpdateParameter,
  onUpdateUserRole,
  busy,
}: Props) {
  const isAdmin = user.role === 'admin';
  const [tab, setTab] = useState<'profil' | 'parameter' | 'pengguna' | 'audit'>('parameter');

  // Institution form
  const [name, setName] = useState(institution?.name || 'Lembaga ZIS Yayasan & Pesantren');
  const [subtitle, setSubtitle] = useState(institution?.subtitle || '');
  const [address, setAddress] = useState(institution?.address || '');
  const [phone, setPhone] = useState(institution?.phone || '');
  const [email, setEmail] = useState(institution?.email || '');
  const [npwp, setNpwp] = useState(institution?.npwp || '');
  const [regNo, setRegNo] = useState(institution?.registrationNo || '');
  const [bankSummary, setBankSummary] = useState(institution?.bankSummary || '');
  const [qrisLabel, setQrisLabel] = useState(institution?.qrisLabel || '');
  const [leaderName, setLeaderName] = useState(institution?.leaderName || '');
  const [treasurerName, setTreasurerName] = useState(institution?.treasurerName || '');

  // Parameter edit modal
  const [editParam, setEditParam] = useState<ZisParameter | null>(null);
  const [newParamVal, setNewParamVal] = useState(0);
  const [paramReason, setParamReason] = useState('');

  React.useEffect(() => {
    if (institution) {
      setName(institution.name || '');
      setSubtitle(institution.subtitle || '');
      setAddress(institution.address || '');
      setPhone(institution.phone || '');
      setEmail(institution.email || '');
      setNpwp(institution.npwp || '');
      setRegNo(institution.registrationNo || '');
      setBankSummary(institution.bankSummary || '');
      setQrisLabel(institution.qrisLabel || '');
      setLeaderName(institution.leaderName || '');
      setTreasurerName(institution.treasurerName || '');
    }
  }, [institution]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE4] rounded-lg w-fit">
        {[
          { id: 'parameter', label: 'Parameter Zakat & Riwayat' },
          { id: 'profil', label: 'Profil Lembaga' },
          ...(isAdmin ? [{ id: 'pengguna', label: 'Pengguna & Peran' }] : []),
          { id: 'audit', label: 'Audit Log' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              tab === t.id ? 'bg-white text-[#0F5132] shadow-xs' : 'text-[#4D5E57]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Parameter Zakat & History */}
      {tab === 'parameter' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E6E2D8]">
              <h3 className="text-base font-semibold text-[#182420]">Parameter Syariah Dinamis</h3>
              <p className="text-xs text-[#6E7E77] mt-0.5">
                Nisab, harga emas, harga beras, kadar zakat, dan porsi amil tidak ditulis tetap di kode. Setiap perubahan wajib menyertakan alasan dan tersimpan pada riwayat audit.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-xs text-[#6E7E77]">
                    <th className="py-3 px-6 font-medium">Parameter</th>
                    <th className="py-3 px-4 font-medium text-right">Nilai Aktif</th>
                    <th className="py-3 px-4 font-medium">Diperbarui</th>
                    <th className="py-3 px-6 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  {parameters.map((p) => (
                    <tr key={p.paramKey} className="hover:bg-[#F8F7F3]/60">
                      <td className="py-3 px-6">
                        <p className="font-medium text-[#182420]">{p.label}</p>
                        <p className="text-xs text-[#6E7E77]">{p.description}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F5132] tabular-nums whitespace-nowrap">
                        {formatNumber(p.numericValue, 2)} {p.unit}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6E7E77] whitespace-nowrap">
                        {formatDateTimeID(p.updatedAt)}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        {isAdmin ? (
                          <button
                            onClick={() => {
                              setEditParam(p);
                              setNewParamVal(p.numericValue);
                              setParamReason('');
                            }}
                            className="text-xs font-medium text-[#0F5132] hover:underline cursor-pointer"
                          >
                            Ubah Nilai
                          </button>
                        ) : (
                          <span className="text-xs text-[#6E7E77]">Hanya Admin</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Parameter Change History */}
          <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E6E2D8]">
              <h4 className="text-sm font-semibold text-[#182420]">Riwayat Perubahan Parameter</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#F1EFE9] text-left text-[#6E7E77]">
                    <th className="py-2.5 px-6 font-medium">Waktu</th>
                    <th className="py-2.5 px-4 font-medium">Parameter</th>
                    <th className="py-2.5 px-4 font-medium text-right">Perubahan</th>
                    <th className="py-2.5 px-4 font-medium">Alasan</th>
                    <th className="py-2.5 px-6 font-medium">Oleh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  {paramHistory.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2.5 px-6 text-[#6E7E77] whitespace-nowrap">{formatDateTimeID(h.createdAt)}</td>
                      <td className="py-2.5 px-4 font-medium text-[#182420]">{h.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNumber(h.oldValue)} → <strong className="text-[#0F5132]">{formatNumber(h.newValue)}</strong> {h.unit}
                      </td>
                      <td className="py-2.5 px-4 text-[#4D5E57]">{h.reason}</td>
                      <td className="py-2.5 px-6 text-[#6E7E77]">{h.changedByName}</td>
                    </tr>
                  ))}
                  {paramHistory.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#6E7E77]">Belum ada riwayat perubahan parameter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Institution Profile */}
      {tab === 'profil' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSaveInstitution({
              name,
              subtitle,
              address,
              phone,
              email,
              npwp,
              registrationNo: regNo,
              bankSummary,
              qrisLabel,
              leaderName,
              treasurerName,
            });
          }}
          className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4 max-w-3xl"
        >
          <div>
            <h3 className="text-base font-semibold text-[#182420]">Identitas Lembaga / Yayasan / Pesantren</h3>
            <p className="text-xs text-[#6E7E77] mt-0.5">Tampil pada kuitansi resmi, portal muzakki, dan kop laporan keuangan.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Nama Lembaga</label>
              <input required disabled={!isAdmin} type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Subjudul / Unit</label>
              <input disabled={!isAdmin} type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>No. Telepon / WhatsApp</label>
              <input disabled={!isAdmin} type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Email Resmi</label>
              <input disabled={!isAdmin} type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Nama Pimpinan</label>
              <input disabled={!isAdmin} type="text" value={leaderName} onChange={(e) => setLeaderName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Nama Bendahara</label>
              <input disabled={!isAdmin} type="text" value={treasurerName} onChange={(e) => setTreasurerName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>NPWP Lembaga</label>
              <input disabled={!isAdmin} type="text" value={npwp} onChange={(e) => setNpwp(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>No. SK UPZ / Izin LAZ</label>
              <input disabled={!isAdmin} type="text" value={regNo} onChange={(e) => setRegNo(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Alamat Lengkap</label>
            <textarea disabled={!isAdmin} rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Daftar Rekening Resmi Penerimaan</label>
            <textarea disabled={!isAdmin} rows={2} value={bankSummary} onChange={(e) => setBankSummary(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Label / Info QRIS</label>
            <input disabled={!isAdmin} type="text" value={qrisLabel} onChange={(e) => setQrisLabel(e.target.value)} className={inputClass} />
          </div>
          {isAdmin && (
            <div className="pt-2">
              <button type="submit" disabled={busy} className={btnPrimary}>Simpan Profil Lembaga</button>
            </div>
          )}
        </form>
      )}

      {/* Users & RBAC */}
      {tab === 'pengguna' && isAdmin && (
        <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E2D8]">
            <h3 className="text-base font-semibold text-[#182420]">Manajemen Pengguna & Hak Akses</h3>
            <p className="text-xs text-[#6E7E77] mt-0.5">Tetapkan peran Admin, Amil, Bendahara, Pimpinan, atau Muzakki bagi setiap akun yang sudah masuk.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-xs text-[#6E7E77]">
                  <th className="py-3 px-6 font-medium">Pengguna</th>
                  <th className="py-3 px-4 font-medium">Peran</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE9]">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 px-6">
                      <p className="font-medium text-[#182420]">{u.displayName}</p>
                      <p className="text-xs text-[#6E7E77]">{u.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        disabled={busy || u.uid === user.uid}
                        value={u.role}
                        onChange={(e) => onUpdateUserRole(u.uid, e.target.value as UserRole, u.isActive)}
                        className={`${inputClass} w-auto text-xs py-1.5`}
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                          <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        disabled={busy || u.uid === user.uid}
                        onClick={() => onUpdateUserRole(u.uid, u.role, !u.isActive)}
                        className={`text-xs font-medium cursor-pointer disabled:opacity-50 ${
                          u.isActive ? 'text-[#0F5132]' : 'text-red-700'
                        }`}
                      >
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E2D8]">
            <h3 className="text-base font-semibold text-[#182420]">Audit Log Aktivitas Sistem</h3>
            <p className="text-xs text-[#6E7E77] mt-0.5">Rekam jejak permanen seluruh aktivitas pencatatan, verifikasi, persetujuan, dan perubahan pengaturan.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#F1EFE9] bg-[#FAF9F5] text-left text-[#6E7E77]">
                  <th className="py-2.5 px-6 font-medium">Waktu</th>
                  <th className="py-2.5 px-4 font-medium">Pelaku</th>
                  <th className="py-2.5 px-4 font-medium">Aksi</th>
                  <th className="py-2.5 px-6 font-medium">Ringkasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE9]">
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-6 text-[#6E7E77] whitespace-nowrap">{formatDateTimeID(l.createdAt)}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-medium text-[#182420]">{l.actorName}</span>
                      <span className="text-[#6E7E77]"> · {l.actorRole}</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#4D5E57] whitespace-nowrap">{l.action}</td>
                    <td className="py-2.5 px-6 text-[#182420]">{l.summary}</td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[#6E7E77]">Belum ada log aktivitas tercatat.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Update Parameter */}
      <Modal
        open={Boolean(editParam)}
        title="Perbarui Parameter Syariah"
        subtitle={editParam ? `${editParam.label} (nilai saat ini: ${formatNumber(editParam.numericValue)} ${editParam.unit})` : ''}
        onClose={() => setEditParam(null)}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editParam) return;
            await onUpdateParameter(editParam, Number(newParamVal), paramReason);
            setEditParam(null);
          }}
          className="space-y-4"
        >
          <div>
            <label className={labelClass}>Nilai Baru ({editParam?.unit})</label>
            <input type="number" step="any" required min={0} value={newParamVal} onChange={(e) => setNewParamVal(Number(e.target.value))} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Alasan Perubahan (Wajib untuk Audit)</label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={paramReason}
              onChange={(e) => setParamReason(e.target.value)}
              className={inputClass}
              placeholder="Contoh: Penyesuaian SK BAZNAS terbaru / pembaruan harga emas Logam Mulia."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditParam(null)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={busy || paramReason.trim().length < 3} className={btnPrimary}>Simpan Perubahan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
