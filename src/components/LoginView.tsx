import React, { useState } from 'react';
import { ShieldCheck, Scale, BookOpenCheck, ArrowRight } from 'lucide-react';
import { signInWithGoogle, parseFriendlyError } from '../lib/firebase';

export function LoginView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] grid lg:grid-cols-2">
      {/* Left Architectural Visual */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0F5132]">
        <img
          src="/src/assets/images/pesantren_courtyard_login_1798020517258.jpg"
          alt="Halaman masjid dan pesantren bernuansa krem dan hijau zamrud"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B3D26]/90 via-[#0F5132]/35 to-[#0B3D26]/30" />

        <div className="relative z-10 p-10">
          <p className="font-display text-xl font-bold tracking-tight text-white">AmanahZIS</p>
        </div>

        <div className="relative z-10 p-10 max-w-lg space-y-3 text-white">
          <h2 className="font-display text-3xl font-semibold leading-tight">
            Tata kelola zakat, infak, dan shodaqoh yang tertib dan mudah diaudit.
          </h2>
          <p className="text-sm text-white/85 leading-relaxed">
            Memisahkan pencatatan Dana Zakat, Infak/Sedekah, dan Dana Amil secara disiplin untuk mendukung amanah yayasan, pesantren, dan lembaga pendidikan.
          </p>
          <p className="text-xs text-white/75 pt-2">
            UU No. 23 Tahun 2011 · PP No. 14 Tahun 2014 · PSAK 409 · UU PDP
          </p>
        </div>
      </div>

      {/* Right Sign-in Panel */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="w-full max-w-md mx-auto space-y-8">
          <div className="space-y-2">
            <p className="lg:hidden font-display text-xl font-bold text-[#0F5132]">AmanahZIS</p>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#182420]">
              Masuk ke Sistem ZIS
            </h1>
            <p className="text-sm text-[#4D5E57] leading-relaxed">
              Gunakan akun Google terverifikasi untuk mengakses dashboard sesuai peran Anda (Admin, Amil, Bendahara, Pimpinan, atau Muzakki).
            </p>
          </div>

          <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-5">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                {error}
              </div>
            )}

            <button
              onClick={handleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3D26] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span>{loading ? 'Menghubungkan akun...' : 'Masuk dengan Google'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>

            <p className="text-xs text-[#6E7E77] leading-relaxed">
              Pendaftar baru otomatis diarahkan sebagai <strong>Muzakki / Donatur</strong>. Admin lembaga dapat menetapkan peran Amil, Bendahara, atau Pimpinan melalui menu Pengaturan.
            </p>
          </div>

          <div className="grid gap-4 pt-2 border-t border-[#E6E2D8]">
            <div className="flex items-start gap-3">
              <Scale className="w-4 h-4 text-[#0F5132] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-[#182420]">Pemisahan Pos Dana Otomatis</p>
                <p className="text-xs text-[#6E7E77]">Zakat, Infak Tidak Terikat, Infak Terikat, dan Dana Amil tercatat terpisah.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BookOpenCheck className="w-4 h-4 text-[#0F5132] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-[#182420]">Jurnal Permanen & Pembalik</p>
                <p className="text-xs text-[#6E7E77]">Transaksi terverifikasi tidak dapat dihapus dan setiap koreksi memiliki jejak audit.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#0F5132] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-[#182420]">Perlindungan Data Pribadi</p>
                <p className="text-xs text-[#6E7E77]">Akses berbasis peran dengan penyamaran NIK sesuai prinsip UU PDP.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
