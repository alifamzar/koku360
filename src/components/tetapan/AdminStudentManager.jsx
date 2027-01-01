import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import { CATEGORIES, TAHUN3_MAX_STUDENTS, UNITS, UNITS_TAHUN3, isStudentInUnit } from '../../data/sksjData';
import {
  SaveFeedbackBanner,
  SaveSubmitButton,
  ensureMinProgressDuration,
  formatSaveTime,
} from '../SaveProgressBanner';
import { useConfirm } from '../ConfirmDialog';

const PAGE_SIZE = 50;

export default function AdminStudentManager({
  db,
  t3Db,
  loadingT3,
  onReloadTahun3,
  onSaveAction,
  showToast,
}) {
  const confirm = useConfirm();
  const [studentCohort, setStudentCohort] = useState('tahap2'); // 'tahap2' | 'tahun3'
  const [modalCohort, setModalCohort] = useState('tahap2');
  const [viewMode, setViewMode] = useState('semua');
  const [selectedUnit, setSelectedUnit] = useState(UNITS[0].nama);
  const [selectedKelas, setSelectedKelas] = useState('Semua');
  const [selectedTahun, setSelectedTahun] = useState('Semua');
  const [query, setQuery] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [savingStudent, setSavingStudent] = useState(false);
  const [studentFeedback, setStudentFeedback] = useState({ status: 'idle' });
  const [deletingId, setDeletingId] = useState('');

  const emptyStudent = useMemo(
    () => ({
      idMurid: '',
      nama: '',
      kelas: '6 Cemerlang',
      tahun: '6',
      jantina: 'L',
      unitBeruniform: UNITS.find((u) => u.kategori === 'Unit Beruniform')?.nama || '',
      kelabPersatuan: UNITS.find((u) => u.kategori === 'Kelab & Persatuan')?.nama || '',
      sukanPermainan: UNITS.find((u) => u.kategori === 'Sukan & Permainan')?.nama || '',
    }),
    []
  );
  const emptyTahun3Student = useMemo(
    () => ({
      idMurid: '',
      nama: '',
      kelas: '3 Cemerlang',
      tahun: '3',
      jantina: 'L',
      unitBeruniform: UNITS_TAHUN3.find((u) => u.kategori === 'Unit Beruniform')?.nama || '',
      kelabPersatuan: UNITS_TAHUN3.find((u) => u.kategori === 'Kelab & Persatuan')?.nama || '',
      sukanPermainan: UNITS_TAHUN3.find((u) => u.kategori === 'Sukan & Permainan')?.nama || '',
    }),
    []
  );
  const [studentForm, setStudentForm] = useState(emptyStudent);

  const tahap2Students = db.murid || [];
  const tahun3Students = t3Db?.murid || [];
  const students = studentCohort === 'tahun3' ? tahun3Students : tahap2Students;

  const tahun3UnitCounts = useMemo(() => {
    const counts = {};
    tahun3Students.forEach((m) => {
      [m.Unit_Beruniform, m.Kelab_Persatuan, m.Sukan_Permainan].forEach((u) => {
        if (u) counts[u] = (counts[u] || 0) + 1;
      });
    });
    return counts;
  }, [tahun3Students]);

  const kelasList = useMemo(
    () => Array.from(new Set(students.map((s) => s.Kelas).filter(Boolean))).sort(),
    [students]
  );

  const tahunList = useMemo(
    () => Array.from(new Set(students.map((s) => String(s.Tahun || '')).filter(Boolean))).sort(),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students
      .filter((s) => {
        if (viewMode === 'unit' && selectedUnit && !isStudentInUnit(s, selectedUnit)) {
          return false;
        }
        if (viewMode === 'kelas') {
          if (selectedTahun !== 'Semua' && String(s.Tahun) !== selectedTahun) return false;
          if (selectedKelas !== 'Semua' && s.Kelas !== selectedKelas) return false;
        }
        if (q) {
          const hay = `${s.Nama} ${s.Kelas} ${s.Unit_Beruniform} ${s.Kelab_Persatuan} ${s.Sukan_Permainan}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${a.Kelas || ''} ${a.Nama || ''}`.localeCompare(`${b.Kelas || ''} ${b.Nama || ''}`));
  }, [students, viewMode, selectedUnit, selectedKelas, selectedTahun, query]);

  const genderCounts = useMemo(() => {
    let lelaki = 0;
    let perempuan = 0;
    filteredStudents.forEach((m) => {
      const j = String(m.Jantina || '').toUpperCase();
      if (j === 'L') lelaki++;
      else if (j === 'P') perempuan++;
    });
    return { lelaki, perempuan };
  }, [filteredStudents]);

  useEffect(() => {
    setStudentPage(1);
  }, [studentCohort, viewMode, selectedUnit, selectedKelas, selectedTahun, query]);

  useEffect(() => {
    if (!showAddModal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !savingStudent) setShowAddModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal, savingStudent]);

  const totalStudentPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safeStudentPage = Math.min(studentPage, totalStudentPages);
  const pagedStudents = useMemo(() => {
    const start = (safeStudentPage - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, safeStudentPage]);

  const handleSwitchCohort = (nextCohort) => {
    if (nextCohort === studentCohort) return;
    setStudentCohort(nextCohort);
    setSelectedTahun('Semua');
    setSelectedKelas('Semua');
    if (nextCohort === 'tahun3' && !UNITS_TAHUN3.some((u) => u.nama === selectedUnit)) {
      setSelectedUnit(UNITS_TAHUN3[0].nama);
    }
    setQuery('');
    setStudentFeedback({ status: 'idle' });
    if (nextCohort === 'tahun3' && !t3Db && !loadingT3 && onReloadTahun3) {
      onReloadTahun3(false);
    }
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (savingStudent) return;
    if (!studentForm.nama.trim()) {
      const msg = 'Sila masukkan Nama Penuh Murid.';
      setStudentFeedback({ status: 'error', message: msg });
      showToast(msg, 'error');
      return;
    }

    const startedAt = Date.now();
    setSavingStudent(true);
    setStudentFeedback({ status: 'saving' });

    try {
      const isEdit = Boolean(studentForm.idMurid);
      const isT3 = modalCohort === 'tahun3';
      const savedName = studentForm.nama.trim().toUpperCase();
      const savedKelas = studentForm.kelas.trim();
      const actionName = isT3 ? 'saveMuridTahun3' : 'saveMurid';
      const payloadData = isT3 ? { ...studentForm, tahun: '3' } : studentForm;
      const res = await onSaveAction(actionName, { data: payloadData });
      if (!res || res.ok !== true) {
        throw new Error(res?.error || 'Pengesahan simpan tidak diterima daripada pelayan.');
      }

      await ensureMinProgressDuration(startedAt);
      const savedAt = formatSaveTime(res.timestamp);

      const syncWarning = res.result?.syncWarning || '';
      setStudentFeedback({
        status: 'success',
        detail: `${savedName}${savedKelas ? ` (${savedKelas})` : ''}${isT3 ? ' · Tahun 3' : ''}${savedAt ? ` · Disahkan pada ${savedAt}` : ''}${syncWarning ? ` · ${syncWarning}` : ''}`,
      });
      showToast(
        syncWarning
          ? syncWarning
          : isEdit
            ? `Maklumat murid${isT3 ? ' Tahun 3' : ''} dikemaskini.`
            : `Murid${isT3 ? ' Tahun 3' : ''} baharu ditambah.`,
        syncWarning ? 'info' : 'success'
      );
      setShowAddModal(false);
      setStudentForm(isT3 ? emptyTahun3Student : emptyStudent);
    } catch (err) {
      const errMsg = err?.message || 'Gagal menyimpan maklumat murid. Sila cuba semula.';
      setStudentFeedback({ status: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setSavingStudent(false);
    }
  };

  const handleEditStudent = (s) => {
    const isT3 = studentCohort === 'tahun3';
    setModalCohort(studentCohort);
    setStudentForm({
      idMurid: s.ID_Murid,
      nama: s.Nama,
      kelas: s.Kelas,
      tahun: isT3 ? '3' : String(s.Tahun || ''),
      jantina: String(s.Jantina || 'L').toUpperCase(),
      unitBeruniform: s.Unit_Beruniform || '',
      kelabPersatuan: s.Kelab_Persatuan || '',
      sukanPermainan: s.Sukan_Permainan || '',
    });
    setStudentFeedback({ status: 'idle' });
    setShowAddModal(true);
  };

  const handleDeleteStudent = async (s) => {
    const isT3 = studentCohort === 'tahun3';
    const ok = await confirm({
      title: isT3 ? 'Padam Rekod Murid Tahun 3?' : 'Padam Rekod Murid?',
      message: `Padam murid "${s.Nama}" daripada senarai aktif${isT3 ? ' Koku Tahun 3' : ''}?`,
      confirmLabel: 'Padam Murid',
      variant: 'danger',
    });
    if (!ok) return;
    setDeletingId(s.ID_Murid);
    try {
      await onSaveAction(isT3 ? 'deleteMuridTahun3' : 'deleteMurid', { id: s.ID_Murid });
      setStudentFeedback({ status: 'idle' });
      showToast(`Rekod ${s.Nama} dipadam.`, 'success');
    } catch (err) {
      showToast(err.message || 'Gagal memadam rekod murid.', 'error');
    } finally {
      setDeletingId('');
    }
  };

  return (
    <>
      <section className="k-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 space-y-3.5">
          {/* Cohort Switcher: Tahap 2 vs Koku Tahun 3 */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50/90 p-0.5">
              {[
                { id: 'tahap2', label: 'Tahap 2 (Tahun 4–6)', count: tahap2Students.length },
                { id: 'tahun3', label: 'Koku Tahun 3', count: tahun3Students.length },
              ].map((c) => {
                const active = studentCohort === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSwitchCohort(c.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                      active ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    <span>{c.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {c.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {studentCohort === 'tahun3' && (
              <span className="text-[11px] font-medium text-slate-500">
                Tab <code className="font-mono bg-slate-100 px-1 rounded">Murid_T3</code> · Maks {TAHUN3_MAX_STUDENTS} murid/unit · Auto-segerak ke Sheets Kehadiran T3
              </span>
            )}
          </div>

          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-bold text-[16px] text-slate-950">
                {studentCohort === 'tahun3' ? 'Pengurusan murid Tahun 3' : 'Pengurusan senarai murid'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#fdf2f3] text-[#a91d26] text-xs font-bold tabular-nums">
                {filteredStudents.length}
              </span>
              <span className="text-xs text-slate-400 tabular-nums ml-1">
                L: {genderCounts.lelaki} · P: {genderCounts.perempuan}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50/80 p-0.5">
                {[
                  { id: 'semua', label: 'Semua' },
                  { id: 'kelas', label: 'Ikut Kelas' },
                  { id: 'unit', label: 'Ikut Unit' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      viewMode === m.id ? 'bg-[#a91d26] text-white shadow-xs' : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  id="admin-student-search"
                  name="adminStudentSearch"
                  type="text"
                  aria-label="Cari nama, kelas atau unit murid"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama, kelas atau unit..."
                  className="k-input pl-8 py-1.5 text-xs"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setModalCohort(studentCohort);
                  setStudentForm(studentCohort === 'tahun3' ? emptyTahun3Student : emptyStudent);
                  setStudentFeedback({ status: 'idle' });
                  setShowAddModal(true);
                }}
                className="k-btn-primary text-xs py-2 px-3.5 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{studentCohort === 'tahun3' ? 'Tambah Murid T3' : 'Tambah Murid'}</span>
              </button>
            </div>
          </div>

          {viewMode === 'kelas' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 max-w-xl">
              {studentCohort === 'tahap2' && (
                <div>
                  <label htmlFor="admin-filter-tahun" className="k-label">Tahun</label>
                  <select
                    id="admin-filter-tahun"
                    name="adminFilterTahun"
                    value={selectedTahun}
                    onChange={(e) => {
                      setSelectedTahun(e.target.value);
                      setSelectedKelas('Semua');
                    }}
                    className="k-input py-1.5 text-xs"
                  >
                    <option value="Semua">Semua Tahun (4, 5 &amp; 6)</option>
                    {tahunList.map((t) => (
                      <option key={t} value={t}>
                        Tahun {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="admin-filter-kelas" className="k-label">Kelas</label>
                <select
                  id="admin-filter-kelas"
                  name="adminFilterKelas"
                  value={selectedKelas}
                  onChange={(e) => setSelectedKelas(e.target.value)}
                  className="k-input py-1.5 text-xs"
                >
                  <option value="Semua">Semua Kelas{studentCohort === 'tahun3' ? ' Tahun 3' : ''}</option>
                  {kelasList
                    .filter((k) => studentCohort === 'tahun3' || selectedTahun === 'Semua' || k.startsWith(selectedTahun))
                    .map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {viewMode === 'unit' && (
            <div className="pt-2 border-t border-slate-100 max-w-md">
              <label htmlFor="admin-filter-unit" className="k-label">Unit Kokurikulum</label>
              <select
                id="admin-filter-unit"
                name="adminFilterUnit"
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className="k-input py-1.5 text-xs font-semibold"
              >
                {CATEGORIES.map((cat) => (
                  <optgroup key={cat.id} label={cat.label}>
                    {(studentCohort === 'tahun3' ? UNITS_TAHUN3 : UNITS)
                      .filter((u) => u.kategori === cat.id)
                      .map((u) => (
                        <option key={u.id} value={u.nama}>
                          {u.nama}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}

          {!showAddModal && studentFeedback.status === 'success' && (
            <SaveFeedbackBanner
              status="success"
              successTitle="Maklumat murid berjaya disimpan"
              successDetail={studentFeedback.detail}
            />
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-[13.5px]">
            <thead className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-[0.06em] border-b border-slate-200/80">
              <tr>
                <th className="py-3.5 px-5 text-left w-12 font-semibold">Bil</th>
                <th className="py-3.5 px-3 text-left font-semibold">Nama Murid</th>
                <th className="py-3.5 px-3 text-left font-semibold">Kelas</th>
                <th className="py-3.5 px-2 text-center font-semibold">Jantina</th>
                <th className="py-3.5 px-3 text-left font-semibold">Unit Beruniform</th>
                <th className="py-3.5 px-3 text-left font-semibold">Kelab &amp; Persatuan</th>
                <th className="py-3.5 px-3 text-left font-semibold">Sukan &amp; Permainan</th>
                <th className="py-3.5 px-5 text-right font-semibold">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    {studentCohort === 'tahun3' && loadingT3 && !t3Db
                      ? 'Memuatkan senarai murid Tahun 3...'
                      : 'Tiada murid ditemui bagi tapisan ini.'}
                  </td>
                </tr>
              ) : (
                pagedStudents.map((s, idx) => {
                  const j = String(s.Jantina || '').toUpperCase();
                  return (
                    <tr key={s.ID_Murid} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 text-slate-400 tabular-nums">
                        {(safeStudentPage - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-3.5 px-3 font-medium text-slate-900">{s.Nama}</td>
                      <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{s.Kelas}</td>
                      <td className="py-3.5 px-2 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            j === 'L'
                              ? 'bg-blue-50 text-blue-700'
                              : j === 'P'
                                ? 'bg-[#fdf2f3] text-[#a91d26]'
                                : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {j === 'L' ? 'Lelaki' : j === 'P' ? 'Perempuan' : s.Jantina || '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-slate-700">{s.Unit_Beruniform || '—'}</td>
                      <td className="py-3.5 px-3 text-slate-700">{s.Kelab_Persatuan || '—'}</td>
                      <td className="py-3.5 px-3 text-slate-700">{s.Sukan_Permainan || '—'}</td>
                      <td className="py-3 px-5 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => handleEditStudent(s)}
                          className="px-2 py-1.5 rounded-lg text-xs font-semibold text-[#a91d26] hover:bg-[#fdf2f3] transition cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === s.ID_Murid}
                          onClick={() => handleDeleteStudent(s)}
                          className="px-2 py-1.5 rounded-lg text-xs font-semibold text-rose-700/80 hover:bg-rose-50 hover:text-red-700 transition cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === s.ID_Murid ? 'Memadam...' : 'Padam'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalStudentPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="tabular-nums">
              Memaparkan {(safeStudentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(safeStudentPage * PAGE_SIZE, filteredStudents.length)} daripada{' '}
              {filteredStudents.length} murid
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeStudentPage <= 1}
                onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                className="k-btn-secondary py-1 px-2.5 text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Sebelum</span>
              </button>
              <span className="px-2 font-semibold tabular-nums">
                {safeStudentPage} / {totalStudentPages}
              </span>
              <button
                type="button"
                disabled={safeStudentPage >= totalStudentPages}
                onClick={() => setStudentPage((p) => Math.min(totalStudentPages, p + 1))}
                className="k-btn-secondary py-1 px-2.5 text-xs"
              >
                <span>Seterusnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={studentForm.idMurid ? 'Kemaskini Maklumat Murid' : 'Tambah Murid Baharu'}
          className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
          onClick={() => !savingStudent && setShowAddModal(false)}
        >
          <form
            onSubmit={handleSaveStudent}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-[15px] text-slate-950">
                {studentForm.idMurid
                  ? `Kemaskini Maklumat Murid${modalCohort === 'tahun3' ? ' Tahun 3' : ''}`
                  : modalCohort === 'tahun3'
                    ? 'Tambah Murid Tahun 3 Baharu'
                    : 'Tambah Murid Baharu'}
              </h3>
              <button
                type="button"
                disabled={savingStudent}
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup modal murid"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <div>
                <label htmlFor="modal-student-nama" className="k-label">Nama Penuh Murid *</label>
                <input
                  id="modal-student-nama"
                  name="nama"
                  type="text"
                  required
                  value={studentForm.nama}
                  onChange={(e) => setStudentForm({ ...studentForm, nama: e.target.value })}
                  className="k-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="modal-student-kelas" className="k-label">Kelas *</label>
                  <input
                    id="modal-student-kelas"
                    name="kelas"
                    type="text"
                    required
                    list="admin-kelas-list"
                    value={studentForm.kelas}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (modalCohort === 'tahun3') {
                        setStudentForm((prev) => ({ ...prev, kelas: val, tahun: '3' }));
                      } else {
                        const autoTahun = (val.match(/^[456]/) || [''])[0];
                        setStudentForm((prev) => ({
                          ...prev,
                          kelas: val,
                          tahun: autoTahun || prev.tahun,
                        }));
                      }
                    }}
                    className="k-input"
                  />
                  <datalist id="admin-kelas-list">
                    {kelasList.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label htmlFor="modal-student-tahun" className="k-label">Tahun</label>
                  {modalCohort === 'tahun3' ? (
                    <input
                      id="modal-student-tahun"
                      name="tahun"
                      type="text"
                      readOnly
                      value="3"
                      className="k-input bg-slate-50 text-slate-600 font-semibold"
                    />
                  ) : (
                    <select
                      id="modal-student-tahun"
                      name="tahun"
                      value={studentForm.tahun}
                      onChange={(e) => setStudentForm({ ...studentForm, tahun: e.target.value })}
                      className="k-input"
                    >
                      <option value="4">4</option>
                      <option value="5">5</option>
                      <option value="6">6</option>
                    </select>
                  )}
                </div>
                <div>
                  <label htmlFor="modal-student-jantina" className="k-label">Jantina</label>
                  <select
                    id="modal-student-jantina"
                    name="jantina"
                    value={studentForm.jantina}
                    onChange={(e) => setStudentForm({ ...studentForm, jantina: e.target.value })}
                    className="k-input"
                  >
                    <option value="L">L</option>
                    <option value="P">P</option>
                  </select>
                </div>
              </div>
              {[
                { key: 'unitBeruniform', label: 'Unit Beruniform', cat: 'Unit Beruniform', field: 'Unit_Beruniform' },
                { key: 'kelabPersatuan', label: 'Kelab & Persatuan', cat: 'Kelab & Persatuan', field: 'Kelab_Persatuan' },
                { key: 'sukanPermainan', label: 'Sukan & Permainan', cat: 'Sukan & Permainan', field: 'Sukan_Permainan' },
              ].map((cfg) => {
                const selectedVal = studentForm[cfg.key];
                const curUnitCount = modalCohort === 'tahun3' && selectedVal ? (tahun3UnitCounts[selectedVal] || 0) : 0;
                const existingStu =
                  modalCohort === 'tahun3' && studentForm.idMurid
                    ? tahun3Students.find((s) => s.ID_Murid === studentForm.idMurid)
                    : null;
                const alreadyInUnit = Boolean(existingStu && existingStu[cfg.field] === selectedVal);
                const nearLimit =
                  modalCohort === 'tahun3' &&
                  Boolean(selectedVal) &&
                  !alreadyInUnit &&
                  curUnitCount >= TAHUN3_MAX_STUDENTS;
                const unitPool = modalCohort === 'tahun3' ? UNITS_TAHUN3 : UNITS;
                const catOptions = unitPool.filter((u) => u.kategori === cfg.cat);
                const hasLegacyUnsupportedUnit =
                  modalCohort === 'tahun3' &&
                  Boolean(selectedVal) &&
                  !catOptions.some((u) => u.nama === selectedVal);
                return (
                  <div key={cfg.key}>
                    <label htmlFor={`modal-student-${cfg.key}`} className="k-label">
                      {cfg.label}
                    </label>
                    <select
                      id={`modal-student-${cfg.key}`}
                      name={cfg.key}
                      value={selectedVal}
                      onChange={(e) => setStudentForm({ ...studentForm, [cfg.key]: e.target.value })}
                      className="k-input"
                    >
                      <option value="">-- Tiada --</option>
                      {hasLegacyUnsupportedUnit && (
                        <option value={selectedVal}>{selectedVal} (Tidak ditawarkan di Tahun 3)</option>
                      )}
                      {catOptions.map((u) => (
                        <option key={u.id} value={u.nama}>
                          {u.nama}
                          {modalCohort === 'tahun3'
                            ? ` (${tahun3UnitCounts[u.nama] || 0}/${TAHUN3_MAX_STUDENTS})`
                            : ''}
                        </option>
                      ))}
                    </select>
                    {hasLegacyUnsupportedUnit && (
                      <p className="text-[11px] font-medium text-[#a91d26] mt-1">
                        Kelab Kerjaya tidak ditawarkan untuk Tahun 3. Sila pilih kelab lain sebelum menyimpan.
                      </p>
                    )}
                    {nearLimit && (
                      <p className="text-[11px] font-medium text-amber-700 mt-1">
                        Perhatian: Unit ini sudah mencapai {curUnitCount}/{TAHUN3_MAX_STUDENTS} murid Tahun 3.
                      </p>
                    )}
                  </div>
                );
              })}
              {studentFeedback.status !== 'idle' && (
                <SaveFeedbackBanner
                  status={studentFeedback.status}
                  savingTitle="Sedang menyimpan maklumat murid..."
                  savingDesc="Menghantar rekod murid ke Google Sheets dan menunggu pengesahan simpanan."
                  successTitle="Maklumat murid berjaya disimpan"
                  successDetail={studentFeedback.detail}
                  errorMessage={studentFeedback.message}
                />
              )}
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={savingStudent}
                onClick={() => setShowAddModal(false)}
                className="k-btn-secondary"
              >
                Batal
              </button>
              <SaveSubmitButton
                saving={savingStudent}
                isError={studentFeedback.status === 'error'}
                label="Simpan"
                className="k-btn-primary"
              />
            </div>
          </form>
        </div>
      )}
    </>
  );
}
