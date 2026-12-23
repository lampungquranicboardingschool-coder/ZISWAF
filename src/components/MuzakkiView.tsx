import React, { useMemo, useState } from 'react';
import { Plus, Search, MessageCircle, Pencil } from 'lucide-react';
import { buildWhatsAppUrl, formatRupiah, maskPhone } from '../lib/format';
import type { InstitutionSetting, Muzakki, UserProfile } from '../types/zis';
import { btnPrimary, btnSecondary, EmptyState, inputClass, labelClass, Modal } from './CommonUI';

interface Props {
  user: UserProfile;
  muzakki: Muzakki[];
  institution: InstitutionSetting | null;
  onSave: (input: {
    id?: string;
    fullName: string;
    muzakkiType: 'individu' | 'lembaga';
    rawNik?: string;
    phone?: string;
    email?: string;
    address?: string;
    consentAccepted: boolean;
  }) => Promise<void>;
  busy: boolean;
}

export function MuzakkiView({ user, muzakki, institution, onSave, busy }: Props) {
  const canEdit = user.role === 'admin' || user.role === 'amil';
  const showFullPhone = user.role === 'admin' || user.role === 'amil' || user.role === 'bendahara';

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'individu' | 'lembaga'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Muzakki | null>(null);

  const [fullName, setFullName] = useState('');
  const [muzakkiType, setMuzakkiType] = useState<'individu' | 'lembaga'>('individu');
  const [rawNik, setRawNik] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [consent, setConsent] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return muzakki.filter((m) => {
      if (typeFilter !== 'all' && m.muzakkiType !== typeFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.address || '').toLowerCase().includes(q)
      );
    });
  }, [muzakki, search, typeFilter]);

  const openModal = (item?: Muzakki) => {
    if (item) {
      setEditing(item);
      setFullName(item.fullName);
      setMuzakkiType(item.muzakkiType);
      setRawNik('');
      setPhone(item.phone || '');
      setEmail(item.email || '');
      setAddress(item.address || '');
      setConsent(item.consentAccepted);
    } else {
      setEditing(null);
      setFullName('');
      setMuzakkiType('individu');
      setRawNik('');
      setPhone('');
      setEmail('');
      setAddress('');
      setConsent(true);
    }
    setModalOpen(true);
  };

  const orgName = institution?.name || 'Lembaga ZIS Yayasan & Pesantren';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#6E7E77] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama, kode, atau alamat muzakki..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} pl-9`}
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)} className={`${inputClass} w-auto`}>
            <option value="all">Semua Tipe</option>
            <option value="individu">Individu</option>
            <option value="lembaga">Lembaga / Badan</option>
          </select>
        </div>

        {canEdit && (
          <button onClick={() => openModal()} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Tambah Muzakki
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data muzakki"
          description="Daftarkan muzakki atau donatur dengan persetujuan perlindungan data pribadi (UU PDP)."
          actionLabel={canEdit ? 'Tambah Muzakki' : undefined}
          onAction={canEdit ? () => openModal() : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6E2D8] bg-[#FAF9F5] text-left text-xs text-[#6E7E77]">
                  <th className="py-3 px-5 font-medium">Kode & Nama</th>
                  <th className="py-3 px-4 font-medium">Identitas (UU PDP)</th>
                  <th className="py-3 px-4 font-medium">Kontak</th>
                  <th className="py-3 px-4 font-medium text-right">Total Donasi</th>
                  <th className="py-3 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE9]">
                {filtered.map((m) => {
                  const reminderMsg = `Assalamu'alaikum Wr. Wb. Yth. ${m.fullName},\n\nKami dari ${orgName} mengingatkan dengan hormat mengenai jadwal penunaian zakat, infak, atau sedekah Anda. Semoga Allah SWT senantiasa melapangkan rezeki dan memberkahi keluarga Anda.\n\nJazakumullahu khairan katsiran.`;
                  return (
                    <tr key={m.id} className="hover:bg-[#F8F7F3]/60">
                      <td className="py-3 px-5">
                        <p className="font-medium text-[#182420]">{m.fullName}</p>
                        <p className="text-xs text-[#6E7E77]">
                          {m.code} · {m.muzakkiType === 'individu' ? 'Individu' : 'Lembaga'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4D5E57]">
                        <p className="font-mono">{m.nikMasked || '-'}</p>
                        <p className="text-[#6E7E77]">{m.consentAccepted ? 'Persetujuan UU PDP aktif' : 'Belum konfirmasi'}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4D5E57]">
                        <p>{showFullPhone ? m.phone || '-' : maskPhone(m.phone)}</p>
                        <p className="text-[#6E7E77]">{m.email || '-'}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-[#0F5132] tabular-nums whitespace-nowrap">
                        {formatRupiah(m.totalDonated || 0)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppUrl(m.phone || '', reminderMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F5132] border border-[#0F5132]/25 rounded-md hover:bg-[#E6F0EB]"
                            title="Kirim pengingat zakat via WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Pengingat
                          </a>
                          {canEdit && (
                            <button
                              onClick={() => openModal(m)}
                              className="p-1.5 text-[#4D5E57] hover:bg-[#F1EFE9] rounded-md cursor-pointer"
                              title="Ubah data"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Data Muzakki' : 'Tambah Muzakki Baru'}
        subtitle="Nomor NIK otomatis disamarkan sebelum disimpan sesuai prinsip perlindungan data pribadi (UU PDP)."
        onClose={() => setModalOpen(false)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSave({
              id: editing?.id,
              fullName,
              muzakkiType,
              rawNik: rawNik || undefined,
              phone,
              email,
              address,
              consentAccepted: consent,
            });
            setModalOpen(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Nama Lengkap / Lembaga</label>
              <input required type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Kategori Muzakki</label>
              <select value={muzakkiType} onChange={(e) => setMuzakkiType(e.target.value as 'individu' | 'lembaga')} className={inputClass}>
                <option value="individu">Individu</option>
                <option value="lembaga">Lembaga / Perusahaan</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>NIK (Opsional, akan disamarkan)</label>
              <input
                type="text"
                value={rawNik}
                onChange={(e) => setRawNik(e.target.value)}
                className={inputClass}
                placeholder={editing?.nikMasked || '16 digit NIK'}
              />
            </div>
            <div>
              <label className={labelClass}>No. WhatsApp / Telepon</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="08xxxxxxxxxx" />
            </div>
          </div>

          <div>
            <label className={labelClass}>Email (Opsional)</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </div>

          <div>
            <label className={labelClass}>Alamat</label>
            <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#4D5E57] cursor-pointer">
            <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#0F5132]" />
            <span>Muzakki telah menyetujui pengelolaan data pribadi secara terbatas untuk keperluan pencatatan ZIS, kuitansi, dan pelaporan sesuai UU PDP.</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" disabled={busy || !consent} className={btnPrimary}>Simpan Muzakki</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
