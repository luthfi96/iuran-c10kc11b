import React, { useState, useMemo, useEffect } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  Home,
  Users,
  Receipt,
  CreditCard,
  FileText,
  MessageCircle,
  LogOut,
  CheckCircle2,
  Clock,
  AlertCircle,
  Trash2,
  Plus,
  Search,
  Copy,
  X,
  UserPlus,
  Download,
  Shield,
  Building2,
  Pencil,
} from 'lucide-react';

// ============================================================================
// INISIALISASI FIREBASE FIRESTORE (REAL-TIME)
// ============================================================================
const firebaseConfig = {
  apiKey: 'AIzaSyDKldrmkqoyarQ60HwwwwmFNfNcIbKiNN8',
  authDomain: 'iuranc10kc11b.firebaseapp.com',
  projectId: 'iuranc10kc11b',
  storageBucket: 'iuranc10kc11b.firebasestorage.app',
  messagingSenderId: '132687478249',
  appId: '1:132687478249:web:084261392d0ecc3696df78',
  measurementId: 'G-6TJD3E54MW',
};

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

// ============================================================================
// KONFIGURASI UTAMA & DATA AWAL
// ============================================================================
const REKENING_BENDAHARA = {
  bank: 'BCA',
  nomor: '7035432124',
  atasNama: 'FIKI NURRACHMAN',
  keterangan: 'Transfer iuran bulanan GCC 2 Blok C (Gang C10 & C11)',
};

const TARIF_DEFAULT = {
  keamanan: 40000,
  sampah: 25000,
  kasRT: 5000,
  kasGang: 5000,
  rukem: 5000,
};

const TARIF_KOSONG = {
  keamanan: 40000,
  sampah: 0,
  kasRT: 0,
  kasGang: 5000,
  rukem: 0,
};

const getTarifByHunian = (hunian) =>
  hunian === 'Kosong' ? { ...TARIF_KOSONG } : { ...TARIF_DEFAULT };

const getTotalTarif = (rincian) =>
  Number(rincian.keamanan || 0) +
  Number(rincian.sampah || 0) +
  Number(rincian.kasRT || 0) +
  Number(rincian.kasGang || 0) +
  Number(rincian.rukem || 0);

const TOTAL_TARIF = getTotalTarif(TARIF_DEFAULT);

const INITIAL_WARGA = [];
const INITIAL_TAGIHAN = [];
const INITIAL_PENGELUARAN = [];

// ============================================================================
// FUNGSI HELPER
// ============================================================================
const formatRp = (num) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(num) || 0);
};

const formatPhoneWa = (phone) => {
  if (!phone) return '';
  let clean = String(phone).replace(/\D/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return clean;
};

const formatPeriodeLabel = (periode) => {
  if (!periode) return '-';
  const [y, m] = periode.split('-');
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${bulan[Number(m) - 1] || m} ${y}`;
};

const makeHouseKey = (gang, noRumah) =>
  `${String(gang || '').trim().toUpperCase()}|${String(noRumah || '').trim().toUpperCase()}`;

// ============================================================================
// KOMPONEN UTAMA
// ============================================================================
export default function App() {
  // State Auth (Satu Pintu Login)
  const [currentUser, setCurrentUser] = useState(null); // { role: 'admin' | 'warga', data? }
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // State Data (Real-time dari Firebase Firestore)
  const [wargaList, setWargaList] = useState(INITIAL_WARGA);
  const [tagihanList, setTagihanList] = useState(INITIAL_TAGIHAN);
  const [pengeluaranList, setPengeluaranList] = useState(INITIAL_PENGELUARAN);
  const [waLogs, setWaLogs] = useState([]);

  // Sinkronisasi Real-time ke Firebase Firestore
  useEffect(() => {
    const unsubWarga = onSnapshot(
      collection(db, 'warga'),
      (snap) => {
        setWargaList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => console.error('Firestore warga error:', err)
    );

    const unsubTagihan = onSnapshot(
      collection(db, 'tagihan'),
      (snap) => {
        const docs = snap.docs.map((d) => {
          const data = d.data();
          // Auto-koreksi jika masih ada tagihan lama bernilai 100.000 di Firestore
          if (Number(data.total) === 100000) {
            const newRincian = { ...TARIF_DEFAULT };
            const newTotal = getTotalTarif(newRincian);
            updateDoc(doc(db, 'tagihan', d.id), {
              rincian: newRincian,
              total: newTotal,
            }).catch(() => {});
            return { id: d.id, ...data, rincian: newRincian, total: newTotal };
          }
          return { id: d.id, ...data };
        });
        setTagihanList(docs);
      },
      (err) => console.error('Firestore tagihan error:', err)
    );

    const unsubPengeluaran = onSnapshot(
      collection(db, 'pengeluaran'),
      (snap) => {
        setPengeluaranList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => console.error('Firestore pengeluaran error:', err)
    );

    const unsubWa = onSnapshot(
      collection(db, 'waLogs'),
      (snap) => {
        const logs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.sentAt || '').localeCompare(a.sentAt || ''));
        setWaLogs(logs);
      },
      (err) => console.error('Firestore waLogs error:', err)
    );

    return () => {
      unsubWarga();
      unsubTagihan();
      unsubPengeluaran();
      unsubWa();
    };
  }, []);

  // State Navigasi & Filter
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [selectedPeriode, setSelectedPeriode] = useState('2026-12');
  const [searchQuery, setSearchQuery] = useState('');

  // State Modal & Toast
  const [toast, setToast] = useState(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [detailWargaModal, setDetailWargaModal] = useState(null);
  const [bayarModal, setBayarModal] = useState(null);
  const [kuitansiModal, setKuitansiModal] = useState(null);
  const [pengeluaranModal, setPengeluaranModal] = useState(false);
  const [deleteConfirmModal, setDeleteConfirmModal] = useState(null);
  const [previewBuktiModal, setPreviewBuktiModal] = useState(null);

  // State CRUD Admin (Edit Warga, Tagihan, Pengeluaran)
  const [editWargaModal, setEditWargaModal] = useState(null);
  const [editTagihanModal, setEditTagihanModal] = useState(null);
  const [createTagihanModal, setCreateTagihanModal] = useState(false);
  const [newTagihanForm, setNewTagihanForm] = useState({
    wargaId: '',
    periode: '2026-12',
    statusPembayaran: 'Belum Lunas',
  });
  const [editPengeluaranModal, setEditPengeluaranModal] = useState(null);

  // State Form Daftar Warga
  const [regForm, setRegForm] = useState({
    nama: '',
    username: '',
    password: '',
    gang: 'C10',
    noRumah: '',
    noHp: '',
    statusRumah: 'Pemilik',
    hunian: 'Diisi',
    jabatan: 'Warga',
  });

  // State Form Pembayaran & Pengeluaran
  const [payMetode, setPayMetode] = useState('Transfer BCA');
  const [payBuktiUrl, setPayBuktiUrl] = useState('');
  const [payBuktiName, setPayBuktiName] = useState('');
  const [newPengeluaran, setNewPengeluaran] = useState({
    tanggal: '2026-12-26',
    keterangan: '',
    nominal: '',
    buktiUrl: '',
    buktiName: '',
  });

  const isAdmin = currentUser?.role === 'admin';

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Menu Navigasi
  const menuItems = useMemo(() => {
    if (isAdmin) {
      return [
        { id: 'dashboard', label: 'Monitoring Iuran', icon: Home },
        { id: 'warga', label: 'Data Warga', icon: Users },
        { id: 'kasgang', label: 'Kas Gang & Pengeluaran', icon: CreditCard },
        { id: 'laporan', label: 'Laporan & Export Excel', icon: FileText },
        { id: 'reminder', label: 'Reminder WhatsApp (Pengurus)', icon: MessageCircle },
      ];
    }
    return [
      { id: 'dashboard', label: 'Tagihan Rumah Saya', icon: Receipt },
      { id: 'kasgang', label: 'Kas Gang & Pengeluaran', icon: CreditCard },
      { id: 'riwayat', label: 'Riwayat & Kuitansi', icon: FileText },
    ];
  }, [isAdmin]);

  // Statistik Rumah (Anti Double berdasarkan houseKey)
  const houseStats = useMemo(() => {
    const map = new Map();
    wargaList.forEach((w) => {
      const key = makeHouseKey(w.gang, w.noRumah);
      if (!map.has(key)) {
        map.set(key, w.hunian || 'Diisi');
      } else if (w.hunian === 'Diisi') {
        map.set(key, 'Diisi');
      }
    });
    let diisi = 0;
    let kosong = 0;
    map.forEach((status) => {
      if (status === 'Kosong') kosong++;
      else diisi++;
    });
    return { totalRumah: map.size, diisi, kosong };
  }, [wargaList]);

  // Saldo Kas Gang
  const saldoKasGang = useMemo(() => {
    const masuk = tagihanList
      .filter((t) => t.statusPembayaran === 'Lunas')
      .reduce((acc, t) => acc + Number(t.rincian?.kasGang || 0), 0);
    const keluar = pengeluaranList.reduce((acc, p) => acc + Number(p.nominal || 0), 0);
    return { masuk, keluar, saldo: masuk - keluar };
  }, [tagihanList, pengeluaranList]);

  // Laporan Bulanan (yang sudah Lunas) untuk Setoran RT
  const laporanBulanan = useMemo(() => {
    const targetTagihan = tagihanList.filter(
      (t) => t.periode === selectedPeriode && t.statusPembayaran === 'Lunas'
    );

    let totalPendapatan = 0;
    let totalSampah = 0;
    let totalKeamanan = 0;
    let totalKasRT = 0;
    let totalRukem = 0;
    let totalKasGang = 0;

    const rows = targetTagihan.map((t, idx) => {
      const warga = wargaList.find((w) => w.id === t.wargaId);
      const sampah = Number(t.rincian?.sampah ?? 0);
      const keamanan = Number(t.rincian?.keamanan ?? 0);
      const kasRT = Number(t.rincian?.kasRT ?? 0);
      const rukem = Number(t.rincian?.rukem ?? 0);
      const kasGang = Number(t.rincian?.kasGang ?? 0);
      const total = Number(t.total ?? sampah + keamanan + kasRT + rukem + kasGang);

      totalPendapatan += total;
      totalSampah += sampah;
      totalKeamanan += keamanan;
      totalKasRT += kasRT;
      totalRukem += rukem;
      totalKasGang += kasGang;

      return {
        no: idx + 1,
        nama: warga?.nama || '-',
        gang: warga?.gang || '-',
        noRumah: warga?.noRumah || '-',
        sampah,
        keamanan,
        kasRT,
        rukem,
        kasGang,
        total,
        status: t.statusPembayaran,
      };
    });

    const totalTransferRT = totalSampah + totalKeamanan + totalKasRT + totalRukem;

    return {
      rows,
      jumlahRumahLunas: targetTagihan.length,
      totalPendapatan,
      totalSampah,
      totalKeamanan,
      totalKasRT,
      totalRukem,
      totalKasGang,
      totalTransferRT,
    };
  }, [tagihanList, wargaList, selectedPeriode]);

  // ============================================================================
  // HANDLERS AUTH
  // ============================================================================
  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    const uname = loginUsername.trim().toLowerCase();
    const pwd = loginPassword.trim();

    if ((uname === 'superadmin' || uname === 'admin') && pwd === '1234') {
      setCurrentUser({ role: 'admin', nama: 'Super Admin' });
      setActiveMenu('dashboard');
      showToast('Selamat datang, Super Admin!');
      return;
    }

    const found = wargaList.find(
      (w) => w.username.toLowerCase() === uname && w.password === pwd
    );
    if (found) {
      setCurrentUser({ role: 'warga', data: found });
      setActiveMenu('dashboard');
      showToast(`Selamat datang, ${found.nama}!`);
      return;
    }

    setLoginError('Username atau password salah. Silakan coba lagi.');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setLoginUsername('');
    setLoginPassword('');
    setLoginError('');
    setActiveMenu('dashboard');
  };

  // ============================================================================
  // HANDLERS WHATSAPP
  // ============================================================================
  const handleSendWhatsAppReminder = async (warga, tagihan) => {
    const phone = formatPhoneWa(warga.noHp);
    const log = {
      id: `log-wa-${Date.now()}-${warga.id}`,
      wargaId: warga.id,
      nama: warga.nama,
      noHp: warga.noHp || '-',
      noRumah: `${warga.gang} ${warga.noRumah}`,
      periode: tagihan.periode,
      total: tagihan.total,
      sentAt: new Date().toISOString(),
      status: 'Reminder WhatsApp Dibuka',
    };
    setWaLogs((prev) => [log, ...prev]);
    try {
      await setDoc(doc(db, 'waLogs', log.id), log);
    } catch (err) {
      console.error('Gagal menyimpan log WA:', err);
    }

    if (!phone) {
      showToast(`No. WA ${warga.nama} belum diisi.`, 'error');
      return;
    }

    const pesan = `Assalamu'alaikum Wr. Wb. Bapak/Ibu *${warga.nama}* (${warga.gang} ${warga.noRumah}),\n\nMengingatkan pembayaran Iuran Warga GCC 2 periode *${formatPeriodeLabel(tagihan.periode)}* sebesar *${formatRp(tagihan.total)}* saat ini berstatus *Belum Lunas*.\n\nPembayaran dapat ditransfer ke:\n*${REKENING_BENDAHARA.bank} ${REKENING_BENDAHARA.nomor}*\na.n. *${REKENING_BENDAHARA.atasNama}*\n(${REKENING_BENDAHARA.keterangan})\n\nTerima kasih atas kerjasamanya. 🙏`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener,noreferrer');
    showToast(`Membuka WhatsApp reminder untuk ${warga.nama}...`);
  };

  const handleSendWhatsAppThanks = async (warga, tagihan) => {
    const phone = formatPhoneWa(warga.noHp);
    const log = {
      id: `log-wa-thx-${Date.now()}-${warga.id}`,
      wargaId: warga.id,
      nama: warga.nama,
      noHp: warga.noHp || '-',
      noRumah: `${warga.gang} ${warga.noRumah}`,
      periode: tagihan.periode,
      total: tagihan.total,
      sentAt: new Date().toISOString(),
      status: 'Terima Kasih WhatsApp Dibuka',
    };
    setWaLogs((prev) => [log, ...prev]);
    try {
      await setDoc(doc(db, 'waLogs', log.id), log);
    } catch (err) {
      console.error('Gagal menyimpan log WA terima kasih:', err);
    }

    if (!phone) {
      showToast(`Pembayaran Lunas tercatat, namun No. WA ${warga.nama} belum diisi.`, 'error');
      return;
    }

    const pesan = `Assalamu'alaikum Wr. Wb. Bapak/Ibu *${warga.nama}* (${warga.gang} ${warga.noRumah}),\n\nTerima kasih, pembayaran Iuran Warga GCC 2 periode *${formatPeriodeLabel(tagihan.periode)}* sebesar *${formatRp(tagihan.total)}* telah kami terima dan berstatus *LUNAS*. 🙏\n\nSemoga berkah dan sehat selalu.`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener,noreferrer');
  };

  const handleDeleteWaLog = async (logId) => {
    setWaLogs((prev) => prev.filter((l) => l.id !== logId));
    try {
      await deleteDoc(doc(db, 'waLogs', logId));
      showToast('Log reminder WhatsApp berhasil dihapus.');
    } catch (err) {
      console.error('Gagal menghapus log WA:', err);
      showToast('Gagal menghapus log WA di server.', 'error');
    }
  };

  const handleClearAllWaLogs = async () => {
    if (waLogs.length === 0) return;
    const toDelete = [...waLogs];
    setWaLogs([]);
    try {
      for (const l of toDelete) {
        await deleteDoc(doc(db, 'waLogs', l.id));
      }
      showToast('Semua log reminder WhatsApp berhasil dihapus.');
    } catch (err) {
      console.error('Gagal menghapus semua log WA:', err);
      showToast('Gagal menghapus semua log WA di server.', 'error');
    }
  };

  // ============================================================================
  // HANDLERS WARGA (DAFTAR, UPDATE JABATAN, HAPUS)
  // ============================================================================
  const handleRegisterWarga = async (e) => {
    e.preventDefault();
    if (
      !regForm.nama.trim() ||
      !regForm.username.trim() ||
      !regForm.password.trim() ||
      !regForm.noRumah.trim() ||
      !regForm.noHp.trim()
    ) {
      showToast('Semua kolom bertanda bintang (*) wajib diisi!', 'error');
      return;
    }

    const newWarga = {
      id: `w-${Date.now()}`,
      nama: regForm.nama.trim(),
      username: regForm.username.trim().toLowerCase(),
      password: regForm.password,
      gang: regForm.gang,
      noRumah: regForm.noRumah.trim(),
      noHp: regForm.noHp.trim(),
      statusRumah: regForm.statusRumah,
      hunian: regForm.hunian,
      // Hanya Super Admin yang dapat menetapkan jabatan
      jabatan: isAdmin ? regForm.jabatan : 'Warga',
    };

    const houseKey = makeHouseKey(newWarga.gang, newWarga.noRumah);
    const sudahAdaTagihan = tagihanList.some(
      (t) => t.houseKey === houseKey && t.periode === selectedPeriode
    );

    setWargaList((prev) => [...prev, newWarga]);

    try {
      await setDoc(doc(db, 'warga', newWarga.id), newWarga);
    } catch (err) {
      console.error('Gagal menyimpan warga ke Firebase:', err);
      showToast('Gagal menyimpan ke server, coba lagi.', 'error');
      return;
    }

    // Anti Data Double: hanya buat tagihan jika rumah ini belum punya tagihan di periode aktif
    if (!sudahAdaTagihan) {
      const rincianTarif = getTarifByHunian(newWarga.hunian);
      const newTagihan = {
        id: `t-${Date.now()}`,
        wargaId: newWarga.id,
        houseKey,
        periode: selectedPeriode,
        rincian: rincianTarif,
        total: getTotalTarif(rincianTarif),
        statusPembayaran: 'Belum Lunas',
        paidAt: null,
        metode: '',
      };
      setTagihanList((prev) => [...prev, newTagihan]);
      try {
        await setDoc(doc(db, 'tagihan', newTagihan.id), newTagihan);
      } catch (err) {
        console.error('Gagal menyimpan tagihan ke Firebase:', err);
      }
    }

    setShowRegisterModal(false);
    setRegForm({
      nama: '',
      username: '',
      password: '',
      gang: 'C10',
      noRumah: '',
      noHp: '',
      statusRumah: 'Pemilik',
      hunian: 'Diisi',
      jabatan: 'Warga',
    });

    showToast(
      sudahAdaTagihan
        ? `Akun ${newWarga.nama} terdaftar dan terhubung ke tagihan ${newWarga.gang} ${newWarga.noRumah} (Anti Data Double).`
        : `Warga ${newWarga.nama} berhasil didaftarkan!`
    );
  };

  const handleUpdateJabatan = async (wargaId, jabatanBaru) => {
    if (!isAdmin) return;
    setWargaList((prev) =>
      prev.map((w) => (w.id === wargaId ? { ...w, jabatan: jabatanBaru } : w))
    );
    if (detailWargaModal?.id === wargaId) {
      setDetailWargaModal((prev) => ({ ...prev, jabatan: jabatanBaru }));
    }
    try {
      await updateDoc(doc(db, 'warga', wargaId), { jabatan: jabatanBaru });
      showToast(`Jabatan diperbarui menjadi ${jabatanBaru}.`);
    } catch (err) {
      console.error('Gagal memperbarui jabatan:', err);
      showToast('Gagal memperbarui jabatan di server.', 'error');
    }
  };

  const handleConfirmDeleteWarga = async () => {
    if (!deleteConfirmModal) return;
    const targetId = deleteConfirmModal.id;
    const targetName = deleteConfirmModal.nama;
    const tagihanToDelete = tagihanList.filter((t) => t.wargaId === targetId);

    setWargaList((prev) => prev.filter((w) => w.id !== targetId));
    setTagihanList((prev) => prev.filter((t) => t.wargaId !== targetId));
    setDeleteConfirmModal(null);
    if (detailWargaModal?.id === targetId) setDetailWargaModal(null);

    try {
      await deleteDoc(doc(db, 'warga', targetId));
      for (const t of tagihanToDelete) {
        await deleteDoc(doc(db, 'tagihan', t.id));
      }
      showToast(`Data warga ${targetName} beserta tagihannya telah dihapus.`);
    } catch (err) {
      console.error('Gagal menghapus warga di Firebase:', err);
      showToast('Gagal menghapus data di server.', 'error');
    }
  };

  // UPDATE DATA WARGA (CRUD)
  const handleSaveEditWarga = async (e) => {
    e.preventDefault();
    if (!editWargaModal || !isAdmin) return;
    const updatedWarga = {
      ...editWargaModal,
      nama: editWargaModal.nama.trim(),
      username: editWargaModal.username.trim().toLowerCase(),
      password: editWargaModal.password,
      gang: editWargaModal.gang,
      noRumah: editWargaModal.noRumah.trim(),
      noHp: editWargaModal.noHp.trim(),
      statusRumah: editWargaModal.statusRumah,
      hunian: editWargaModal.hunian,
      jabatan: editWargaModal.jabatan || 'Warga',
    };
    const newHouseKey = makeHouseKey(updatedWarga.gang, updatedWarga.noRumah);

    setWargaList((prev) =>
      prev.map((w) => (w.id === updatedWarga.id ? updatedWarga : w))
    );
    try {
      await updateDoc(doc(db, 'warga', updatedWarga.id), {
        nama: updatedWarga.nama,
        username: updatedWarga.username,
        password: updatedWarga.password,
        gang: updatedWarga.gang,
        noRumah: updatedWarga.noRumah,
        noHp: updatedWarga.noHp,
        statusRumah: updatedWarga.statusRumah,
        hunian: updatedWarga.hunian,
        jabatan: updatedWarga.jabatan,
      });

      // Sesuaikan tagihan periode aktif jika kondisi hunian berubah & belum lunas
      const activeTagihan = tagihanList.find(
        (t) => t.wargaId === updatedWarga.id && t.periode === selectedPeriode && t.statusPembayaran !== 'Lunas'
      );
      if (activeTagihan) {
        const newRincian = getTarifByHunian(updatedWarga.hunian);
        const newTotal = getTotalTarif(newRincian);
        setTagihanList((prev) =>
          prev.map((t) =>
            t.id === activeTagihan.id
              ? { ...t, houseKey: newHouseKey, rincian: newRincian, total: newTotal }
              : t
          )
        );
        await updateDoc(doc(db, 'tagihan', activeTagihan.id), {
          houseKey: newHouseKey,
          rincian: newRincian,
          total: newTotal,
        });
      }

      showToast(`Data warga ${updatedWarga.nama} berhasil diperbarui!`);
      setEditWargaModal(null);
    } catch (err) {
      console.error('Gagal memperbarui warga:', err);
      showToast('Gagal memperbarui data warga di server.', 'error');
    }
  };

  // ============================================================================
  // HANDLERS TAGIHAN CRUD (CREATE, UPDATE, DELETE)
  // ============================================================================
  const handleCreateTagihan = async (e) => {
    e.preventDefault();
    if (!isAdmin || !newTagihanForm.wargaId) return;
    const warga = wargaList.find((w) => w.id === newTagihanForm.wargaId);
    if (!warga) return;

    const houseKey = makeHouseKey(warga.gang, warga.noRumah);
    const exists = tagihanList.some(
      (t) => t.houseKey === houseKey && t.periode === newTagihanForm.periode
    );
    if (exists) {
      showToast(`Tagihan untuk ${warga.gang} ${warga.noRumah} periode ini sudah ada!`, 'error');
      return;
    }

    const rincian = getTarifByHunian(warga.hunian);
    const newItem = {
      id: `t-${Date.now()}`,
      wargaId: warga.id,
      houseKey,
      periode: newTagihanForm.periode,
      rincian,
      total: getTotalTarif(rincian),
      statusPembayaran: newTagihanForm.statusPembayaran,
      paidAt: newTagihanForm.statusPembayaran === 'Lunas' ? new Date().toISOString() : null,
      metode: newTagihanForm.statusPembayaran === 'Lunas' ? 'Transfer BCA' : '',
    };

    setTagihanList((prev) => [newItem, ...prev]);
    try {
      await setDoc(doc(db, 'tagihan', newItem.id), newItem);
      showToast(`Tagihan baru untuk ${warga.nama} berhasil dibuat!`);
    } catch (err) {
      console.error('Gagal membuat tagihan:', err);
      showToast('Gagal membuat tagihan di server.', 'error');
    }
    setCreateTagihanModal(false);
  };

  const handleSaveEditTagihan = async (e) => {
    e.preventDefault();
    if (!editTagihanModal || !isAdmin) return;
    const r = {
      keamanan: Number(editTagihanModal.rincian?.keamanan || 0),
      sampah: Number(editTagihanModal.rincian?.sampah || 0),
      kasRT: Number(editTagihanModal.rincian?.kasRT || 0),
      kasGang: Number(editTagihanModal.rincian?.kasGang || 0),
      rukem: Number(editTagihanModal.rincian?.rukem || 0),
    };
    const total = getTotalTarif(r);
    const updated = {
      ...editTagihanModal,
      rincian: r,
      total,
      paidAt:
        editTagihanModal.statusPembayaran === 'Lunas'
          ? editTagihanModal.paidAt || new Date().toISOString()
          : null,
    };

    setTagihanList((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    try {
      await updateDoc(doc(db, 'tagihan', updated.id), {
        periode: updated.periode,
        rincian: r,
        total,
        statusPembayaran: updated.statusPembayaran,
        metode: updated.metode || '',
        paidAt: updated.paidAt,
      });
      showToast('Data tagihan berhasil diperbarui!');
      setEditTagihanModal(null);
    } catch (err) {
      console.error('Gagal update tagihan:', err);
      showToast('Gagal memperbarui tagihan di server.', 'error');
    }
  };

  const handleDeleteTagihan = async (tagihan) => {
    if (!isAdmin) return;
    setTagihanList((prev) => prev.filter((t) => t.id !== tagihan.id));
    try {
      await deleteDoc(doc(db, 'tagihan', tagihan.id));
      showToast('Tagihan berhasil dihapus.');
    } catch (err) {
      console.error('Gagal menghapus tagihan:', err);
      showToast('Gagal menghapus tagihan di server.', 'error');
    }
  };

  // ============================================================================
  // HANDLERS PEMBAYARAN & PENGELUARAN
  // ============================================================================
  const handleVerifikasiLunas = async (tagihan) => {
    const updated = {
      ...tagihan,
      statusPembayaran: 'Lunas',
      paidAt: new Date().toISOString(),
      metode: tagihan.metode || 'Transfer BCA',
    };
    setTagihanList((prev) => prev.map((t) => (t.id === tagihan.id ? updated : t)));
    try {
      await updateDoc(doc(db, 'tagihan', tagihan.id), {
        statusPembayaran: updated.statusPembayaran,
        paidAt: updated.paidAt,
        metode: updated.metode,
      });
    } catch (err) {
      console.error('Gagal verifikasi lunas:', err);
    }
    const warga = wargaList.find((w) => w.id === tagihan.wargaId);
    if (warga) {
      handleSendWhatsAppThanks(warga, updated);
      showToast(`Pembayaran ${warga.nama} dikonfirmasi Lunas & WhatsApp Terima Kasih dibuka!`);
    }
  };

  const handleSubmitBayar = async (e) => {
    e.preventDefault();
    if (!bayarModal) return;

    const statusBaru = isAdmin ? 'Lunas' : 'Menunggu Verifikasi';
    const updatedRecord = {
      ...bayarModal,
      statusPembayaran: statusBaru,
      paidAt: new Date().toISOString(),
      metode: payMetode,
      ...(payBuktiUrl ? { buktiTransfer: payBuktiUrl, buktiTransferName: payBuktiName } : {}),
    };

    setTagihanList((prev) =>
      prev.map((t) => (t.id === bayarModal.id ? updatedRecord : t))
    );
    try {
      await updateDoc(doc(db, 'tagihan', bayarModal.id), {
        statusPembayaran: statusBaru,
        paidAt: updatedRecord.paidAt,
        metode: payMetode,
        ...(payBuktiUrl ? { buktiTransfer: payBuktiUrl, buktiTransferName: payBuktiName } : {}),
      });
    } catch (err) {
      console.error('Gagal update pembayaran:', err);
    }

    if (isAdmin) {
      const warga = wargaList.find((w) => w.id === bayarModal.wargaId);
      if (warga) handleSendWhatsAppThanks(warga, updatedRecord);
      showToast('Pembayaran dicatat Lunas & WhatsApp Terima Kasih dibuka!');
    } else {
      showToast('Konfirmasi & bukti pembayaran terkirim! Menunggu verifikasi Pengurus.');
    }
    setPayBuktiUrl('');
    setPayBuktiName('');
    setBayarModal(null);
  };

  // Upload & kompres file gambar menjadi Data URL (agar muat di Firestore)
  const handleUploadDokumenWarga = (field, e) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser?.data) return;
    if (file.size > 700 * 1024) {
      showToast('Ukuran file maksimal 700 KB agar bisa tersimpan dengan baik.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      const wargaId = currentUser.data.id;
      const updateObj = { [field]: dataUrl, [`${field}Name`]: file.name };

      setWargaList((prev) =>
        prev.map((w) => (w.id === wargaId ? { ...w, ...updateObj } : w))
      );
      setCurrentUser((prev) => ({
        ...prev,
        data: { ...prev.data, ...updateObj },
      }));

      try {
        await updateDoc(doc(db, 'warga', wargaId), updateObj);
        showToast(`${field === 'kkUrl' ? 'Kartu Keluarga (KK)' : 'KTP'} berhasil diupload!`);
      } catch (err) {
        console.error('Gagal upload dokumen warga:', err);
        showToast('Gagal menyimpan dokumen ke server.', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBuktiFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 700 * 1024) {
      showToast('Ukuran bukti transfer maksimal 700 KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPayBuktiUrl(reader.result);
      setPayBuktiName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handlePengeluaranBuktiChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 700 * 1024) {
      showToast('Ukuran bukti dokumen maksimal 700 KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setNewPengeluaran((prev) => ({
        ...prev,
        buktiUrl: reader.result,
        buktiName: file.name,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleAddPengeluaran = async (e) => {
    e.preventDefault();
    if (!newPengeluaran.keterangan || !newPengeluaran.nominal) return;
    if (!newPengeluaran.buktiUrl) {
      showToast('Bukti dokumen pengeluaran wajib diupload!', 'error');
      return;
    }
    const item = {
      id: `p-${Date.now()}`,
      tanggal: newPengeluaran.tanggal,
      keterangan: newPengeluaran.keterangan,
      nominal: Number(newPengeluaran.nominal),
      periode: selectedPeriode,
      buktiUrl: newPengeluaran.buktiUrl,
      buktiName: newPengeluaran.buktiName,
    };
    setPengeluaranList((prev) => [item, ...prev]);
    try {
      await setDoc(doc(db, 'pengeluaran', item.id), item);
      showToast('Pengeluaran kas gang beserta bukti dokumen berhasil dicatat.');
    } catch (err) {
      console.error('Gagal menyimpan pengeluaran:', err);
      showToast('Gagal menyimpan pengeluaran ke server.', 'error');
    }
    setNewPengeluaran({
      tanggal: '2026-12-26',
      keterangan: '',
      nominal: '',
      buktiUrl: '',
      buktiName: '',
    });
    setPengeluaranModal(false);
  };

  // UPDATE & DELETE PENGELUARAN (CRUD)
  const handleSaveEditPengeluaran = async (e) => {
    e.preventDefault();
    if (!editPengeluaranModal || !isAdmin) return;
    const updated = {
      ...editPengeluaranModal,
      nominal: Number(editPengeluaranModal.nominal || 0),
    };
    setPengeluaranList((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
    try {
      await updateDoc(doc(db, 'pengeluaran', updated.id), {
        tanggal: updated.tanggal,
        keterangan: updated.keterangan,
        nominal: updated.nominal,
        ...(updated.buktiUrl
          ? { buktiUrl: updated.buktiUrl, buktiName: updated.buktiName || '' }
          : {}),
      });
      showToast('Data pengeluaran berhasil diperbarui!');
      setEditPengeluaranModal(null);
    } catch (err) {
      console.error('Gagal memperbarui pengeluaran:', err);
      showToast('Gagal memperbarui pengeluaran di server.', 'error');
    }
  };

  const handleDeletePengeluaran = async (item) => {
    if (!isAdmin) return;
    setPengeluaranList((prev) => prev.filter((p) => p.id !== item.id));
    try {
      await deleteDoc(doc(db, 'pengeluaran', item.id));
      showToast(`Pengeluaran "${item.keterangan}" berhasil dihapus.`);
    } catch (err) {
      console.error('Gagal menghapus pengeluaran:', err);
      showToast('Gagal menghapus pengeluaran di server.', 'error');
    }
  };

  const handleExportExcel = () => {
    const loadXLSX = () =>
      new Promise((resolve, reject) => {
        if (window.XLSX) {
          resolve(window.XLSX);
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
        script.onload = () => resolve(window.XLSX);
        script.onerror = () => reject(new Error('Gagal memuat library Excel (.xlsx)'));
        document.head.appendChild(script);
      });

    loadXLSX()
      .then((XLSX) => {
        const wsData = [
          [
            'No',
            'Nama Warga',
            'Gang',
            'No. Rumah',
            'Sampah',
            'Keamanan',
            'Kas RT',
            'Rukem',
            'Kas Gang',
            'Total Iuran',
            'Status',
          ],
          ...laporanBulanan.rows.map((r) => [
            r.no,
            r.nama,
            r.gang,
            r.noRumah,
            r.sampah,
            r.keamanan,
            r.kasRT,
            r.rukem,
            r.kasGang,
            r.total,
            r.status,
          ]),
          [],
          ['', 'RINGKASAN LAPORAN BULANAN', formatPeriodeLabel(selectedPeriode)],
          ['', 'Total Pendapatan Iuran (Lunas)', laporanBulanan.totalPendapatan],
          ['', 'Total Sampah (Transfer RT)', laporanBulanan.totalSampah],
          ['', 'Total Keamanan (Transfer RT)', laporanBulanan.totalKeamanan],
          ['', 'Total Kas RT (Transfer RT)', laporanBulanan.totalKasRT],
          ['', 'Total Rukem (Transfer RT)', laporanBulanan.totalRukem],
          ['', 'TOTAL TRANSFER KE BENDAHARA RT', laporanBulanan.totalTransferRT],
          ['', 'Sisa Kas Gang (Dipegang Gang)', laporanBulanan.totalKasGang],
        ];

        const ws = XLSX.utils.aoa_to_sheet(wsData);
        ws['!cols'] = [
          { wch: 5 },
          { wch: 24 },
          { wch: 8 },
          { wch: 12 },
          { wch: 12 },
          { wch: 12 },
          { wch: 12 },
          { wch: 12 },
          { wch: 12 },
          { wch: 14 },
          { wch: 14 },
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Laporan Iuran');
        XLSX.writeFile(wb, `Laporan_Iuran_GCC2_${selectedPeriode}.xlsx`);
        showToast(
          `Laporan periode ${formatPeriodeLabel(selectedPeriode)} berhasil diexport ke Excel (.xlsx)!`
        );
      })
      .catch((err) => {
        console.error('Export Excel error:', err);
        showToast('Gagal mengunduh file Excel (.xlsx). Pastikan koneksi internet aktif.', 'error');
      });
  };

  // Helper Badge Jabatan
  const renderJabatanBadge = (jabatan) => {
    if (!jabatan || jabatan === 'Warga') return null;
    const isRT = jabatan === 'Pengurus RT';
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
          isRT ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-800'
        }`}
      >
        <Shield className="w-2.5 h-2.5" />
        {jabatan}
      </span>
    );
  };

  // ============================================================================
  // HALAMAN LOGIN (SATU PINTU)
  // ============================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg p-7 sm:p-8">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md mb-3">
              <Building2 className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Sistem Iuran Warga</h1>
            <p className="text-xs text-slate-500 mt-1">
              GCC 2 Blok C (Gang C10 & C11)
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username
              </label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="Masukkan username Anda"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            {loginError && (
              <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
            >
              Masuk
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-500 mb-2">Belum punya akun warga?</p>
            <button
              onClick={() => setShowRegisterModal(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              <UserPlus className="w-4 h-4" />
              Daftar Akun Warga Baru
            </button>
          </div>
        </div>

        {/* Modal Daftar Warga Baru dari halaman Login */}
        {showRegisterModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Daftar Akun Warga Baru</h3>
                <button onClick={() => setShowRegisterModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleRegisterWarga} className="p-5 space-y-3 text-xs">
                <p className="text-[11px] text-rose-600 font-medium">* Kolom wajib diisi</p>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Nama Lengkap <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.nama}
                    onChange={(e) => setRegForm({ ...regForm, nama: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Username <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regForm.username}
                      onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Password <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Gang <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={regForm.gang}
                      onChange={(e) => setRegForm({ ...regForm, gang: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="C10">C10</option>
                      <option value="C11">C11</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      No. Rumah <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="No. 05"
                      value={regForm.noRumah}
                      onChange={(e) => setRegForm({ ...regForm, noRumah: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    No. WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="0812xxxxxxxx"
                    value={regForm.noHp}
                    onChange={(e) => setRegForm({ ...regForm, noHp: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Status Rumah <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={regForm.statusRumah}
                      onChange={(e) => setRegForm({ ...regForm, statusRumah: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="Pemilik">Pemilik</option>
                      <option value="Penyewa">Penyewa</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Kondisi Hunian <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={regForm.hunian}
                      onChange={(e) => setRegForm({ ...regForm, hunian: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="Diisi">Diisi</option>
                      <option value="Kosong">Kosong</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold mt-2"
                >
                  Daftar Sekarang
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Filter Monitoring Tagihan
  const filteredTagihan = tagihanList.filter((t) => {
    if (t.periode !== selectedPeriode) return false;
    if (!isAdmin) {
      const myHouse = makeHouseKey(currentUser.data.gang, currentUser.data.noRumah);
      return t.houseKey === myHouse;
    }
    const warga = wargaList.find((w) => w.id === t.wargaId);
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      warga?.nama.toLowerCase().includes(q) ||
      warga?.noRumah.toLowerCase().includes(q) ||
      warga?.gang.toLowerCase().includes(q)
    );
  });

  // ============================================================================
  // DASHBOARD UTAMA (ADMIN & WARGA)
  // ============================================================================
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900 text-sm leading-tight">Iuran GCC 2</h2>
            <p className="text-[11px] text-slate-500">
              {isAdmin ? 'Panel Pengurus' : 'Portal Warga'}
            </p>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveMenu(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="bg-white border-b border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-bold text-slate-900 text-base">
              {menuItems.find((m) => m.id === activeMenu)?.label}
            </h1>
            <p className="text-xs text-slate-500">
              Halo, <span className="font-semibold text-slate-700">{isAdmin ? 'Super Admin' : currentUser.data.nama}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedPeriode}
              onChange={(e) => setSelectedPeriode(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white"
            >
              <option value="2026-12">Desember 2026</option>
              <option value="2026-11">November 2026</option>
              <option value="2027-01">Januari 2027</option>
            </select>
          </div>
        </header>

        <div className="p-5 space-y-5 flex-1">
          {/* ADMIN: MONITORING IURAN */}
          {isAdmin && activeMenu === 'dashboard' && (
            <div className="space-y-4">
              {/* Kartu Statistik */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <p className="text-xs font-medium text-slate-500">Total Warga Terdaftar</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{houseStats.totalRumah} Rumah</p>
                  <div className="flex items-center gap-3 mt-2 text-xs font-medium">
                    <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      Dihuni: {houseStats.diisi}
                    </span>
                    <span className="text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                      Kosong: {houseStats.kosong}
                    </span>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <p className="text-xs font-medium text-slate-500">Total Pendapatan (Lunas)</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">
                    {formatRp(laporanBulanan.totalPendapatan)}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {laporanBulanan.jumlahRumahLunas} Rumah sudah lunas
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <p className="text-xs font-medium text-slate-500">Saldo Kas Gang</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">
                    {formatRp(saldoKasGang.saldo)}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Masuk {formatRp(saldoKasGang.masuk)} • Keluar {formatRp(saldoKasGang.keluar)}
                  </p>
                </div>
              </div>

              {/* Search & Tabel Monitoring */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Cari nama atau no. rumah..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <button
                    onClick={() => {
                      setNewTagihanForm({
                        wargaId: wargaList[0]?.id || '',
                        periode: selectedPeriode,
                        statusPembayaran: 'Belum Lunas',
                      });
                      setCreateTagihanModal(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" /> Buat Tagihan
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-3 px-4 font-semibold">Warga</th>
                        <th className="py-3 px-4 font-semibold">Rumah</th>
                        <th className="py-3 px-4 font-semibold">Total Iuran</th>
                        <th className="py-3 px-4 font-semibold">Status & Reminder</th>
                        <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTagihan.map((t) => {
                        const warga = wargaList.find((w) => w.id === t.wargaId);
                        if (!warga) return null;
                        return (
                          <tr key={t.id} className="hover:bg-slate-50/60">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-800 flex items-center gap-1.5 flex-wrap">
                                <span>{warga.nama}</span>
                                {renderJabatanBadge(warga.jabatan)}
                              </div>
                              <div className="text-[11px] text-slate-500">{warga.statusRumah}</div>
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              {warga.gang} {warga.noRumah}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              {formatRp(t.total)}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                {t.statusPembayaran === 'Lunas' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Lunas
                                  </span>
                                )}
                                {t.statusPembayaran === 'Menunggu Verifikasi' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
                                    <Clock className="w-3.5 h-3.5" /> Menunggu Verifikasi
                                  </span>
                                )}
                                {t.statusPembayaran === 'Belum Lunas' && (
                                  <>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold">
                                      <AlertCircle className="w-3.5 h-3.5" /> Belum Lunas
                                    </span>
                                    <button
                                      onClick={() => handleSendWhatsAppReminder(warga, t)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition"
                                      title="Kirim Reminder WhatsApp"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" /> WA
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {t.buktiTransfer && (
                                  <button
                                    onClick={() => setPreviewBuktiModal({ url: t.buktiTransfer, title: `Bukti Transfer - ${warga.nama} (${formatPeriodeLabel(t.periode)})` })}
                                    className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold"
                                  >
                                    Bukti
                                  </button>
                                )}
                                {t.statusPembayaran === 'Menunggu Verifikasi' && (
                                  <button
                                    onClick={() => handleVerifikasiLunas(t)}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                                  >
                                    Konfirmasi & WA
                                  </button>
                                )}
                                {t.statusPembayaran === 'Belum Lunas' && (
                                  <button
                                    onClick={() => setBayarModal(t)}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-semibold"
                                  >
                                    Catat Lunas
                                  </button>
                                )}
                                {t.statusPembayaran === 'Lunas' && (
                                  <button
                                    onClick={() => setKuitansiModal({ tagihan: t, warga })}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
                                  >
                                    Kuitansi
                                  </button>
                                )}
                                <button
                                  onClick={() => setEditTagihanModal({ ...t, rincian: { ...t.rincian } })}
                                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                                  title="Edit Tagihan"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteTagihan(t)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                                  title="Hapus Tagihan"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ADMIN: DATA WARGA */}
          {isAdmin && activeMenu === 'warga' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 text-sm">Daftar Warga Terdaftar</h3>
                <button
                  onClick={() => setShowRegisterModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" /> Tambah Warga
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {wargaList.map((w) => (
                  <div key={w.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5 flex-wrap">
                            <span>{w.nama}</span>
                            {renderJabatanBadge(w.jabatan)}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {w.gang} {w.noRumah} • {w.statusRumah} ({w.hunian})
                          </p>
                        </div>
                        <button
                          onClick={() => setDeleteConfirmModal(w)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                          title="Hapus Warga"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 mt-2">WA: {w.noHp || '-'}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDetailWargaModal(w)}
                        className="flex-1 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        Detail
                      </button>
                      <button
                        onClick={() => setEditWargaModal({ ...w })}
                        className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-xs font-semibold text-white inline-flex items-center justify-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ADMIN: LAPORAN & EXPORT EXCEL */}
          {isAdmin && activeMenu === 'laporan' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Laporan Bulanan & Setoran Bendahara RT
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Periode: <span className="font-semibold text-slate-700">{formatPeriodeLabel(selectedPeriode)}</span> • {laporanBulanan.jumlahRumahLunas} Rumah Lunas
                  </p>
                </div>
                <button
                  onClick={handleExportExcel}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition"
                >
                  <Download className="w-4 h-4" />
                  Export ke Excel (.XLSX)
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Total Pendapatan (Lunas)
                  </p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">
                    {formatRp(laporanBulanan.totalPendapatan)}
                  </p>
                  <p className="text-xs text-emerald-700 mt-2 font-medium">
                    Sisa Kas Gang (ditahan di Gang): {formatRp(laporanBulanan.totalKasGang)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Total Transfer ke Bendahara RT
                  </p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">
                    {formatRp(laporanBulanan.totalTransferRT)}
                  </p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Sampah:</span>
                      <span className="font-semibold text-slate-800">{formatRp(laporanBulanan.totalSampah)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Keamanan:</span>
                      <span className="font-semibold text-slate-800">{formatRp(laporanBulanan.totalKeamanan)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Kas RT:</span>
                      <span className="font-semibold text-slate-800">{formatRp(laporanBulanan.totalKasRT)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Rukem:</span>
                      <span className="font-semibold text-slate-800">{formatRp(laporanBulanan.totalRukem)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* WARGA & ADMIN: KAS GANG & PENGELUARAN */}
          {activeMenu === 'kasgang' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Saldo Kas Gang Saat Ini</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">{formatRp(saldoKasGang.saldo)}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    Rekening: {REKENING_BENDAHARA.bank} {REKENING_BENDAHARA.nomor} — a.n. {REKENING_BENDAHARA.atasNama}
                  </p>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => setPengeluaranModal(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Catat Pengeluaran
                  </button>
                )}
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-800 text-xs">
                  Daftar Pengeluaran Kas Gang
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-3 px-5 font-semibold">Tanggal</th>
                        <th className="py-3 px-5 font-semibold">Keterangan</th>
                        <th className="py-3 px-5 font-semibold text-center">Bukti</th>
                        <th className="py-3 px-5 font-semibold text-right">Nominal</th>
                        {isAdmin && <th className="py-3 px-5 font-semibold text-right">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pengeluaranList.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-5 text-slate-500">{p.tanggal}</td>
                          <td className="py-3 px-5 font-medium text-slate-800">{p.keterangan}</td>
                          <td className="py-3 px-5 text-center">
                            {p.buktiUrl ? (
                              <button
                                onClick={() =>
                                  setPreviewBuktiModal({
                                    url: p.buktiUrl,
                                    title: `Bukti Pengeluaran - ${p.keterangan}`,
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold"
                              >
                                Lihat Bukti
                              </button>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-5 text-right font-semibold text-rose-600">- {formatRp(p.nominal)}</td>
                          {isAdmin && (
                            <td className="py-3 px-5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={() => setEditPengeluaranModal({ ...p })}
                                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                                  title="Edit Pengeluaran"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeletePengeluaran(p)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                                  title="Hapus Pengeluaran"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                      {pengeluaranList.length === 0 && (
                        <tr>
                          <td colSpan={isAdmin ? 5 : 4} className="py-8 text-center text-slate-500">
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

          {/* ADMIN: LOG WHATSAPP */}
          {isAdmin && activeMenu === 'reminder' && (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-emerald-900 text-sm">
                      Panel Reminder & Log WhatsApp (Pengurus)
                    </h3>
                    <p className="text-xs text-emerald-800">
                      Riwayat pengiriman pengingat tagihan & ucapan terima kasih lunas via WhatsApp (khusus warga terdaftar).
                    </p>
                  </div>
                </div>
                {waLogs.length > 0 && (
                  <button
                    onClick={handleClearAllWaLogs}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus Semua Log
                  </button>
                )}
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-3 px-4 font-semibold">Warga</th>
                        <th className="py-3 px-4 font-semibold">Rumah</th>
                        <th className="py-3 px-4 font-semibold">No. WA</th>
                        <th className="py-3 px-4 font-semibold">Nominal</th>
                        <th className="py-3 px-4 font-semibold">Keterangan</th>
                        <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {waLogs
                        .filter((l) => wargaList.some((w) => w.id === l.wargaId))
                        .map((l) => (
                          <tr key={l.id}>
                            <td className="py-2.5 px-4 font-medium text-slate-800">{l.nama}</td>
                            <td className="py-2.5 px-4 text-slate-600">{l.noRumah}</td>
                            <td className="py-2.5 px-4 text-slate-600">{l.noHp}</td>
                            <td className="py-2.5 px-4 font-semibold">{formatRp(l.total)}</td>
                            <td className="py-2.5 px-4 text-emerald-700 font-medium">{l.status}</td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                onClick={() => handleDeleteWaLog(l.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold"
                                title="Hapus Log Reminder"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Hapus
                              </button>
                            </td>
                          </tr>
                        ))}
                      {waLogs.filter((l) => wargaList.some((w) => w.id === l.wargaId)).length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-500">
                            Belum ada log pengiriman WhatsApp untuk warga terdaftar.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* WARGA: TAGIHAN RUMAH SAYA */}
          {!isAdmin && activeMenu === 'dashboard' && (
            <div className="space-y-4">
              {/* Upload Dokumen KK & KTP Warga */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Dokumen Kependudukan (KK & KTP)</h3>
                  <p className="text-xs text-slate-500">
                    Mohon lengkapi upload KK dan KTP agar dapat diverifikasi oleh pengurus. (Maks. 700 KB/file)
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="border border-slate-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">Kartu Keluarga (KK)</span>
                      {currentUser.data.kkUrl ? (
                        <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                          Sudah Upload
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full">
                          Belum Upload
                        </span>
                      )}
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadDokumenWarga('kkUrl', e)}
                      className="block w-full text-[11px] text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-semibold hover:file:bg-emerald-100"
                    />
                  </div>
                  <div className="border border-slate-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">KTP Kepala Keluarga / Penghuni</span>
                      {currentUser.data.ktpUrl ? (
                        <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                          Sudah Upload
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full">
                          Belum Upload
                        </span>
                      )}
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadDokumenWarga('ktpUrl', e)}
                      className="block w-full text-[11px] text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-semibold hover:file:bg-emerald-100"
                    />
                  </div>
                </div>
              </div>

              {/* Kartu Rekening Bendahara */}
              <div className="bg-emerald-600 text-white rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-emerald-100 uppercase tracking-wider font-semibold">
                    No. Rekening Bendahara
                  </p>
                  <p className="text-2xl font-bold mt-1">
                    {REKENING_BENDAHARA.bank} {REKENING_BENDAHARA.nomor}
                  </p>
                  <p className="text-sm font-semibold mt-0.5">
                    a.n. {REKENING_BENDAHARA.atasNama}
                  </p>
                  <p className="text-xs text-emerald-100 mt-1">
                    {REKENING_BENDAHARA.keterangan}
                  </p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(REKENING_BENDAHARA.nomor);
                    showToast('Nomor rekening berhasil disalin!');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
                >
                  <Copy className="w-4 h-4" /> Salin Rekening
                </button>
              </div>

              {filteredTagihan.map((t) => (
                <div key={t.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-500">Periode {formatPeriodeLabel(t.periode)}</p>
                      <h3 className="text-lg font-bold text-slate-900">{formatRp(t.total)}</h3>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        t.statusPembayaran === 'Lunas'
                          ? 'bg-emerald-100 text-emerald-800'
                          : t.statusPembayaran === 'Menunggu Verifikasi'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {t.statusPembayaran}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    <div className="bg-slate-50 p-2.5 rounded-xl"><p className="text-slate-500">Sampah</p><p className="font-semibold">{formatRp(t.rincian.sampah)}</p></div>
                    <div className="bg-slate-50 p-2.5 rounded-xl"><p className="text-slate-500">Keamanan</p><p className="font-semibold">{formatRp(t.rincian.keamanan)}</p></div>
                    <div className="bg-slate-50 p-2.5 rounded-xl"><p className="text-slate-500">Kas RT</p><p className="font-semibold">{formatRp(t.rincian.kasRT)}</p></div>
                    <div className="bg-slate-50 p-2.5 rounded-xl"><p className="text-slate-500">Rukem</p><p className="font-semibold">{formatRp(t.rincian.rukem)}</p></div>
                    <div className="bg-slate-50 p-2.5 rounded-xl"><p className="text-slate-500">Kas Gang</p><p className="font-semibold">{formatRp(t.rincian.kasGang)}</p></div>
                  </div>
                  {t.statusPembayaran === 'Belum Lunas' && (
                    <button
                      onClick={() => setBayarModal(t)}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Konfirmasi Sudah Transfer
                    </button>
                  )}
                  {t.statusPembayaran === 'Lunas' && (
                    <button
                      onClick={() => setKuitansiModal({ tagihan: t, warga: currentUser.data })}
                      className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                    >
                      Lihat Kuitansi Lunas
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* WARGA: RIWAYAT */}
          {!isAdmin && activeMenu === 'riwayat' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4">Periode</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Kuitansi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTagihan.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 px-4 font-medium">{formatPeriodeLabel(t.periode)}</td>
                      <td className="py-3 px-4 font-semibold">{formatRp(t.total)}</td>
                      <td className="py-3 px-4">{t.statusPembayaran}</td>
                      <td className="py-3 px-4 text-right">
                        {t.statusPembayaran === 'Lunas' ? (
                          <button
                            onClick={() => setKuitansiModal({ tagihan: t, warga: currentUser.data })}
                            className="text-emerald-700 font-semibold hover:underline"
                          >
                            Lihat
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* MODAL TAMBAH WARGA (ADMIN) */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Tambah Warga Baru</h3>
              <button onClick={() => setShowRegisterModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRegisterWarga} className="p-5 space-y-3 text-xs">
              <p className="text-[11px] text-rose-600 font-medium">* Kolom wajib diisi</p>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={regForm.nama}
                  onChange={(e) => setRegForm({ ...regForm, nama: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Username <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.username}
                    onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Gang <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={regForm.gang}
                    onChange={(e) => setRegForm({ ...regForm, gang: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="C10">C10</option>
                    <option value="C11">C11</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    No. Rumah <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="No. 05"
                    value={regForm.noRumah}
                    onChange={(e) => setRegForm({ ...regForm, noRumah: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  No. WhatsApp <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="0812xxxxxxxx"
                  value={regForm.noHp}
                  onChange={(e) => setRegForm({ ...regForm, noHp: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Status Rumah <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={regForm.statusRumah}
                    onChange={(e) => setRegForm({ ...regForm, statusRumah: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Pemilik">Pemilik</option>
                    <option value="Penyewa">Penyewa</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Hunian <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={regForm.hunian}
                    onChange={(e) => setRegForm({ ...regForm, hunian: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Diisi">Diisi</option>
                    <option value="Kosong">Kosong</option>
                  </select>
                </div>
              </div>
              {isAdmin && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Keterangan / Jabatan (Khusus Super Admin)</label>
                  <select
                    value={regForm.jabatan}
                    onChange={(e) => setRegForm({ ...regForm, jabatan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Warga">Warga</option>
                    <option value="Ketua Gang">Ketua Gang</option>
                    <option value="Pengurus RT">Pengurus RT</option>
                  </select>
                </div>
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold mt-2"
              >
                Simpan Warga
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL WARGA & ATUR JABATAN */}
      {detailWargaModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Detail Data Warga</h3>
              <button onClick={() => setDetailWargaModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Nama</span><span className="font-semibold">{detailWargaModal.nama}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Rumah</span><span className="font-semibold">{detailWargaModal.gang} {detailWargaModal.noRumah}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Status Rumah</span><span className="font-semibold">{detailWargaModal.statusRumah}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Hunian</span><span className="font-semibold">{detailWargaModal.hunian}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">No. WA</span><span className="font-semibold">{detailWargaModal.noHp || '-'}</span></div>
              {isAdmin && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <p className="font-semibold text-slate-700">Dokumen KK & KTP</p>
                  <div className="grid grid-cols-2 gap-2">
                    {detailWargaModal.kkUrl ? (
                      <button
                        type="button"
                        onClick={() => setPreviewBuktiModal({ url: detailWargaModal.kkUrl, title: `Kartu Keluarga (KK) - ${detailWargaModal.nama}` })}
                        className="py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100"
                      >
                        Lihat KK
                      </button>
                    ) : (
                      <span className="py-2 text-center rounded-xl bg-slate-50 text-slate-400">KK belum diupload</span>
                    )}
                    {detailWargaModal.ktpUrl ? (
                      <button
                        type="button"
                        onClick={() => setPreviewBuktiModal({ url: detailWargaModal.ktpUrl, title: `KTP - ${detailWargaModal.nama}` })}
                        className="py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100"
                      >
                        Lihat KTP
                      </button>
                    ) : (
                      <span className="py-2 text-center rounded-xl bg-slate-50 text-slate-400">KTP belum diupload</span>
                    )}
                  </div>
                </div>
              )}
              {isAdmin && (
                <div className="pt-3 border-t border-slate-100">
                  <label className="block font-semibold text-slate-700 mb-1.5">Atur Jabatan / Keterangan</label>
                  <select
                    value={detailWargaModal.jabatan || 'Warga'}
                    onChange={(e) => handleUpdateJabatan(detailWargaModal.id, e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="Warga">Warga</option>
                    <option value="Ketua Gang">Ketua Gang</option>
                    <option value="Pengurus RT">Pengurus RT</option>
                  </select>
                </div>
              )}
              <button
                onClick={() => setDetailWargaModal(null)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold mt-2"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PEMBAYARAN */}
      {bayarModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {isAdmin ? 'Catat Pembayaran Lunas' : 'Konfirmasi Pembayaran'}
              </h3>
              <button onClick={() => setBayarModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitBayar} className="p-5 space-y-4 text-xs">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-slate-500">Total Tagihan</p>
                <p className="text-lg font-bold text-slate-900">{formatRp(bayarModal.total)}</p>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Metode Pembayaran</label>
                <select
                  value={payMetode}
                  onChange={(e) => setPayMetode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Transfer BCA">Transfer BCA</option>
                  <option value="Tunai">Tunai</option>
                </select>
              </div>
              {!isAdmin && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Upload Bukti Transfer (Maks. 700 KB)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    required
                    onChange={handleBuktiFileChange}
                    className="block w-full text-[11px] text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-semibold hover:file:bg-emerald-100"
                  />
                  {payBuktiName && (
                    <p className="text-[11px] text-emerald-700 mt-1">File dipilih: {payBuktiName}</p>
                  )}
                </div>
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {isAdmin ? 'Simpan Lunas & Kirim Terima Kasih WA' : 'Kirim Konfirmasi Pembayaran'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW DOKUMEN / BUKTI TRANSFER */}
      {previewBuktiModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">{previewBuktiModal.title}</h3>
              <button onClick={() => setPreviewBuktiModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-slate-50">
              <img
                src={previewBuktiModal.url}
                alt={previewBuktiModal.title}
                className="max-h-[70vh] w-auto rounded-xl border border-slate-200 object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* MODAL KUITANSI */}
      {kuitansiModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl p-6 space-y-4 text-xs">
            <div className="text-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base">Kuitansi Pembayaran Iuran</h3>
              <p className="text-slate-500">GCC 2 Blok C (Gang C10 & C11)</p>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between"><span className="text-slate-500">Nama</span><span className="font-semibold">{kuitansiModal.warga?.nama}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Rumah</span><span className="font-semibold">{kuitansiModal.warga?.gang} {kuitansiModal.warga?.noRumah}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Periode</span><span className="font-semibold">{formatPeriodeLabel(kuitansiModal.tagihan.periode)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Total</span><span className="font-bold text-emerald-700">{formatRp(kuitansiModal.tagihan.total)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Status</span><span className="font-bold text-emerald-700">LUNAS</span></div>
            </div>
            <button
              onClick={() => setKuitansiModal(null)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              Selesai
            </button>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS WARGA */}
      {deleteConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl p-5 space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm">Hapus Warga?</h3>
            <p className="text-slate-600">
              Yakin ingin menghapus <strong>{deleteConfirmModal.nama}</strong> ({deleteConfirmModal.gang} {deleteConfirmModal.noRumah}) beserta seluruh tagihannya?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteConfirmModal(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDeleteWarga}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PENGELUARAN KAS GANG */}
      {pengeluaranModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Catat Pengeluaran Kas Gang</h3>
              <button onClick={() => setPengeluaranModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddPengeluaran} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={newPengeluaran.tanggal}
                  onChange={(e) => setNewPengeluaran({ ...newPengeluaran, tanggal: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  required
                  value={newPengeluaran.keterangan}
                  onChange={(e) => setNewPengeluaran({ ...newPengeluaran, keterangan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  required
                  value={newPengeluaran.nominal}
                  onChange={(e) => setNewPengeluaran({ ...newPengeluaran, nominal: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Upload Bukti Dokumen <span className="text-rose-500">*</span> (Maks. 700 KB)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  required
                  onChange={handlePengeluaranBuktiChange}
                  className="block w-full text-[11px] text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-semibold hover:file:bg-emerald-100"
                />
                {newPengeluaran.buktiName && (
                  <p className="text-[11px] text-emerald-700 mt-1">
                    File dipilih: {newPengeluaran.buktiName}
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

      {/* MODAL EDIT DATA WARGA (ADMIN CRUD) */}
      {editWargaModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Edit Data Warga</h3>
              <button onClick={() => setEditWargaModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditWarga} className="p-5 space-y-3 text-xs max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={editWargaModal.nama}
                  onChange={(e) => setEditWargaModal({ ...editWargaModal, nama: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={editWargaModal.username}
                    onChange={(e) => setEditWargaModal({ ...editWargaModal, username: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Password</label>
                  <input
                    type="text"
                    required
                    value={editWargaModal.password}
                    onChange={(e) => setEditWargaModal({ ...editWargaModal, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gang</label>
                  <select
                    value={editWargaModal.gang}
                    onChange={(e) => setEditWargaModal({ ...editWargaModal, gang: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="C10">C10</option>
                    <option value="C11">C11</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">No. Rumah</label>
                  <input
                    type="text"
                    required
                    value={editWargaModal.noRumah}
                    onChange={(e) => setEditWargaModal({ ...editWargaModal, noRumah: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">No. WhatsApp</label>
                <input
                  type="text"
                  required
                  value={editWargaModal.noHp}
                  onChange={(e) => setEditWargaModal({ ...editWargaModal, noHp: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status Rumah</label>
                  <select
                    value={editWargaModal.statusRumah}
                    onChange={(e) => setEditWargaModal({ ...editWargaModal, statusRumah: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Pemilik">Pemilik</option>
                    <option value="Penyewa">Penyewa</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hunian</label>
                  <select
                    value={editWargaModal.hunian}
                    onChange={(e) => setEditWargaModal({ ...editWargaModal, hunian: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Diisi">Diisi</option>
                    <option value="Kosong">Kosong</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jabatan / Keterangan</label>
                <select
                  value={editWargaModal.jabatan || 'Warga'}
                  onChange={(e) => setEditWargaModal({ ...editWargaModal, jabatan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Warga">Warga</option>
                  <option value="Ketua Gang">Ketua Gang</option>
                  <option value="Pengurus RT">Pengurus RT</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold mt-2"
              >
                Simpan Perubahan Warga
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL BUAT TAGIHAN BARU (ADMIN CRUD) */}
      {createTagihanModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Buat Tagihan Baru</h3>
              <button onClick={() => setCreateTagihanModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTagihan} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pilih Warga / Rumah</label>
                <select
                  required
                  value={newTagihanForm.wargaId}
                  onChange={(e) => setNewTagihanForm({ ...newTagihanForm, wargaId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {wargaList.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nama} ({w.gang} {w.noRumah} — {w.hunian})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Periode</label>
                <select
                  value={newTagihanForm.periode}
                  onChange={(e) => setNewTagihanForm({ ...newTagihanForm, periode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="2026-11">November 2026</option>
                  <option value="2026-12">Desember 2026</option>
                  <option value="2027-01">Januari 2027</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status Awal</label>
                <select
                  value={newTagihanForm.statusPembayaran}
                  onChange={(e) => setNewTagihanForm({ ...newTagihanForm, statusPembayaran: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Belum Lunas">Belum Lunas</option>
                  <option value="Lunas">Lunas</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold mt-2"
              >
                Buat Tagihan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT TAGIHAN (ADMIN CRUD) */}
      {editTagihanModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Edit Tagihan</h3>
              <button onClick={() => setEditTagihanModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditTagihan} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status Pembayaran</label>
                <select
                  value={editTagihanModal.statusPembayaran}
                  onChange={(e) => setEditTagihanModal({ ...editTagihanModal, statusPembayaran: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Belum Lunas">Belum Lunas</option>
                  <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                  <option value="Lunas">Lunas</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Keamanan</label>
                  <input
                    type="number"
                    value={editTagihanModal.rincian?.keamanan ?? 0}
                    onChange={(e) =>
                      setEditTagihanModal({
                        ...editTagihanModal,
                        rincian: { ...editTagihanModal.rincian, keamanan: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sampah</label>
                  <input
                    type="number"
                    value={editTagihanModal.rincian?.sampah ?? 0}
                    onChange={(e) =>
                      setEditTagihanModal({
                        ...editTagihanModal,
                        rincian: { ...editTagihanModal.rincian, sampah: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kas RT</label>
                  <input
                    type="number"
                    value={editTagihanModal.rincian?.kasRT ?? 0}
                    onChange={(e) =>
                      setEditTagihanModal({
                        ...editTagihanModal,
                        rincian: { ...editTagihanModal.rincian, kasRT: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kas Gang</label>
                  <input
                    type="number"
                    value={editTagihanModal.rincian?.kasGang ?? 0}
                    onChange={(e) =>
                      setEditTagihanModal({
                        ...editTagihanModal,
                        rincian: { ...editTagihanModal.rincian, kasGang: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Rukem</label>
                  <input
                    type="number"
                    value={editTagihanModal.rincian?.rukem ?? 0}
                    onChange={(e) =>
                      setEditTagihanModal({
                        ...editTagihanModal,
                        rincian: { ...editTagihanModal.rincian, rukem: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold mt-2"
              >
                Simpan Perubahan Tagihan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT PENGELUARAN (ADMIN CRUD) */}
      {editPengeluaranModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Edit Pengeluaran Kas Gang</h3>
              <button onClick={() => setEditPengeluaranModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditPengeluaran} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={editPengeluaranModal.tanggal}
                  onChange={(e) => setEditPengeluaranModal({ ...editPengeluaranModal, tanggal: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  required
                  value={editPengeluaranModal.keterangan}
                  onChange={(e) => setEditPengeluaranModal({ ...editPengeluaranModal, keterangan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  required
                  value={editPengeluaranModal.nominal}
                  onChange={(e) => setEditPengeluaranModal({ ...editPengeluaranModal, nominal: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Simpan Perubahan Pengeluaran
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}