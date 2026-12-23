import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  LayoutDashboard,
  Calculator,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  HeartHandshake,
  FileBarChart2,
  Settings,
  LogOut,
  Menu,
  X,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { auth, logOut, parseFriendlyError } from './lib/firebase';
import {
  approveDisbursement,
  createDisbursementRequest,
  createOrUpdateMuzakki,
  createReceipt,
  disburseAtomic,
  ensureUserProfile,
  fetchAllUsers,
  fetchAuditLogs,
  fetchDisbursements,
  fetchFundAccounts,
  fetchInstitutionSettings,
  fetchLedgerEntries,
  fetchMustahik,
  fetchMustahikSurveys,
  fetchMuzakki,
  fetchParameterHistory,
  fetchPrograms,
  fetchReceipts,
  fetchZisParameters,
  initializeSystemDefaults,
  recordMustahikSurvey,
  reverseDisbursementAtomic,
  reverseReceiptAtomic,
  saveInstitutionSettings,
  saveMustahik,
  saveProgram,
  seedSampleOperationalData,
  updateUserRoleAndStatus,
  updateZisParameter,
  verifyDisbursement,
  verifyReceiptAtomic,
} from './lib/zisService';
import {
  ROLE_LABELS,
  type AppPage,
  type AuditLog,
  type Disbursement,
  type FundAccount,
  type InstitutionSetting,
  type LedgerEntry,
  type Mustahik,
  type MustahikSurvey,
  type Muzakki,
  type Program,
  type Receipt,
  type ReceiptCategory,
  type UserProfile,
  type ZisParameter,
  type ZisParameterHistory,
} from './types/zis';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastBanner, type ToastMessage } from './components/CommonUI';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { CalculatorView } from './components/CalculatorView';
import { ReceiptsView, type PrefillReceipt } from './components/ReceiptsView';
import { DisbursementsView } from './components/DisbursementsView';
import { MuzakkiView } from './components/MuzakkiView';
import { MustahikView } from './components/MustahikView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { PortalMuzakkiView } from './components/PortalMuzakkiView';

const PAGE_TITLES: Record<AppPage, string> = {
  dashboard: 'Dashboard',
  calculator: 'Kalkulator Zakat',
  receipts: 'Penerimaan ZIS',
  disbursements: 'Penyaluran & Program',
  muzakki: 'Data Muzakki',
  mustahik: 'Data Mustahik (8 Asnaf)',
  reports: 'Kas & Laporan',
  settings: 'Pengaturan & Audit',
  portal: 'Portal Muzakki',
};

function ZisAppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Domain state
  const [institution, setInstitution] = useState<InstitutionSetting | null>(null);
  const [parameters, setParameters] = useState<ZisParameter[]>([]);
  const [paramHistory, setParamHistory] = useState<ZisParameterHistory[]>([]);
  const [funds, setFunds] = useState<FundAccount[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [muzakki, setMuzakki] = useState<Muzakki[]>([]);
  const [mustahik, setMustahik] = useState<Mustahik[]>([]);
  const [surveys, setSurveys] = useState<MustahikSurvey[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [disbursements, setDisbursements] = useState<Disbursement[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [prefillReceipt, setPrefillReceipt] = useState<PrefillReceipt | null>(null);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile(
          fbUser.uid,
          fbUser.email || '',
          fbUser.displayName || fbUser.email?.split('@')[0] || 'Pengguna'
        );
        setUserProfile(profile);
        setActivePage(profile.role === 'muzakki' ? 'portal' : 'dashboard');
      } catch (err) {
        notify('error', parseFriendlyError(err));
        setUserProfile(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [notify]);

  const loadWorkspaceData = useCallback(async (profile: UserProfile) => {
    setLoadingData(true);
    try {
      const isStaff = ['admin', 'amil', 'bendahara', 'pimpinan'].includes(profile.role);

      if (!isStaff) {
        const [inst, params, progs, myMzk, myRcp] = await Promise.all([
          fetchInstitutionSettings(),
          fetchZisParameters(),
          fetchPrograms(true),
          fetchMuzakki(profile.uid),
          fetchReceipts(profile.uid),
        ]);
        setInstitution(inst);
        setParameters(params);
        setPrograms(progs);
        setMuzakki(myMzk);
        setReceipts(myRcp);
        return;
      }

      const [inst, params, pHist, fnds, progs, mzk, mst, srv, rcp, dsb, ldg] = await Promise.all([
        fetchInstitutionSettings(),
        fetchZisParameters(),
        fetchParameterHistory(),
        fetchFundAccounts(),
        fetchPrograms(false),
        fetchMuzakki(),
        fetchMustahik(),
        fetchMustahikSurveys(),
        fetchReceipts(),
        fetchDisbursements(),
        fetchLedgerEntries(),
      ]);

      setInstitution(inst);
      setParameters(params);
      setParamHistory(pHist);
      setFunds(fnds);
      setPrograms(progs);
      setMuzakki(mzk);
      setMustahik(mst);
      setSurveys(srv);
      setReceipts(rcp);
      setDisbursements(dsb);
      setLedger(ldg);

      if (profile.role === 'admin' || profile.role === 'pimpinan' || profile.role === 'bendahara') {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
      if (profile.role === 'admin') {
        const usersList = await fetchAllUsers();
        setAllUsers(usersList);
      }
    } catch (err) {
      notify('error', parseFriendlyError(err));
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    if (userProfile && userProfile.isActive) {
      loadWorkspaceData(userProfile);
    }
  }, [userProfile, loadWorkspaceData]);

  const runAction = useCallback(
    async (fn: () => Promise<void>, successMsg: string) => {
      if (!userProfile) return;
      setBusyAction(true);
      try {
        await fn();
        notify('success', successMsg);
        await loadWorkspaceData(userProfile);
      } catch (err) {
        notify('error', parseFriendlyError(err));
      } finally {
        setBusyAction(false);
      }
    },
    [userProfile, notify, loadWorkspaceData]
  );

  const navItems = useMemo(() => {
    if (!userProfile) return [];
    if (userProfile.role === 'muzakki') {
      return [
        { id: 'portal' as AppPage, label: 'Portal Muzakki', icon: Wallet },
        { id: 'calculator' as AppPage, label: 'Kalkulator Zakat', icon: Calculator },
      ];
    }
    return [
      { id: 'dashboard' as AppPage, label: 'Dashboard', icon: LayoutDashboard },
      { id: 'calculator' as AppPage, label: 'Kalkulator Zakat', icon: Calculator },
      { id: 'receipts' as AppPage, label: 'Penerimaan ZIS', icon: ArrowDownLeft },
      { id: 'disbursements' as AppPage, label: 'Penyaluran', icon: ArrowUpRight },
      { id: 'muzakki' as AppPage, label: 'Data Muzakki', icon: Users },
      { id: 'mustahik' as AppPage, label: 'Mustahik (8 Asnaf)', icon: HeartHandshake },
      { id: 'reports' as AppPage, label: 'Kas & Laporan', icon: FileBarChart2 },
      { id: 'settings' as AppPage, label: 'Pengaturan', icon: Settings },
    ];
  }, [userProfile]);

  const handleUseCalcResult = (category: ReceiptCategory, amount: number, notes: string) => {
    setPrefillReceipt({ category, amount, notes });
    if (userProfile?.role === 'muzakki') {
      setActivePage('portal');
    } else {
      setActivePage('receipts');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-xl font-semibold text-[#0F5132]">AmanahZIS</p>
          <p className="text-xs text-[#6E7E77]">Menyiapkan ruang kerja...</p>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <>
        <LoginView />
        <ToastBanner toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  if (!userProfile.isActive) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E6E2D8] rounded-xl p-8 space-y-4 text-center">
          <h2 className="text-lg font-semibold text-[#182420]">Akun Dinonaktifkan</h2>
          <p className="text-sm text-[#4D5E57]">
            Akun {userProfile.email} saat ini berstatus nonaktif. Silakan hubungi Admin lembaga untuk mengaktifkan kembali akses Anda.
          </p>
          <button
            onClick={() => logOut()}
            className="px-4 py-2 text-sm font-medium bg-[#0F5132] text-white rounded-lg cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  const orgName = institution?.name || 'Lembaga ZIS Yayasan & Pesantren';

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#182420]/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[256px] shrink-0 bg-[#0B3D26] text-white flex flex-col transition-transform lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-18 px-5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#C9A25B]/20 border border-[#C9A25B]/45 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#E5C582]" fill="none" stroke="currentColor" strokeWidth="1.6">
                <rect x="6" y="6" width="12" height="12" rx="1.5" />
                <rect x="6" y="6" width="12" height="12" rx="1.5" transform="rotate(45 12 12)" />
                <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="font-display text-lg font-bold tracking-tight text-white leading-none truncate">
                AmanahZIS
              </p>
              <p className="text-[11px] text-white/65 mt-1 truncate">{orgName}</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-white/70 hover:text-white"
            aria-label="Tutup menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActivePage(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-white/72 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E5C582]' : 'text-white/60'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3 bg-[#082F1D]/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#C9A25B]/25 border border-[#C9A25B]/45 flex items-center justify-center text-xs font-semibold text-[#F1D89F] shrink-0">
              {userProfile.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{userProfile.displayName}</p>
              <p className="text-[11px] text-white/65 truncate">{ROLE_LABELS[userProfile.role]}</p>
            </div>
          </div>
          <button
            onClick={() => logOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white/80 border border-white/15 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/85 backdrop-blur border-b border-[#E6E2D8] px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#4D5E57] hover:bg-[#EFECE4] rounded-lg cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#6E7E77] truncate hidden sm:block">
                {orgName} / {PAGE_TITLES[activePage]}
              </p>
              <h1 className="font-display text-lg font-semibold text-[#182420] truncate">
                {PAGE_TITLES[activePage]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => loadWorkspaceData(userProfile)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#4D5E57] border border-[#D3CEC0] rounded-lg hover:bg-[#F1EFE9] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1360px] w-full mx-auto">
          {loadingData && funds.length === 0 && receipts.length === 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-32 bg-white border border-[#E6E2D8] rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-64 bg-white border border-[#E6E2D8] rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <DashboardView
                  user={userProfile}
                  funds={funds}
                  receipts={receipts}
                  disbursements={disbursements}
                  muzakki={muzakki}
                  mustahik={mustahik}
                  onNavigate={setActivePage}
                  busyAction={busyAction}
                  onInitializeSystem={() =>
                    runAction(
                      () => initializeSystemDefaults(userProfile),
                      'Pos dana PSAK 409, parameter zakat, dan 5 program berhasil diaktifkan.'
                    )
                  }
                  onSeedSampleData={() =>
                    runAction(
                      () => seedSampleOperationalData(userProfile),
                      'Data contoh berhasil dimuat untuk pengujian.'
                    )
                  }
                />
              )}

              {activePage === 'calculator' && (
                <CalculatorView parameters={parameters} onUseResult={handleUseCalcResult} />
              )}

              {activePage === 'receipts' && (
                <ReceiptsView
                  user={userProfile}
                  receipts={receipts}
                  muzakki={muzakki}
                  programs={programs}
                  parameters={parameters}
                  institution={institution}
                  prefill={prefillReceipt}
                  onClearPrefill={() => setPrefillReceipt(null)}
                  busy={busyAction}
                  onCreate={(input) =>
                    runAction(
                      async () => {
                        await createReceipt(userProfile, parameters, input);
                      },
                      'Penerimaan ZIS berhasil dicatat dan menunggu verifikasi Bendahara.'
                    )
                  }
                  onVerify={(id) =>
                    runAction(
                      () => verifyReceiptAtomic(userProfile, id),
                      'Penerimaan terverifikasi. Saldo pos dana & alokasi amil telah dipisahkan.'
                    )
                  }
                  onReverse={(id, reason) =>
                    runAction(
                      () => reverseReceiptAtomic(userProfile, id, reason),
                      'Jurnal pembalik berhasil dicatat dan saldo telah disesuaikan.'
                    )
                  }
                />
              )}

              {activePage === 'disbursements' && (
                <DisbursementsView
                  user={userProfile}
                  funds={funds}
                  programs={programs}
                  mustahik={mustahik}
                  disbursements={disbursements}
                  busy={busyAction}
                  onCreateRequest={(input) =>
                    runAction(
                      async () => {
                        const bal = funds.find((f) => f.id === input.fundAccountId)?.balance || 0;
                        await createDisbursementRequest(userProfile, bal, input);
                      },
                      'Pengajuan penyaluran berhasil dikirim untuk verifikasi Bendahara.'
                    )
                  }
                  onVerify={(id, approve, reason) =>
                    runAction(
                      () => verifyDisbursement(userProfile, id, approve, reason),
                      approve
                        ? 'Pengajuan diverifikasi Bendahara dan diteruskan ke Pimpinan.'
                        : 'Pengajuan penyaluran ditolak oleh Bendahara.'
                    )
                  }
                  onApprove={(id, approve, reason) =>
                    runAction(
                      () => approveDisbursement(userProfile, id, approve, reason),
                      approve
                        ? 'Penyaluran disetujui Pimpinan dan siap dicairkan.'
                        : 'Pengajuan penyaluran ditolak oleh Pimpinan.'
                    )
                  }
                  onDisburse={(id, note, date) =>
                    runAction(
                      () => disburseAtomic(userProfile, id, note, date),
                      'Pencairan berhasil dicatat beserta jurnal keluar dan riwayat mustahik.'
                    )
                  }
                  onReverse={(id, reason) =>
                    runAction(
                      () => reverseDisbursementAtomic(userProfile, id, reason),
                      'Jurnal pembalik penyaluran berhasil diproses.'
                    )
                  }
                  onSaveProgram={(input) =>
                    runAction(
                      async () => {
                        await saveProgram(userProfile, input);
                      },
                      'Data program penyaluran berhasil disimpan.'
                    )
                  }
                />
              )}

              {activePage === 'muzakki' && (
                <MuzakkiView
                  user={userProfile}
                  muzakki={muzakki}
                  institution={institution}
                  busy={busyAction}
                  onSave={(input) =>
                    runAction(
                      async () => {
                        await createOrUpdateMuzakki(userProfile, input);
                      },
                      'Data muzakki berhasil disimpan.'
                    )
                  }
                />
              )}

              {activePage === 'mustahik' && (
                <MustahikView
                  user={userProfile}
                  mustahik={mustahik}
                  surveys={surveys}
                  busy={busyAction}
                  onSave={(input) =>
                    runAction(
                      async () => {
                        await saveMustahik(userProfile, input);
                      },
                      'Data mustahik berhasil disimpan.'
                    )
                  }
                  onRecordSurvey={(input) =>
                    runAction(
                      () => recordMustahikSurvey(userProfile, input),
                      'Hasil survei kelayakan mustahik berhasil disimpan.'
                    )
                  }
                />
              )}

              {activePage === 'reports' && (
                <ReportsView funds={funds} ledger={ledger} institution={institution} />
              )}

              {activePage === 'settings' && (
                <SettingsView
                  user={userProfile}
                  institution={institution}
                  parameters={parameters}
                  paramHistory={paramHistory}
                  users={allUsers}
                  auditLogs={auditLogs}
                  busy={busyAction}
                  onSaveInstitution={(data) =>
                    runAction(
                      () => saveInstitutionSettings(userProfile, data),
                      'Profil lembaga berhasil diperbarui.'
                    )
                  }
                  onUpdateParameter={(param, newVal, reason) =>
                    runAction(
                      () => updateZisParameter(userProfile, param, newVal, reason),
                      'Parameter syariah diperbarui dan tercatat pada riwayat perubahan.'
                    )
                  }
                  onUpdateUserRole={(uid, role, isActive) =>
                    runAction(
                      () => updateUserRoleAndStatus(userProfile, uid, role, isActive),
                      'Peran pengguna berhasil diperbarui.'
                    )
                  }
                />
              )}

              {activePage === 'portal' && (
                <PortalMuzakkiView
                  user={userProfile}
                  muzakkiProfile={muzakki[0] || null}
                  receipts={receipts}
                  programs={programs}
                  institution={institution}
                  prefill={prefillReceipt}
                  onClearPrefill={() => setPrefillReceipt(null)}
                  onNavigate={setActivePage}
                  busy={busyAction}
                  onEnsureMuzakki={async (phone, address) => {
                    const id = await createOrUpdateMuzakki(userProfile, {
                      fullName: userProfile.displayName,
                      muzakkiType: 'individu',
                      phone,
                      email: userProfile.email,
                      address,
                      consentAccepted: true,
                      ownerUid: userProfile.uid,
                    });
                    const refreshed = await fetchMuzakki(userProfile.uid);
                    setMuzakki(refreshed);
                    return (
                      refreshed.find((m) => m.id === id) || {
                        id,
                        code: '',
                        fullName: userProfile.displayName,
                        muzakkiType: 'individu',
                        phone,
                        email: userProfile.email,
                        address,
                        ownerUid: userProfile.uid,
                        consentAccepted: true,
                        totalDonated: 0,
                        createdByUid: userProfile.uid,
                        createdAt: null,
                        updatedAt: null,
                      }
                    );
                  }}
                  onSubmitPayment={(input) =>
                    runAction(
                      async () => {
                        await createReceipt(userProfile, parameters, input);
                      },
                      'Konfirmasi pembayaran berhasil dikirim. Menunggu verifikasi Bendahara.'
                    )
                  }
                />
              )}
            </>
          )}
        </main>
      </div>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ZisAppContent />
    </ErrorBoundary>
  );
}
