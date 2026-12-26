import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  doc,
  onSnapshot
} from 'firebase/firestore';
import {
  Users,
  Wallet,
  FileSpreadsheet,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  Eye,
  Copy,
  Check,
  MessageCircle,
  Upload,
  X,
  ShieldCheck,
  Home,
  Receipt
} from 'lucide-react';

// Inisialisasi Firebase (inline agar single-file & bebas error resolve)
const firebaseConfig = {
  apiKey: 'AIzaSyDKldrmkqoyarQ60HwwwwmFNfNcIbKiNN8',
  authDomain: 'iuranc10kc11b.firebaseapp.com',
  projectId: 'iuranc10kc11b',
  storageBucket: 'iuranc10kc11b.firebasestorage.app',
  messagingSenderId: '132687478249',
  appId: '1:132687478249:web:084261392d0ecc3696df78',
  measurementId: 'G-6TJD3E54MW'
};

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

const REKENING_INFO = {
  bank: 'BCA',
  nomor: '7035432124',
  atasNama: 'FIKI NURRACHMAN'
};

const getTarifByHunian = (hunian) => {
  if (hunian === 'Kosong') {
    return { keamanan: 40000, sampah: 0, kasRt: 0, kasGang: 5000, rukem: 0, total: 45000 };
  }
  return { keamanan: 40000, sampah: 25000, kasRt: 5000, kasGang: 5000, rukem: 5000, total: 80000 };
};

const PENGURUS_JABATAN = ['Ketua Gang', 'Bendahara Gang', 'Pengurus RT'];
const isPengurusGratis = (jabatan) => PENGURUS_JABATAN.includes(jabatan);

// Deteksi rumah gabungan (misal: "5 & 6", "5-6", atau "5, 6")
const isRumahGabungan = (noRumah = '') => /[&,-]/.test(String(noRumah));

const formatRp = (num) => 'Rp ' + (Number(num) || 0).toLocaleString('id-ID');

const normalizeWa = (wa = '') => {
  const clean = String(wa).replace(/\D/g, '');
  if (!clean) return '';
  if (clean.startsWith('0')) return '62' + clean.slice(1);
  if (clean.startsWith('62')) return clean;
  return '62' + clean;
};

const getJabatanBadgeClass = (jabatan) => {
  switch (jabatan) {
    case 'Ketua Gang':
      return 'bg-purple-100 text-purple-700';
    case 'Bendahara Gang':
      return 'bg-blue-100 text-blue-700';
    case 'Pengurus RT':
      return 'bg-amber-100 text-amber-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
};

// Konfigurasi EmailJS (Gratis di https://www.emailjs.com/)
// Ganti 3 nilai di bawah dengan ID dari akun EmailJS Anda
const EMAILJS_CONFIG = {
  serviceId: 'YOUR_SERVICE_ID',
  templateRegisterId: 'YOUR_REGISTER_TEMPLATE_ID',
  templateResetId: 'YOUR_RESET_TEMPLATE_ID',
  publicKey: 'YOUR_PUBLIC_KEY'
};

// Helper kirim email lewat REST API EmailJS (tanpa install package tambahan)
const sendEmailViaEmailJS = async (templateId, templateParams) => {
  if (
    !EMAILJS_CONFIG.serviceId ||
    EMAILJS_CONFIG.serviceId === 'YOUR_SERVICE_ID' ||
    !EMAILJS_CONFIG.publicKey ||
    EMAILJS_CONFIG.publicKey === 'YOUR_PUBLIC_KEY'
  ) {
    console.warn('EmailJS belum dikonfigurasi. Isi EMAILJS_CONFIG di App.jsx.');
    return false;
  }
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: EMAILJS_CONFIG.serviceId,
        template_id: templateId,
        user_id: EMAILJS_CONFIG.publicKey,
        template_params: templateParams
      })
    });
    return res.ok;
  } catch (err) {
    console.error('Gagal mengirim email via EmailJS:', err);
    return false;
  }
};

const generateRandomPassword = (length = 8) => {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('iuran_gcc2_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [selectedPeriode, setSelectedPeriode] = useState('Desember 2026');
  const [wargaSortBy, setWargaSortBy] = useState('rumah'); // 'rumah' | 'nama'
  const [wargaSortDir, setWargaSortDir] = useState('asc'); // 'asc' | 'desc'

  // Data Firestore
  const [wargaList, setWargaList] = useState([]);
  const [tagihanList, setTagihanList] = useState([]);
  const [pengeluaranList, setPengeluaranList] = useState([]);
  const [waLogs, setWaLogs] = useState([]);
  const [saldoAwalKasGang, setSaldoAwalKasGang] = useState(0);

  // Auth states
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');

  // Modal states
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const [registerForm, setRegisterForm] = useState({
    nama: '',
    username: '',
    password: '',
    email: '',
    gang: 'C10',
    noRumah: '',
    noWa: '',
    alamatKtp: '',
    alamatDomisili: '',
    statusRumah: 'Pemilik',
    hunian: 'Diisi',
    jabatan: 'Warga'
  });

  // Lupa Password states
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStatus, setForgotStatus] = useState({ type: '', message: '' });
  const [forgotLoading, setForgotLoading] = useState(false);

  const [detailWarga, setDetailWarga] = useState(null);
  const [editWargaForm, setEditWargaForm] = useState(null);

  const [showTagihanModal, setShowTagihanModal] = useState(false);
  const [tagihanForm, setTagihanForm] = useState({
    wargaId: '',
    periode: 'Desember 2026',
    status: 'Belum Lunas'
  });

  const [bayarTagihan, setBayarTagihan] = useState(null);
  const [buktiBayar, setBuktiBayar] = useState('');

  const [showPengeluaranModal, setShowPengeluaranModal] = useState(false);
  const [editPengeluaranId, setEditPengeluaranId] = useState(null);
  const [pengeluaranForm, setPengeluaranForm] = useState({
    tanggal: new Date().toISOString().split('T')[0],
    keterangan: '',
    nominal: '',
    bukti: ''
  });

  const [previewImage, setPreviewImage] = useState('');
  const [copiedRek, setCopiedRek] = useState(false);

  const [showSaldoAwalModal, setShowSaldoAwalModal] = useState(false);
  const [saldoAwalInput, setSaldoAwalInput] = useState('');

  const isAdmin = user?.role === 'superadmin';

  // Sinkronisasi Real-time Firestore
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
    const unsubLogs = onSnapshot(collection(db, 'waLogs'), (snap) => {
      setWaLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const unsubSaldoAwal = onSnapshot(doc(db, 'pengaturan', 'kasGang'), (snap) => {
      if (snap.exists()) {
        setSaldoAwalKasGang(Number(snap.data().saldoAwal) || 0);
      }
    });
    return () => {
      unsubWarga();
      unsubTagihan();
      unsubPengeluaran();
      unsubLogs();
      unsubSaldoAwal();
    };
  }, []);

  // Login Handler (Satu pintu, hint superadmin disembunyikan)
  const handleLogin = (e) => {
    e.preventDefault();
    const uname = loginForm.username.trim().toLowerCase();
    const pwd = loginForm.password;

    const PENGURUS_ACCOUNTS = {
      superadmin: { nama: 'Super Admin', jabatan: 'Super Admin' },
      admin: { nama: 'Admin', jabatan: 'Super Admin' },
      ketuagang: { nama: 'Ketua Gang', jabatan: 'Ketua Gang' },
      bendaharagang: { nama: 'Bendahara Gang', jabatan: 'Bendahara Gang' },
      pengurusrt: { nama: 'Pengurus RT', jabatan: 'Pengurus RT' }
    };

    if (PENGURUS_ACCOUNTS[uname] && pwd === '1234') {
      const adminUser = {
        role: 'superadmin',
        nama: PENGURUS_ACCOUNTS[uname].nama,
        jabatan: PENGURUS_ACCOUNTS[uname].jabatan,
        username: uname
      };
      setUser(adminUser);
      try {
        localStorage.setItem('iuran_gcc2_user', JSON.stringify(adminUser));
      } catch {}
      setActiveMenu('dashboard');
      setLoginError('');
      return;
    }

    const found = wargaList.find(
      (w) => w.username?.toLowerCase() === uname && String(w.password) === String(pwd)
    );
    if (found) {
      const wargaUser = { role: 'warga', ...found };
      setUser(wargaUser);
      try {
        localStorage.setItem('iuran_gcc2_user', JSON.stringify(wargaUser));
      } catch {}
      setActiveMenu('dashboard');
      setLoginError('');
      return;
    }

    setLoginError('Username atau password tidak sesuai.');
  };

  const handleLogout = () => {
    setUser(null);
    try {
      localStorage.removeItem('iuran_gcc2_user');
    } catch {}
    setLoginForm({ username: '', password: '' });
    setLoginError('');
  };

  // Register Warga Baru + Anti Data Double Rumah + Cek Username Unik
  const handleRegisterWarga = async (e) => {
    e.preventDefault();
    try {
      const unameCheck = registerForm.username.trim().toLowerCase();
      const RESERVED_USERNAMES = ['superadmin', 'admin', 'ketuagang', 'bendaharagang', 'pengurusrt'];
      if (
        RESERVED_USERNAMES.includes(unameCheck) ||
        wargaList.some((w) => w.username?.toLowerCase() === unameCheck)
      ) {
        setRegisterError('Username sudah digunakan. Silakan pilih username lain.');
        return;
      }

      const docRef = await addDoc(collection(db, 'warga'), {
        ...registerForm,
        username: unameCheck,
        jabatan: isAdmin ? registerForm.jabatan : 'Warga',
        fotoKk: '',
        fotoKtp: '',
        createdAt: new Date().toISOString()
      });

      const houseKey = `${registerForm.gang}-${registerForm.noRumah.trim().toUpperCase()}`;
      const existingHouseTagihan = tagihanList.find(
        (t) => t.houseKey === houseKey && t.periode === selectedPeriode
      );
      const assignedJabatan = isAdmin ? registerForm.jabatan : 'Warga';

      if (!existingHouseTagihan && !isPengurusGratis(assignedJabatan)) {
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

      // Kirim email sambutan + username & password ke warga
      if (registerForm.email) {
        sendEmailViaEmailJS(EMAILJS_CONFIG.templateRegisterId, {
          to_email: registerForm.email.trim(),
          to_name: registerForm.nama,
          username: unameCheck,
          password: registerForm.password,
          gang: registerForm.gang,
          no_rumah: registerForm.noRumah
        });
      }

      setShowRegisterModal(false);
      setLoginError('');
      setRegisterError('');
      setRegisterForm({
        nama: '',
        username: '',
        password: '',
        email: '',
        gang: 'C10',
        noRumah: '',
        noWa: '',
        alamatKtp: '',
        alamatDomisili: '',
        statusRumah: 'Pemilik',
        hunian: 'Diisi',
        jabatan: 'Warga'
      });
    } catch (err) {
      console.error('Error daftar warga:', err);
    }
  };

  // Handler Lupa Password (Auto-generate password baru + kirim ke email warga)
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    const targetEmail = forgotEmail.trim().toLowerCase();
    if (!targetEmail) return;

    setForgotLoading(true);
    setForgotStatus({ type: '', message: '' });

    try {
      const found = wargaList.find(
        (w) => String(w.email || '').trim().toLowerCase() === targetEmail
      );

      if (!found) {
        setForgotStatus({
          type: 'error',
          message: 'Email tidak ditemukan di data warga terdaftar.'
        });
        setForgotLoading(false);
        return;
      }

      const newPassword = generateRandomPassword(8);
      await updateDoc(doc(db, 'warga', found.id), { password: newPassword });

      const sent = await sendEmailViaEmailJS(EMAILJS_CONFIG.templateResetId, {
        to_email: found.email,
        to_name: found.nama,
        username: found.username,
        new_password: newPassword
      });

      if (sent) {
        setForgotStatus({
          type: 'success',
          message: `Password baru berhasil dikirim ke ${found.email}. Silakan cek Inbox/Spam.`
        });
      } else {
        setForgotStatus({
          type: 'error',
          message:
            'Password sudah diperbarui di sistem, tetapi email gagal terkirim (pastikan EmailJS sudah dikonfigurasi).'
        });
      }
      setForgotEmail('');
    } catch (err) {
      console.error('Error lupa password:', err);
      setForgotStatus({
        type: 'error',
        message: 'Terjadi kesalahan saat mereset password. Coba lagi nanti.'
      });
    } finally {
      setForgotLoading(false);
    }
  };

  // Update Data Warga (Admin CRUD)
  const handleUpdateWarga = async (e) => {
    e.preventDefault();
    if (!editWargaForm) return;
    try {
      const { id, ...data } = editWargaForm;
      const newHouseKey = `${data.gang}-${String(data.noRumah || '').trim().toUpperCase()}`;
      await updateDoc(doc(db, 'warga', id), data);

      const tarif = getTarifByHunian(data.hunian);
      const relatedTagihan = tagihanList.filter((t) => t.wargaId === id);
      if (isPengurusGratis(data.jabatan)) {
        // Pengurus gratis iuran: hapus tagihan jika sebelumnya sempat dibuat
        for (const t of relatedTagihan) {
          await deleteDoc(doc(db, 'tagihan', t.id));
        }
      } else {
        for (const t of relatedTagihan) {
          await updateDoc(doc(db, 'tagihan', t.id), {
            houseKey: newHouseKey,
            namaWarga: data.nama,
            gang: data.gang,
            noRumah: data.noRumah,
            hunian: data.hunian,
            ...tarif
          });
        }
      }
      setEditWargaForm(null);
    } catch (err) {
      console.error('Error update warga:', err);
    }
  };

  const handleDeleteWarga = async (warga) => {
    try {
      await deleteDoc(doc(db, 'warga', warga.id));
      const related = tagihanList.filter((t) => t.wargaId === warga.id);
      for (const t of related) {
        await deleteDoc(doc(db, 'tagihan', t.id));
      }
    } catch (err) {
      console.error('Error hapus warga:', err);
    }
  };

  // Tambah Tagihan Manual (Admin)
  const handleCreateTagihan = async (e) => {
    e.preventDefault();
    try {
      const warga = wargaList.find((w) => w.id === tagihanForm.wargaId);
      if (!warga) return;
      const houseKey = `${warga.gang}-${warga.noRumah.trim().toUpperCase()}`;
      const alreadyExists = tagihanList.some(
        (t) =>
          (t.wargaId === warga.id || t.houseKey === houseKey) &&
          t.periode === tagihanForm.periode
      );
      if (alreadyExists) {
        setShowTagihanModal(false);
        return;
      }
      const tarif = getTarifByHunian(warga.hunian);
      await addDoc(collection(db, 'tagihan'), {
        wargaId: warga.id,
        houseKey,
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
    } catch (err) {
      console.error('Error buat tagihan:', err);
    }
  };

  const handleUpdateStatusTagihan = async (tagihan, statusBaru) => {
    try {
      await updateDoc(doc(db, 'tagihan', tagihan.id), { status: statusBaru });
      const warga = wargaList.find((w) => w.id === tagihan.wargaId);
      if (statusBaru === 'Lunas' && warga?.noWa) {
        const wa = normalizeWa(warga.noWa);
        const msg = encodeURIComponent(
          `Terima kasih Bpk/Ibu ${warga.nama} (${warga.gang} No.${warga.noRumah}). Pembayaran iuran periode ${tagihan.periode} sebesar ${formatRp(tagihan.total)} telah kami terima (LUNAS).`
        );
        window.open(`https://wa.me/${wa}?text=${msg}`, '_blank');
      }
    } catch (err) {
      console.error('Error update status tagihan:', err);
    }
  };

  const handleDeleteTagihan = async (id) => {
    try {
      await deleteDoc(doc(db, 'tagihan', id));
    } catch (err) {
      console.error('Error hapus tagihan:', err);
    }
  };

  // Upload File ke Base64
  const readFileAsDataUrl = (file, callback) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => callback(reader.result);
    reader.readAsDataURL(file);
  };

  const handleUploadDokumenWarga = async (field, file) => {
    if (!user || isAdmin || !file) return;
    readFileAsDataUrl(file, async (dataUrl) => {
      try {
        await updateDoc(doc(db, 'warga', user.id), { [field]: dataUrl });
        setUser((prev) => ({ ...prev, [field]: dataUrl }));
      } catch (err) {
        console.error('Error upload dokumen:', err);
      }
    });
  };

  const handleSubmitBayar = async (e) => {
    e.preventDefault();
    if (!bayarTagihan || !buktiBayar) return;
    try {
      await updateDoc(doc(db, 'tagihan', bayarTagihan.id), {
        status: 'Menunggu Verifikasi',
        buktiTransfer: buktiBayar
      });
      setBayarTagihan(null);
      setBuktiBayar('');
    } catch (err) {
      console.error('Error upload bukti bayar:', err);
    }
  };

  // Kirim Reminder WA + Simpan Log
  const handleSendReminderWa = async (tagihan) => {
    const warga = wargaList.find((w) => w.id === tagihan.wargaId);
    if (!warga || !warga.noWa) return;
    const wa = normalizeWa(warga.noWa);
    const msg = encodeURIComponent(
      `Assalamu'alaikum / Halo Bpk/Ibu ${warga.nama} (${warga.gang} No.${warga.noRumah}). Mengingatkan iuran warga periode ${tagihan.periode} sebesar ${formatRp(tagihan.total)} (Status: Belum Lunas). Transfer ke ${REKENING_INFO.bank} ${REKENING_INFO.nomor} a.n. ${REKENING_INFO.atasNama}. Terima kasih.`
    );
    window.open(`https://wa.me/${wa}?text=${msg}`, '_blank');
    try {
      await addDoc(collection(db, 'waLogs'), {
        wargaId: warga.id,
        namaWarga: warga.nama,
        noWa: warga.noWa,
        periode: tagihan.periode,
        waktu: new Date().toLocaleString('id-ID')
      });
    } catch (err) {
      console.error('Error simpan log WA:', err);
    }
  };

  const handleDeleteWaLog = async (id) => {
    try {
      await deleteDoc(doc(db, 'waLogs', id));
    } catch (err) {
      console.error('Error hapus log WA:', err);
    }
  };

  // Simpan / Edit Pengeluaran Kas Gang (Admin)
  const handleSavePengeluaran = async (e) => {
    e.preventDefault();
    try {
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
    } catch (err) {
      console.error('Error simpan pengeluaran:', err);
    }
  };

  const handleDeletePengeluaran = async (id) => {
    try {
      await deleteDoc(doc(db, 'pengeluaran', id));
    } catch (err) {
      console.error('Error hapus pengeluaran:', err);
    }
  };

  // Simpan Saldo Awal Kas Gang (Admin)
  const handleSaveSaldoAwal = async (e) => {
    e.preventDefault();
    try {
      await setDoc(
        doc(db, 'pengaturan', 'kasGang'),
        { saldoAwal: Number(saldoAwalInput) || 0 },
        { merge: true }
      );
      setShowSaldoAwalModal(false);
    } catch (err) {
      console.error('Error simpan saldo awal:', err);
    }
  };

  // Export Excel (.xlsx) menggunakan SheetJS CDN
  const handleExportExcel = async () => {
    try {
      if (!window.XLSX) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js';
          script.onload = resolve;
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }
      const rows = tagihanPeriode.map((t, idx) => ({
        No: idx + 1,
        Nama: t.namaWarga,
        Rumah: `${t.gang} No.${t.noRumah}`,
        Hunian: t.hunian,
        Periode: t.periode,
        Keamanan: t.keamanan,
        Sampah: t.sampah,
        'Kas RT': t.kasRt,
        'Kas Gang': t.kasGang,
        Rukem: t.rukem,
        Total: t.total,
        Status: t.status
      }));
      const ws = window.XLSX.utils.json_to_sheet(rows);
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Laporan Iuran');
      window.XLSX.writeFile(wb, `Laporan-Iuran-${selectedPeriode.replace(/\s+/g, '-')}.xlsx`);
    } catch (err) {
      console.error('Error export excel:', err);
    }
  };

  // Export Data Warga ke Excel (.xlsx) mengikuti urutan sort aktif
  const handleExportWargaExcel = async () => {
    try {
      if (!window.XLSX) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js';
          script.onload = resolve;
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }
      const rows = sortedWargaList.map((w, idx) => ({
        No: idx + 1,
        Nama: w.nama || '',
        Username: w.username || '',
        Gang: w.gang || '',
        'No. Rumah': w.noRumah || '',
        'Status Rumah': w.statusRumah || '',
        Hunian: w.hunian === 'Kosong' ? 'Kosong' : 'Dihuni',
        Jabatan: w.jabatan || 'Warga',
        'No. WA': w.noWa || '',
        'Alamat KTP': w.alamatKtp || '',
        'Alamat Domisili': w.alamatDomisili || '',
        'Foto KK': w.fotoKk ? 'Sudah Diunggah' : 'Belum Diunggah',
        'Foto KTP': w.fotoKtp ? 'Sudah Diunggah' : 'Belum Diunggah'
      }));
      const ws = window.XLSX.utils.json_to_sheet(rows);
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Data Warga');
      window.XLSX.writeFile(wb, `Data-Warga-GCC2-BlokC.xlsx`);
    } catch (err) {
      console.error('Error export data warga excel:', err);
    }
  };

  const handleToggleWargaSort = (field) => {
    if (wargaSortBy === field) {
      setWargaSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setWargaSortBy(field);
      setWargaSortDir('asc');
    }
  };

  const handleCopyRekening = () => {
    try {
      navigator.clipboard?.writeText(REKENING_INFO.nomor);
      setCopiedRek(true);
      setTimeout(() => setCopiedRek(false), 2000);
    } catch (err) {
      console.error('Gagal menyalin rekening:', err);
    }
  };

  // Statistik (Pengurus: Ketua Gang, Bendahara Gang, Pengurus RT tidak ditampilkan di tagihan)
  const tagihanPeriode = useMemo(
    () =>
      tagihanList.filter((t) => {
        if (t.periode !== selectedPeriode) return false;
        const w = wargaList.find((item) => item.id === t.wargaId);
        return !w || !isPengurusGratis(w.jabatan);
      }),
    [tagihanList, selectedPeriode, wargaList]
  );

  const lunasPeriode = useMemo(
    () => tagihanPeriode.filter((t) => t.status === 'Lunas'),
    [tagihanPeriode]
  );

  const totalDihuni = wargaList.filter((w) => w.hunian !== 'Kosong').length;
  const totalKosong = wargaList.filter((w) => w.hunian === 'Kosong').length;
  const totalPendapatan = lunasPeriode.reduce((s, t) => s + (Number(t.total) || 0), 0);
  const totalKeamanan = lunasPeriode.reduce((s, t) => s + (Number(t.keamanan) || 0), 0);
  const totalSampah = lunasPeriode.reduce((s, t) => s + (Number(t.sampah) || 0), 0);
  const totalKasRt = lunasPeriode.reduce((s, t) => s + (Number(t.kasRt) || 0), 0);
  const totalRukem = lunasPeriode.reduce((s, t) => s + (Number(t.rukem) || 0), 0);
  const totalKasGangMasuk = tagihanList
    .filter((t) => t.status === 'Lunas')
    .reduce((s, t) => s + (Number(t.kasGang) || 0), 0);
  const totalPengeluaran = pengeluaranList.reduce((s, p) => s + (Number(p.nominal) || 0), 0);
  const saldoKasGang = saldoAwalKasGang + totalKasGangMasuk - totalPengeluaran;

  // Sorting Data Warga berdasarkan No. Rumah atau Nama
  const sortedWargaList = useMemo(() => {
    const extractFirstNum = (val = '') => {
      const m = String(val).match(/\d+/);
      return m ? parseInt(m[0], 10) : 999999;
    };
    const copy = [...wargaList];
    copy.sort((a, b) => {
      let cmp = 0;
      if (wargaSortBy === 'nama') {
        cmp = String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { sensitivity: 'base' });
      } else {
        const gangCmp = String(a.gang || '').localeCompare(String(b.gang || ''), 'id');
        if (gangCmp !== 0) {
          cmp = gangCmp;
        } else {
          const numDiff = extractFirstNum(a.noRumah) - extractFirstNum(b.noRumah);
          cmp = numDiff !== 0
            ? numDiff
            : String(a.noRumah || '').localeCompare(String(b.noRumah || ''), 'id');
        }
      }
      return wargaSortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [wargaList, wargaSortBy, wargaSortDir]);

  const wargaSaatIni = useMemo(() => {
    if (!user || isAdmin) return null;
    return wargaList.find((w) => w.id === user.id) || user;
  }, [user, isAdmin, wargaList]);

  const tagihanWargaSaatIni = useMemo(() => {
    if (!wargaSaatIni || isPengurusGratis(wargaSaatIni.jabatan)) return [];
    const houseKey = `${wargaSaatIni.gang}-${String(wargaSaatIni.noRumah || '').trim().toUpperCase()}`;
    return tagihanList.filter(
      (t) => t.wargaId === wargaSaatIni.id || t.houseKey === houseKey
    );
  }, [tagihanList, wargaSaatIni]);

  // Halaman Login
  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-100 p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-200">
              <Home className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800">Iuran Warga GCC 2 Blok C</h1>
            <p className="text-sm text-slate-500">Gang C10 &amp; C11 — Portal Transparansi</p>
          </div>

          {loginError && (
            <div className="bg-red-50 text-red-600 text-xs px-3 py-2 rounded-xl border border-red-100">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Username</label>
              <input
                required
                type="text"
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                placeholder="Masukkan username warga"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
              <input
                required
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="Masukkan password"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-xl text-sm transition shadow-sm"
            >
              Masuk
            </button>
          </form>

          <div className="text-center pt-2 border-t border-slate-100 space-y-2">
            <div>
              <button
                type="button"
                onClick={() => {
                  setForgotStatus({ type: '', message: '' });
                  setForgotEmail('');
                  setShowForgotModal(true);
                }}
                className="text-xs font-medium text-slate-500 hover:text-emerald-700 hover:underline"
              >
                Lupa Password?
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoginError('');
                setRegisterError('');
                setShowRegisterModal(true);
              }}
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Daftar Akun Warga Baru
            </button>
          </div>
        </div>

        {/* Modal Lupa Password */}
        {showForgotModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white w-full max-w-sm rounded-2xl p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-lg text-slate-800">Lupa Password</h2>
                <button type="button" onClick={() => setShowForgotModal(false)}>
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Masukkan email yang Anda gunakan saat mendaftar. Sistem akan membuatkan password baru dan mengirimkannya ke email Anda.
              </p>
              {forgotStatus.message && (
                <div
                  className={`text-xs px-3 py-2 rounded-lg border ${
                    forgotStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-red-50 text-red-600 border-red-100'
                  }`}
                >
                  {forgotStatus.message}
                </div>
              )}
              <form onSubmit={handleForgotPassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Email Terdaftar <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="contoh@gmail.com"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="px-4 py-2 rounded-lg text-sm border border-slate-200"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="px-4 py-2 rounded-lg text-sm bg-emerald-600 text-white font-semibold disabled:opacity-60"
                  >
                    {forgotLoading ? 'Mengirim...' : 'Kirim Password Baru'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Daftar Warga Baru (dari Halaman Login) */}
        {showRegisterModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-lg text-slate-800">Daftar Akun Warga Baru</h2>
                <button onClick={() => setShowRegisterModal(false)}>
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
              {registerError && (
                <div className="bg-red-50 text-red-600 text-xs px-3 py-2 rounded-lg border border-red-100">
                  {registerError}
                </div>
              )}
              <form onSubmit={handleRegisterWarga} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nama Lengkap <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={registerForm.nama}
                    onChange={(e) => setRegisterForm({ ...registerForm, nama: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Username <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={registerForm.username}
                      onChange={(e) => setRegisterForm({ ...registerForm, username: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      type="password"
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="email"
                    value={registerForm.email}
                    onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                    placeholder="contoh@gmail.com (untuk info akun & lupa password)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Status Rumah</label>
                    <select
                      value={registerForm.statusRumah}
                      onChange={(e) => setRegisterForm({ ...registerForm, statusRumah: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    >
                      <option value="Pemilik">Pemilik</option>
                      <option value="Penyewa">Penyewa</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Kondisi Hunian</label>
                    <select
                      value={registerForm.hunian}
                      onChange={(e) => setRegisterForm({ ...registerForm, hunian: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    >
                      <option value="Diisi">Dihuni (Rp 80.000)</option>
                      <option value="Kosong">Kosong (Rp 45.000)</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowRegisterModal(false)}
                    className="px-4 py-2 rounded-lg text-sm border border-slate-200"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-sm bg-emerald-600 text-white font-semibold"
                  >
                    Daftar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-r border-slate-200 p-4 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <Home className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-slate-800 text-sm">GCC 2 Blok C</p>
              <p className="text-xs text-slate-500">{isAdmin ? 'Panel Pengurus' : 'Portal Warga'}</p>
            </div>
          </div>

          <nav className="space-y-1">
            <button
              onClick={() => setActiveMenu('dashboard')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${
                activeMenu === 'dashboard' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4" /> Dashboard
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={() => setActiveMenu('warga')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${
                    activeMenu === 'warga' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Users className="w-4 h-4" /> Data Warga
                </button>
                <button
                  onClick={() => setActiveMenu('iuran')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${
                    activeMenu === 'iuran' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Receipt className="w-4 h-4" /> Monitoring Iuran
                </button>
                <button
                  onClick={() => setActiveMenu('laporan')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${
                    activeMenu === 'laporan' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4" /> Laporan & Export Excel
                </button>
              </>
            )}
            <button
              onClick={() => setActiveMenu('kasgang')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${
                activeMenu === 'kasgang' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Wallet className="w-4 h-4" /> Kas Gang & Pengeluaran
            </button>
          </nav>
        </div>

        <button
          onClick={handleLogout}
          className="mt-6 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100"
        >
          <LogOut className="w-4 h-4" /> Keluar
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 space-y-6 overflow-x-hidden">
        {/* Dashboard Admin */}
        {isAdmin && activeMenu === 'dashboard' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold text-slate-800">Dashboard Pengurus</h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">Total Warga Terdaftar</p>
                <p className="text-3xl font-bold text-slate-800 mt-1">{wargaList.length}</p>
                <p className="text-xs text-emerald-600 mt-1">
                  Dihuni: {totalDihuni} • Kosong: {totalKosong}
                </p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">Total Pendapatan ({selectedPeriode})</p>
                <p className="text-3xl font-bold text-emerald-600 mt-1">{formatRp(totalPendapatan)}</p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">Saldo Kas Gang</p>
                <p className="text-3xl font-bold text-blue-600 mt-1">{formatRp(saldoKasGang)}</p>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h2 className="font-bold text-slate-800">Panel Reminder & Log WhatsApp</h2>
              {waLogs.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada riwayat reminder WhatsApp.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-slate-500 border-b">
                        <th className="py-2">Warga</th>
                        <th className="py-2">Periode</th>
                        <th className="py-2">Waktu</th>
                        <th className="py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {waLogs.map((log) => (
                        <tr key={log.id} className="border-b last:border-0">
                          <td className="py-2 font-medium">{log.namaWarga}</td>
                          <td className="py-2">{log.periode}</td>
                          <td className="py-2 text-slate-500">{log.waktu}</td>
                          <td className="py-2 text-right">
                            <button
                              onClick={() => handleDeleteWaLog(log.id)}
                              className="text-red-600 hover:underline text-xs font-semibold"
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Dashboard Warga */}
        {!isAdmin && activeMenu === 'dashboard' && wargaSaatIni && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-3xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full font-semibold">
                    {wargaSaatIni.jabatan || 'Warga'}
                  </span>
                  <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full">
                    {wargaSaatIni.hunian === 'Kosong' ? 'Rumah Kosong' : 'Dihuni'}
                  </span>
                </div>
                <h1 className="text-2xl font-bold">{wargaSaatIni.nama}</h1>
                <p className="text-sm text-emerald-50">
                  Gang {wargaSaatIni.gang} No. {wargaSaatIni.noRumah}
                  {isRumahGabungan(wargaSaatIni.noRumah) ? ' (2 Rumah Dijadikan 1)' : ''} • {wargaSaatIni.statusRumah}
                </p>
              </div>
              <div className="bg-white/15 backdrop-blur rounded-2xl p-4 min-w-[210px]">
                <p className="text-xs text-emerald-100">Rekening Bendahara ({REKENING_INFO.bank})</p>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className="font-mono font-bold text-lg">{REKENING_INFO.nomor}</span>
                  <button
                    onClick={handleCopyRekening}
                    className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30"
                  >
                    {copiedRek ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-emerald-100 mt-0.5">a.n. {REKENING_INFO.atasNama}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                <h2 className="font-bold text-slate-800">Rincian Tarif Iuran Anda</h2>
                {isPengurusGratis(wargaSaatIni.jabatan) ? (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-sm text-emerald-800">
                    <p className="font-bold">Bebas Iuran (Gratis RT)</p>
                    <p className="text-xs text-emerald-700 mt-1">
                      Akun Anda terdaftar sebagai <b>{wargaSaatIni.jabatan}</b>, sehingga dibebaskan dari iuran bulanan.
                    </p>
                  </div>
                ) : (
                  (() => {
                    const t = getTarifByHunian(wargaSaatIni.hunian);
                    return (
                      <div className="space-y-1.5 text-sm">
                        <div className="flex justify-between"><span>Keamanan</span><span>{formatRp(t.keamanan)}</span></div>
                        <div className="flex justify-between"><span>Sampah</span><span>{formatRp(t.sampah)}</span></div>
                        <div className="flex justify-between"><span>Kas RT</span><span>{formatRp(t.kasRt)}</span></div>
                        <div className="flex justify-between"><span>Kas Gang</span><span>{formatRp(t.kasGang)}</span></div>
                        <div className="flex justify-between"><span>Rukem</span><span>{formatRp(t.rukem)}</span></div>
                        <div className="flex justify-between font-bold text-emerald-700 pt-2 border-t">
                          <span>Total / Bulan</span><span>{formatRp(t.total)}</span>
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                <h2 className="font-bold text-slate-800">Dokumen KK & KTP</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className={`border rounded-xl p-3 space-y-2 text-center ${wargaSaatIni.fotoKk ? 'border-emerald-200 bg-emerald-50/50' : ''}`}>
                    <p className="text-xs font-semibold text-slate-600">Kartu Keluarga (KK)</p>
                    {wargaSaatIni.fotoKk ? (
                      <>
                        <div className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full text-xs font-semibold">
                          <Check className="w-3.5 h-3.5" /> Sudah Diunggah
                        </div>
                        <div>
                          <button
                            onClick={() => setPreviewImage(wargaSaatIni.fotoKk)}
                            className="text-xs text-emerald-700 font-semibold underline hover:text-emerald-800"
                          >
                            Lihat KK
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-slate-400">Belum diunggah</p>
                        <label className="block cursor-pointer bg-slate-100 hover:bg-slate-200 text-xs py-1.5 rounded-lg font-medium">
                          Upload KK
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleUploadDokumenWarga('fotoKk', e.target.files?.[0])}
                          />
                        </label>
                      </>
                    )}
                  </div>
                  <div className={`border rounded-xl p-3 space-y-2 text-center ${wargaSaatIni.fotoKtp ? 'border-emerald-200 bg-emerald-50/50' : ''}`}>
                    <p className="text-xs font-semibold text-slate-600">KTP</p>
                    {wargaSaatIni.fotoKtp ? (
                      <>
                        <div className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full text-xs font-semibold">
                          <Check className="w-3.5 h-3.5" /> Sudah Diunggah
                        </div>
                        <div>
                          <button
                            onClick={() => setPreviewImage(wargaSaatIni.fotoKtp)}
                            className="text-xs text-emerald-700 font-semibold underline hover:text-emerald-800"
                          >
                            Lihat KTP
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-slate-400">Belum diunggah</p>
                        <label className="block cursor-pointer bg-slate-100 hover:bg-slate-200 text-xs py-1.5 rounded-lg font-medium">
                          Upload KTP
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleUploadDokumenWarga('fotoKtp', e.target.files?.[0])}
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-800">Riwayat & Tagihan Iuran Saya</h2>
                <span className="text-xs text-slate-500">{tagihanWargaSaatIni.length} tagihan</span>
              </div>
              {tagihanWargaSaatIni.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Belum ada data tagihan untuk akun Anda saat ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-slate-500 border-b">
                        <th className="py-2.5 px-2">Periode</th>
                        <th className="py-2.5 px-2">Total</th>
                        <th className="py-2.5 px-2">Status</th>
                        <th className="py-2.5 px-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tagihanWargaSaatIni.map((t) => (
                        <tr key={t.id} className="border-b last:border-0 hover:bg-slate-50/70">
                          <td className="py-3 px-2 font-medium text-slate-800">{t.periode}</td>
                          <td className="py-3 px-2 font-semibold text-slate-700">{formatRp(t.total)}</td>
                          <td className="py-3 px-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                t.status === 'Lunas'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : t.status === 'Menunggu Verifikasi'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-right space-x-2 whitespace-nowrap">
                            {t.buktiTransfer && (
                              <button
                                onClick={() => setPreviewImage(t.buktiTransfer)}
                                className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 text-xs font-semibold underline"
                              >
                                Lihat Bukti
                              </button>
                            )}
                            {t.status === 'Belum Lunas' && (
                              <button
                                onClick={() => {
                                  setBuktiBayar('');
                                  setBayarTagihan(t);
                                }}
                                className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition"
                              >
                                <Upload className="w-3.5 h-3.5" /> Upload Bukti
                              </button>
                            )}
                            {t.status === 'Menunggu Verifikasi' && (
                              <button
                                onClick={() => {
                                  setBuktiBayar('');
                                  setBayarTagihan(t);
                                }}
                                className="inline-flex items-center gap-1 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-lg text-xs font-semibold transition"
                              >
                                Ganti Bukti
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Data Warga (Admin CRUD) */}
        {isAdmin && activeMenu === 'warga' && (
          <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-800">Data Warga</h1>
                <p className="text-xs text-slate-500">
                  Total: {wargaList.length} warga ({totalDihuni} Dihuni • {totalKosong} Kosong)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={`${wargaSortBy}-${wargaSortDir}`}
                  onChange={(e) => {
                    const [by, dir] = e.target.value.split('-');
                    setWargaSortBy(by);
                    setWargaSortDir(dir);
                  }}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white text-slate-700"
                >
                  <option value="rumah-asc">Urut: No. Rumah (Terkecil)</option>
                  <option value="rumah-desc">Urut: No. Rumah (Terbesar)</option>
                  <option value="nama-asc">Urut: Nama (A - Z)</option>
                  <option value="nama-desc">Urut: Nama (Z - A)</option>
                </select>
                <button
                  onClick={handleExportWargaExcel}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Export Excel
                </button>
                <button
                  onClick={() => {
                    setRegisterError('');
                    setShowRegisterModal(true);
                  }}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" /> Tambah Warga
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b bg-slate-50">
                    <th
                      onClick={() => handleToggleWargaSort('nama')}
                      className="p-3 cursor-pointer select-none hover:text-emerald-700"
                    >
                      Nama {wargaSortBy === 'nama' ? (wargaSortDir === 'asc' ? '▲' : '▼') : '↕'}
                    </th>
                    <th
                      onClick={() => handleToggleWargaSort('rumah')}
                      className="p-3 cursor-pointer select-none hover:text-emerald-700"
                    >
                      Rumah {wargaSortBy === 'rumah' ? (wargaSortDir === 'asc' ? '▲' : '▼') : '↕'}
                    </th>
                    <th className="p-3">Hunian</th>
                    <th className="p-3">Jabatan</th>
                    <th className="p-3">No. WA</th>
                    <th className="p-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedWargaList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-500">
                        Belum ada data warga terdaftar.
                      </td>
                    </tr>
                  ) : (
                    sortedWargaList.map((w) => (
                      <tr key={w.id} className="border-b last:border-0 hover:bg-slate-50/70">
                        <td className="p-3 font-medium text-slate-800">{w.nama}</td>
                        <td className="p-3">
                          {w.gang} No.{w.noRumah} ({w.statusRumah})
                          {isRumahGabungan(w.noRumah) && (
                            <span className="ml-1.5 inline-block bg-indigo-100 text-indigo-700 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                              2 Rumah → 1
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              w.hunian === 'Kosong'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {w.hunian === 'Kosong' ? 'Kosong (45rb)' : 'Dihuni (80rb)'}
                          </span>
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getJabatanBadgeClass(
                              w.jabatan
                            )}`}
                          >
                            {w.jabatan || 'Warga'}
                          </span>
                        </td>
                        <td className="p-3">{w.noWa}</td>
                        <td className="p-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => setDetailWarga(w)}
                            className="text-blue-600 hover:text-blue-700"
                            title="Lihat Detail & KK/KTP"
                          >
                            <Eye className="w-4 h-4 inline" />
                          </button>
                          <button
                            onClick={() => setEditWargaForm({ ...w })}
                            className="text-amber-600 hover:text-amber-700"
                            title="Edit Warga"
                          >
                            <Edit3 className="w-4 h-4 inline" />
                          </button>
                          <button
                            onClick={() => handleDeleteWarga(w)}
                            className="text-red-600 hover:text-red-700"
                            title="Hapus Warga"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Monitoring Iuran (Admin CRUD) */}
        {isAdmin && activeMenu === 'iuran' && (
          <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">Monitoring Iuran</h1>
              <div className="flex items-center gap-2">
                <select
                  value={selectedPeriode}
                  onChange={(e) => setSelectedPeriode(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                >
                  <option value="Desember 2026">Desember 2026</option>
                  <option value="Januari 2027">Januari 2027</option>
                  <option value="Februari 2027">Februari 2027</option>
                </select>
                <button
                  onClick={() => {
                    setTagihanForm({ wargaId: '', periode: selectedPeriode, status: 'Belum Lunas' });
                    setShowTagihanModal(true);
                  }}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" /> Buat Tagihan
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b bg-slate-50">
                    <th className="p-3">Warga</th>
                    <th className="p-3">Rumah</th>
                    <th className="p-3">Total</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Bukti</th>
                    <th className="p-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {tagihanPeriode.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-500">
                        Belum ada tagihan untuk periode {selectedPeriode}.
                      </td>
                    </tr>
                  ) : (
                    tagihanPeriode.map((t) => (
                      <tr key={t.id} className="border-b last:border-0 hover:bg-slate-50/70">
                        <td className="p-3 font-medium text-slate-800">{t.namaWarga}</td>
                        <td className="p-3">
                          {t.gang} No.{t.noRumah}
                          {isRumahGabungan(t.noRumah) && (
                            <span className="ml-1.5 inline-block bg-indigo-100 text-indigo-700 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                              2→1
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-semibold">{formatRp(t.total)}</td>
                        <td className="p-3">
                          <div className="inline-flex items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                t.status === 'Lunas'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : t.status === 'Menunggu Verifikasi'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {t.status}
                            </span>
                            {t.status === 'Belum Lunas' && (
                              <button
                                onClick={() => handleSendReminderWa(t)}
                                className="inline-flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white px-2 py-0.5 rounded-full text-xs font-semibold"
                                title="Kirim Reminder WhatsApp"
                              >
                                <MessageCircle className="w-3 h-3" /> WA
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          {t.buktiTransfer ? (
                            <button
                              onClick={() => setPreviewImage(t.buktiTransfer)}
                              className="text-blue-600 text-xs font-semibold underline"
                            >
                              Lihat Bukti
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                        <td className="p-3 text-right space-x-2 whitespace-nowrap">
                          {t.status !== 'Lunas' && (
                            <button
                              onClick={() => handleUpdateStatusTagihan(t, 'Lunas')}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg text-xs font-semibold"
                            >
                              Lunas
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteTagihan(t.id)}
                            className="text-red-600 hover:text-red-700"
                            title="Hapus Tagihan"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Laporan & Export Excel (Admin) */}
        {isAdmin && activeMenu === 'laporan' && (
          <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">Laporan & Export Excel</h1>
              <div className="flex items-center gap-2">
                <select
                  value={selectedPeriode}
                  onChange={(e) => setSelectedPeriode(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                >
                  <option value="Desember 2026">Desember 2026</option>
                  <option value="Januari 2027">Januari 2027</option>
                  <option value="Februari 2027">Februari 2027</option>
                </select>
                <button
                  onClick={handleExportExcel}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Export Excel (.xlsx)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">Total Pendapatan Lunas ({selectedPeriode})</p>
                <p className="text-3xl font-bold text-emerald-600 mt-1">{formatRp(totalPendapatan)}</p>
                <p className="text-xs text-slate-500 mt-2">
                  Dari {lunasPeriode.length} rumah yang sudah lunas.
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                <h2 className="font-bold text-slate-800">Rincian Transfer ke Bendahara RT</h2>
                <div className="text-sm space-y-1">
                  <div className="flex justify-between"><span>Keamanan</span><span className="font-semibold">{formatRp(totalKeamanan)}</span></div>
                  <div className="flex justify-between"><span>Sampah</span><span className="font-semibold">{formatRp(totalSampah)}</span></div>
                  <div className="flex justify-between"><span>Kas RT</span><span className="font-semibold">{formatRp(totalKasRt)}</span></div>
                  <div className="flex justify-between"><span>Rukem</span><span className="font-semibold">{formatRp(totalRukem)}</span></div>
                  <div className="flex justify-between pt-2 border-t font-bold text-emerald-700">
                    <span>Total Setor RT</span>
                    <span>{formatRp(totalKeamanan + totalSampah + totalKasRt + totalRukem)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Kas Gang & Pengeluaran (Admin & Warga) */}
        {activeMenu === 'kasgang' && (
          <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-800">Kas Gang & Pengeluaran</h1>
                <p className="text-xs text-slate-500">Transparansi pemasukan dan pengeluaran kas gang.</p>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setSaldoAwalInput(String(saldoAwalKasGang || 0));
                      setShowSaldoAwalModal(true);
                    }}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
                  >
                    <Edit3 className="w-4 h-4" /> Atur Saldo Awal
                  </button>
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
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
                  >
                    <Plus className="w-4 h-4" /> Catat Pengeluaran
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">Saldo Awal (Sebelumnya)</p>
                <p className="text-xl font-bold text-slate-800">{formatRp(saldoAwalKasGang)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">Total Kas Gang Masuk</p>
                <p className="text-xl font-bold text-emerald-600">{formatRp(totalKasGangMasuk)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">Total Pengeluaran</p>
                <p className="text-xl font-bold text-red-600">{formatRp(totalPengeluaran)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-xs text-slate-500">Saldo Kas Gang</p>
                <p className="text-xl font-bold text-blue-600">{formatRp(saldoKasGang)}</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b bg-slate-50">
                    <th className="p-3">Tanggal</th>
                    <th className="p-3">Keterangan</th>
                    <th className="p-3">Nominal</th>
                    <th className="p-3">Bukti</th>
                    {isAdmin && <th className="p-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {pengeluaranList.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 5 : 4} className="p-6 text-center text-slate-500">
                        Belum ada catatan pengeluaran kas gang.
                      </td>
                    </tr>
                  ) : (
                    pengeluaranList.map((p) => (
                      <tr key={p.id} className="border-b last:border-0 hover:bg-slate-50/70">
                        <td className="p-3 whitespace-nowrap">{p.tanggal}</td>
                        <td className="p-3 font-medium text-slate-800">{p.keterangan}</td>
                        <td className="p-3 font-semibold text-red-600">{formatRp(p.nominal)}</td>
                        <td className="p-3">
                          {p.bukti ? (
                            <button
                              onClick={() => setPreviewImage(p.bukti)}
                              className="text-blue-600 text-xs font-semibold underline"
                            >
                              Lihat Bukti
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="p-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              onClick={() => {
                                setEditPengeluaranId(p.id);
                                setPengeluaranForm({
                                  tanggal: p.tanggal || '',
                                  keterangan: p.keterangan || '',
                                  nominal: p.nominal || '',
                                  bukti: p.bukti || ''
                                });
                                setShowPengeluaranModal(true);
                              }}
                              className="text-amber-600 hover:text-amber-700"
                              title="Edit Pengeluaran"
                            >
                              <Edit3 className="w-4 h-4 inline" />
                            </button>
                            <button
                              onClick={() => handleDeletePengeluaran(p.id)}
                              className="text-red-600 hover:text-red-700"
                              title="Hapus Pengeluaran"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Modal Tambah Warga (Panel Admin) */}
      {showRegisterModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg text-slate-800">Tambah Warga Baru</h2>
              <button onClick={() => setShowRegisterModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            {registerError && (
              <div className="bg-red-50 text-red-600 text-xs px-3 py-2 rounded-lg border border-red-100">
                {registerError}
              </div>
            )}
            <form onSubmit={handleRegisterWarga} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={registerForm.nama}
                  onChange={(e) => setRegisterForm({ ...registerForm, nama: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={registerForm.username}
                    onChange={(e) => setRegisterForm({ ...registerForm, username: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="password"
                    value={registerForm.password}
                    onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  type="email"
                  value={registerForm.email}
                  onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                  placeholder="contoh@gmail.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Status Rumah</label>
                  <select
                    value={registerForm.statusRumah}
                    onChange={(e) => setRegisterForm({ ...registerForm, statusRumah: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="Pemilik">Pemilik</option>
                    <option value="Penyewa">Penyewa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Kondisi Hunian</label>
                  <select
                    value={registerForm.hunian}
                    onChange={(e) => setRegisterForm({ ...registerForm, hunian: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="Diisi">Dihuni (Rp 80.000)</option>
                    <option value="Kosong">Kosong (Rp 45.000)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Jabatan</label>
                <select
                  value={registerForm.jabatan}
                  onChange={(e) => setRegisterForm({ ...registerForm, jabatan: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="Warga">Warga</option>
                  <option value="Ketua Gang">Ketua Gang</option>
                  <option value="Bendahara Gang">Bendahara Gang</option>
                  <option value="Pengurus RT">Pengurus RT</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="px-4 py-2 rounded-lg text-sm border border-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-sm bg-emerald-600 text-white font-semibold"
                >
                  Simpan Warga
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Warga */}
      {detailWarga && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">Detail Data Warga</h2>
              <button onClick={() => setDetailWarga(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="text-sm space-y-1.5">
              <p><b>Nama:</b> {detailWarga.nama}</p>
              <p><b>Username:</b> {detailWarga.username || '-'}</p>
              <p><b>Password:</b> <span className="font-mono bg-slate-100 px-2 py-0.5 rounded">{detailWarga.password || '-'}</span></p>
              <p><b>Email:</b> {detailWarga.email || '-'}</p>
              <p><b>Rumah:</b> {detailWarga.gang} No.{detailWarga.noRumah} ({detailWarga.statusRumah})</p>
              <p><b>No. WA:</b> {detailWarga.noWa}</p>
              <p><b>Alamat KTP:</b> {detailWarga.alamatKtp || '-'}</p>
              <p><b>Alamat Domisili:</b> {detailWarga.alamatDomisili || '-'}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              {detailWarga.fotoKk && (
                <button onClick={() => setPreviewImage(detailWarga.fotoKk)} className="bg-slate-100 py-2 rounded-lg text-xs font-semibold">
                  Lihat Foto KK
                </button>
              )}
              {detailWarga.fotoKtp && (
                <button onClick={() => setPreviewImage(detailWarga.fotoKtp)} className="bg-slate-100 py-2 rounded-lg text-xs font-semibold">
                  Lihat Foto KTP
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Warga */}
      {editWargaForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">Edit Data Warga</h2>
              <button type="button" onClick={() => setEditWargaForm(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleUpdateWarga} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Lengkap
                </label>
                <input
                  required
                  value={editWargaForm.nama || ''}
                  onChange={(e) => setEditWargaForm({ ...editWargaForm, nama: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  placeholder="Nama"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Username
                  </label>
                  <input
                    required
                    type="text"
                    value={editWargaForm.username || ''}
                    onChange={(e) => setEditWargaForm({ ...editWargaForm, username: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    placeholder="Username"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Password Warga
                  </label>
                  <input
                    required
                    type="text"
                    value={editWargaForm.password || ''}
                    onChange={(e) => setEditWargaForm({ ...editWargaForm, password: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                    placeholder="Password baru warga"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Gang
                  </label>
                  <select
                    value={editWargaForm.gang || 'C10'}
                    onChange={(e) => setEditWargaForm({ ...editWargaForm, gang: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="C10">C10</option>
                    <option value="C11">C11</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    No. Rumah
                  </label>
                  <input
                    required
                    type="text"
                    value={editWargaForm.noRumah || ''}
                    onChange={(e) => setEditWargaForm({ ...editWargaForm, noRumah: e.target.value })}
                    placeholder="Contoh: 5 atau 5 & 6"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  No. WhatsApp
                </label>
                <input
                  required
                  type="text"
                  value={editWargaForm.noWa || ''}
                  onChange={(e) => setEditWargaForm({ ...editWargaForm, noWa: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editWargaForm.email || ''}
                  onChange={(e) => setEditWargaForm({ ...editWargaForm, email: e.target.value })}
                  placeholder="contoh@gmail.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Alamat Domisili Sekarang
                </label>
                <textarea
                  required
                  rows={2}
                  value={editWargaForm.alamatDomisili || ''}
                  onChange={(e) => setEditWargaForm({ ...editWargaForm, alamatDomisili: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Status Rumah
                  </label>
                  <select
                    value={editWargaForm.statusRumah || 'Pemilik'}
                    onChange={(e) => setEditWargaForm({ ...editWargaForm, statusRumah: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="Pemilik">Pemilik</option>
                    <option value="Penyewa">Penyewa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kondisi Hunian
                  </label>
                  <select
                    value={editWargaForm.hunian || 'Diisi'}
                    onChange={(e) => setEditWargaForm({ ...editWargaForm, hunian: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="Diisi">Dihuni (Rp 80.000)</option>
                    <option value="Kosong">Kosong (Rp 45.000)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Keterangan / Jabatan
                </label>
                <select
                  value={editWargaForm.jabatan || 'Warga'}
                  onChange={(e) => setEditWargaForm({ ...editWargaForm, jabatan: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="Warga">Warga</option>
                  <option value="Ketua Gang">Ketua Gang</option>
                  <option value="Bendahara Gang">Bendahara Gang</option>
                  <option value="Pengurus RT">Pengurus RT</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditWargaForm(null)}
                  className="px-4 py-2 rounded-lg text-sm border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-sm bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Buat Tagihan */}
      {showTagihanModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Buat Tagihan Baru</h2>
            <form onSubmit={handleCreateTagihan} className="space-y-3">
              <select
                required
                value={tagihanForm.wargaId}
                onChange={(e) => setTagihanForm({ ...tagihanForm, wargaId: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              >
                <option value="">Pilih Warga</option>
                {wargaList
                  .filter((w) => !isPengurusGratis(w.jabatan))
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nama} ({w.gang} No.{w.noRumah})
                    </option>
                  ))}
              </select>
              <select
                value={tagihanForm.periode}
                onChange={(e) => setTagihanForm({ ...tagihanForm, periode: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              >
                <option value="Desember 2026">Desember 2026</option>
                <option value="Januari 2027">Januari 2027</option>
                <option value="Februari 2027">Februari 2027</option>
              </select>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowTagihanModal(false)} className="px-4 py-2 border rounded-lg text-sm">
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold">
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Upload Bukti Bayar (Warga) */}
      {bayarTagihan && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Upload Bukti Transfer</h2>
            <p className="text-sm text-slate-600">
              Periode {bayarTagihan.periode} — <b>{formatRp(bayarTagihan.total)}</b>
            </p>
            <form onSubmit={handleSubmitBayar} className="space-y-3">
              <input
                required
                type="file"
                accept="image/*"
                onChange={(e) => readFileAsDataUrl(e.target.files?.[0], setBuktiBayar)}
                className="w-full text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setBayarTagihan(null)} className="px-4 py-2 border rounded-lg text-sm">
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold">
                  Kirim Bukti
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pengeluaran Kas Gang */}
      {showPengeluaranModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">{editPengeluaranId ? 'Edit Pengeluaran' : 'Catat Pengeluaran'}</h2>
            <form onSubmit={handleSavePengeluaran} className="space-y-3">
              <input
                required
                type="date"
                value={pengeluaranForm.tanggal}
                onChange={(e) => setPengeluaranForm({ ...pengeluaranForm, tanggal: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
              <input
                required
                type="text"
                placeholder="Keterangan pengeluaran"
                value={pengeluaranForm.keterangan}
                onChange={(e) => setPengeluaranForm({ ...pengeluaranForm, keterangan: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
              <input
                required
                type="number"
                min="0"
                placeholder="Nominal (Rp)"
                value={pengeluaranForm.nominal}
                onChange={(e) => setPengeluaranForm({ ...pengeluaranForm, nominal: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Upload Bukti Dokumen {!editPengeluaranId && <span className="text-red-500">*</span>}
                </label>
                <input
                  required={!editPengeluaranId}
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    readFileAsDataUrl(e.target.files?.[0], (dataUrl) =>
                      setPengeluaranForm((prev) => ({ ...prev, bukti: dataUrl }))
                    )
                  }
                  className="w-full text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPengeluaranModal(false);
                    setEditPengeluaranId(null);
                  }}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Saldo Awal Kas Gang (Admin) */}
      {showSaldoAwalModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg text-slate-800">Atur Saldo Awal Kas Gang</h2>
            <p className="text-xs text-slate-500">
              Masukkan saldo kas gang yang sudah ada sebelumnya. Saldo akan otomatis bertambah setiap ada iuran kas gang yang lunas.
            </p>
            <form onSubmit={handleSaveSaldoAwal} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nominal Saldo Awal (Rp)
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  value={saldoAwalInput}
                  onChange={(e) => setSaldoAwalInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSaldoAwalModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Preview Gambar */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50"
          onClick={() => setPreviewImage('')}
        >
          <img src={previewImage} alt="Preview" className="max-h-[85vh] rounded-xl shadow-2xl" />
        </div>
      )}
    </div>
  );
}