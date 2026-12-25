import React, { useState, useEffect, useMemo } from 'react';
import {
  Home,
  Users,
  Mail,
  Receipt,
  CreditCard,
  FileText,
  Plus,
  Search,
  Send,
  Eye,
  Check,
  CheckCircle2,
  AlertCircle,
  Clock,
  Calendar,
  Upload,
  Lock,
  Unlock,
  X,
  Menu,
  Building2,
  Printer,
  Database,
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, onSnapshot, setDoc } from 'firebase/firestore';

// Konfigurasi & Inisialisasi Firebase Firestore (disatukan agar jalan di 1 file)
const firebaseConfig = {
  apiKey: 'AIzaSyDKldrmkqoyarQ60HwwwwmFNfNcIbKiNN8',
  authDomain: 'iuranc10kc11b.firebaseapp.com',
  projectId: 'iuranc10kc11b',
  storageBucket: 'iuranc10kc11b.firebasestorage.app',
  messagingSenderId: '132687478249',
  appId: '1:132687478249:web:084261392d0ecc3696df78',
  measurementId: 'G-6TJD3E54MW',
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

// Konstanta Tarif Iuran Warga GCC 2 Blok C
const TARIF = {
  keamanan: 40000,
  sampah: 25000,
  kasGang: 5000,
  kasRT: 5000,
  rukem: 5000,
};

const TOTAL_DIISI =
  TARIF.keamanan + TARIF.sampah + TARIF.kasGang + TARIF.kasRT + TARIF.rukem; // Rp 80.000
const TOTAL_KOSONG = TARIF.keamanan + TARIF.kasGang; // Rp 45.000

const PIN_PENGURUS_DEFAULT = '1234';
const STORAGE_KEY_WARGA = 'gcc2_warga_v2';
const STORAGE_KEY_TAGIHAN = 'gcc2_tagihan_v2';
const STORAGE_KEY_LOGS = 'gcc2_email_logs_v2';
const STORAGE_KEY_PENGELUARAN = 'gcc2_pengeluaran_kas_v1';

const REKENING_BENDAHARA = {
  bank: 'BCA',
  noRek: '7120-8899-4411',
  atasNama: 'Bendahara Gang C10/C11 GCC 2',
  catatan: 'Harap cantumkan No. Rumah pada berita transfer',
};

// Helper format Rupiah
const formatRp = (num) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(num || 0);
};

// Helper periode bulan berjalan (YYYY-MM)
const getCurrentPeriode = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const formatPeriodeLabel = (periode) => {
  if (!periode) return '-';
  const [y, m] = periode.split('-');
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${bulan[parseInt(m, 10) - 1] || m} ${y}`;
};

// Data contoh awal
const createSampleData = () => {
  const periode = getCurrentPeriode();
  const sampleWarga = [
    {
      id: 'w-1',
      nama: 'Budi Santoso',
      email: 'budi.santoso@email.com',
      noHp: '081234567890',
      gang: 'Gang C10 Kecil',
      noRumah: 'C10/01',
      statusRumah: 'Diisi',
      alamatTinggal: 'Perumahan GCC 2 Blok C10 No. 01, Kedungwaringin',
      fotoKK: 'KK_BudiSantoso.jpg',
      fotoKTP: 'KTP_BudiSantoso.jpg',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'w-2',
      nama: 'Siti Aminah',
      email: 'siti.aminah@email.com',
      noHp: '081298765432',
      gang: 'Gang C10 Kecil',
      noRumah: 'C10/04',
      statusRumah: 'Kosong',
      alamatTinggal: 'Jl. Melati No. 12, Cikarang Utara',
      fotoKK: 'KK_SitiAminah.jpg',
      fotoKTP: 'KTP_SitiAminah.jpg',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'w-3',
      nama: 'Andi Wijaya',
      email: 'andi.wijaya@email.com',
      noHp: '085611223344',
      gang: 'Gang C11 Besar',
      noRumah: 'C11/02',
      statusRumah: 'Diisi',
      alamatTinggal: 'Perumahan GCC 2 Blok C11 No. 02, Kedungwaringin',
      fotoKK: 'KK_AndiWijaya.jpg',
      fotoKTP: 'KTP_AndiWijaya.jpg',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'w-4',
      nama: 'Dewi Lestari',
      email: 'dewi.lestari@email.com',
      noHp: '081355667788',
      gang: 'Gang C11 Besar',
      noRumah: 'C11/09',
      statusRumah: 'Diisi',
      alamatTinggal: 'Perumahan GCC 2 Blok C11 No. 09, Kedungwaringin',
      fotoKK: 'KK_DewiLestari.jpg',
      fotoKTP: 'KTP_DewiLestari.jpg',
      createdAt: new Date().toISOString(),
    },
  ];

  const sampleTagihan = [
    {
      id: `t-w-1-${periode}`,
      wargaId: 'w-1',
      periode,
      rincian: { ...TARIF },
      total: TOTAL_DIISI,
      statusPembayaran: 'Lunas',
      metodeBayar: 'Transfer BCA',
      tanggalBayar: new Date().toISOString(),
      buktiTransfer: 'bukti_budi_c10.jpg',
      catatan: 'Sudah transfer pagi ini',
    },
    {
      id: `t-w-2-${periode}`,
      wargaId: 'w-2',
      periode,
      rincian: {
        keamanan: TARIF.keamanan,
        sampah: 0,
        kasGang: TARIF.kasGang,
        kasRT: 0,
        rukem: 0,
      },
      total: TOTAL_KOSONG,
      statusPembayaran: 'Belum Lunas',
      metodeBayar: '',
      tanggalBayar: '',
      buktiTransfer: '',
      catatan: '',
    },
    {
      id: `t-w-3-${periode}`,
      wargaId: 'w-3',
      periode,
      rincian: { ...TARIF },
      total: TOTAL_DIISI,
      statusPembayaran: 'Menunggu Verifikasi',
      metodeBayar: 'QRIS / Mandiri',
      tanggalBayar: new Date().toISOString(),
      buktiTransfer: 'bukti_andi_c11.jpg',
      catatan: 'Mohon dicek ya pak RT',
    },
    {
      id: `t-w-4-${periode}`,
      wargaId: 'w-4',
      periode,
      rincian: { ...TARIF },
      total: TOTAL_DIISI,
      statusPembayaran: 'Belum Lunas',
      metodeBayar: '',
      tanggalBayar: '',
      buktiTransfer: '',
      catatan: '',
    },
  ];

  const sampleLogs = [
    {
      id: 'log-1',
      wargaId: 'w-2',
      nama: 'Siti Aminah',
      email: 'siti.aminah@email.com',
      noRumah: 'C10/04',
      periode,
      total: TOTAL_KOSONG,
      sentAt: new Date().toISOString(),
      status: 'Reminder Tagihan Terkirim',
    },
    {
      id: 'log-2',
      wargaId: 'w-1',
      nama: 'Budi Santoso',
      email: 'budi.santoso@email.com',
      noRumah: 'C10/01',
      periode,
      total: TOTAL_DIISI,
      sentAt: new Date().toISOString(),
      status: 'Email Terima Kasih Terkirim',
    },
  ];

  return { sampleWarga, sampleTagihan, sampleLogs };
};

export default function App() {
  // Mode tampilan: 'admin' (Monitoring Semua) atau 'warga' (Portal Warga)
  const [roleMode, setRoleMode] = useState('admin');
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // State data utama (tersimpan di localStorage)
  const [wargaList, setWargaList] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_WARGA);
      return saved ? JSON.parse(saved) : createSampleData().sampleWarga;
    } catch {
      return createSampleData().sampleWarga;
    }
  });

  const [tagihanList, setTagihanList] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TAGIHAN);
      return saved ? JSON.parse(saved) : createSampleData().sampleTagihan;
    } catch {
      return createSampleData().sampleTagihan;
    }
  });

  const [emailLogs, setEmailLogs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LOGS);
      return saved ? JSON.parse(saved) : createSampleData().sampleLogs;
    } catch {
      return createSampleData().sampleLogs;
    }
  });

  const [pengeluaranList, setPengeluaranList] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PENGELUARAN);
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 'exp-1',
              tanggal: new Date().toISOString().slice(0, 10),
              keterangan: 'Beli Lampu Jalan Gang C10 (2 pcs)',
              nominal: 65000,
              buktiNama: 'nota_lampu_c10.jpg',
              buktiDataUrl: '',
              createdAt: new Date().toISOString(),
            },
          ];
    } catch {
      return [];
    }
  });

  // State filter & pilihan
  const [selectedPeriode, setSelectedPeriode] = useState(getCurrentPeriode());
  const [filterGang, setFilterGang] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWargaId, setSelectedWargaId] = useState(() => wargaList[0]?.id || '');

  // State akses pengurus (PIN untuk fitur Reminder & Konfirmasi)
  const [isPengurusUnlocked, setIsPengurusUnlocked] = useState(false);
  const [pinModal, setPinModal] = useState({ open: false, onSuccess: null });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // State modal
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [detailWargaModal, setDetailWargaModal] = useState(null);
  const [bayarModal, setBayarModal] = useState(null);
  const [kuitansiModal, setKuitansiModal] = useState(null);
  const [emailModal, setEmailModal] = useState(null);
  const [pengeluaranModal, setPengeluaranModal] = useState(false);
  const [previewBuktiModal, setPreviewBuktiModal] = useState(null);

  // State form pengeluaran kas gang (Khusus Pengurus)
  const [newPengeluaran, setNewPengeluaran] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    keterangan: '',
    nominal: '',
    buktiNama: '',
    buktiDataUrl: '',
  });

  // State form pembayaran warga / pengurus
  const [metodeBayar, setMetodeBayar] = useState('Transfer BCA');
  const [catatanBayar, setCatatanBayar] = useState('');
  const [buktiFileName, setBuktiFileName] = useState('');
  const [buktiDataUrl, setBuktiDataUrl] = useState('');

  // State form pendaftaran warga baru
  const [newWarga, setNewWarga] = useState({
    nama: '',
    email: '',
    noHp: '',
    gang: 'Gang C10 Kecil',
    noRumah: '',
    statusRumah: 'Diisi',
    alamatTinggal: '',
    fotoKK: '',
    fotoKTP: '',
  });

  // Toast notifikasi
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Sinkronisasi real-time dengan Firebase Firestore
  useEffect(() => {
    const syncRef = doc(db, 'iuran_gcc2', 'main_state');
    const unsubscribe = onSnapshot(
      syncRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (Array.isArray(data.wargaList)) setWargaList(data.wargaList);
          if (Array.isArray(data.tagihanList)) setTagihanList(data.tagihanList);
          if (Array.isArray(data.emailLogs)) setEmailLogs(data.emailLogs);
          if (Array.isArray(data.pengeluaranList)) setPengeluaranList(data.pengeluaranList);
        }
      },
      (err) => {
        console.warn('Mode lokal aktif (Firestore belum siap):', err.message);
      }
    );
    return () => unsubscribe();
  }, []);

  const saveToFirestore = (patch) => {
    try {
      const syncRef = doc(db, 'iuran_gcc2', 'main_state');
      setDoc(syncRef, patch, { merge: true }).catch(() => {});
    } catch {
      // Abaikan jika Firestore belum diaktifkan
    }
  };

  // Simpan otomatis ke localStorage & Firestore
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_WARGA, JSON.stringify(wargaList));
      saveToFirestore({ wargaList });
    } catch {
      // Abaikan jika storage penuh
    }
  }, [wargaList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TAGIHAN, JSON.stringify(tagihanList));
      saveToFirestore({ tagihanList });
    } catch {
      // Abaikan
    }
  }, [tagihanList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(emailLogs));
      saveToFirestore({ emailLogs });
    } catch {
      // Abaikan
    }
  }, [emailLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PENGELUARAN, JSON.stringify(pengeluaranList));
      saveToFirestore({ pengeluaranList });
    } catch {
      // Abaikan
    }
  }, [pengeluaranList]);

  // Pastikan warga yang dipilih tetap valid
  useEffect(() => {
    if (!selectedWargaId && wargaList.length > 0) {
      setSelectedWargaId(wargaList[0].id);
    }
  }, [wargaList, selectedWargaId]);

  const isAdmin = roleMode === 'admin';
  const currentWarga = useMemo(
    () => wargaList.find((w) => w.id === selectedWargaId) || wargaList[0] || null,
    [wargaList, selectedWargaId]
  );

  // Guard PIN Pengurus
  const requirePengurus = (action) => {
    if (isPengurusUnlocked) {
      action();
    } else {
      setPinInput('');
      setPinError('');
      setPinModal({ open: true, onSuccess: action });
    }
  };

  const handleSubmitPin = (e) => {
    e.preventDefault();
    if (pinInput.trim() === PIN_PENGURUS_DEFAULT) {
      setIsPengurusUnlocked(true);
      const callback = pinModal.onSuccess;
      setPinModal({ open: false, onSuccess: null });
      setPinInput('');
      setPinError('');
      showToast('Akses Pengurus dibuka.');
      if (callback) callback();
    } else {
      setPinError('PIN salah. Gunakan PIN default: 1234');
    }
  };

  // Buat tagihan otomatis untuk periode tertentu jika belum ada
  const ensureTagihanForPeriode = (periode) => {
    setTagihanList((prev) => {
      const existingKeys = new Set(prev.map((t) => `${t.wargaId}_${t.periode}`));
      const additions = [];
      wargaList.forEach((w) => {
        if (!existingKeys.has(`${w.id}_${periode}`)) {
          const isDiisi = w.statusRumah === 'Diisi';
          additions.push({
            id: `t-${w.id}-${periode}`,
            wargaId: w.id,
            periode,
            rincian: isDiisi
              ? { ...TARIF }
              : {
                  keamanan: TARIF.keamanan,
                  sampah: 0,
                  kasGang: TARIF.kasGang,
                  kasRT: 0,
                  rukem: 0,
                },
            total: isDiisi ? TOTAL_DIISI : TOTAL_KOSONG,
            statusPembayaran: 'Belum Lunas',
            metodeBayar: '',
            tanggalBayar: '',
            buktiTransfer: '',
            catatan: '',
          });
        }
      });
      return additions.length > 0 ? [...additions, ...prev] : prev;
    });
  };

  // Gabungkan warga & tagihan untuk periode terpilih
  const rowsPeriode = useMemo(() => {
    return wargaList
      .map((warga) => {
        const tagihan =
          tagihanList.find((t) => t.wargaId === warga.id && t.periode === selectedPeriode) || {
            id: `t-${warga.id}-${selectedPeriode}`,
            wargaId: warga.id,
            periode: selectedPeriode,
            rincian:
              warga.statusRumah === 'Diisi'
                ? { ...TARIF }
                : {
                    keamanan: TARIF.keamanan,
                    sampah: 0,
                    kasGang: TARIF.kasGang,
                    kasRT: 0,
                    rukem: 0,
                  },
            total: warga.statusRumah === 'Diisi' ? TOTAL_DIISI : TOTAL_KOSONG,
            statusPembayaran: 'Belum Lunas',
            metodeBayar: '',
            tanggalBayar: '',
            buktiTransfer: '',
            catatan: '',
          };
        return { warga, tagihan };
      })
      .filter(({ warga, tagihan }) => {
        if (filterGang !== 'Semua' && warga.gang !== filterGang) return false;
        if (filterStatus !== 'Semua' && tagihan.statusPembayaran !== filterStatus) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            warga.nama.toLowerCase().includes(q) ||
            warga.noRumah.toLowerCase().includes(q) ||
            warga.email.toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [wargaList, tagihanList, selectedPeriode, filterGang, filterStatus, searchQuery]);

  // Statistik ringkas
  const stats = useMemo(() => {
    const allRows = wargaList.map((w) => {
      const t = tagihanList.find((item) => item.wargaId === w.id && item.periode === selectedPeriode);
      return {
        warga: w,
        total: t ? t.total : w.statusRumah === 'Diisi' ? TOTAL_DIISI : TOTAL_KOSONG,
        status: t ? t.statusPembayaran : 'Belum Lunas',
      };
    });

    const totalTarget = allRows.reduce((sum, r) => sum + r.total, 0);
    const totalTerkumpul = allRows
      .filter((r) => r.status === 'Lunas')
      .reduce((sum, r) => sum + r.total, 0);
    const countLunas = allRows.filter((r) => r.status === 'Lunas').length;
    const countPending = allRows.filter((r) => r.status === 'Menunggu Verifikasi').length;
    const countBelum = allRows.filter((r) => r.status === 'Belum Lunas').length;

    return {
      totalWarga: wargaList.length,
      totalTarget,
      totalTerkumpul,
      countLunas,
      countPending,
      countBelum,
      persenLunas: totalTarget > 0 ? Math.round((totalTerkumpul / totalTarget) * 100) : 0,
    };
  }, [wargaList, tagihanList, selectedPeriode]);

  // Saldo Kas Gang otomatis (Pemasukan Kas Gang dari semua tagihan Lunas - Total Pengeluaran)
  const kasGangStats = useMemo(() => {
    const pemasukan = tagihanList
      .filter((t) => t.statusPembayaran === 'Lunas')
      .reduce((sum, t) => sum + (t.rincian?.kasGang ?? TARIF.kasGang), 0);
    const pengeluaran = pengeluaranList.reduce(
      (sum, item) => sum + (Number(item.nominal) || 0),
      0
    );
    return {
      pemasukan,
      pengeluaran,
      saldoAkhir: pemasukan - pengeluaran,
    };
  }, [tagihanList, pengeluaranList]);

  // Menu navigasi
  const menuItems = useMemo(() => {
    if (isAdmin) {
      return [
        { id: 'dashboard', label: 'Monitoring Iuran', icon: Home },
        { id: 'warga', label: 'Data Warga', icon: Users },
        { id: 'reminder', label: 'Reminder Email (Pengurus)', icon: Mail },
      ];
    }
    return [
      { id: 'dashboard', label: 'Tagihan Rumah Saya', icon: Receipt },
      { id: 'kasgang', label: 'Kas Gang & Pengeluaran', icon: CreditCard },
      { id: 'riwayat', label: 'Riwayat & Kuitansi', icon: FileText },
    ];
  }, [isAdmin]);

  // Handlers
  const handleFileRead = (e, onDone) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onDone(file.name, reader.result);
    reader.readAsDataURL(file);
  };

  const handleRegisterWarga = (e) => {
    e.preventDefault();
    if (!newWarga.nama || !newWarga.email || !newWarga.noRumah) {
      showToast('Mohon lengkapi Nama, Email, dan No. Rumah.', 'error');
      return;
    }

    const id = `w-${Date.now()}`;
    const wargaBaru = {
      ...newWarga,
      id,
      createdAt: new Date().toISOString(),
    };
    const isDiisi = wargaBaru.statusRumah === 'Diisi';
    const tagihanBaru = {
      id: `t-${id}-${selectedPeriode}`,
      wargaId: id,
      periode: selectedPeriode,
      rincian: isDiisi
        ? { ...TARIF }
        : {
            keamanan: TARIF.keamanan,
            sampah: 0,
            kasGang: TARIF.kasGang,
            kasRT: 0,
            rukem: 0,
          },
      total: isDiisi ? TOTAL_DIISI : TOTAL_KOSONG,
      statusPembayaran: 'Belum Lunas',
      metodeBayar: '',
      tanggalBayar: '',
      buktiTransfer: '',
      catatan: '',
    };

    setWargaList((prev) => [wargaBaru, ...prev]);
    setTagihanList((prev) => [tagihanBaru, ...prev]);
    setNewWarga({
      nama: '',
      email: '',
      noHp: '',
      gang: 'Gang C10 Kecil',
      noRumah: '',
      statusRumah: 'Diisi',
      alamatTinggal: '',
      fotoKK: '',
      fotoKTP: '',
    });
    setShowRegisterModal(false);
    showToast(`Warga ${wargaBaru.nama} (${wargaBaru.noRumah}) berhasil didaftarkan!`);
  };

  const handleSubmitPembayaran = (e) => {
    e.preventDefault();
    if (!bayarModal) return;

    const statusBaru = isAdmin ? 'Lunas' : 'Menunggu Verifikasi';
    const exists = tagihanList.some((t) => t.id === bayarModal.id);

    const updatedRecord = {
      ...bayarModal,
      statusPembayaran: statusBaru,
      metodeBayar,
      catatan: catatanBayar,
      tanggalBayar: new Date().toISOString(),
      buktiTransfer: buktiFileName || bayarModal.buktiTransfer || 'bukti_transfer.jpg',
      buktiDataUrl: buktiDataUrl || bayarModal.buktiDataUrl || '',
    };

    if (exists) {
      setTagihanList((prev) => prev.map((t) => (t.id === bayarModal.id ? updatedRecord : t)));
    } else {
      setTagihanList((prev) => [updatedRecord, ...prev]);
    }

    if (statusBaru === 'Lunas') {
      const targetWarga = wargaList.find((w) => w.id === bayarModal.wargaId);
      if (targetWarga) {
        setEmailLogs((prev) => [
          {
            id: `log-thanks-${Date.now()}`,
            wargaId: targetWarga.id,
            nama: targetWarga.nama,
            email: targetWarga.email,
            noRumah: targetWarga.noRumah,
            periode: bayarModal.periode,
            total: bayarModal.total,
            sentAt: new Date().toISOString(),
            status: 'Email Terima Kasih Terkirim',
          },
          ...prev,
        ]);
      }
      showToast('Pembayaran dicatat Lunas & Email Terima Kasih telah dikirim!');
    } else {
      showToast('Bukti transfer berhasil dikirim. Menunggu konfirmasi Pengurus.');
    }

    setBayarModal(null);
    setCatatanBayar('');
    setBuktiFileName('');
    setBuktiDataUrl('');
  };

  // Konfirmasi pembayaran oleh pengurus + otomatis kirim Email Terima Kasih
  const handleVerifikasiPembayaran = (tagihanId, statusBaru) => {
    const targetTagihan = tagihanList.find((t) => t.id === tagihanId);
    const targetWarga = targetTagihan
      ? wargaList.find((w) => w.id === targetTagihan.wargaId)
      : null;

    setTagihanList((prev) =>
      prev.map((t) => (t.id === tagihanId ? { ...t, statusPembayaran: statusBaru } : t))
    );

    if (statusBaru === 'Lunas' && targetTagihan && targetWarga) {
      const thankYouLog = {
        id: `log-thanks-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        wargaId: targetWarga.id,
        nama: targetWarga.nama,
        email: targetWarga.email,
        noRumah: targetWarga.noRumah,
        periode: targetTagihan.periode,
        total: targetTagihan.total,
        sentAt: new Date().toISOString(),
        status: 'Email Terima Kasih Terkirim',
      };
      setEmailLogs((prev) => [thankYouLog, ...prev]);
      showToast(
        `Pembayaran ${targetWarga.nama} dikonfirmasi Lunas & Email Terima Kasih telah dikirim ke ${targetWarga.email}!`
      );
    } else {
      showToast(`Status tagihan diperbarui menjadi ${statusBaru}.`);
    }
  };

  const handleSendReminders = () => {
    if (!emailModal?.recipients?.length) return;
    const newLogs = emailModal.recipients.map(({ warga, tagihan }, idx) => ({
      id: `log-rem-${Date.now()}-${idx}`,
      wargaId: warga.id,
      nama: warga.nama,
      email: warga.email,
      noRumah: warga.noRumah,
      periode: tagihan.periode,
      total: tagihan.total,
      sentAt: new Date().toISOString(),
      status: 'Reminder Tagihan Terkirim',
    }));
    setEmailLogs((prev) => [...newLogs, ...prev]);
    setEmailModal(null);
    showToast(`${newLogs.length} email pengingat tagihan berhasil dikirim!`);
  };

  const handleAddPengeluaran = (e) => {
    e.preventDefault();
    const nominalNum = Number(newPengeluaran.nominal);
    if (!newPengeluaran.keterangan.trim() || !nominalNum || nominalNum <= 0) {
      showToast('Isi keterangan dan nominal pengeluaran dengan benar.', 'error');
      return;
    }
    if (!newPengeluaran.buktiNama) {
      showToast('Wajib melampirkan bukti foto pengeluaran.', 'error');
      return;
    }
    const item = {
      id: `exp-${Date.now()}`,
      tanggal: newPengeluaran.tanggal || new Date().toISOString().slice(0, 10),
      keterangan: newPengeluaran.keterangan.trim(),
      nominal: nominalNum,
      buktiNama: newPengeluaran.buktiNama,
      buktiDataUrl: newPengeluaran.buktiDataUrl,
      createdAt: new Date().toISOString(),
    };
    setPengeluaranList((prev) => [item, ...prev]);
    setNewPengeluaran({
      tanggal: new Date().toISOString().slice(0, 10),
      keterangan: '',
      nominal: '',
      buktiNama: '',
      buktiDataUrl: '',
    });
    setPengeluaranModal(false);
    showToast('Pengeluaran kas gang berhasil dicatat & saldo otomatis diperbarui!');
  };

  const handleCopyRekening = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(REKENING_BENDAHARA.noRek.replace(/-/g, '')).catch(() => {});
    }
    showToast(`No. Rekening ${REKENING_BENDAHARA.bank} disalin!`);
  };

  const handleLoadSampleData = () => {
    const { sampleWarga, sampleTagihan, sampleLogs } = createSampleData();
    setWargaList(sampleWarga);
    setTagihanList(sampleTagihan);
    setEmailLogs(sampleLogs);
    setSelectedWargaId(sampleWarga[0].id);
    showToast('Data contoh berhasil dimuat ulang.');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-emerald-700 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-gradient-to-b from-emerald-900 to-teal-900 text-white shrink-0">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight">Iuran Warga GCC 2</h1>
              <p className="text-[11px] text-emerald-200">Blok C • Gang C10 & C11</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'reminder') {
                    requirePengurus(() => setActiveMenu('reminder'));
                  } else {
                    setActiveMenu(item.id);
                  }
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-white text-emerald-900 shadow-sm'
                    : 'text-emerald-100 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="bg-white/10 rounded-xl p-3 mb-3">
            <div className="text-xs font-semibold text-white truncate">
              {isAdmin ? 'Mode Monitoring Publik' : currentWarga?.nama || 'Belum Ada Warga'}
            </div>
            <div className="text-[11px] text-emerald-200 truncate">
              {isAdmin
                ? 'Akses terbuka semua pengurus & warga'
                : currentWarga
                ? `${currentWarga.gang} • ${currentWarga.noRumah}`
                : 'Belum ada data warga'}
            </div>
          </div>
          {isAdmin && (
            <button
              onClick={() => setShowRegisterModal(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-semibold transition shadow-sm"
            >
              <Plus className="w-4 h-4" /> Daftar Warga Baru
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h2 className="font-bold text-slate-900 text-sm sm:text-base leading-tight">
                  {isAdmin ? 'Dashboard Monitoring Iuran' : 'Portal Iuran Warga'}
                </h2>
                <p className="text-[11px] text-slate-500 hidden sm:block">
                  Terbit tgl 1 • Jatuh tempo tgl 10 setiap bulan
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Role Switcher */}
              <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  onClick={() => {
                    setRoleMode('admin');
                    setActiveMenu('dashboard');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    isAdmin
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Monitoring / Pengurus
                </button>
                <button
                  onClick={() => {
                    setRoleMode('warga');
                    setActiveMenu('dashboard');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    !isAdmin
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Portal Warga
                </button>
              </div>

              {isAdmin && (
                <button
                  onClick={handleLoadSampleData}
                  title="Muat Ulang Data Contoh"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Database className="w-3.5 h-3.5" /> Demo
                </button>
              )}
            </div>
          </div>

          {/* Mobile Drawer Menu */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'reminder') {
                        requirePengurus(() => {
                          setActiveMenu('reminder');
                          setMobileMenuOpen(false);
                        });
                      } else {
                        setActiveMenu(item.id);
                        setMobileMenuOpen(false);
                      }
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      activeMenu === item.id
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
              {isAdmin && (
                <button
                  onClick={() => {
                    setShowRegisterModal(true);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm bg-emerald-600 text-white font-semibold"
                >
                  <Plus className="w-4 h-4" /> Daftar Warga Baru
                </button>
              )}
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* ===================== MODE MONITORING / PENGURUS ===================== */}
          {isAdmin && activeMenu === 'dashboard' && (
            <>
              {/* Kartu Statistik */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                    <span>Total Warga Terdaftar</span>
                    <Users className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">
                    {stats.totalWarga} Rumah
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Gang C10 Kecil & C11 Besar
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                    <span>Dana Terkumpul ({formatPeriodeLabel(selectedPeriode)})</span>
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-emerald-700">
                    {formatRp(stats.totalTerkumpul)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Dari target {formatRp(stats.totalTarget)} ({stats.persenLunas}%)
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                    <span>Lunas / Menunggu</span>
                    <CheckCircle2 className="w-4 h-4 text-teal-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">
                    {stats.countLunas}{' '}
                    <span className="text-sm font-semibold text-amber-600">
                      / {stats.countPending} pending
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Segera konfirmasi bukti transfer
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                    <span>Belum Lunas</span>
                    <Clock className="w-4 h-4 text-rose-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-rose-600">
                    {stats.countBelum} Rumah
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Jatuh tempo tgl 10
                  </div>
                </div>
              </div>

              {/* Ringkasan Saldo Akhir Kas Gang & Input Pengeluaran Pengurus */}
              <div className="bg-gradient-to-r from-teal-900 to-emerald-800 text-white rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-emerald-200 font-medium">
                    Sisa Saldo Akhir Kas Gang (Otomatis)
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold mt-1">
                    {formatRp(kasGangStats.saldoAkhir)}
                  </div>
                  <div className="mt-1 text-[11px] text-emerald-100 flex flex-wrap gap-3">
                    <span>Pemasukan Kas Gang: +{formatRp(kasGangStats.pemasukan)}</span>
                    <span>Pengeluaran: -{formatRp(kasGangStats.pengeluaran)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => requirePengurus(() => setPengeluaranModal(true))}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-xs font-bold shadow-sm transition"
                  >
                    <Plus className="w-4 h-4" /> Input Pengeluaran Kas Gang
                  </button>
                </div>
              </div>

              {/* Filter & Aksi Massal */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Cari nama, rumah, email..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 w-52"
                    />
                  </div>

                  <input
                    type="month"
                    value={selectedPeriode}
                    onChange={(e) => {
                      setSelectedPeriode(e.target.value);
                      ensureTagihanForPeriode(e.target.value);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />

                  <select
                    value={filterGang}
                    onChange={(e) => setFilterGang(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Semua">Semua Gang</option>
                    <option value="Gang C10 Kecil">Gang C10 Kecil</option>
                    <option value="Gang C11 Besar">Gang C11 Besar</option>
                  </select>

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Lunas">Lunas</option>
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                    <option value="Belum Lunas">Belum Lunas</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      requirePengurus(() => {
                        const unpaid = rowsPeriode.filter(
                          (r) => r.tagihan.statusPembayaran !== 'Lunas'
                        );
                        if (unpaid.length === 0) {
                          showToast('Semua warga pada filter ini sudah Lunas!');
                          return;
                        }
                        setEmailModal({ mode: 'bulk', recipients: unpaid });
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition"
                  >
                    <Send className="w-3.5 h-3.5" /> Kirim Reminder Massal
                  </button>
                </div>
              </div>

              {/* Tabel Monitoring Iuran */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4 font-semibold">Warga & Rumah</th>
                        <th className="py-3.5 px-4 font-semibold">Status Hunian</th>
                        <th className="py-3.5 px-4 font-semibold">Total Iuran</th>
                        <th className="py-3.5 px-4 font-semibold">Status</th>
                        <th className="py-3.5 px-4 font-semibold text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rowsPeriode.map(({ warga, tagihan }) => (
                        <tr key={warga.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{warga.nama}</div>
                            <div className="text-[11px] text-slate-500">
                              {warga.gang} • {warga.noRumah} • {warga.email}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                warga.statusRumah === 'Diisi'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {warga.statusRumah}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900">
                            {formatRp(tagihan.total)}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                tagihan.statusPembayaran === 'Lunas'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : tagihan.statusPembayaran === 'Menunggu Verifikasi'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {tagihan.statusPembayaran}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setDetailWargaModal(warga)}
                                title="Detail Warga & Dokumen KK/KTP"
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              {tagihan.statusPembayaran !== 'Lunas' ? (
                                <>
                                  {tagihan.statusPembayaran === 'Menunggu Verifikasi' ? (
                                    <button
                                      onClick={() =>
                                        requirePengurus(() =>
                                          handleVerifikasiPembayaran(tagihan.id, 'Lunas')
                                        )
                                      }
                                      title="Konfirmasi Lunas & Kirim Email Terima Kasih (Pengurus)"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                    >
                                      <Check className="w-3.5 h-3.5" /> Konfirmasi & Email
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => {
                                        setBayarModal(tagihan);
                                        setMetodeBayar('Transfer BCA');
                                      }}
                                      title="Catat Lunas"
                                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                    >
                                      Bayar
                                    </button>
                                  )}
                                  <button
                                    onClick={() =>
                                      requirePengurus(() =>
                                        setEmailModal({
                                          mode: 'single',
                                          recipients: [{ warga, tagihan }],
                                        })
                                      )
                                    }
                                    title="Kirim Reminder Email (Khusus Pengurus)"
                                    className="p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800"
                                  >
                                    <Send className="w-4 h-4" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => setKuitansiModal({ warga, tagihan })}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                                >
                                  Kuitansi
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {rowsPeriode.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-500">
                            Tidak ada data warga yang cocok dengan filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* Data Warga View */}
          {isAdmin && activeMenu === 'warga' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">Direktori Warga & Dokumen</h3>
                <button
                  onClick={() => setShowRegisterModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" /> Daftar Warga Baru
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {wargaList.map((w) => (
                  <div
                    key={w.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-slate-900">{w.nama}</h4>
                          <p className="text-xs text-emerald-700 font-medium">
                            {w.gang} • {w.noRumah}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            w.statusRumah === 'Diisi'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {w.statusRumah}
                        </span>
                      </div>
                      <div className="mt-3 space-y-1 text-xs text-slate-600">
                        <p>Email: {w.email}</p>
                        <p>HP: {w.noHp || '-'}</p>
                        <p className="line-clamp-2">Alamat: {w.alamatTinggal || '-'}</p>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        KK: {w.fotoKK ? '✓' : '—'} • KTP: {w.fotoKTP ? '✓' : '—'}
                      </span>
                      <button
                        onClick={() => setDetailWargaModal(w)}
                        className="text-emerald-700 font-semibold hover:underline"
                      >
                        Lihat Detail
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reminder Email Log View (Khusus Pengurus) */}
          {isAdmin && activeMenu === 'reminder' && (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <Unlock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-amber-900 text-sm">
                      Panel Reminder & Log Email (Pengurus)
                    </h3>
                    <p className="text-xs text-amber-800">
                      Riwayat pengiriman pengingat tagihan & email terima kasih otomatis.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setIsPengurusUnlocked(false);
                      setActiveMenu('dashboard');
                      showToast('Akses Pengurus dikunci kembali.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100"
                  >
                    <Lock className="w-3.5 h-3.5" /> Kunci Akses Pengurus
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Waktu Kirim</th>
                        <th className="py-3 px-4 font-semibold">Penerima</th>
                        <th className="py-3 px-4 font-semibold">Periode</th>
                        <th className="py-3 px-4 font-semibold">Nominal</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {emailLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-3 px-4 text-slate-500">
                            {new Date(log.sentAt).toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">
                              {log.nama} ({log.noRumah})
                            </div>
                            <div className="text-[11px] text-slate-500">{log.email}</div>
                          </td>
                          <td className="py-3 px-4">{formatPeriodeLabel(log.periode)}</td>
                          <td className="py-3 px-4 font-semibold">{formatRp(log.total)}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                log.status.includes('Terima Kasih')
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {emailLogs.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-500">
                            Belum ada log pengiriman email.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================== MODE PORTAL WARGA ===================== */}
          {!isAdmin && !currentWarga && (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="font-bold text-lg text-slate-900">Belum Ada Data Warga</h3>
              <p className="text-sm text-slate-500 mt-1">
                Silakan hubungi Pengurus untuk pendaftaran data warga baru.
              </p>
            </div>
          )}

          {!isAdmin && currentWarga && activeMenu === 'dashboard' && (() => {
            const tagihan =
              tagihanList.find(
                (t) => t.wargaId === currentWarga.id && t.periode === selectedPeriode
              ) || {
                id: `t-${currentWarga.id}-${selectedPeriode}`,
                wargaId: currentWarga.id,
                periode: selectedPeriode,
                rincian:
                  currentWarga.statusRumah === 'Diisi'
                    ? { ...TARIF }
                    : {
                        keamanan: TARIF.keamanan,
                        sampah: 0,
                        kasGang: TARIF.kasGang,
                        kasRT: 0,
                        rukem: 0,
                      },
                total: currentWarga.statusRumah === 'Diisi' ? TOTAL_DIISI : TOTAL_KOSONG,
                statusPembayaran: 'Belum Lunas',
              };

            return (
              <div className="space-y-6">
                {/* Pilih Rumah */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-slate-900">Pilih Data Rumah Anda</h3>
                    <p className="text-xs text-slate-500">
                      Cek tagihan bulanan & upload bukti transfer untuk dikonfirmasi Pengurus.
                    </p>
                  </div>
                  <select
                    value={selectedWargaId}
                    onChange={(e) => setSelectedWargaId(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {wargaList.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.noRumah} — {w.nama} ({w.gang})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Info Rekening Bendahara & Saldo Akhir Kas Gang */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                        No. Rekening Bendahara Gang
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-lg font-bold text-slate-900">
                            {REKENING_BENDAHARA.bank} • {REKENING_BENDAHARA.noRek}
                          </div>
                          <div className="text-xs text-slate-500">
                            a.n. {REKENING_BENDAHARA.atasNama}
                          </div>
                        </div>
                        <button
                          onClick={handleCopyRekening}
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold shrink-0"
                        >
                          Salin
                        </button>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] text-slate-500">
                      {REKENING_BENDAHARA.catatan}
                    </p>
                  </div>

                  <div className="bg-gradient-to-br from-emerald-800 to-teal-800 text-white rounded-2xl p-5 shadow-sm">
                    <div className="text-xs font-medium text-emerald-200">
                      Sisa Saldo Akhir Kas Gang
                    </div>
                    <div className="mt-1 text-2xl font-bold">
                      {formatRp(kasGangStats.saldoAkhir)}
                    </div>
                    <div className="mt-2 text-[11px] text-emerald-100 flex flex-wrap gap-3">
                      <span>Masuk: +{formatRp(kasGangStats.pemasukan)}</span>
                      <span>Keluar: -{formatRp(kasGangStats.pengeluaran)}</span>
                    </div>
                    <button
                      onClick={() => setActiveMenu('kasgang')}
                      className="mt-3 inline-flex text-xs font-semibold underline text-emerald-200 hover:text-white"
                    >
                      Lihat rincian pengeluaran kas gang →
                    </button>
                  </div>
                </div>

                {/* Kartu Tagihan Aktif */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-6 bg-gradient-to-r from-emerald-800 to-teal-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
                        Tagihan {formatPeriodeLabel(selectedPeriode)}
                      </span>
                      <h3 className="text-2xl font-bold mt-1">{formatRp(tagihan.total)}</h3>
                      <p className="text-xs text-emerald-100 mt-1">
                        {currentWarga.nama} • {currentWarga.gang} ({currentWarga.noRumah}) • Status Rumah:{' '}
                        <strong>{currentWarga.statusRumah}</strong>
                      </p>
                    </div>
                    <span
                      className={`inline-flex px-3.5 py-1.5 rounded-full text-xs font-bold self-start sm:self-center ${
                        tagihan.statusPembayaran === 'Lunas'
                          ? 'bg-emerald-400 text-emerald-950'
                          : tagihan.statusPembayaran === 'Menunggu Verifikasi'
                          ? 'bg-amber-300 text-amber-950'
                          : 'bg-rose-500 text-white'
                      }`}
                    >
                      {tagihan.statusPembayaran}
                    </span>
                  </div>

                  <div className="p-6 space-y-4">
                    <h4 className="font-bold text-sm text-slate-900">Rincian Komponen Iuran</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                      {[
                        { label: 'Keamanan', value: tagihan.rincian?.keamanan || 0 },
                        { label: 'Sampah', value: tagihan.rincian?.sampah || 0 },
                        { label: 'Kas Gang', value: tagihan.rincian?.kasGang || 0 },
                        { label: 'Kas RT', value: tagihan.rincian?.kasRT || 0 },
                        { label: 'Rukem', value: tagihan.rincian?.rukem || 0 },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-100"
                        >
                          <div className="text-slate-500">{item.label}</div>
                          <div className="font-bold text-slate-900 mt-1">
                            {formatRp(item.value)}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-emerald-600" />
                        Tagihan terbit setiap tanggal 1, jatuh tempo tanggal 10.
                      </p>

                      {tagihan.statusPembayaran === 'Lunas' ? (
                        <button
                          onClick={() => setKuitansiModal({ warga: currentWarga, tagihan })}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          <Printer className="w-4 h-4" /> Lihat Kuitansi Lunas
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setBayarModal(tagihan);
                            setMetodeBayar('Transfer BCA');
                          }}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
                        >
                          <Upload className="w-4 h-4" />{' '}
                          {tagihan.statusPembayaran === 'Menunggu Verifikasi'
                            ? 'Update Bukti Transfer'
                            : 'Upload Bukti & Konfirmasi Bayar'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Menu Info Pengeluaran Kas Gang (Dilihat oleh Warga) */}
          {!isAdmin && activeMenu === 'kasgang' && (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-emerald-800 to-teal-800 text-white rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-emerald-200 font-semibold uppercase tracking-wider">
                    Transparansi Kas Gang C10 & C11
                  </div>
                  <div className="text-3xl font-bold mt-1">
                    {formatRp(kasGangStats.saldoAkhir)}
                  </div>
                  <div className="text-xs text-emerald-100 mt-1">
                    Pemasukan: +{formatRp(kasGangStats.pemasukan)} • Pengeluaran: -{formatRp(kasGangStats.pengeluaran)}
                  </div>
                </div>
                <div className="text-xs bg-white/10 rounded-xl px-4 py-3">
                  <div className="font-semibold">Rekening Bendahara</div>
                  <div>{REKENING_BENDAHARA.bank} {REKENING_BENDAHARA.noRek}</div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Laporan Pengeluaran Kas Gang
                    </h3>
                    <p className="text-xs text-slate-500">
                      Hanya Pengurus yang dapat menginput pengeluaran beserta bukti foto.
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                      <tr>
                        <th className="py-3 px-4">Tanggal</th>
                        <th className="py-3 px-4">Keterangan Pengeluaran</th>
                        <th className="py-3 px-4">Nominal</th>
                        <th className="py-3 px-4 text-right">Bukti Foto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pengeluaranList.map((item) => (
                        <tr key={item.id}>
                          <td className="py-3 px-4 text-slate-500">{item.tanggal}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {item.keterangan}
                          </td>
                          <td className="py-3 px-4 font-bold text-rose-600">
                            -{formatRp(item.nominal)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => setPreviewBuktiModal(item)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat Bukti
                            </button>
                          </td>
                        </tr>
                      ))}
                      {pengeluaranList.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-10 text-center text-slate-500">
                            Belum ada pengeluaran kas gang yang dicatat.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {!isAdmin && currentWarga && activeMenu === 'riwayat' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100">
                <h3 className="font-bold text-slate-900">
                  Riwayat Pembayaran — {currentWarga.nama} ({currentWarga.noRumah})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <tr>
                      <th className="py-3 px-4">Periode</th>
                      <th className="py-3 px-4">Total</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Kuitansi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tagihanList
                      .filter((t) => t.wargaId === currentWarga.id)
                      .map((t) => (
                        <tr key={t.id}>
                          <td className="py-3 px-4 font-medium">
                            {formatPeriodeLabel(t.periode)}
                          </td>
                          <td className="py-3 px-4 font-bold">{formatRp(t.total)}</td>
                          <td className="py-3 px-4">{t.statusPembayaran}</td>
                          <td className="py-3 px-4 text-right">
                            {t.statusPembayaran === 'Lunas' ? (
                              <button
                                onClick={() =>
                                  setKuitansiModal({ warga: currentWarga, tagihan: t })
                                }
                                className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100"
                              >
                                Lihat
                              </button>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ===================== MODALS ===================== */}

      {/* Modal PIN Pengurus */}
      {pinModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-slate-900">Verifikasi Pengurus</h3>
              </div>
              <button
                onClick={() => setPinModal({ open: false, onSuccess: null })}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Masukkan PIN Pengurus untuk mengakses fitur Reminder Email & Konfirmasi Pembayaran. (Default: <strong>1234</strong>)
            </p>
            <form onSubmit={handleSubmitPin} className="space-y-3">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Masukkan PIN..."
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {pinError && <p className="text-xs text-rose-600 font-medium">{pinError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                Buka Akses
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Daftar Warga Baru (Hanya Pengurus) */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">Daftar Warga Baru</h3>
              <button
                onClick={() => setShowRegisterModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRegisterWarga} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Nama Lengkap *</label>
                  <input
                    required
                    value={newWarga.nama}
                    onChange={(e) => setNewWarga({ ...newWarga, nama: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={newWarga.email}
                    onChange={(e) => setNewWarga({ ...newWarga, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">No. HP / WA</label>
                  <input
                    value={newWarga.noHp}
                    onChange={(e) => setNewWarga({ ...newWarga, noHp: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Gang</label>
                  <select
                    value={newWarga.gang}
                    onChange={(e) => setNewWarga({ ...newWarga, gang: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="Gang C10 Kecil">Gang C10 Kecil</option>
                    <option value="Gang C11 Besar">Gang C11 Besar</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">No. Rumah *</label>
                  <input
                    required
                    placeholder="Contoh: C10/05"
                    value={newWarga.noRumah}
                    onChange={(e) => setNewWarga({ ...newWarga, noRumah: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Status Hunian</label>
                  <select
                    value={newWarga.statusRumah}
                    onChange={(e) => setNewWarga({ ...newWarga, statusRumah: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="Diisi">Diisi (Rp 80.000/bln)</option>
                    <option value="Kosong">Kosong (Rp 45.000/bln)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Alamat Tinggal Sekarang
                </label>
                <textarea
                  rows={2}
                  value={newWarga.alamatTinggal}
                  onChange={(e) => setNewWarga({ ...newWarga, alamatTinggal: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Upload KK</label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) =>
                      handleFileRead(e, (name) => setNewWarga((p) => ({ ...p, fotoKK: name })))
                    }
                    className="w-full text-[11px]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Upload KTP</label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) =>
                      handleFileRead(e, (name) => setNewWarga((p) => ({ ...p, fotoKTP: name })))
                    }
                    className="w-full text-[11px]"
                  />
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Simpan Warga
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Warga */}
      {detailWargaModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">Detail Data Warga</h3>
              <button
                onClick={() => setDetailWargaModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 bg-slate-50 p-4 rounded-xl">
              <p><strong>Nama:</strong> {detailWargaModal.nama}</p>
              <p><strong>Rumah:</strong> {detailWargaModal.gang} • {detailWargaModal.noRumah}</p>
              <p><strong>Status Hunian:</strong> {detailWargaModal.statusRumah}</p>
              <p><strong>Email:</strong> {detailWargaModal.email}</p>
              <p><strong>No. HP:</strong> {detailWargaModal.noHp || '-'}</p>
              <p><strong>Alamat Sekarang:</strong> {detailWargaModal.alamatTinggal || '-'}</p>
              <p><strong>Dokumen KK:</strong> {detailWargaModal.fotoKK || 'Belum diupload'}</p>
              <p><strong>Dokumen KTP:</strong> {detailWargaModal.fotoKTP || 'Belum diupload'}</p>
            </div>
            <button
              onClick={() => setDetailWargaModal(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Modal Form Pembayaran & Upload Bukti */}
      {bayarModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-slate-900">
                Form Iuran Bulanan — {formatRp(bayarModal.total)}
              </h3>
              <button
                onClick={() => setBayarModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold">
                  {REKENING_BENDAHARA.bank} • {REKENING_BENDAHARA.noRek}
                </div>
                <div className="text-[11px] text-emerald-700">
                  a.n. {REKENING_BENDAHARA.atasNama}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyRekening}
                className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-semibold"
              >
                Salin
              </button>
            </div>
            <form onSubmit={handleSubmitPembayaran} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Metode Pembayaran</label>
                <select
                  value={metodeBayar}
                  onChange={(e) => setMetodeBayar(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Transfer BCA">Transfer BCA</option>
                  <option value="Transfer Mandiri">Transfer Mandiri</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Tunai ke Bendahara">Tunai ke Bendahara</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Upload Bukti Transfer
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) =>
                    handleFileRead(e, (name, url) => {
                      setBuktiFileName(name);
                      setBuktiDataUrl(url);
                    })
                  }
                  className="w-full text-[11px]"
                />
                {buktiFileName && (
                  <p className="text-emerald-700 mt-1">File dipilih: {buktiFileName}</p>
                )}
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Catatan (Opsional)</label>
                <textarea
                  rows={2}
                  value={catatanBayar}
                  onChange={(e) => setCatatanBayar(e.target.value)}
                  placeholder="Contoh: Sudah transfer a.n. Budi"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {isAdmin
                  ? 'Simpan Lunas & Kirim Email Terima Kasih'
                  : 'Kirim Bukti Pembayaran'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kuitansi */}
      {kuitansiModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900">Kuitansi Pembayaran Iuran</h3>
                <p className="text-[11px] text-slate-500">
                  Perumahan GCC 2 Blok C (Gang C10 & C11)
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                LUNAS
              </span>
            </div>
            <div className="space-y-2 text-xs text-slate-700">
              <div className="flex justify-between">
                <span>Nama Warga</span>
                <strong>{kuitansiModal.warga.nama}</strong>
              </div>
              <div className="flex justify-between">
                <span>No. Rumah</span>
                <strong>
                  {kuitansiModal.warga.gang} • {kuitansiModal.warga.noRumah}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Periode</span>
                <strong>{formatPeriodeLabel(kuitansiModal.tagihan.periode)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Metode</span>
                <strong>{kuitansiModal.tagihan.metodeBayar || 'Transfer'}</strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 text-sm">
                <span className="font-bold">Total Dibayar</span>
                <strong className="text-emerald-700">
                  {formatRp(kuitansiModal.tagihan.total)}
                </strong>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                Cetak
              </button>
              <button
                onClick={() => setKuitansiModal(null)}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Kirim Reminder Email */}
      {emailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Kirim Reminder Email</h3>
              <button
                onClick={() => setEmailModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Anda akan mengirim email pengingat tagihan (jatuh tempo tanggal 10) kepada{' '}
              <strong>{emailModal.recipients.length} warga</strong>:
            </p>
            <div className="max-h-40 overflow-y-auto bg-slate-50 rounded-xl p-3 space-y-1.5 text-xs">
              {emailModal.recipients.map(({ warga, tagihan }) => (
                <div key={warga.id} className="flex justify-between">
                  <span>
                    {warga.nama} ({warga.noRumah})
                  </span>
                  <span className="font-semibold">{formatRp(tagihan.total)}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setEmailModal(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                onClick={handleSendReminders}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
              >
                Kirim Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Input Pengeluaran Kas Gang (Hanya Pengurus) */}
      {pengeluaranModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-slate-900">
                Input Pengeluaran Kas Gang
              </h3>
              <button
                onClick={() => setPengeluaranModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddPengeluaran} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={newPengeluaran.tanggal}
                  onChange={(e) =>
                    setNewPengeluaran({ ...newPengeluaran, tanggal: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Keterangan Pengeluaran *
                </label>
                <input
                  required
                  placeholder="Contoh: Beli lampu jalan gang C11"
                  value={newPengeluaran.keterangan}
                  onChange={(e) =>
                    setNewPengeluaran({ ...newPengeluaran, keterangan: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Nominal (Rp) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Contoh: 50000"
                  value={newPengeluaran.nominal}
                  onChange={(e) =>
                    setNewPengeluaran({ ...newPengeluaran, nominal: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Lampiran Bukti Foto Pengeluaran *
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleFileRead(e, (name, url) =>
                      setNewPengeluaran((p) => ({
                        ...p,
                        buktiNama: name,
                        buktiDataUrl: url,
                      }))
                    )
                  }
                  className="w-full text-[11px]"
                />
                {newPengeluaran.buktiNama && (
                  <p className="text-emerald-700 mt-1">
                    Foto dipilih: {newPengeluaran.buktiNama}
                  </p>
                )}
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Simpan Pengeluaran
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Preview Bukti Foto Pengeluaran */}
      {previewBuktiModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">
                Bukti Pengeluaran Kas Gang
              </h3>
              <button
                onClick={() => setPreviewBuktiModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl space-y-1">
              <p><strong>Tanggal:</strong> {previewBuktiModal.tanggal}</p>
              <p><strong>Keterangan:</strong> {previewBuktiModal.keterangan}</p>
              <p><strong>Nominal:</strong> {formatRp(previewBuktiModal.nominal)}</p>
              <p><strong>Nama File:</strong> {previewBuktiModal.buktiNama}</p>
            </div>
            {previewBuktiModal.buktiDataUrl ? (
              <img
                src={previewBuktiModal.buktiDataUrl}
                alt="Bukti Pengeluaran"
                className="w-full max-h-64 object-contain rounded-xl border border-slate-200"
              />
            ) : (
              <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 text-slate-500">
                Pratinjau foto tidak tersedia untuk data contoh.
              </div>
            )}
            <button
              onClick={() => setPreviewBuktiModal(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}