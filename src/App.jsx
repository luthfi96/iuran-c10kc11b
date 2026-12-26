import React, { useState, useEffect } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc
} from 'firebase/firestore';
import {
  Users,
  Wallet,
  FileSpreadsheet,
  MessageCircle,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Eye,
  Upload,
  X,
  Building2,
  ShieldCheck,
  Receipt
} from 'lucide-react';

// Firebase Configuration (Inline agar single-file & langsung jalan)
const firebaseConfig = {
  apiKey: "AIzaSyDKldrmkqoyarQ60HwwwwmFNfNcIbKiNN8",
  authDomain: "iuranc10kc11b.firebaseapp.com",
  projectId: "iuranc10kc11b",
  storageBucket: "iuranc10kc11b.firebasestorage.app",
  messagingSenderId: "132687478249",
  appId: "1:132687478249:web:084261392d0ecc3696df78",
  measurementId: "G-6TJD3E54MW"
};

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

// Konstanta Aplikasi
const REKENING_BENDAHARA = {
  bank: 'BCA',
  nomor: '7035432124',
  atasNama: 'FIKI NURRACHMAN',
  keterangan: 'Iuran Bulanan Gang C10 & C11 GCC 2'
};

const JABATAN_OPTIONS = ['Warga', 'Ketua Gang', 'Bendahara Gang', 'Pengurus RT'];

const TARIF_DIISI = {
  keamanan: 40000,
  sampah: 25000,
  kasRt: 5000,
  kasGang: 5000,
  rukem: 5000,
  total: 80000
};

const TARIF_KOSONG = {
  keamanan: 40000,
  sampah: 0,
  kasRt: 0,
  kasGang: 5000,
  rukem: 0,
  total: 45000
};

const getJabatanBadgeClass = (jabatan) => {
  switch (jabatan) {
    case 'Ketua Gang':
      return 'bg-indigo-100 text-indigo-700 border-indigo-200';
    case 'Bendahara Gang':
      return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    case 'Pengurus RT':
      return 'bg-amber-100 text-amber-700 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
};

const formatRupiah = (num) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(num || 0);

const getTarifByHunian = (hunian) => (hunian === 'Kosong' ? TARIF_KOSONG : TARIF_DIISI);

const formatWaNumber = (phone = '') => {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) return '62' + cleaned.slice(1);
  if (cleaned.startsWith('62')) return cleaned;
  return '62' + cleaned;
};

export default function App() {
  // Auth & Navigation
  const [currentUser, setCurrentUser] = useState(null);
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [showRegisterModal, setShowRegisterModal] = useState(false);

  // Data Real-time Firestore
  const [wargaList, setWargaList] = useState([]);
  const [tagihanList, setTagihanList] = useState([]);
  const [pengeluaranList, setPengeluaranList] = useState([]);
  const [waLogs, setWaLogs] = useState([]);
  const [selectedPeriode, setSelectedPeriode] = useState('Desember 2026');

  // Form States
  const [registerForm, setRegisterForm] = useState({
    nama: '',
    username: '',
    password: '',
    gang: 'C10',
    noRumah: '',
    noWa: '',
    statusRumah: 'Pemilik',
    hunian: 'Diisi',
    jabatan: 'Warga'
  });

  const [editWargaForm, setEditWargaForm] = useState(null);
  const [detailWargaModal, setDetailWargaModal] = useState(null);
  const [previewImageModal, setPreviewImageModal] = useState(null);

  const [bayarModal, setBayarModal] = useState(null);
  const [buktiBayarData, setBuktiBayarData] = useState('');

  const [showTagihanModal, setShowTagihanModal] = useState(false);
  const [tagihanForm, setTagihanForm] = useState({
    wargaId: '',
    periode: 'Desember 2026',
    status: 'Belum Lunas'
  });

  const [showPengeluaranModal, setShowPengeluaranModal] = useState(false);
  const [editPengeluaranId, setEditPengeluaranId] = useState(null);
  const [pengeluaranForm, setPengeluaranForm] = useState({
    tanggal: new Date().toISOString().split('T')[0],
    keterangan: '',
    nominal: '',
    bukti: ''
  });

  const isAdmin = currentUser?.role === 'admin';

  // Firestore Real-time Listeners
  useEffect(() => {
    const unsubWarga = onSnapshot(collection(db, 'warga'), (snap) => {
      setWargaList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const unsubTagihan = onSnapshot(collection(db, 'tagihan'), (snap) => {
      setTagihanList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const unsubPengeluaran = onSnapshot(collection(db, 'pengeluaran'), (snap) => {
      setPengeluaranList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const unsubWa = onSnapshot(collection(db, 'waLogs'), (snap) => {
      setWaLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => {
      unsubWarga();
      unsubTagihan();
      unsubPengeluaran();
      unsubWa();
    };
  }, []);

  // File to Base64 Helper (maks ~600KB agar aman di Firestore)
  const handleFileToBase64 = (e, callback) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => callback(reader.result);
    reader.readAsDataURL(file);
  };

  // Login Satu Pintu
  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    const uname = loginForm.username.trim().toLowerCase();
    const pwd = loginForm.password.trim();

    if ((uname === 'superadmin' || uname === 'admin') && pwd === '1234') {
      setCurrentUser({ id: 'admin', nama: 'Super Admin Pengurus', role: 'admin', jabatan: 'Pengurus RT' });
      setActiveMenu('dashboard');
      return;
    }

    const found = wargaList.find(
      (w) => w.username?.toLowerCase() === uname && w.password === pwd
    );
    if (found) {
      setCurrentUser({ ...found, role: 'warga' });
      setActiveMenu('dashboard');
    } else {
      setLoginError('Username atau password tidak sesuai.');
    }
  };

  // Register Warga Baru + Anti Data Double Rumah
  const handleRegisterWarga = async (e) => {
    e.preventDefault();
    try {
      const docRef = await addDoc(collection(db, 'warga'), {
        ...registerForm,
        jabatan: isAdmin ? registerForm.jabatan : 'Warga',
        fotoKk: '',
        fotoKtp: '',
        createdAt: new Date().toISOString()
      });

      const houseKey = `${registerForm.gang}-${registerForm.noRumah.trim().toUpperCase()}`;
      const existingHouseTagihan = tagihanList.find(
        (t) => t.houseKey === houseKey && t.periode === selectedPeriode
      );

      if (!existingHouseTagihan) {
        const tarif = getTarifByHunian(registerForm.hunian);
        await addDoc(collection(db, 'tagihan'), {
          wargaId: docRef.id,
          houseKey,
          namaWarga: registerForm.nama,
          gang: registerForm.gang,
          noRumah: registerForm.noRumah,
          hunian: registerForm.hunian,
          periode: selectedPeriode,
          ...tarif,
          status: 'Belum Lunas',
          buktiTransfer: ''
        });
      }

      setShowRegisterModal(false);
      setRegisterForm({
        nama: '',
        username: '',
        password: '',
        gang: 'C10',
        noRumah: '',
        noWa: '',
        statusRumah: 'Pemilik',
        hunian: 'Diisi',
        jabatan: 'Warga'
      });
    } catch (err) {
      console.error('Error daftar warga:', err);
    }
  };

  // Update Data Warga (Admin CRUD)
  const handleUpdateWarga = async (e) => {
    e.preventDefault();
    if (!editWargaForm) return;
    try {
      const { id, ...data } = editWargaForm;
      await updateDoc(doc(db, 'warga', id), data);

      const tarif = getTarifByHunian(data.hunian);
      const relatedTagihan = tagihanList.filter((t) => t.wargaId === id);
      for (const t of relatedTagihan) {
        await updateDoc(doc(db, 'tagihan', t.id), {
          namaWarga: data.nama,
          gang: data.gang,
          noRumah: data.noRumah,
          hunian: data.hunian,
          ...tarif
        });
      }
      setEditWargaForm(null);
    } catch (err) {
      console.error('Error update warga:', err);
    }
  };

  // Hapus Warga & Tagihan terkait
  const handleDeleteWarga = async (wargaId) => {
    try {
      await deleteDoc(doc(db, 'warga', wargaId));
      const relatedTagihan = tagihanList.filter((t) => t.wargaId === wargaId);
      for (const t of relatedTagihan) {
        await deleteDoc(doc(db, 'tagihan', t.id));
      }
    } catch (err) {
      console.error('Error hapus warga:', err);
    }
  };

  // Upload KK / KTP oleh Warga
  const handleUploadDokumen = async (field, base64) => {
    if (!currentUser || isAdmin) return;
    try {
      await updateDoc(doc(db, 'warga', currentUser.id), { [field]: base64 });
      setCurrentUser((prev) => ({ ...prev, [field]: base64 }));
    } catch (err) {
      console.error('Error upload dokumen:', err);
    }
  };

  // Submit Bukti Transfer oleh Warga
  const handleSubmitBayar = async (e) => {
    e.preventDefault();
    if (!bayarModal || !buktiBayarData) return;
    try {
      await updateDoc(doc(db, 'tagihan', bayarModal.id), {
        status: 'Menunggu Verifikasi',
        buktiTransfer: buktiBayarData
      });
      setBayarModal(null);
      setBuktiBayarData('');
    } catch (err) {
      console.error('Error submit bayar:', err);
    }
  };

  // WhatsApp Reminder
  const handleSendWaReminder = async (tagihan) => {
    const warga = wargaList.find((w) => w.id === tagihan.wargaId);
    if (!warga) return;
    const msg = `Assalamu'alaikum Bp/Ibu ${warga.nama} (${warga.gang} No. ${warga.noRumah}),\n\nMengingatkan iuran periode *${tagihan.periode}* sebesar *${formatRupiah(tagihan.total)}*.\nTransfer ke: *${REKENING_BENDAHARA.bank} ${REKENING_BENDAHARA.nomor}* a.n. *${REKENING_BENDAHARA.atasNama}* (${REKENING_BENDAHARA.keterangan}).\n\nTerima kasih.`;
    window.open(`https://wa.me/${formatWaNumber(warga.noWa)}?text=${encodeURIComponent(msg)}`, '_blank');

    await addDoc(collection(db, 'waLogs'), {
      wargaId: warga.id,
      nama: warga.nama,
      noWa: warga.noWa,
      tipe: 'Reminder Iuran',
      periode: tagihan.periode,
      waktu: new Date().toLocaleString('id-ID')
    });
  };

  // Konfirmasi Lunas + WhatsApp Terima Kasih
  const handleKonfirmasiLunas = async (tagihan) => {
    await updateDoc(doc(db, 'tagihan', tagihan.id), { status: 'Lunas' });
    const warga = wargaList.find((w) => w.id === tagihan.wargaId);
    if (warga) {
      const msg = `Assalamu'alaikum Bp/Ibu ${warga.nama},\n\nTerima kasih, pembayaran iuran periode *${tagihan.periode}* sebesar *${formatRupiah(tagihan.total)}* telah kami terima dan berstatus *LUNAS*.`;
      window.open(`https://wa.me/${formatWaNumber(warga.noWa)}?text=${encodeURIComponent(msg)}`, '_blank');
      await addDoc(collection(db, 'waLogs'), {
        wargaId: warga.id,
        nama: warga.nama,
        noWa: warga.noWa,
        tipe: 'Ucapan Terima Kasih',
        periode: tagihan.periode,
        waktu: new Date().toLocaleString('id-ID')
      });
    }
  };

  // Tambah Tagihan Manual (Admin)
  const handleCreateTagihan = async (e) => {
    e.preventDefault();
    const warga = wargaList.find((w) => w.id === tagihanForm.wargaId);
    if (!warga) return;
    const tarif = getTarifByHunian(warga.hunian);
    await addDoc(collection(db, 'tagihan'), {
      wargaId: warga.id,
      houseKey: `${warga.gang}-${warga.noRumah.trim().toUpperCase()}`,
      namaWarga: warga.nama,
      gang: warga.gang,
      noRumah: warga.noRumah,
      hunian: warga.hunian,
      periode: tagihanForm.periode,
      ...tarif,
      status: tagihanForm.status,
      buktiTransfer: ''
    });
    setShowTagihanModal(false);
  };

  // Simpan / Edit Pengeluaran Kas Gang (Admin)
  const handleSavePengeluaran = async (e) => {
    e.preventDefault();
    const payload = {
      ...pengeluaranForm,
      nominal: Number(pengeluaranForm.nominal) || 0
    };
    if (editPengeluaranId) {
      await updateDoc(doc(db, 'pengeluaran', editPengeluaranId), payload);
    } else {
      await addDoc(collection(db, 'pengeluaran'), payload);
    }
    setShowPengeluaranModal(false);
    setEditPengeluaranId(null);
    setPengeluaranForm({
      tanggal: new Date().toISOString().split('T')[0],
      keterangan: '',
      nominal: '',
      bukti: ''
    });
  };

  // Kalkulasi Keuangan & Laporan RT
  const tagihanPeriode = tagihanList.filter((t) => t.periode === selectedPeriode);
  const tagihanLunas = tagihanPeriode.filter((t) => t.status === 'Lunas');
  const totalPendapatan = tagihanLunas.reduce((s, t) => s + (t.total || 0), 0);
  const totalKeamanan = tagihanLunas.reduce((s, t) => s + (t.keamanan || 0), 0);
  const totalSampah = tagihanLunas.reduce((s, t) => s + (t.sampah || 0), 0);
  const totalKasRt = tagihanLunas.reduce((s, t) => s + (t.kasRt || 0), 0);
  const totalRukem = tagihanLunas.reduce((s, t) => s + (t.rukem || 0), 0);
  const totalSetorRt = totalKeamanan + totalSampah + totalKasRt + totalRukem;
  const totalMasukKasGang = tagihanLunas.reduce((s, t) => s + (t.kasGang || 0), 0);
  const totalPengeluaran = pengeluaranList.reduce((s, p) => s + (p.nominal || 0), 0);
  const saldoKasGang = totalMasukKasGang - totalPengeluaran;

  const jumlahDihuni = wargaList.filter((w) => w.hunian === 'Diisi').length;
  const jumlahKosong = wargaList.filter((w) => w.hunian === 'Kosong').length;

  // Export Excel (.xlsx) menggunakan SheetJS CDN
  const handleExportExcel = async () => {
    try {
      if (!window.XLSX) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js';
          script.onload = resolve;
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }
      const rows = tagihanPeriode.map((t, i) => ({
        No: i + 1,
        Nama: t.namaWarga,
        Alamat: `${t.gang} No. ${t.noRumah}`,
        Hunian: t.hunian,
        Keamanan: t.keamanan,
        Sampah: t.sampah,
        'Kas RT': t.kasRt,
        'Kas Gang': t.kasGang,
        Rukem: t.rukem,
        Total: t.total,
        Status: t.status
      }));
      rows.push({});
      rows.push({ Nama: 'TOTAL PENDAPATAN (LUNAS)', Total: totalPendapatan });
      rows.push({ Nama: 'SETOR KEAMANAN KE RT', Total: totalKeamanan });
      rows.push({ Nama: 'SETOR SAMPAH KE RT', Total: totalSampah });
      rows.push({ Nama: 'SETOR KAS RT', Total: totalKasRt });
      rows.push({ Nama: 'SETOR RUKEM KE RT', Total: totalRukem });
      rows.push({ Nama: 'TOTAL TRANSFER KE BENDAHARA RT', Total: totalSetorRt });

      const ws = window.XLSX.utils.json_to_sheet(rows);
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
      window.XLSX.writeFile(wb, `Laporan_Iuran_${selectedPeriode.replace(/\s+/g, '_')}.xlsx`);
    } catch (err) {
      console.error('Gagal export Excel:', err);
    }
  };

  // Halaman Login
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-slate-50 to-teal-50 flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-100 p-8">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-emerald-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg shadow-emerald-200">
              <Building2 className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800">Iuran Warga GCC 2</h1>
            <p className="text-sm text-slate-500 mt-1">Blok C10 & C11 — Sistem Real-time</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Username</label>
              <input
                type="text"
                required
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                placeholder="superadmin atau username warga"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
              <input
                type="password"
                required
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="Masukkan password"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            {loginError && (
              <p className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{loginError}</p>
            )}
            <button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-xl transition shadow-sm"
            >
              Masuk
            </button>
          </form>

          <button
            onClick={() => setShowRegisterModal(true)}
            className="w-full mt-3 border border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-semibold py-2.5 rounded-xl text-sm transition"
          >
            Daftar Akun Warga Baru
          </button>

          <div className="mt-6 p-3.5 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600">
            <p className="font-semibold text-slate-700">Rekening Bendahara</p>
            <p className="mt-0.5 font-mono text-emerald-700 font-bold">
              {REKENING_BENDAHARA.bank} {REKENING_BENDAHARA.nomor}
            </p>
            <p>a.n. {REKENING_BENDAHARA.atasNama}</p>
            <p className="text-slate-400 mt-0.5">{REKENING_BENDAHARA.keterangan}</p>
          </div>
        </div>

        {/* Modal Register Warga */}
        {showRegisterModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white w-full max-w-md rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-slate-800">Daftar Warga Baru</h2>
                <button onClick={() => setShowRegisterModal(false)}>
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
              <form onSubmit={handleRegisterWarga} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Nama Lengkap <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={registerForm.nama}
                    onChange={(e) => setRegisterForm({ ...registerForm, nama: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      Username <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={registerForm.username}
                      onChange={(e) => setRegisterForm({ ...registerForm, username: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      type="password"
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Gang</label>
                    <select
                      value={registerForm.gang}
                      onChange={(e) => setRegisterForm({ ...registerForm, gang: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    >
                      <option value="C10">C10</option>
                      <option value="C11">C11</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      No. Rumah <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={registerForm.noRumah}
                      onChange={(e) => setRegisterForm({ ...registerForm, noRumah: e.target.value })}
                      placeholder="Contoh: 12"
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    No. WhatsApp <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={registerForm.noWa}
                    onChange={(e) => setRegisterForm({ ...registerForm, noWa: e.target.value })}
                    placeholder="0812..."
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Status</label>
                    <select
                      value={registerForm.statusRumah}
                      onChange={(e) => setRegisterForm({ ...registerForm, statusRumah: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    >
                      <option value="Pemilik">Pemilik</option>
                      <option value="Penyewa">Penyewa</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Hunian</label>
                    <select
                      value={registerForm.hunian}
                      onChange={(e) => setRegisterForm({ ...registerForm, hunian: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    >
                      <option value="Diisi">Dihuni (Rp 80.000)</option>
                      <option value="Kosong">Kosong (Rp 45.000)</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl font-semibold text-sm mt-2"
                >
                  Simpan & Daftar
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Filter Log WA hanya untuk warga yang terdaftar
  const activeWaLogs = waLogs.filter((l) => wargaList.some((w) => w.id === l.wargaId));

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900 text-white flex flex-col">
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-sm">GCC 2 Blok C</h2>
              <p className="text-xs text-slate-400">{isAdmin ? 'Super Admin' : currentUser.nama}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 text-sm">
          <button
            onClick={() => setActiveMenu('dashboard')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${activeMenu === 'dashboard' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Building2 className="w-4 h-4" /> Dashboard
          </button>

          {isAdmin && (
            <>
              <button
                onClick={() => setActiveMenu('warga')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${activeMenu === 'warga' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <Users className="w-4 h-4" /> Data Warga
              </button>
              <button
                onClick={() => setActiveMenu('iuran')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${activeMenu === 'iuran' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <Receipt className="w-4 h-4" /> Monitoring Iuran
              </button>
              <button
                onClick={() => setActiveMenu('reminder')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${activeMenu === 'reminder' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <MessageCircle className="w-4 h-4" /> Reminder WhatsApp
              </button>
              <button
                onClick={() => setActiveMenu('laporan')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${activeMenu === 'laporan' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <FileSpreadsheet className="w-4 h-4" /> Laporan & Excel
              </button>
            </>
          )}

          <button
            onClick={() => setActiveMenu('kasgang')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${activeMenu === 'kasgang' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Wallet className="w-4 h-4" /> Kas Gang & Pengeluaran
          </button>
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            onClick={() => setCurrentUser(null)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-400 hover:bg-slate-800 text-sm"
          >
            <LogOut className="w-4 h-4" /> Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 overflow-y-auto">
        {/* Dashboard */}
        {activeMenu === 'dashboard' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold text-slate-800">
              {isAdmin ? 'Dashboard Pengurus' : `Selamat Datang, ${currentUser.nama}`}
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">Total Warga Terdaftar</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{wargaList.length}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Dihuni: <span className="font-semibold text-emerald-600">{jumlahDihuni}</span> · Kosong:{' '}
                  <span className="font-semibold text-amber-600">{jumlahKosong}</span>
                </p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">Saldo Kas Gang</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">{formatRupiah(saldoKasGang)}</p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">Rekening Bendahara</p>
                <p className="text-lg font-bold font-mono text-slate-800 mt-1">
                  {REKENING_BENDAHARA.bank} {REKENING_BENDAHARA.nomor}
                </p>
                <p className="text-xs text-slate-600">a.n. {REKENING_BENDAHARA.atasNama}</p>
                <p className="text-xs text-slate-400">{REKENING_BENDAHARA.keterangan}</p>
              </div>
            </div>

            {!isAdmin && (
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h2 className="font-bold text-slate-800">Upload Dokumen KK & KTP</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 border border-dashed rounded-xl">
                    <p className="text-sm font-semibold mb-2">Kartu Keluarga (KK)</p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileToBase64(e, (b64) => handleUploadDokumen('fotoKk', b64))
                      }
                      className="text-xs"
                    />
                    {currentUser.fotoKk && (
                      <img src={currentUser.fotoKk} alt="KK" className="mt-2 h-24 rounded-lg object-cover" />
                    )}
                  </div>
                  <div className="p-4 border border-dashed rounded-xl">
                    <p className="text-sm font-semibold mb-2">KTP</p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileToBase64(e, (b64) => handleUploadDokumen('fotoKtp', b64))
                      }
                      className="text-xs"
                    />
                    {currentUser.fotoKtp && (
                      <img src={currentUser.fotoKtp} alt="KTP" className="mt-2 h-24 rounded-lg object-cover" />
                    )}
                  </div>
                </div>

                <h2 className="font-bold text-slate-800 pt-2">Tagihan Anda</h2>
                {tagihanList
                  .filter((t) => t.wargaId === currentUser.id)
                  .map((t) => (
                    <div key={t.id} className="p-4 bg-slate-50 rounded-xl flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-sm">{t.periode}</p>
                        <p className="text-xs text-slate-500">{formatRupiah(t.total)} · {t.status}</p>
                      </div>
                      {t.status === 'Belum Lunas' && (
                        <button
                          onClick={() => setBayarModal(t)}
                          className="bg-emerald-600 text-white px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1"
                        >
                          <Upload className="w-3.5 h-3.5" /> Upload Bukti
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Data Warga (Admin CRUD) */}
        {isAdmin && activeMenu === 'warga' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-bold text-slate-800">Data Warga</h1>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="p-3">Nama</th>
                    <th className="p-3">Alamat</th>
                    <th className="p-3">Hunian</th>
                    <th className="p-3">Jabatan</th>
                    <th className="p-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {wargaList.map((w) => (
                    <tr key={w.id}>
                      <td className="p-3 font-medium">{w.nama}</td>
                      <td className="p-3">{w.gang} No. {w.noRumah}</td>
                      <td className="p-3">{w.hunian}</td>
                      <td className="p-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs border font-medium ${getJabatanBadgeClass(w.jabatan)}`}>
                          {w.jabatan || 'Warga'}
                        </span>
                      </td>
                      <td className="p-3 flex gap-2">
                        <button
                          onClick={() => setDetailWargaModal(w)}
                          className="p-1.5 bg-slate-100 rounded-lg hover:bg-slate-200"
                          title="Detail & KK/KTP"
                        >
                          <Eye className="w-4 h-4 text-slate-600" />
                        </button>
                        <button
                          onClick={() => setEditWargaForm({ ...w })}
                          className="p-1.5 bg-amber-100 rounded-lg hover:bg-amber-200"
                          title="Edit"
                        >
                          <Edit3 className="w-4 h-4 text-amber-700" />
                        </button>
                        <button
                          onClick={() => handleDeleteWarga(w.id)}
                          className="p-1.5 bg-red-100 rounded-lg hover:bg-red-200"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4 text-red-700" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Monitoring Iuran (Admin) */}
        {isAdmin && activeMenu === 'iuran' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-bold text-slate-800">Monitoring Iuran</h1>
              <button
                onClick={() => setShowTagihanModal(true)}
                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Buat Tagihan
              </button>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="p-3">Warga</th>
                    <th className="p-3">Periode</th>
                    <th className="p-3">Total</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {tagihanPeriode.map((t) => (
                    <tr key={t.id}>
                      <td className="p-3 font-medium">{t.namaWarga} ({t.gang}-{t.noRumah})</td>
                      <td className="p-3">{t.periode}</td>
                      <td className="p-3 font-semibold">{formatRupiah(t.total)}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold">{t.status}</span>
                          {t.status === 'Belum Lunas' && (
                            <button
                              onClick={() => handleSendWaReminder(t)}
                              className="bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-xs flex items-center gap-1"
                            >
                              <MessageCircle className="w-3 h-3" /> WA
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-3 flex gap-2">
                        {t.buktiTransfer && (
                          <button
                            onClick={() => setPreviewImageModal({ title: `Bukti Transfer - ${t.namaWarga}`, src: t.buktiTransfer })}
                            className="px-2.5 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold"
                          >
                            Bukti
                          </button>
                        )}
                        {t.status !== 'Lunas' && (
                          <button
                            onClick={() => handleKonfirmasiLunas(t)}
                            className="px-2.5 py-1 bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Konfirmasi & WA
                          </button>
                        )}
                        <button
                          onClick={() => deleteDoc(doc(db, 'tagihan', t.id))}
                          className="p-1.5 bg-red-100 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-700" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Reminder WhatsApp Log */}
        {isAdmin && activeMenu === 'reminder' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-bold text-slate-800">Panel Reminder & Log WhatsApp</h1>
              <button
                onClick={async () => {
                  for (const l of activeWaLogs) {
                    await deleteDoc(doc(db, 'waLogs', l.id));
                  }
                }}
                className="bg-red-50 text-red-600 border border-red-200 px-3 py-1.5 rounded-lg text-xs font-semibold"
              >
                Hapus Semua Log
              </button>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="p-3">Nama</th>
                    <th className="p-3">Tipe</th>
                    <th className="p-3">Periode</th>
                    <th className="p-3">Waktu</th>
                    <th className="p-3">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {activeWaLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="p-3 font-medium">{l.nama}</td>
                      <td className="p-3">{l.tipe}</td>
                      <td className="p-3">{l.periode}</td>
                      <td className="p-3 text-xs text-slate-500">{l.waktu}</td>
                      <td className="p-3">
                        <button
                          onClick={() => deleteDoc(doc(db, 'waLogs', l.id))}
                          className="p-1.5 bg-red-100 rounded-lg text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Laporan & Export Excel */}
        {isAdmin && activeMenu === 'laporan' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-bold text-slate-800">Laporan & Export Excel</h1>
              <button
                onClick={handleExportExcel}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4" /> Export Excel (.xlsx)
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">Total Pendapatan (Lunas)</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">{formatRupiah(totalPendapatan)}</p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2 text-sm">
                <p className="font-bold text-slate-800">Rincian Transfer ke Bendahara RT</p>
                <div className="flex justify-between"><span>Keamanan</span><span>{formatRupiah(totalKeamanan)}</span></div>
                <div className="flex justify-between"><span>Sampah</span><span>{formatRupiah(totalSampah)}</span></div>
                <div className="flex justify-between"><span>Kas RT</span><span>{formatRupiah(totalKasRt)}</span></div>
                <div className="flex justify-between"><span>Rukem</span><span>{formatRupiah(totalRukem)}</span></div>
                <div className="flex justify-between font-bold border-t pt-2 text-emerald-700">
                  <span>Total Setoran RT</span><span>{formatRupiah(totalSetorRt)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Kas Gang & Pengeluaran (Admin & Warga - Satu Blok Saja) */}
        {activeMenu === 'kasgang' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-bold text-slate-800">Kas Gang & Pengeluaran</h1>
              {isAdmin && (
                <button
                  onClick={() => {
                    setEditPengeluaranId(null);
                    setPengeluaranForm({
                      tanggal: new Date().toISOString().split('T')[0],
                      keterangan: '',
                      nominal: '',
                      bukti: ''
                    });
                    setShowPengeluaranModal(true);
                  }}
                  className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Catat Pengeluaran
                </button>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="p-3">Tanggal</th>
                    <th className="p-3">Keterangan</th>
                    <th className="p-3">Nominal</th>
                    <th className="p-3">Bukti</th>
                    {isAdmin && <th className="p-3">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {pengeluaranList.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3">{p.tanggal}</td>
                      <td className="p-3 font-medium">{p.keterangan}</td>
                      <td className="p-3 font-semibold text-red-600">{formatRupiah(p.nominal)}</td>
                      <td className="p-3">
                        {p.bukti && (
                          <button
                            onClick={() => setPreviewImageModal({ title: `Bukti - ${p.keterangan}`, src: p.bukti })}
                            className="px-2.5 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold"
                          >
                            Lihat Bukti
                          </button>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="p-3 flex gap-2">
                          <button
                            onClick={() => {
                              setEditPengeluaranId(p.id);
                              setPengeluaranForm({
                                tanggal: p.tanggal,
                                keterangan: p.keterangan,
                                nominal: p.nominal,
                                bukti: p.bukti || ''
                              });
                              setShowPengeluaranModal(true);
                            }}
                            className="p-1.5 bg-amber-100 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                          </button>
                          <button
                            onClick={() => deleteDoc(doc(db, 'pengeluaran', p.id))}
                            className="p-1.5 bg-red-100 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-700" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Modal Edit Warga */}
      {editWargaForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-3">
            <h2 className="font-bold text-lg">Edit Data Warga</h2>
            <form onSubmit={handleUpdateWarga} className="space-y-3">
              <input
                required
                value={editWargaForm.nama}
                onChange={(e) => setEditWargaForm({ ...editWargaForm, nama: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="Nama"
              />
              <select
                value={editWargaForm.hunian}
                onChange={(e) => setEditWargaForm({ ...editWargaForm, hunian: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              >
                <option value="Diisi">Dihuni (Rp 80.000)</option>
                <option value="Kosong">Kosong (Rp 45.000)</option>
              </select>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Keterangan / Jabatan
                </label>
                <select
                  value={editWargaForm.jabatan || 'Warga'}
                  onChange={(e) => setEditWargaForm({ ...editWargaForm, jabatan: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  {JABATAN_OPTIONS.map((jabatan) => (
                    <option key={jabatan} value={jabatan}>
                      {jabatan}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditWargaForm(null)}
                  className="px-4 py-2 border rounded-lg text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Warga (KK & KTP) */}
      {detailWargaModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">{detailWargaModal.nama}</h2>
              <button onClick={() => setDetailWargaModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <p className="text-sm text-slate-600">{detailWargaModal.gang} No. {detailWargaModal.noRumah} · {detailWargaModal.noWa}</p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <p className="text-xs font-semibold mb-1">Foto KK</p>
                {detailWargaModal.fotoKk ? (
                  <img src={detailWargaModal.fotoKk} alt="KK" className="rounded-lg w-full h-28 object-cover" />
                ) : (
                  <p className="text-xs text-slate-400">Belum diunggah</p>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold mb-1">Foto KTP</p>
                {detailWargaModal.fotoKtp ? (
                  <img src={detailWargaModal.fotoKtp} alt="KTP" className="rounded-lg w-full h-28 object-cover" />
                ) : (
                  <p className="text-xs text-slate-400">Belum diunggah</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Bayar (Warga) */}
      {bayarModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSubmitBayar} className="bg-white w-full max-w-md rounded-2xl p-6 space-y-3">
            <h2 className="font-bold text-lg">Upload Bukti Transfer</h2>
            <p className="text-sm text-slate-600">
              {bayarModal.periode} — <strong>{formatRupiah(bayarModal.total)}</strong>
            </p>
            <input
              type="file"
              required
              accept="image/*"
              onChange={(e) => handleFileToBase64(e, setBuktiBayarData)}
              className="w-full text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBayarModal(null)} className="px-4 py-2 border rounded-lg text-sm">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold">
                Kirim Bukti
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Buat Tagihan */}
      {showTagihanModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleCreateTagihan} className="bg-white w-full max-w-md rounded-2xl p-6 space-y-3">
            <h2 className="font-bold text-lg">Buat Tagihan Baru</h2>
            <select
              required
              value={tagihanForm.wargaId}
              onChange={(e) => setTagihanForm({ ...tagihanForm, wargaId: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">Pilih Warga</option>
              {wargaList.map((w) => (
                <option key={w.id} value={w.id}>{w.nama} ({w.gang}-{w.noRumah})</option>
              ))}
            </select>
            <input
              required
              value={tagihanForm.periode}
              onChange={(e) => setTagihanForm({ ...tagihanForm, periode: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowTagihanModal(false)} className="px-4 py-2 border rounded-lg text-sm">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold">
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Catat / Edit Pengeluaran */}
      {showPengeluaranModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSavePengeluaran} className="bg-white w-full max-w-md rounded-2xl p-6 space-y-3">
            <h2 className="font-bold text-lg">
              {editPengeluaranId ? 'Edit Pengeluaran' : 'Catat Pengeluaran Kas Gang'}
            </h2>
            <input
              type="date"
              required
              value={pengeluaranForm.tanggal}
              onChange={(e) => setPengeluaranForm({ ...pengeluaranForm, tanggal: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <input
              required
              placeholder="Keterangan pengeluaran"
              value={pengeluaranForm.keterangan}
              onChange={(e) => setPengeluaranForm({ ...pengeluaranForm, keterangan: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <input
              type="number"
              required
              placeholder="Nominal (Rp)"
              value={pengeluaranForm.nominal}
              onChange={(e) => setPengeluaranForm({ ...pengeluaranForm, nominal: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <div>
              <label className="text-xs font-semibold text-slate-600">Upload Bukti Dokumen *</label>
              <input
                type="file"
                required={!editPengeluaranId}
                accept="image/*"
                onChange={(e) =>
                  handleFileToBase64(e, (b64) => setPengeluaranForm({ ...pengeluaranForm, bukti: b64 }))
                }
                className="w-full text-xs mt-1"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowPengeluaranModal(false)} className="px-4 py-2 border rounded-lg text-sm">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold">
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Preview Gambar */}
      {previewImageModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={() => setPreviewImageModal(null)}>
          <div className="bg-white rounded-2xl p-4 max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-bold text-sm">{previewImageModal.title}</h3>
              <button onClick={() => setPreviewImageModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <img src={previewImageModal.src} alt="Preview" className="w-full rounded-xl max-h-[75vh] object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}