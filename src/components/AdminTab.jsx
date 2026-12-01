import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@supabase/supabase-js";
import { supabase, nikToEmail } from "../lib/supabase";
import {
  formatRp,
  formatPeriodLabel,
  getCurrentPeriod,
  getPreviousPeriods,
  getFeeConfig,
  getMemberFeeConfig,
  getMemberArrears,
  uploadBukti,
} from "../lib/helpers";
import {
  downloadImportTemplate,
  parseImportExcel,
  exportAdminReport,
} from "../lib/excel";
import {
  Check,
  X,
  Upload,
  Download,
  FileSpreadsheet,
  Trash2,
  UserPlus,
  Image as ImageIcon,
  Loader2,
  ClipboardCheck,
  Receipt,
  Users,
  Settings,
  Landmark,
  QrCode,
  Building2,
  CheckCircle2,
  AlertCircle,
  Pencil,
  KeyRound,
  Eye,
  EyeOff,
  Share2,
  BellRing,
  Send,
  Wallet,
  ArrowDownLeft,
  Banknote,
  Coins,
  Calendar,
  FileWarning,
  Plus,
} from "lucide-react";

const parseCustomFees = (kasStr, happyStr) => {
  const kTrim = String(kasStr ?? "").trim();
  const hTrim = String(happyStr ?? "").trim();
  if (kTrim === "" && hTrim === "") {
    return { custom_kas_fee: null, custom_happy_fee: null };
  }
  return {
    custom_kas_fee: Number(kTrim || 0),
    custom_happy_fee: Number(hTrim || 0),
  };
};

export default function AdminTab({
  profile,
  settings,
  members,
  payments,
  expenses,
  otherIncomes = [],
  manualArrears = [],
  onRefresh,
}) {
  const [subTab, setSubTab] = useState("verify"); // verify | income | expense | members | settings
  const [incomeMode, setIncomeMode] = useState("cash"); // cash | other
  const [memberMode, setMemberMode] = useState("list"); // list | arrears
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [previewImg, setPreviewImg] = useState(null);
  const importInputRef = useRef(null);

  // Form Iuran Tunai (Input Admin atas nama Karyawan)
  const [cashUserId, setCashUserId] = useState("");
  const [cashPeriods, setCashPeriods] = useState([getCurrentPeriod()]);
  const [cashCustomMonth, setCashCustomMonth] = useState(getCurrentPeriod());
  const [cashKas, setCashKas] = useState("");
  const [cashHappy, setCashHappy] = useState("");
  const [cashNote, setCashNote] = useState("Tunai • Input Admin");

  // Form Tunggakan Manual Pra-Cut-off (Per Karyawan)
  const cutoffPeriod = settings?.start_period || getCurrentPeriod();
  const preCutoffSuggestions = getPreviousPeriods(cutoffPeriod, 5);
  const [arrearUserId, setArrearUserId] = useState("");
  const [arrearPeriods, setArrearPeriods] = useState([]);
  const [arrearCustomMonth, setArrearCustomMonth] = useState(
    preCutoffSuggestions[preCutoffSuggestions.length - 1] || cutoffPeriod,
  );
  const [arrearKas, setArrearKas] = useState("");
  const [arrearHappy, setArrearHappy] = useState("");
  const [arrearNote, setArrearNote] = useState("");
  const [arrearListFilter, setArrearListFilter] = useState("unpaid"); // unpaid | all

  // Form Pemasukan Tambahan (Sisa Iuran, dll)
  const [otherTitle, setOtherTitle] = useState("");
  const [otherFundType, setOtherFundType] = useState("kas"); // kas | happy
  const [otherAmount, setOtherAmount] = useState("");
  const [otherDate, setOtherDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [otherNote, setOtherNote] = useState("");
  const [otherFile, setOtherFile] = useState(null);

  // Form Pengeluaran
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState("Galon");
  const [expFundType, setExpFundType] = useState("kas"); // kas | happy
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expFile, setExpFile] = useState(null);
  const [expFilterMonth, setExpFilterMonth] = useState("");

  // Form Tambah Anggota
  const [newNik, setNewNik] = useState("");
  const [newName, setNewName] = useState("");
  const [newSection, setNewSection] = useState("");
  const [newPass, setNewPass] = useState("123456");
  const [newRole, setNewRole] = useState("member");
  const [newJoinPeriod, setNewJoinPeriod] = useState("");
  const [newCustomKas, setNewCustomKas] = useState("");
  const [newCustomHappy, setNewCustomHappy] = useState("");

  // State Modal Edit Anggota
  const [editMember, setEditMember] = useState(null);
  const [editNik, setEditNik] = useState("");
  const [editName, setEditName] = useState("");
  const [editSection, setEditSection] = useState("");
  const [editRole, setEditRole] = useState("member");
  const [editJoinPeriod, setEditJoinPeriod] = useState("");
  const [editCustomKas, setEditCustomKas] = useState("");
  const [editCustomHappy, setEditCustomHappy] = useState("");
  const [editPass, setEditPass] = useState("");
  const [showEditPass, setShowEditPass] = useState(false);

  // Form Pengaturan, Pembagian Kas/Happy, Saldo Awal, Bank & QRIS
  const [deptName, setDeptName] = useState(
    settings?.dept_name || "Kas Departemen",
  );
  const [kasFee, setKasFee] = useState(settings?.kas_fee ?? 20000);
  const [happyFee, setHappyFee] = useState(settings?.happy_fee ?? 15000);
  const [startPeriod, setStartPeriod] = useState(
    settings?.start_period || getCurrentPeriod(),
  );
  const [openingKas, setOpeningKas] = useState(settings?.opening_kas ?? 0);
  const [openingHappy, setOpeningHappy] = useState(
    settings?.opening_happy ?? 0,
  );
  const [dueDay, setDueDay] = useState(settings?.due_day || 5);
  const [bankName, setBankName] = useState(
    settings?.bank_name || "Bank Mandiri",
  );
  const [bankAccount, setBankAccount] = useState(settings?.bank_account || "");
  const [bankHolder, setBankHolder] = useState(
    settings?.bank_holder || "Bendahara",
  );
  const [qrisFile, setQrisFile] = useState(null);
  const [qrisPreview, setQrisPreview] = useState("");

  useEffect(() => {
    if (!settings) return;
    setDeptName(settings.dept_name || "Kas Departemen");
    setKasFee(settings.kas_fee ?? 20000);
    setHappyFee(settings.happy_fee ?? 15000);
    setStartPeriod(settings.start_period || getCurrentPeriod());
    setOpeningKas(settings.opening_kas ?? 0);
    setOpeningHappy(settings.opening_happy ?? 0);
    setBankName(settings.bank_name || "Bank Mandiri");
    setBankAccount(settings.bank_account || "");
    setBankHolder(settings.bank_holder || settings.bank_info || "Bendahara");
    setDueDay(settings.due_day || 5);
  }, [settings]);

  const activeMembers = members.filter((m) => m.is_active !== false);
  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]));
  const pendingPayments = payments.filter((p) => p.status === "pending");
  const filteredAdminExpenses = expFilterMonth
    ? expenses.filter(
        (e) =>
          String(e.expense_date || e.created_at || "").slice(0, 7) ===
          expFilterMonth,
      )
    : expenses;

  const filteredAdminExpenseTotal = filteredAdminExpenses.reduce(
    (sum, e) => sum + Number(e.amount || 0),
    0,
  );
  const defaultFee = getFeeConfig(settings);
  const computedTotalFee = Number(kasFee || 0) + Number(happyFee || 0);

  const selectedCashMember = cashUserId ? memberMap[cashUserId] : null;
  const selectedCashArrears = selectedCashMember
    ? getMemberArrears(
        selectedCashMember,
        payments,
        settings,
        getCurrentPeriod(),
        manualArrears,
      )
    : null;

  // Status Tunggakan Manual (cek apakah periodenya sudah dibayar di tabel payments)
  const approvedKeySet = new Set(
    payments
      .filter((p) => p.status === "approved")
      .map((p) => `${p.user_id}__${p.period}`),
  );
  const unpaidManualList = manualArrears.filter(
    (a) => !approvedKeySet.has(`${a.user_id}__${a.period}`),
  );
  const displayedManualArrears =
    arrearListFilter === "unpaid" ? unpaidManualList : manualArrears;

  // Periode yang sudah lunas / pending / sudah diinput manual untuk karyawan terpilih
  const arrearBlockedSet = new Set(
    arrearUserId
      ? [
          ...payments
            .filter((p) => p.user_id === arrearUserId && p.status !== "rejected")
            .map((p) => p.period),
          ...manualArrears
            .filter((a) => a.user_id === arrearUserId)
            .map((a) => a.period),
        ]
      : [],
  );

  const notify = (type, text) => {
    setMsg({ type, text });
    setTimeout(() => setMsg({ type: "", text: "" }), 4500);
  };

  // Pilih karyawan untuk input tunai -> isi tarif & bulan tunggakan otomatis
  const handleSelectCashMember = (uid) => {
    setCashUserId(uid);
    if (!uid) {
      setCashPeriods([getCurrentPeriod()]);
      setCashKas("");
      setCashHappy("");
      return;
    }
    const mem = memberMap[uid];
    const fee = getMemberFeeConfig(mem, settings);
    const arr = getMemberArrears(
      mem,
      payments,
      settings,
      getCurrentPeriod(),
      manualArrears,
    );
    const firstItem = arr.unpaidDetails?.[0];
    setCashKas(String(firstItem ? firstItem.kasFee : fee.kasFee));
    setCashHappy(String(firstItem ? firstItem.happyFee : fee.happyFee));
    if (arr.unpaidPeriods.length > 0) {
      setCashPeriods([arr.unpaidPeriods[0]]);
    } else {
      setCashPeriods([getCurrentPeriod()]);
    }
  };

  const toggleCashPeriod = (per) => {
    setCashPeriods((prev) =>
      prev.includes(per)
        ? prev.filter((item) => item !== per)
        : [...prev, per].sort(),
    );
  };

  const addCustomCashPeriod = () => {
    if (!cashCustomMonth) return;
    setCashPeriods((prev) =>
      prev.includes(cashCustomMonth) ? prev : [...prev, cashCustomMonth].sort(),
    );
  };

  // Pilih karyawan untuk input Tunggakan Manual Pra-Cut-off
  const handleSelectArrearMember = (uid) => {
    setArrearUserId(uid);
    setArrearPeriods([]);
    if (!uid) {
      setArrearKas("");
      setArrearHappy("");
      return;
    }
    const mem = memberMap[uid];
    const fee = getMemberFeeConfig(mem, settings);
    setArrearKas(String(fee.kasFee));
    setArrearHappy(String(fee.happyFee));
  };

  const toggleArrearPeriod = (per) => {
    if (arrearBlockedSet.has(per)) return;
    setArrearPeriods((prev) =>
      prev.includes(per)
        ? prev.filter((item) => item !== per)
        : [...prev, per].sort(),
    );
  };

  const addCustomArrearPeriod = () => {
    if (!arrearCustomMonth) return;
    if (arrearBlockedSet.has(arrearCustomMonth)) {
      notify("error", `${formatPeriodLabel(arrearCustomMonth)} sudah tercatat/lunas`);
      return;
    }
    setArrearPeriods((prev) =>
      prev.includes(arrearCustomMonth)
        ? prev
        : [...prev, arrearCustomMonth].sort(),
    );
  };

  const handleAddManualArrears = async (e) => {
    e.preventDefault();
    if (!arrearUserId) {
      notify("error", "Pilih karyawan terlebih dahulu");
      return;
    }
    if (arrearPeriods.length === 0) {
      notify("error", "Pilih minimal 1 bulan tunggakan");
      return;
    }

    const kVal = Number(arrearKas || 0);
    const hVal = Number(arrearHappy || 0);
    if (kVal + hVal < 1000) {
      notify("error", "Nominal tunggakan minimal Rp 1.000");
      return;
    }

    const validPeriods = arrearPeriods.filter((per) => !arrearBlockedSet.has(per));
    if (validPeriods.length === 0) {
      notify("error", "Semua bulan yang dipilih sudah lunas atau tercatat");
      return;
    }

    setBusy(true);
    try {
      const rows = validPeriods.map((per) => ({
        user_id: arrearUserId,
        period: per,
        kas_amount: kVal,
        happy_amount: hVal,
        amount: kVal + hVal,
        note: arrearNote.trim() || `Tunggakan pra-cut-off ${formatPeriodLabel(cutoffPeriod)}`,
        created_by: profile.id,
      }));

      const { error } = await supabase.from("manual_arrears").insert(rows);
      if (error) throw error;

      const memName = memberMap[arrearUserId]?.full_name || "Karyawan";
      setArrearUserId("");
      setArrearPeriods([]);
      setArrearKas("");
      setArrearHappy("");
      setArrearNote("");
      notify(
        "success",
        `Tunggakan ${memName} (${validPeriods.length} bln) ditambahkan`,
      );
      await onRefresh();
    } catch (err) {
      notify("error", err.message || "Gagal menyimpan tunggakan manual");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteManualArrear = async (id) => {
    if (!confirm("Hapus catatan tunggakan manual ini?")) return;
    setBusy(true);
    const { error } = await supabase
      .from("manual_arrears")
      .delete()
      .eq("id", id);
    if (error) notify("error", error.message);
    else {
      notify("success", "Tunggakan manual dihapus");
      await onRefresh();
    }
    setBusy(false);
  };

  // 1. Verifikasi Pembayaran
  const handleVerify = async (paymentId, status) => {
    setBusy(true);
    const { error } = await supabase
      .from("payments")
      .update({
        status,
        verified_by: profile.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", paymentId);

    if (error) notify("error", error.message);
    else {
      notify(
        "success",
        status === "approved" ? "Pembayaran disetujui" : "Pembayaran ditolak",
      );
      await onRefresh();
    }
    setBusy(false);
  };

  // 2A. Input Iuran Tunai atas nama Karyawan
  const handleAddCashPayment = async (e) => {
    e.preventDefault();
    if (!cashUserId) {
      notify("error", "Pilih karyawan terlebih dahulu");
      return;
    }
    if (cashPeriods.length === 0) {
      notify("error", "Pilih minimal 1 bulan periode");
      return;
    }

    const kVal = Number(cashKas || 0);
    const hVal = Number(cashHappy || 0);
    if (kVal + hVal < 1000) {
      notify("error", "Nominal minimal Rp 1.000");
      return;
    }

    const existingSet = new Set(
      payments
        .filter((p) => p.user_id === cashUserId && p.status !== "rejected")
        .map((p) => p.period),
    );
    const validPeriods = cashPeriods.filter((per) => !existingSet.has(per));
    if (validPeriods.length === 0) {
      notify("error", "Semua periode yang dipilih sudah tercatat/lunas");
      return;
    }

    setBusy(true);
    try {
      const rows = validPeriods.map((per) => ({
        user_id: cashUserId,
        period: per,
        amount: kVal + hVal,
        kas_amount: kVal,
        happy_amount: hVal,
        status: "approved",
        note: cashNote.trim() || "Tunai • Input Admin",
        verified_by: profile.id,
      }));

      const { error } = await supabase.from("payments").insert(rows);
      if (error) throw error;

      const memName = memberMap[cashUserId]?.full_name || "Karyawan";
      setCashUserId("");
      setCashPeriods([getCurrentPeriod()]);
      setCashKas("");
      setCashHappy("");
      setCashNote("Tunai • Input Admin");
      notify(
        "success",
        `Tunai ${memName} (${validPeriods.length} bln) disimpan`,
      );
      await onRefresh();
    } catch (err) {
      notify("error", err.message || "Gagal mencatat pembayaran tunai");
    } finally {
      setBusy(false);
    }
  };

  // 2B. Input Pemasukan Tambahan (Sisa Iuran, dll)
  const handleAddOtherIncome = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      let receiptUrl = null;
      if (otherFile) receiptUrl = await uploadBukti(otherFile, "incomes");

      const { error } = await supabase.from("other_incomes").insert({
        title: otherTitle.trim(),
        fund_type: otherFundType,
        amount: Number(otherAmount),
        income_date: otherDate,
        note: otherNote.trim() || null,
        receipt_url: receiptUrl,
        created_by: profile.id,
      });
      if (error) throw error;

      setOtherTitle("");
      setOtherAmount("");
      setOtherNote("");
      setOtherFile(null);
      notify("success", "Pemasukan tambahan dicatat");
      await onRefresh();
    } catch (err) {
      notify("error", err.message || "Gagal mencatat pemasukan tambahan");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOtherIncome = async (id) => {
    if (!confirm("Hapus catatan pemasukan ini?")) return;
    setBusy(true);
    const { error } = await supabase
      .from("other_incomes")
      .delete()
      .eq("id", id);
    if (error) notify("error", error.message);
    else {
      notify("success", "Pemasukan dihapus");
      await onRefresh();
    }
    setBusy(false);
  };

  // 3. Input Pengeluaran
  const handleAddExpense = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      let receiptUrl = null;
      if (expFile) receiptUrl = await uploadBukti(expFile, "expenses");

      const { error } = await supabase.from("expenses").insert({
        title: expTitle.trim(),
        category: expCategory,
        fund_type: expFundType,
        amount: Number(expAmount),
        expense_date: expDate,
        receipt_url: receiptUrl,
        created_by: profile.id,
      });
      if (error) throw error;

      setExpTitle("");
      setExpAmount("");
      setExpFile(null);
      notify("success", "Pengeluaran dicatat");
      await onRefresh();
    } catch (err) {
      notify("error", err.message || "Gagal mencatat pengeluaran");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!confirm("Hapus catatan pengeluaran ini?")) return;
    setBusy(true);
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) notify("error", error.message);
    else {
      notify("success", "Pengeluaran dihapus");
      await onRefresh();
    }
    setBusy(false);
  };

  // 4. Tambah & Edit Anggota
  const handleAddMember = async (e) => {
    e.preventDefault();
    if (newPass.length < 6) {
      notify("error", "Password minimal 6 karakter");
      return;
    }
    setBusy(true);
    try {
      const tempSupabase = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY ||
          import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );

      const cleanNik = newNik.trim().toUpperCase();
      const { data: authData, error: authErr } = await tempSupabase.auth.signUp(
        {
          email: nikToEmail(cleanNik),
          password: newPass,
        },
      );

      if (authErr) throw authErr;
      if (!authData.user) throw new Error("Gagal membuat akun user");

      const customFees = parseCustomFees(newCustomKas, newCustomHappy);
      const { error: profErr } = await supabase.from("profiles").insert({
        id: authData.user.id,
        nik: cleanNik,
        full_name: newName.trim(),
        section: newSection.trim() || null,
        role: newRole,
        join_period: newJoinPeriod || null,
        ...customFees,
        is_active: true,
      });

      if (profErr) throw profErr;

      setNewNik("");
      setNewName("");
      setNewSection("");
      setNewPass("123456");
      setNewRole("member");
      setNewJoinPeriod("");
      setNewCustomKas("");
      setNewCustomHappy("");
      notify("success", `Anggota ${cleanNik} ditambahkan`);
      await onRefresh();
    } catch (err) {
      notify("error", err.message || "Gagal menambah anggota");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (member) => {
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ is_active: !member.is_active })
      .eq("id", member.id);
    if (error) notify("error", error.message);
    else await onRefresh();
    setBusy(false);
  };

  const openEditMember = (member) => {
    setEditMember(member);
    setEditNik(member.nik || "");
    setEditName(member.full_name || "");
    setEditSection(member.section || "");
    setEditRole(member.role || "member");
    setEditJoinPeriod(member.join_period || "");
    setEditCustomKas(
      member.custom_kas_fee !== null && member.custom_kas_fee !== undefined
        ? String(member.custom_kas_fee)
        : "",
    );
    setEditCustomHappy(
      member.custom_happy_fee !== null && member.custom_happy_fee !== undefined
        ? String(member.custom_happy_fee)
        : "",
    );
    setEditPass("");
    setShowEditPass(false);
  };

  const handleUpdateMember = async (e) => {
    e.preventDefault();
    if (editPass.trim() && editPass.trim().length < 6) {
      notify("error", "Password baru minimal 6 karakter");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.rpc("admin_update_member", {
        target_user_id: editMember.id,
        new_nik: editNik.trim().toUpperCase(),
        new_name: editName.trim(),
        new_role: editRole,
        new_password: editPass.trim() || null,
      });

      if (error) throw error;

      const customFees = parseCustomFees(editCustomKas, editCustomHappy);
      const { error: extraErr } = await supabase
        .from("profiles")
        .update({
          section: editSection.trim() || null,
          join_period: editJoinPeriod || null,
          ...customFees,
        })
        .eq("id", editMember.id);

      if (extraErr) throw extraErr;

      setEditMember(null);
      notify("success", `Data ${editNik.trim().toUpperCase()} diperbarui`);
      await onRefresh();
    } catch (err) {
      notify("error", err.message || "Gagal memperbarui anggota");
    } finally {
      setBusy(false);
    }
  };

  // 5. Simpan Pengaturan, Tarif Default, Saldo Awal, Rekening & QRIS
  const handleQrisPick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setQrisFile(f);
    setQrisPreview(URL.createObjectURL(f));
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const totalWajib = Number(kasFee || 0) + Number(happyFee || 0);
    if (totalWajib < 1000) {
      notify("error", "Total iuran minimal Rp 1.000");
      return;
    }

    setBusy(true);
    try {
      let qrisUrl = settings?.qris_url || null;
      if (qrisFile) qrisUrl = await uploadBukti(qrisFile, "qris");

      const { error } = await supabase
        .from("app_settings")
        .update({
          dept_name: deptName.trim(),
          kas_fee: Number(kasFee || 0),
          happy_fee: Number(happyFee || 0),
          monthly_fee: totalWajib,
          start_period: startPeriod || getCurrentPeriod(),
          opening_kas: Number(openingKas || 0),
          opening_happy: Number(openingHappy || 0),
          bank_name: bankName.trim(),
          bank_account: bankAccount.trim(),
          bank_holder: bankHolder.trim(),
          bank_info: `${bankName.trim()} - ${bankHolder.trim()}`,
          qris_url: qrisUrl,
          due_day: Number(dueDay),
        })
        .eq("id", 1);

      if (error) throw error;

      setQrisFile(null);
      setQrisPreview("");
      notify("success", "Pengaturan tersimpan");
      await onRefresh();
    } catch (err) {
      notify("error", err.message || "Gagal menyimpan pengaturan");
    } finally {
      setBusy(false);
    }
  };

  // 6. Import & Export Excel
  const handleExportExcel = () => {
    try {
      exportAdminReport({
        settings,
        members,
        payments,
        expenses,
        otherIncomes,
        manualArrears,
      });
      notify("success", "Laporan Excel diunduh");
    } catch (err) {
      notify("error", err.message || "Gagal export Excel");
    }
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    setBusy(true);
    try {
      const {
        paymentsToInsert,
        otherIncomesToInsert,
        expensesToInsert,
        errors,
        skippedDuplicates,
      } = await parseImportExcel({
        file,
        members,
        payments,
        settings,
        adminId: profile.id,
      });

      if (
        paymentsToInsert.length === 0 &&
        otherIncomesToInsert.length === 0 &&
        expensesToInsert.length === 0
      ) {
        if (errors.length > 0) throw new Error(errors[0]);
        notify(
          "error",
          skippedDuplicates > 0
            ? `Semua data (${skippedDuplicates}) sudah ada di database`
            : "Tidak ada data valid di sheet Pemasukan/Pemasukan Lain/Pengeluaran",
        );
        setBusy(false);
        return;
      }

      if (paymentsToInsert.length > 0) {
        const { error: payErr } = await supabase
          .from("payments")
          .insert(paymentsToInsert);
        if (payErr) throw payErr;
      }

      if (otherIncomesToInsert.length > 0) {
        const { error: otherErr } = await supabase
          .from("other_incomes")
          .insert(otherIncomesToInsert);
        if (otherErr) throw otherErr;
      }

      if (expensesToInsert.length > 0) {
        const { error: expErr } = await supabase
          .from("expenses")
          .insert(expensesToInsert);
        if (expErr) throw expErr;
      }

      const parts = [];
      if (paymentsToInsert.length > 0)
        parts.push(`${paymentsToInsert.length} iuran`);
      if (otherIncomesToInsert.length > 0)
        parts.push(`${otherIncomesToInsert.length} masuk lain`);
      if (expensesToInsert.length > 0)
        parts.push(`${expensesToInsert.length} keluar`);
      if (skippedDuplicates > 0)
        parts.push(`${skippedDuplicates} duplikat dilewati`);
      if (errors.length > 0) parts.push(`${errors.length} baris dilewati`);

      notify("success", `Import berhasil: ${parts.join(", ")}`);
      await onRefresh();
    } catch (err) {
      notify("error", err.message || "Gagal import file Excel");
    } finally {
      setBusy(false);
    }
  };

  const handleShareWaReminder = () => {
    const currentPeriod = getCurrentPeriod();
    const unpaidList = activeMembers
      .map((m) => ({
        member: m,
        arrears: getMemberArrears(
          m,
          payments,
          settings,
          currentPeriod,
          manualArrears,
        ),
      }))
      .filter((item) => item.arrears.unpaidCount > 0);

    const listText =
      unpaidList.length > 0
        ? unpaidList
            .map(
              (item, i) =>
                `${i + 1}. ${item.member.full_name} — ${item.arrears.unpaidCount} bln (${item.arrears.rangeLabel}) • ${formatRp(item.arrears.unpaidAmount)}`,
            )
            .join("\n")
        : "Semua anggota sudah lunas.";

    const text =
      `*Pengingat Kas ${settings?.dept_name || "Departemen"}*\n` +
      `Periode s/d: ${formatPeriodLabel(currentPeriod)} (Jatuh tempo tgl ${dueDay})\n\n` +
      `Daftar Tunggakan (${unpaidList.length} orang):\n${listText}\n\n` +
      `Silakan bayar dan upload bukti di aplikasi MYBILL.`;

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleSendPush = async (target = "unpaid") => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-push", {
        body: { target },
      });
      if (error) {
        let detail = error.message;
        if (error.context) {
          const errBody = await error.context.json().catch(() => null);
          if (errBody?.error || errBody?.message) {
            detail = errBody.error || errBody.message;
          }
        }
        throw new Error(detail);
      }
      if (data?.error) throw new Error(data.error);
      notify("success", data?.message || "Push notifikasi terkirim");
    } catch (err) {
      notify("error", err.message || "Gagal mengirim push notifikasi");
    } finally {
      setBusy(false);
    }
  };

  const subTabs = [
    {
      id: "verify",
      label: "Cek",
      icon: ClipboardCheck,
      count: pendingPayments.length,
    },
    { id: "income", label: "Masuk", icon: ArrowDownLeft },
    { id: "expense", label: "Keluar", icon: Receipt },
    {
      id: "members",
      label: "Anggota",
      icon: Users,
      count: unpaidManualList.length,
    },
    { id: "settings", label: "Atur", icon: Settings },
  ];

  const inputClass =
    "w-full px-4 py-3 text-sm font-medium bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition";

  const cashPerMonthTotal = Number(cashKas || 0) + Number(cashHappy || 0);
  const cashGrandTotal = cashPerMonthTotal * cashPeriods.length;

  const arrearPerMonthTotal = Number(arrearKas || 0) + Number(arrearHappy || 0);
  const arrearGrandTotal = arrearPerMonthTotal * arrearPeriods.length;

  return (
    <div className="space-y-4">
      {/* Sub-Navigasi Admin (5 Tab Ringkas) */}
      <div className="grid grid-cols-5 gap-1 bg-slate-100/90 p-1.5 rounded-3xl">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`relative py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[10px] font-bold transition-all ${
                active
                  ? "bg-[#0b6b52] text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {t.count > 0 && (
                <span
                  className={`absolute top-1 right-1.5 min-w-4 h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center ${
                    active
                      ? "bg-white text-[#0b6b52]"
                      : "bg-rose-500 text-white"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {msg.text && (
        <div
          className={`p-3 rounded-2xl text-xs font-medium flex items-center gap-2 animate-fade-up ${
            msg.type === "success"
              ? "bg-[#e8f5f1] text-[#04392c] border border-[#c8eadc]"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {msg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0b6b52]" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* SUB-TAB 1: VERIFIKASI */}
      {subTab === "verify" && (
        <div className="space-y-3 animate-fade-up">
          {pendingPayments.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-slate-200/70 text-center space-y-2 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center mx-auto">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <p className="text-xs font-semibold text-slate-500">
                Semua pembayaran sudah diverifikasi
              </p>
            </div>
          ) : (
            pendingPayments.map((p) => {
              const user = memberMap[p.user_id];
              const k = Number(p.kas_amount || 0);
              const h = Number(p.happy_amount || 0);
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-3xl p-4 border border-slate-200/70 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-[#e8f5f1] text-[#0b6b52] text-xs font-extrabold flex items-center justify-center shrink-0">
                        {(user?.full_name || "AN").slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {user?.full_name || "Anggota"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {user?.nik} • {formatPeriodLabel(p.period)}
                        </p>
                        {(k > 0 || h > 0) && (
                          <p className="text-[11px] font-semibold text-[#0b6b52] mt-0.5">
                            Kas {formatRp(k)} • Happy {formatRp(h)}
                          </p>
                        )}
                        {p.note && (
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {p.note}
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="text-sm font-extrabold text-[#0b6b52] shrink-0">
                      {formatRp(p.amount)}
                    </p>
                  </div>

                  {p.proof_url && (
                    <button
                      onClick={() => setPreviewImg(p.proof_url)}
                      className="w-full py-2.5 rounded-2xl bg-[#e8f5f1] hover:bg-[#d7efe8] text-[#0b6b52] text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.99]"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      Lihat Bukti
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={busy}
                      onClick={() => handleVerify(p.id, "rejected")}
                      className="py-2.5 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold flex items-center justify-center gap-1 transition active:scale-95"
                    >
                      <X className="w-4 h-4" /> Tolak
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => handleVerify(p.id, "approved")}
                      className="py-2.5 rounded-full bg-[#0b6b52] text-white hover:bg-[#085641] text-xs font-bold flex items-center justify-center gap-1 transition active:scale-95 shadow-xs"
                    >
                      <Check className="w-4 h-4" /> Approve
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 2: PEMASUKAN (IURAN TUNAI & PEMASUKAN TAMBAHAN) */}
      {subTab === "income" && (
        <div className="space-y-4 animate-fade-up">
          {/* Switch Mode Pemasukan */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-full">
            <button
              type="button"
              onClick={() => setIncomeMode("cash")}
              className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                incomeMode === "cash"
                  ? "bg-[#0b6b52] text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Banknote className="w-3.5 h-3.5" />
              Iuran Tunai
            </button>
            <button
              type="button"
              onClick={() => setIncomeMode("other")}
              className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                incomeMode === "other"
                  ? "bg-[#0b6b52] text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              Dana Lain
            </button>
          </div>

          {incomeMode === "cash" ? (
            <form
              onSubmit={handleAddCashPayment}
              className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3.5"
            >
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                  <Banknote className="w-4 h-4" />
                </span>
                Input Tunai Karyawan
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Pilih Anggota
                </label>
                <select
                  required
                  value={cashUserId}
                  onChange={(e) => handleSelectCashMember(e.target.value)}
                  className={inputClass}
                >
                  <option value="">-- Pilih Karyawan --</option>
                  {activeMembers.map((m) => {
                    const fee = getMemberFeeConfig(m, settings);
                    return (
                      <option key={m.id} value={m.id}>
                        {m.full_name} ({m.nik}
                        {m.section ? ` • ${m.section}` : ""} •{" "}
                        {formatRp(fee.totalFee)})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Chip Bulan Tunggakan Otomatis + Tunggakan Manual */}
              {selectedCashArrears &&
                selectedCashArrears.unpaidDetails.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-600">
                      Pilih Bulan Tunggakan (
                      {selectedCashArrears.unpaidDetails.length} bln)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedCashArrears.unpaidDetails.map((item) => {
                        const active = cashPeriods.includes(item.period);
                        return (
                          <button
                            key={item.period}
                            type="button"
                            onClick={() => toggleCashPeriod(item.period)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold transition active:scale-95 ${
                              active
                                ? "bg-[#0b6b52] text-white shadow-xs"
                                : "bg-rose-50 text-rose-600 hover:bg-rose-100"
                            }`}
                          >
                            {formatPeriodLabel(item.period)}
                            {item.isManual ? " • Manual" : ""}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Tambah Periode Manual (misal bayar di muka) */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Tambah Bulan Lain
                </label>
                <div className="flex gap-2">
                  <input
                    type="month"
                    value={cashCustomMonth}
                    onChange={(e) => setCashCustomMonth(e.target.value)}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={addCustomCashPeriod}
                    className="px-4 rounded-2xl bg-[#e8f5f1] hover:bg-[#d7efe8] text-[#0b6b52] text-xs font-bold shrink-0 active:scale-95 transition"
                  >
                    Tambah
                  </button>
                </div>
              </div>

              {/* Daftar Bulan Terpilih */}
              {cashPeriods.length > 0 && (
                <div className="flex flex-wrap gap-1.5 bg-[#f7faf9] p-2.5 rounded-2xl border border-slate-200/70">
                  {cashPeriods.map((per) => (
                    <span
                      key={per}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f5f1] text-[#0b6b52] text-xs font-bold"
                    >
                      {formatPeriodLabel(per)}
                      <button
                        type="button"
                        onClick={() => toggleCashPeriod(per)}
                        className="hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Kas / Bln (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={cashKas}
                    onChange={(e) => setCashKas(e.target.value)}
                    placeholder="20000"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Happy / Bln (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={cashHappy}
                    onChange={(e) => setCashHappy(e.target.value)}
                    placeholder="15000"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#eef8f4] border border-[#c8eadc] text-xs">
                <span className="font-semibold text-[#04392c]">
                  Total ({cashPeriods.length} bln)
                </span>
                <span className="text-sm font-extrabold text-[#0b6b52]">
                  {formatRp(cashGrandTotal)}
                </span>
              </div>

              <input
                type="text"
                value={cashNote}
                onChange={(e) => setCashNote(e.target.value)}
                placeholder="Catatan (misal: Tunai ke Bendahara)"
                className={inputClass}
              />

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-[#0b6b52]/20 hover:opacity-95 active:scale-[0.98] transition"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Simpan Tunai"
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={handleAddOtherIncome}
                className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3.5"
              >
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                    <Coins className="w-4 h-4" />
                  </span>
                  Pemasukan Tambahan
                </h3>

                {/* Alokasi Dana */}
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-full">
                  <button
                    type="button"
                    onClick={() => setOtherFundType("kas")}
                    className={`py-2 rounded-full text-xs font-bold transition ${
                      otherFundType === "kas"
                        ? "bg-[#0b6b52] text-white shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Masuk Kas
                  </button>
                  <button
                    type="button"
                    onClick={() => setOtherFundType("happy")}
                    className={`py-2 rounded-full text-xs font-bold transition ${
                      otherFundType === "happy"
                        ? "bg-[#0b6b52] text-white shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Dana Happy
                  </button>
                </div>

                <input
                  type="text"
                  required
                  value={otherTitle}
                  onChange={(e) => setOtherTitle(e.target.value)}
                  placeholder="Sumber (misal: Sisa Iuran Acara)"
                  className={inputClass}
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    required
                    min="500"
                    value={otherAmount}
                    onChange={(e) => setOtherAmount(e.target.value)}
                    placeholder="Nominal (Rp)"
                    className={inputClass}
                  />
                  <input
                    type="date"
                    required
                    value={otherDate}
                    onChange={(e) => setOtherDate(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <input
                  type="text"
                  value={otherNote}
                  onChange={(e) => setOtherNote(e.target.value)}
                  placeholder="Catatan (Opsional)"
                  className={inputClass}
                />

                <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-2xl py-3.5 text-xs font-bold text-slate-600 cursor-pointer hover:bg-[#f7faf9] hover:border-[#0b6b52]/50 transition">
                  <Upload className="w-4 h-4 text-[#0b6b52]" />
                  {otherFile ? otherFile.name : "Upload Bukti (Opsional)"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setOtherFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-[#0b6b52]/20 hover:opacity-95 active:scale-[0.98] transition"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Simpan"
                  )}
                </button>
              </form>

              {otherIncomes.length > 0 && (
                <div className="bg-white rounded-3xl border border-slate-200/70 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                  {otherIncomes.slice(0, 12).map((inc) => (
                    <div
                      key={inc.id}
                      className="p-4 flex items-center justify-between gap-2 hover:bg-[#f7faf9] transition"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-slate-800 truncate">
                            {inc.title}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              inc.fund_type === "happy"
                                ? "bg-amber-100/80 text-amber-700"
                                : "bg-[#e8f5f1] text-[#0b6b52]"
                            }`}
                          >
                            {inc.fund_type === "happy" ? "Happy" : "Kas"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {inc.income_date}
                          {inc.note ? ` • ${inc.note}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-extrabold text-[#0b6b52]">
                          +{formatRp(inc.amount)}
                        </span>
                        <button
                          onClick={() => handleDeleteOtherIncome(inc.id)}
                          className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: PENGELUARAN */}
      {subTab === "expense" && (
        <div className="space-y-4 animate-fade-up">
          <form
            onSubmit={handleAddExpense}
            className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3.5"
          >
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </span>
              Catat Pengeluaran
            </h3>

            {/* Sumber Dana Pengeluaran */}
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-full">
              <button
                type="button"
                onClick={() => setExpFundType("kas")}
                className={`py-2 rounded-full text-xs font-bold transition ${
                  expFundType === "kas"
                    ? "bg-[#0b6b52] text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Sumber Kas
              </button>
              <button
                type="button"
                onClick={() => setExpFundType("happy")}
                className={`py-2 rounded-full text-xs font-bold transition ${
                  expFundType === "happy"
                    ? "bg-[#0b6b52] text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Dana Happy
              </button>
            </div>

            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="Keperluan (misal: Beli 2 Galon)"
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className={inputClass}
              >
                <option value="Galon">Galon</option>
                <option value="Jenguk">Jenguk</option>
                <option value="Konsumsi">Konsumsi</option>
                <option value="Lainnya">Lainnya</option>
              </select>
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <input
              type="number"
              required
              min="500"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="Nominal (Rp)"
              className={inputClass}
            />
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-2xl py-3.5 text-xs font-bold text-slate-600 cursor-pointer hover:bg-[#f7faf9] hover:border-[#0b6b52]/50 transition">
              <Upload className="w-4 h-4 text-[#0b6b52]" />
              {expFile ? expFile.name : "Upload Nota (Opsional)"}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setExpFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-[#0b6b52]/20 hover:opacity-95 active:scale-[0.98] transition"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan"}
            </button>
          </form>

          {/* Riwayat Pengeluaran Admin + Filter Bulan */}
          <div className="bg-white rounded-3xl border border-slate-200/70 overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 truncate">
                    {expFilterMonth
                      ? formatPeriodLabel(expFilterMonth)
                      : "Semua Bulan"}
                  </p>
                  <p className="text-[11px] font-bold text-rose-600 truncate">
                    {filteredAdminExpenses.length} data •{" "}
                    {formatRp(filteredAdminExpenseTotal)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="month"
                  value={expFilterMonth}
                  onChange={(e) => setExpFilterMonth(e.target.value)}
                  className="text-xs font-semibold bg-slate-100/90 border border-slate-200/80 rounded-xl px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0b6b52]"
                />
                {expFilterMonth && (
                  <button
                    type="button"
                    onClick={() => setExpFilterMonth("")}
                    className="px-2.5 py-1.5 rounded-xl bg-[#e8f5f1] hover:bg-[#d7efe8] text-[#0b6b52] text-xs font-bold transition active:scale-95"
                  >
                    Semua
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredAdminExpenses.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  {expFilterMonth
                    ? `Belum ada pengeluaran di ${formatPeriodLabel(expFilterMonth)}`
                    : "Belum ada pengeluaran"}
                </p>
              ) : (
                filteredAdminExpenses.map((e) => (
                  <div
                    key={e.id}
                    className="p-4 flex items-center justify-between gap-2 hover:bg-[#f7faf9] transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-slate-800 truncate">
                          {e.title}
                        </p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            e.fund_type === "happy"
                              ? "bg-amber-100/80 text-amber-700"
                              : "bg-[#e8f5f1] text-[#0b6b52]"
                          }`}
                        >
                          {e.fund_type === "happy" ? "Happy" : "Kas"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {e.category} • {e.expense_date}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-extrabold text-rose-600">
                        {formatRp(e.amount)}
                      </span>
                      <button
                        onClick={() => handleDeleteExpense(e.id)}
                        className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: ANGGOTA & TUNGGAKAN MANUAL PRA-CUT-OFF */}
      {subTab === "members" && (
        <div className="space-y-4 animate-fade-up">
          {/* Switch Mode: Data Anggota vs Tunggakan Manual */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-full">
            <button
              type="button"
              onClick={() => setMemberMode("list")}
              className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                memberMode === "list"
                  ? "bg-[#0b6b52] text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Data Anggota
            </button>
            <button
              type="button"
              onClick={() => setMemberMode("arrears")}
              className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                memberMode === "arrears"
                  ? "bg-[#0b6b52] text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <FileWarning className="w-3.5 h-3.5" />
              Tunggakan Manual
              {unpaidManualList.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                    memberMode === "arrears"
                      ? "bg-white text-[#0b6b52]"
                      : "bg-rose-500 text-white"
                  }`}
                >
                  {unpaidManualList.length}
                </span>
              )}
            </button>
          </div>

          {memberMode === "list" ? (
            <>
              <form
                onSubmit={handleAddMember}
                className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3.5"
              >
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                    <UserPlus className="w-4 h-4" />
                  </span>
                  Tambah Anggota
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={newNik}
                    onChange={(e) => setNewNik(e.target.value)}
                    placeholder="NIK (202401)"
                    className={`${inputClass} uppercase`}
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className={inputClass}
                  >
                    <option value="member">Karyawan</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nama Lengkap"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    placeholder="Bagian (Opsional)"
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Password awal"
                    className={inputClass}
                  />
                  <input
                    type="month"
                    value={newJoinPeriod}
                    onChange={(e) => setNewJoinPeriod(e.target.value)}
                    title="Mulai Iuran (Opsional)"
                    className={inputClass}
                  />
                </div>

                {/* Tarif Khusus per Karyawan (Opsional) */}
                <div className="p-3 rounded-2xl bg-[#f7faf9] border border-slate-200/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600">
                      Tarif Khusus (Kosong = Default{" "}
                      {formatRp(defaultFee.totalFee)})
                    </span>
                    {(newCustomKas !== "" || newCustomHappy !== "") && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewCustomKas("");
                          setNewCustomHappy("");
                        }}
                        className="text-[10px] font-bold text-[#0b6b52] hover:underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="0"
                      value={newCustomKas}
                      onChange={(e) => setNewCustomKas(e.target.value)}
                      placeholder={`Kas (${defaultFee.kasFee})`}
                      className={inputClass}
                    />
                    <input
                      type="number"
                      min="0"
                      value={newCustomHappy}
                      onChange={(e) => setNewCustomHappy(e.target.value)}
                      placeholder={`Happy (${defaultFee.happyFee})`}
                      className={inputClass}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-[#0b6b52]/20 hover:opacity-95 active:scale-[0.98] transition"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Daftarkan"
                  )}
                </button>
              </form>

              <div className="bg-white rounded-3xl border border-slate-200/70 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                {members.map((m) => {
                  const fee = getMemberFeeConfig(m, settings);
                  const memberManualUnpaid = unpaidManualList.filter(
                    (a) => a.user_id === m.id,
                  ).length;
                  return (
                    <div
                      key={m.id}
                      className="p-3.5 flex items-center justify-between gap-2 hover:bg-[#f7faf9] transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-[#e8f5f1] text-[#0b6b52] text-xs font-extrabold flex items-center justify-center shrink-0">
                          {m.full_name?.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-800 flex items-center gap-1.5 truncate">
                            <span className="truncate">{m.full_name}</span>
                            {m.role === "admin" && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#0b6b52] text-white shrink-0">
                                Admin
                              </span>
                            )}
                            {memberManualUnpaid > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-600 font-bold shrink-0">
                                Manual {memberManualUnpaid} Bln
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {m.nik}
                            {m.section ? ` • ${m.section}` : ""} •{" "}
                            {formatRp(fee.totalFee)}/bln
                            {m.join_period
                              ? ` • ${formatPeriodLabel(m.join_period)}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {m.is_active !== false && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              handleSelectArrearMember(m.id);
                              setMemberMode("arrears");
                            }}
                            className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition active:scale-95"
                            title="Input Tunggakan Manual"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openEditMember(m)}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-[#e8f5f1] text-slate-600 hover:text-[#0b6b52] transition active:scale-95"
                          title="Edit Anggota"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {m.id !== profile.id && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleActive(m)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                              m.is_active !== false
                                ? "bg-[#e8f5f1] text-[#0b6b52] hover:bg-[#d7efe8]"
                                : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                            }`}
                          >
                            {m.is_active !== false ? "Aktif" : "Nonaktif"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Form Input Tunggakan Manual per Karyawan */}
              <form
                onSubmit={handleAddManualArrears}
                className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                      <FileWarning className="w-4 h-4" />
                    </span>
                    Input Tunggakan Manual
                  </h3>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#e8f5f1] text-[#0b6b52]">
                    Cut-off {formatPeriodLabel(cutoffPeriod)}
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Tagihan otomatis berjalan mulai{" "}
                  <strong className="text-slate-700">
                    {formatPeriodLabel(cutoffPeriod)}
                  </strong>
                  . Gunakan form ini khusus untuk karyawan yang memiliki sisa
                  tunggakan di bulan sebelumnya.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Pilih Karyawan
                  </label>
                  <select
                    required
                    value={arrearUserId}
                    onChange={(e) => handleSelectArrearMember(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">-- Pilih Karyawan --</option>
                    {activeMembers.map((m) => {
                      const fee = getMemberFeeConfig(m, settings);
                      return (
                        <option key={m.id} value={m.id}>
                          {m.full_name} ({m.nik}
                          {m.section ? ` • ${m.section}` : ""} •{" "}
                          {formatRp(fee.totalFee)})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Pilihan Cepat Bulan Sebelum Cut-off */}
                {preCutoffSuggestions.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-600">
                      Bulan Sebelum {formatPeriodLabel(cutoffPeriod)}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {preCutoffSuggestions.map((per) => {
                        const blocked = arrearBlockedSet.has(per);
                        const active = arrearPeriods.includes(per);
                        return (
                          <button
                            key={per}
                            type="button"
                            disabled={blocked}
                            onClick={() => toggleArrearPeriod(per)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold transition active:scale-95 ${
                              blocked
                                ? "bg-slate-100 text-slate-400 cursor-not-allowed line-through"
                                : active
                                  ? "bg-rose-600 text-white shadow-xs"
                                  : "bg-rose-50 text-rose-600 hover:bg-rose-100"
                            }`}
                          >
                            {formatPeriodLabel(per)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Pilih Bulan Lain */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Atau Pilih Bulan Lain
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="month"
                      value={arrearCustomMonth}
                      onChange={(e) => setArrearCustomMonth(e.target.value)}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={addCustomArrearPeriod}
                      className="px-4 rounded-2xl bg-[#e8f5f1] hover:bg-[#d7efe8] text-[#0b6b52] text-xs font-bold shrink-0 active:scale-95 transition"
                    >
                      Tambah
                    </button>
                  </div>
                </div>

                {/* Chip Bulan Tunggakan Terpilih */}
                {arrearPeriods.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 bg-rose-50/60 p-2.5 rounded-2xl border border-rose-200/70">
                    {arrearPeriods.map((per) => (
                      <span
                        key={per}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-600 text-white text-xs font-bold"
                      >
                        {formatPeriodLabel(per)}
                        <button
                          type="button"
                          onClick={() => toggleArrearPeriod(per)}
                          className="hover:text-rose-200"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Kas / Bln (Rp)
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={arrearKas}
                      onChange={(e) => setArrearKas(e.target.value)}
                      placeholder="20000"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Happy / Bln (Rp)
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={arrearHappy}
                      onChange={(e) => setArrearHappy(e.target.value)}
                      placeholder="15000"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-xs">
                  <span className="font-semibold text-rose-900">
                    Total Tunggakan ({arrearPeriods.length} bln)
                  </span>
                  <span className="text-sm font-extrabold text-rose-600">
                    {formatRp(arrearGrandTotal)}
                  </span>
                </div>

                <input
                  type="text"
                  value={arrearNote}
                  onChange={(e) => setArrearNote(e.target.value)}
                  placeholder={`Catatan (default: Tunggakan pra-cut-off ${formatPeriodLabel(cutoffPeriod)})`}
                  className={inputClass}
                />

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-[#0b6b52]/20 hover:opacity-95 active:scale-[0.98] transition"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Simpan Tunggakan"
                  )}
                </button>
              </form>

              {/* Daftar Tunggakan Manual Tercatat */}
              <div className="bg-white rounded-3xl border border-slate-200/70 overflow-hidden shadow-2xs">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">
                      Daftar Tunggakan Manual
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {displayedManualArrears.length} data ditampilkan
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-full">
                    <button
                      type="button"
                      onClick={() => setArrearListFilter("unpaid")}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                        arrearListFilter === "unpaid"
                          ? "bg-[#0b6b52] text-white"
                          : "text-slate-500"
                      }`}
                    >
                      Belum Lunas
                    </button>
                    <button
                      type="button"
                      onClick={() => setArrearListFilter("all")}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                        arrearListFilter === "all"
                          ? "bg-[#0b6b52] text-white"
                          : "text-slate-500"
                      }`}
                    >
                      Semua
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {displayedManualArrears.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">
                      Belum ada data tunggakan manual
                    </p>
                  ) : (
                    displayedManualArrears.map((item) => {
                      const user = memberMap[item.user_id];
                      const isPaid = approvedKeySet.has(
                        `${item.user_id}__${item.period}`,
                      );
                      return (
                        <div
                          key={item.id}
                          className="p-4 flex items-center justify-between gap-2 hover:bg-[#f7faf9] transition"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-sm font-bold text-slate-800 truncate">
                                {user?.full_name || "Anggota"}
                              </p>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                {formatPeriodLabel(item.period)}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  isPaid
                                    ? "bg-[#e8f5f1] text-[#0b6b52]"
                                    : "bg-rose-50 text-rose-600"
                                }`}
                              >
                                {isPaid ? "Lunas" : "Nunggak"}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              {user?.nik}
                              {item.note ? ` • ${item.note}` : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-xs font-extrabold ${
                                isPaid ? "text-[#0b6b52]" : "text-rose-600"
                              }`}
                            >
                              {formatRp(item.amount)}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteManualArrear(item.id)}
                              className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                              title="Hapus"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 5: PENGATURAN, EXCEL, SALDO AWAL, REKENING & QRIS */}
      {subTab === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          className="space-y-4 animate-fade-up"
        >
          {/* Laporan & Migrasi Excel */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              Laporan & Migrasi Excel
            </h3>

            <button
              type="button"
              disabled={busy}
              onClick={handleExportExcel}
              className="w-full py-2.5 rounded-full bg-[#0b6b52] hover:bg-[#085641] text-white text-xs font-bold flex items-center justify-center gap-2 transition active:scale-95 shadow-xs"
            >
              <Download className="w-4 h-4" />
              Export Excel
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => downloadImportTemplate(settings)}
                className="py-2.5 rounded-full bg-[#e8f5f1] hover:bg-[#d7efe8] text-[#0b6b52] text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <Download className="w-3.5 h-3.5" />
                Template
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => importInputRef.current?.click()}
                className="py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Excel
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportExcel}
                className="hidden"
              />
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Template mendukung 3 sheet (Pemasukan, Pemasukan Lain,
              Pengeluaran) untuk migrasi data lama ke aplikasi.
            </p>
          </div>

          {/* Pengingat & Push Manual */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                <BellRing className="w-4 h-4" />
              </span>
              Pengingat Kas
            </h3>
            <button
              type="button"
              onClick={handleShareWaReminder}
              className="w-full py-2.5 rounded-full bg-[#e8f5f1] hover:bg-[#d7efe8] text-[#0b6b52] text-xs font-bold flex items-center justify-center gap-2 transition active:scale-95"
            >
              <Share2 className="w-4 h-4" />
              Pengingat WA
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSendPush("test")}
                className="py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <BellRing className="w-3.5 h-3.5" />
                Tes Push
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSendPush("unpaid")}
                className="py-2.5 rounded-full bg-[#0b6b52] hover:bg-[#085641] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                Kirim Push
              </button>
            </div>
          </div>

          {/* Info Departemen & Tarif Default */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </span>
              Iuran Default & Cut-off Periode
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Nama Kas
              </label>
              <input
                type="text"
                required
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Iuran Kas (Rp)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={kasFee}
                  onChange={(e) => setKasFee(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Dana Happy (Rp)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={happyFee}
                  onChange={(e) => setHappyFee(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#eef8f4] border border-[#c8eadc] text-xs">
              <span className="font-semibold text-[#04392c]">
                Total Default / Bln
              </span>
              <span className="text-sm font-extrabold text-[#0b6b52]">
                {formatRp(computedTotalFee)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Cut-off Mulai Iuran
                </label>
                <input
                  type="month"
                  required
                  value={startPeriod}
                  onChange={(e) => setStartPeriod(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Jatuh Tempo (1-28)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max="28"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Tagihan otomatis semua karyawan dimulai dari bulan cut-off ini.
              Tunggakan bulan sebelumnya diinput per karyawan lewat menu{" "}
              <strong className="text-slate-600">
                Anggota → Tunggakan Manual
              </strong>
              .
            </p>
          </div>

          {/* Saldo Awal Migrasi */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </span>
              Saldo Awal (Migrasi)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Awal Kas (Rp)
                </label>
                <input
                  type="number"
                  required
                  value={openingKas}
                  onChange={(e) => setOpeningKas(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Awal Happy (Rp)
                </label>
                <input
                  type="number"
                  required
                  value={openingHappy}
                  onChange={(e) => setOpeningHappy(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              Isi sisa saldo terakhir sebelum pindah dari Excel agar saldo di
              Beranda langsung cocok.
            </p>
          </div>

          {/* Opsi Rekening Bank */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                <Landmark className="w-4 h-4" />
              </span>
              Rekening Transfer
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Nama Bank
              </label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className={inputClass}
              >
                <option value="Bank Mandiri">Bank Mandiri</option>
                <option value="BCA">BCA</option>
                <option value="BRI">BRI</option>
                <option value="BNI">BNI</option>
                <option value="BSI">BSI</option>
                <option value="SeaBank">SeaBank</option>
                <option value="CIMB Niaga">CIMB Niaga</option>
                <option value="Bank Jateng">Bank Jateng</option>
                <option value="Dana / E-Wallet">Dana / E-Wallet</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Nomor Rekening
              </label>
              <input
                type="text"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                placeholder="Contoh: 1380012345678"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Atas Nama
              </label>
              <input
                type="text"
                required
                value={bankHolder}
                onChange={(e) => setBankHolder(e.target.value)}
                placeholder="Nama Pemilik Rekening"
                className={inputClass}
              />
            </div>
          </div>

          {/* Opsi QRIS Statis */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center">
                <QrCode className="w-4 h-4" />
              </span>
              QRIS Statis
            </h3>
            {(qrisPreview || settings?.qris_url) && (
              <div className="p-2.5 rounded-2xl bg-[#f7faf9] border border-[#c8eadc] w-fit mx-auto">
                <img
                  src={qrisPreview || settings.qris_url}
                  alt="QRIS Saat Ini"
                  className="w-40 h-40 object-contain rounded-xl bg-white p-1"
                />
              </div>
            )}
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-2xl py-3.5 text-xs font-bold text-slate-600 cursor-pointer hover:bg-[#f7faf9] hover:border-[#0b6b52]/50 transition">
              <Upload className="w-4 h-4 text-[#0b6b52]" />
              {qrisFile ? qrisFile.name : "Upload QRIS"}
              <input
                type="file"
                accept="image/*"
                onChange={handleQrisPick}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] text-white text-sm font-bold shadow-lg shadow-[#0b6b52]/25 hover:opacity-95 active:scale-[0.98] transition flex items-center justify-center gap-2"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan"}
          </button>
        </form>
      )}

      {/* Modal Preview Bukti */}
      {previewImg &&
        createPortal(
          <div
            onClick={() => setPreviewImg(null)}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-3.5 max-w-sm w-full space-y-2.5 shadow-2xl animate-scale-in"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-sm font-extrabold text-slate-900">
                  Bukti Bayar
                </span>
                <button
                  onClick={() => setPreviewImg(null)}
                  className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={previewImg}
                alt="Bukti Transfer"
                className="w-full max-h-[70dvh] object-contain rounded-2xl bg-slate-50"
              />
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Edit Anggota, Tarif Khusus & Reset Password */}
      {editMember &&
        createPortal(
          <div
            onClick={() => setEditMember(null)}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-5 max-w-sm w-full max-h-[85dvh] overflow-y-auto space-y-4 shadow-2xl border border-slate-200/70 animate-scale-in"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0b6b52] text-white flex items-center justify-center">
                    <Pencil className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Edit Anggota
                    </h3>
                    <p className="text-xs text-slate-400">{editMember.nik}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditMember(null)}
                  className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleUpdateMember} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      NIK
                    </label>
                    <input
                      type="text"
                      required
                      value={editNik}
                      onChange={(e) => setEditNik(e.target.value)}
                      className={`${inputClass} uppercase`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Role
                    </label>
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value)}
                      disabled={editMember.id === profile.id}
                      className={`${inputClass} disabled:opacity-60`}
                    >
                      <option value="member">Karyawan</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Bagian
                    </label>
                    <input
                      type="text"
                      value={editSection}
                      onChange={(e) => setEditSection(e.target.value)}
                      placeholder="Opsional"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mulai Iuran (Opsional)
                  </label>
                  <input
                    type="month"
                    value={editJoinPeriod}
                    onChange={(e) => setEditJoinPeriod(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {/* Tarif Khusus Anggota */}
                <div className="p-3 rounded-2xl bg-[#f7faf9] border border-slate-200/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600">
                      Tarif Khusus (Kosong = Default)
                    </span>
                    {(editCustomKas !== "" || editCustomHappy !== "") && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditCustomKas("");
                          setEditCustomHappy("");
                        }}
                        className="text-[10px] font-bold text-[#0b6b52] hover:underline"
                      >
                        Pakai Default
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="0"
                      value={editCustomKas}
                      onChange={(e) => setEditCustomKas(e.target.value)}
                      placeholder={`Kas (${defaultFee.kasFee})`}
                      className={inputClass}
                    />
                    <input
                      type="number"
                      min="0"
                      value={editCustomHappy}
                      onChange={(e) => setEditCustomHappy(e.target.value)}
                      placeholder={`Happy (${defaultFee.happyFee})`}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
                    <KeyRound className="w-3.5 h-3.5 text-[#0b6b52]" />
                    Reset Password (Opsional)
                  </label>
                  <div className="relative">
                    <input
                      type={showEditPass ? "text" : "password"}
                      value={editPass}
                      onChange={(e) => setEditPass(e.target.value)}
                      placeholder="Kosongkan jika tetap"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPass(!showEditPass)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0b6b52]"
                    >
                      {showEditPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditMember(null)}
                    className="py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="py-2.5 rounded-full bg-[#0b6b52] hover:bg-[#085641] text-white text-xs font-bold transition disabled:opacity-60 flex items-center justify-center gap-1.5"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Simpan"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}