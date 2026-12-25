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
  Trash2,
  MessageCircle,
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
const SUPER_ADMIN_USERNAMES = ['superadmin', 'admin'];
const STORAGE_KEY_WARGA = 'gcc2_warga_v2';
const STORAGE_KEY_TAGIHAN = 'gcc2_tagihan_v2';
const STORAGE_KEY_LOGS = 'gcc2_email_logs_v2';
const STORAGE_KEY_PENGELUARAN = 'gcc2_pengeluaran_kas_v1';

const REKENING_BENDAHARA = {
  bank: 'BCA',
  noRek: '7120-8899-4411',
  atasNama: 'FIKI NURRACHMAN',
  namaBendahara: 'FIKI NURRACHMAN',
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

// Helper format nomor HP Indonesia ke format WhatsApp (628...)
const formatPhoneWa = (phone) => {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits.startsWith('8')) {
    digits = '62' + digits;
  }
  return digits;
};

export default function App() {
  // Mode tampilan: 'warga' (akses publik) atau 'admin' (hanya Super Admin via PIN)
  const [roleMode, setRoleMode] = useState('warga');
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // State data utama (100% Live dari Firebase Firestore + cache localStorage)
  const [wargaList, setWargaList] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_WARGA);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [tagihanList, setTagihanList] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TAGIHAN);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [emailLogs, setEmailLogs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LOGS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [pengeluaranList, setPengeluaranList] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PENGELUARAN);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // State filter & pilihan
  const [selectedPeriode, setSelectedPeriode] = useState(getCurrentPeriode());
  const [filterGang, setFilterGang] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWargaId, setSelectedWargaId] = useState('');

  // State Login Warga (berdasarkan Username & Password masing-masing)
  const [wargaLoginUser, setWargaLoginUser] = useState('');
  const [wargaLoginPass, setWargaLoginPass] = useState('');
  const [wargaLoginError, setWargaLoginError] = useState('');
  const [loggedInWargaId, setLoggedInWargaId] = useState(() => {
    try {
      return localStorage.getItem('gcc2_logged_in_warga_id') || '';
    } catch {
      return '';
    }
  });

  // State form pembayaran warga / pengurus
  const [metodeBayar, setMetodeBayar] = useState('Transfer BCA');
  const [catatanBayar, setCatatanBayar] = useState('');
  const [buktiFileName, setBuktiFileName] = useState('');
  const [buktiDataUrl, setBuktiDataUrl] = useState('');

  // State form pendaftaran warga baru
  const [newWarga, setNewWarga] = useState({
    username: '',
    password: '',
    nama: '',
    email: '',
    noHp: '',
    gang: 'Gang C10 Kecil',
    noRumah: '',
    statusRumah: 'Diisi',
    statusKepemilikan: 'Pemilik',
    jabatan: 'Warga',
    alamatTinggal: '',
    fotoKK: '',
    fotoKTP: '',
  });

  // State UI, Toast, Modals & Pengurus
  const [toast, setToast] = useState(null);
  const [isPengurusUnlocked, setIsPengurusUnlocked] = useState(false);
  const [pinModal, setPinModal] = useState({ open: false, onSuccess: null });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [detailWargaModal, setDetailWargaModal] = useState(null);
  const [bayarModal, setBayarModal] = useState(null);
  const [kuitansiModal, setKuitansiModal] = useState(null);
  const [emailModal, setEmailModal] = useState(null);
  const [pengeluaranModal, setPengeluaranModal] = useState(false);
  const [previewBuktiModal, setPreviewBuktiModal] = useState(null);

  const [newPengeluaran, setNewPengeluaran] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    keterangan: '',
    nominal: '',
    buktiNama: '',
    buktiDataUrl: '',
  });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 3500);
  };

  // Simpan sesi login warga di localStorage
  useEffect(() => {
    try {
      if (loggedInWargaId) {
        localStorage.setItem('gcc2_logged_in_warga_id', loggedInWargaId);
      } else {
        localStorage.removeItem('gcc2_logged_in_warga_id');
      }
    } catch {
      // Abaikan
    }
  }, [loggedInWargaId]);

  const isAdmin = roleMode === 'admin';
  const currentWarga = useMemo(
    () => wargaList.find((w) => w.id === loggedInWargaId) || null,
    [wargaList, loggedInWargaId]
  );

  const handleWargaLogin = (e) => {
    e.preventDefault();
    const u = wargaLoginUser.trim().toLowerCase();
    const p = wargaLoginPass.trim();

    // Cek apakah login sebagai Super Admin
    if (SUPER_ADMIN_USERNAMES.includes(u) && p === PIN_PENGURUS_DEFAULT) {
      setIsPengurusUnlocked(true);
      setRoleMode('admin');
      setActiveMenu('dashboard');
      setWargaLoginUser('');
      setWargaLoginPass('');
      setWargaLoginError('');
      showToast('Berhasil login sebagai Super Admin (Pengurus).');
      return;
    }

    const found = wargaList.find(
      (w) => (w.username || '').toLowerCase() === u && (w.password || '123456') === p
    );
    if (found) {
      setRoleMode('warga');
      setLoggedInWargaId(found.id);
      setSelectedWargaId(found.id);
      setWargaLoginUser('');
      setWargaLoginPass('');
      setWargaLoginError('');
      showToast(`Selamat datang, ${found.nama} (${found.noRumah})!`);
    } else {
      setWargaLoginError('Username atau password salah.');
    }
  };

  const handleWargaLogout = () => {
    setLoggedInWargaId('');
    setRoleMode('warga');
    setIsPengurusUnlocked(false);
    setActiveMenu('dashboard');
    showToast('Anda telah keluar.');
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
    // Gunakan No. Rumah unik agar rumah yang memiliki akun Pemilik & Penyewa tidak dihitung dobel
    const uniqueRumahMap = new Map();
    wargaList.forEach((w) => {
      const key = `${w.gang}__${w.noRumah.trim().toLowerCase()}`;
      if (!uniqueRumahMap.has(key) || w.statusKepemilikan === 'Penyewa') {
        uniqueRumahMap.set(key, w);
      }
    });
    const uniqueWargaList = Array.from(uniqueRumahMap.values());

    const allRows = uniqueWargaList.map((w) => {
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
    const countDiisi = uniqueWargaList.filter((w) => w.statusRumah === 'Diisi').length;
    const countKosong = uniqueWargaList.filter((w) => w.statusRumah === 'Kosong').length;

    return {
      totalWarga: uniqueWargaList.length,
      countDiisi,
      countKosong,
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
    const cleanUsername = newWarga.username.trim().toLowerCase().replace(/\s+/g, '');
    if (!cleanUsername || !newWarga.nama || !newWarga.email || !newWarga.noRumah) {
      showToast('Mohon lengkapi Username, Nama, Email, dan No. Rumah.', 'error');
      return;
    }
    if (wargaList.some((w) => (w.username || '').toLowerCase() === cleanUsername)) {
      showToast(`Username "${cleanUsername}" sudah dipakai warga lain.`, 'error');
      return;
    }

    const id = `w-${Date.now()}`;
    const rumahKey = `${newWarga.gang}__${newWarga.noRumah.trim().toLowerCase()}`;
    const existingHouseWarga = wargaList.find(
      (w) => `${w.gang}__${w.noRumah.trim().toLowerCase()}` === rumahKey
    );

    const wargaBaru = {
      ...newWarga,
      username: cleanUsername,
      password: newWarga.password.trim() || '123456',
      jabatan: isAdmin ? newWarga.jabatan || 'Warga' : 'Warga',
      id,
      linkedHouseKey: rumahKey,
      createdAt: new Date().toISOString(),
    };

    setWargaList((prev) => [wargaBaru, ...prev]);

    // Hanya buat tagihan baru jika No. Rumah tersebut belum punya tagihan di periode ini (mencegah dobel)
    if (!existingHouseWarga) {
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
      setTagihanList((prev) => [tagihanBaru, ...prev]);
    }
    setNewWarga({
      username: '',
      password: '',
      nama: '',
      email: '',
      noHp: '',
      gang: 'Gang C10 Kecil',
      noRumah: '',
      statusRumah: 'Diisi',
      statusKepemilikan: 'Pemilik',
      jabatan: 'Warga',
      alamatTinggal: '',
      fotoKK: '',
      fotoKTP: '',
    });
    setShowRegisterModal(false);
    if (!isAdmin) {
      setLoggedInWargaId(id);
      setSelectedWargaId(id);
      setActiveMenu('dashboard');
      showToast(
        existingHouseWarga
          ? `Akun terhubung ke rumah ${wargaBaru.noRumah} tanpa tagihan ganda!`
          : `Pendaftaran berhasil! Selamat datang, ${wargaBaru.nama}.`
      );
    } else {
      showToast(
        existingHouseWarga
          ? `Akun ${wargaBaru.nama} (@${wargaBaru.username}) terhubung ke rumah ${wargaBaru.noRumah} (tidak dobel).`
          : `Warga ${wargaBaru.nama} (@${wargaBaru.username}) berhasil didaftarkan!`
      );
    }
  };

  const handleHapusWarga = (warga) => {
    setWargaList((prev) => prev.filter((w) => w.id !== warga.id));
    setTagihanList((prev) => prev.filter((t) => t.wargaId !== warga.id));
    if (detailWargaModal?.id === warga.id) setDetailWargaModal(null);
    if (selectedWargaId === warga.id) setSelectedWargaId('');
    showToast(`Data warga ${warga.nama} (${warga.noRumah}) telah dihapus.`);
  };

  const handleUpdateJabatan = (wargaId, jabatanBaru) => {
    setWargaList((prev) =>
      prev.map((w) => (w.id === wargaId ? { ...w, jabatan: jabatanBaru } : w))
    );
    setDetailWargaModal((prev) =>
      prev && prev.id === wargaId ? { ...prev, jabatan: jabatanBaru } : prev
    );
    showToast(`Jabatan warga berhasil diperbarui menjadi "${jabatanBaru}".`);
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

  const handleVerifikasiPembayaran = (tagihanId, statusBaru = 'Lunas') => {
    const targetTagihan = tagihanList.find((t) => t.id === tagihanId);
    if (!targetTagihan) return;
    const warga = wargaList.find((w) => w.id === targetTagihan.wargaId);

    setTagihanList((prev) =>
      prev.map((t) =>
        t.id === tagihanId
          ? {
              ...t,
              statusPembayaran: statusBaru,
              tanggalBayar: t.tanggalBayar || new Date().toISOString(),
            }
          : t
      )
    );

    if (statusBaru === 'Lunas' && warga) {
      const log = {
        id: `log-thx-${Date.now()}`,
        wargaId: warga.id,
        nama: warga.nama,
        email: warga.email,
        noRumah: warga.noRumah,
        periode: targetTagihan.periode,
        total: targetTagihan.total,
        sentAt: new Date().toISOString(),
        status: 'Email Terima Kasih Terkirim',
      };
      setEmailLogs((prev) => [log, ...prev]);
      showToast(`Pembayaran ${warga.nama} dikonfirmasi Lunas & Email Terima Kasih terkirim!`);
    }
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
      buktiTransfer: buktiFileName || bayarModal.buktiTransfer || '',
      buktiDataUrl: buktiDataUrl || bayarModal.buktiDataUrl || '',
      tanggalBayar: new Date().toISOString(),
    };

    if (exists) {
      setTagihanList((prev) =>
        prev.map((t) => (t.id === bayarModal.id ? updatedRecord : t))
      );
    } else {
      setTagihanList((prev) => [updatedRecord, ...prev]);
    }

    if (isAdmin) {
      const warga = wargaList.find((w) => w.id === bayarModal.wargaId);
      if (warga) {
        setEmailLogs((prev) => [
          {
            id: `log-thx-${Date.now()}`,
            wargaId: warga.id,
            nama: warga.nama,
            email: warga.email,
            noRumah: warga.noRumah,
            periode: bayarModal.periode,
            total: bayarModal.total,
            sentAt: new Date().toISOString(),
            status: 'Email Terima Kasih Terkirim',
          },
          ...prev,
        ]);
      }
      showToast('Pembayaran dicatat Lunas & Email Terima Kasih terkirim!');
    } else {
      showToast('Bukti pembayaran terkirim! Menunggu verifikasi Pengurus.');
    }

    setBayarModal(null);
    setCatatanBayar('');
    setBuktiFileName('');
    setBuktiDataUrl('');
  };

  const handleCopyRekening = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(REKENING_BENDAHARA.noRek.replace(/-/g, '')).catch(() => {});
    }
    showToast(`No. Rekening ${REKENING_BENDAHARA.bank} disalin!`);
  };

  // Kirim Reminder Tagihan langsung via WhatsApp (wa.me)
  const handleSendWhatsApp = (warga, tagihan) => {
    const phone = formatPhoneWa(warga.noHp);
    if (!phone) {
      showToast(`Nomor HP/WA ${warga.nama} belum diisi di data warga.`, 'error');
      return;
    }
    const pesan = `Assalamu'alaikum Wr. Wb. Bapak/Ibu *${warga.nama}* (${warga.gang} ${warga.noRumah}),\n\nMengingatkan tagihan Iuran Warga GCC 2 periode *${formatPeriodeLabel(tagihan.periode)}* sebesar *${formatRp(tagihan.total)}* (jatuh tempo tanggal 10).\n\nPembayaran dapat ditransfer ke:\n*${REKENING_BENDAHARA.bank} ${REKENING_BENDAHARA.noRek}*\na.n. ${REKENING_BENDAHARA.atasNama}\nKeterangan: ${REKENING_BENDAHARA.catatan}\n\nTerima kasih atas kerja samanya. 🙏`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(pesan)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setEmailLogs((prev) => [
      {
        id: `log-wa-${Date.now()}-${warga.id}`,
        wargaId: warga.id,
        nama: warga.nama,
        email: warga.noHp || warga.email,
        noRumah: warga.noRumah,
        periode: tagihan.periode,
        total: tagihan.total,
        sentAt: new Date().toISOString(),
        status: 'Reminder WhatsApp Dibuka',
      },
      ...prev,
    ]);
    showToast(`Membuka WhatsApp untuk ${warga.nama}...`);
  };

  const handleSendReminders = () => {
    if (!emailModal || !emailModal.recipients?.length) return;
    const now = new Date().toISOString();
    const newLogs = emailModal.recipients.map(({ warga, tagihan }) => ({
      id: `log-rem-${Date.now()}-${warga.id}`,
      wargaId: warga.id,
      nama: warga.nama,
      email: warga.email,
      noRumah: warga.noRumah,
      periode: tagihan.periode,
      total: tagihan.total,
      sentAt: now,
      status: 'Reminder Email Terkirim',
    }));
    setEmailLogs((prev) => [...newLogs, ...prev]);
    setEmailModal(null);
    showToast(`Reminder berhasil dicatat untuk ${newLogs.length} warga!`);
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
              {isAdmin ? 'Super Admin (Pengurus)' : currentWarga?.nama || 'Belum Login'}
            </div>
            <div className="text-[11px] text-emerald-200 truncate">
              {isAdmin
                ? 'Akses penuh monitoring & verifikasi'
                : currentWarga
                ? `@${currentWarga.username || '-'} • ${currentWarga.noRumah}`
                : 'Silakan login dengan username'}
            </div>
          </div>
          {isAdmin ? (
            <div className="space-y-2">
              <button
                onClick={() => setShowRegisterModal(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-semibold transition shadow-sm"
              >
                <Plus className="w-4 h-4" /> Daftar Warga Baru
              </button>
              <button
                onClick={handleWargaLogout}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
              >
                Keluar (Logout)
              </button>
            </div>
          ) : (
            currentWarga && (
              <button
                onClick={handleWargaLogout}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
              >
                Keluar (Logout)
              </button>
            )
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
              {(isAdmin || currentWarga) && (
                <button
                  onClick={handleWargaLogout}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                >
                  Keluar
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
                <>
                  <button
                    onClick={() => {
                      setShowRegisterModal(true);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm bg-emerald-600 text-white font-semibold"
                  >
                    <Plus className="w-4 h-4" /> Daftar Warga Baru
                  </button>
                  <button
                    onClick={() => {
                      handleWargaLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm bg-slate-100 text-slate-700 font-semibold"
                  >
                    Keluar (Logout)
                  </button>
                </>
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
                    <span className="font-semibold text-emerald-700">{stats.countDiisi} Dihuni</span>
                    {' • '}
                    <span className="font-semibold text-slate-600">{stats.countKosong} Kosong</span>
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
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-900">{warga.nama}</span>
                              {warga.jabatan && warga.jabatan !== 'Warga' && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    warga.jabatan === 'Ketua Gang'
                                      ? 'bg-indigo-100 text-indigo-800'
                                      : 'bg-purple-100 text-purple-800'
                                  }`}
                                >
                                  {warga.jabatan}
                                </span>
                              )}
                            </div>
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
                            <div className="flex flex-wrap items-center gap-1.5">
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
                              {tagihan.statusPembayaran === 'Belum Lunas' && (
                                <>
                                  <button
                                    onClick={() =>
                                      requirePengurus(() =>
                                        handleSendWhatsApp(warga, tagihan)
                                      )
                                    }
                                    title="Kirim Reminder via WhatsApp"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-semibold transition"
                                  >
                                    <MessageCircle className="w-3 h-3" /> WA
                                  </button>
                                  <button
                                    onClick={() =>
                                      requirePengurus(() =>
                                        setEmailModal({
                                          mode: 'single',
                                          recipients: [{ warga, tagihan }],
                                        })
                                      )
                                    }
                                    title="Kirim Reminder Email"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-800 text-[10px] font-semibold transition"
                                  >
                                    <Send className="w-3 h-3" /> Email
                                  </button>
                                </>
                              )}
                            </div>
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
                              <button
                                onClick={() =>
                                  requirePengurus(() => handleHapusWarga(warga))
                                }
                                title="Hapus Warga (Sudah tidak menempati)"
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                              >
                                <Trash2 className="w-4 h-4" />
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h4 className="font-bold text-slate-900">{w.nama}</h4>
                            {w.jabatan && w.jabatan !== 'Warga' && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  w.jabatan === 'Ketua Gang'
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-purple-100 text-purple-800'
                                }`}
                              >
                                {w.jabatan}
                              </span>
                            )}
                          </div>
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
                        <p>Status: <strong>{w.statusKepemilikan || 'Pemilik'}</strong></p>
                        <p>Email: {w.email}</p>
                        <p>HP: {w.noHp || '-'}</p>
                        <p className="line-clamp-2">Alamat: {w.alamatTinggal || '-'}</p>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        KK: {w.fotoKK ? '✓' : '—'} • KTP: {w.fotoKTP ? '✓' : '—'}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setDetailWargaModal(w)}
                          className="text-emerald-700 font-semibold hover:underline"
                        >
                          Lihat Detail
                        </button>
                        <button
                          onClick={() =>
                            requirePengurus(() => handleHapusWarga(w))
                          }
                          className="text-rose-600 font-semibold hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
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
                    onClick={() =>
                      requirePengurus(() => {
                        const unpaid = rowsPeriode.filter(
                          (r) => r.tagihan.statusPembayaran === 'Belum Lunas'
                        );
                        if (unpaid.length === 0) {
                          showToast('Tidak ada warga berstatus Belum Lunas pada filter ini!');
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
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm mt-4">
              <div className="text-center mb-6">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3">
                  <Building2 className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-lg text-slate-900">Login Iuran Warga GCC 2</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Masuk menggunakan Username & Password Anda untuk mengakses layanan iuran dan kas gang.
                </p>
              </div>
              <form onSubmit={handleWargaLogin} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Username</label>
                  <input
                    required
                    placeholder="Contoh: c10_05 atau budi"
                    value={wargaLoginUser}
                    onChange={(e) => setWargaLoginUser(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Password</label>
                  <input
                    type="password"
                    required
                    placeholder="Masukkan password..."
                    value={wargaLoginPass}
                    onChange={(e) => setWargaLoginPass(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                {wargaLoginError && (
                  <p className="text-rose-600 font-medium">{wargaLoginError}</p>
                )}
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
                >
                  Masuk ke Portal Warga
                </button>
                <div className="pt-2 border-t border-slate-100 text-center space-y-2">
                  <p className="text-[11px] text-slate-500">
                    Belum punya akun? Silakan daftar mandiri menggunakan email & data diri rumah Anda.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowRegisterModal(true)}
                    className="w-full py-2.5 rounded-xl border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold transition"
                  >
                    Daftar Akun Baru (Sign Up Warga)
                  </button>
                </div>
              </form>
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
                {/* Identitas Warga yang Sedang Login */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-emerald-700">
                      Selamat Datang, @{currentWarga.username || '-'}
                    </div>
                    <h3 className="font-bold text-slate-900 text-base">
                      {currentWarga.nama} — {currentWarga.gang} ({currentWarga.noRumah})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Anda hanya dapat melihat tagihan dan riwayat pembayaran rumah Anda sendiri.
                    </p>
                  </div>
                  <button
                    onClick={handleWargaLogout}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold self-start sm:self-center"
                  >
                    Keluar
                  </button>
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
                          <div className="text-xs text-slate-600 font-medium">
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
                    <p className="mt-3 text-[11px] text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                      <span className="font-semibold text-slate-700">Keterangan:</span> {REKENING_BENDAHARA.catatan}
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
                </div>
                <div className="text-xs bg-white/10 rounded-xl px-4 py-3 space-y-0.5">
                  <div className="font-semibold">Rekening Bendahara</div>
                  <div className="font-bold">{REKENING_BENDAHARA.bank} {REKENING_BENDAHARA.noRek}</div>
                  <div className="text-emerald-100">a.n. {REKENING_BENDAHARA.atasNama}</div>
                  <div className="text-[11px] text-emerald-200 pt-0.5">
                    Ket: {REKENING_BENDAHARA.catatan}
                  </div>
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

      {/* Modal Daftar Warga Baru (Sign Up Mandiri Warga & Tambah oleh Pengurus) */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">
                {isAdmin ? 'Daftar Warga Baru' : 'Sign Up / Pendaftaran Akun Warga'}
              </h3>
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
                  <label className="font-semibold text-slate-700 block mb-1">Username Warga *</label>
                  <input
                    required
                    placeholder="Contoh: c10_05"
                    value={newWarga.username}
                    onChange={(e) => setNewWarga({ ...newWarga, username: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Password Login *</label>
                  <input
                    required
                    placeholder="Default: 123456"
                    value={newWarga.password}
                    onChange={(e) => setNewWarga({ ...newWarga, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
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
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Status Rumah</label>
                  <select
                    value={newWarga.statusKepemilikan}
                    onChange={(e) =>
                      setNewWarga({ ...newWarga, statusKepemilikan: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="Pemilik">Pemilik</option>
                    <option value="Penyewa">Penyewa</option>
                  </select>
                </div>
                {isAdmin && (
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Keterangan / Jabatan
                    </label>
                    <select
                      value={newWarga.jabatan || 'Warga'}
                      onChange={(e) => setNewWarga({ ...newWarga, jabatan: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="Warga">Warga</option>
                      <option value="Ketua Gang">Ketua Gang</option>
                      <option value="Pengurus RT">Pengurus RT</option>
                    </select>
                  </div>
                )}
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Alamat Tinggal Sekarang
                </label>
                <input
                  placeholder="Isi jika berbeda dengan alamat rumah GCC 2"
                  value={newWarga.alamatTinggal}
                  onChange={(e) => setNewWarga({ ...newWarga, alamatTinggal: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Upload Foto KK</label>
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
                  <label className="font-semibold text-slate-700 block mb-1">Upload Foto KTP</label>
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
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {isAdmin ? 'Simpan Data Warga' : 'Daftar & Masuk'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Warga */}
      {detailWargaModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl space-y-4 text-xs">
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
              <p><strong>Username:</strong> @{detailWargaModal.username || '-'}</p>
              <p><strong>Nama:</strong> {detailWargaModal.nama}</p>
              <p><strong>Rumah:</strong> {detailWargaModal.gang} • {detailWargaModal.noRumah}</p>
              <p><strong>Status Hunian:</strong> {detailWargaModal.statusRumah}</p>
              <p><strong>Status Rumah:</strong> {detailWargaModal.statusKepemilikan || 'Pemilik'}</p>
              <p>
                <strong>Keterangan / Jabatan:</strong>{' '}
                {isAdmin ? (
                  <select
                    value={detailWargaModal.jabatan || 'Warga'}
                    onChange={(e) =>
                      handleUpdateJabatan(detailWargaModal.id, e.target.value)
                    }
                    className="ml-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                  >
                    <option value="Warga">Warga</option>
                    <option value="Ketua Gang">Ketua Gang</option>
                    <option value="Pengurus RT">Pengurus RT</option>
                  </select>
                ) : (
                  <span className="font-semibold text-emerald-700">
                    {detailWargaModal.jabatan || 'Warga'}
                  </span>
                )}
              </p>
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

      {/* Modal Pembayaran / Upload Bukti Transfer */}
      {bayarModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-slate-900">
                {isAdmin ? 'Catat Pembayaran Lunas' : 'Upload Bukti Pembayaran'}
              </h3>
              <button
                onClick={() => setBayarModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitPembayaran} className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl">
                <div className="text-slate-500">Total Tagihan</div>
                <div className="text-lg font-bold text-emerald-700">
                  {formatRp(bayarModal.total)}
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Metode Bayar</label>
                <select
                  value={metodeBayar}
                  onChange={(e) => setMetodeBayar(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Transfer BCA">Transfer BCA</option>
                  <option value="Tunai / Cash">Tunai / Cash</option>
                  <option value="QRIS / E-Wallet">QRIS / E-Wallet</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Catatan (Opsional)</label>
                <input
                  placeholder="Contoh: Transfer a.n. Budi"
                  value={catatanBayar}
                  onChange={(e) => setCatatanBayar(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Bukti Transfer (Foto)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleFileRead(e, (name, url) => {
                      setBuktiFileName(name);
                      setBuktiDataUrl(url);
                    })
                  }
                  className="w-full text-[11px]"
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
                <div key={warga.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    {warga.nama} ({warga.noRumah})
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-semibold">{formatRp(tagihan.total)}</span>
                    <button
                      type="button"
                      onClick={() => handleSendWhatsApp(warga, tagihan)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold"
                    >
                      <MessageCircle className="w-3 h-3" /> WA
                    </button>
                  </div>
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
                Pratinjau foto tidak tersedia.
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