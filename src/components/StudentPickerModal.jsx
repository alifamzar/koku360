import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckSquare, Search, Square, Users, X } from 'lucide-react';
import { UNITS, isStudentInUnit } from '../data/sksjData';

function buildPickedMap(initialSelected = []) {
  const map = {};
  (Array.isArray(initialSelected) ? initialSelected : []).forEach((m) => {
    if (!m) return;
    const id = m.idMurid || m.ID_Murid || m.nama;
    if (!id) return;
    map[id] = {
      idMurid: m.idMurid || m.ID_Murid || id,
      nama: m.nama || m.Nama || '',
      kelas: m.kelas || m.Kelas || '',
      unit: m.unit || m.Unit_Beruniform || '',
    };
  });
  return map;
}

export default function StudentPickerModal({
  open,
  onClose,
  students = [],
  initialSelected = [],
  onConfirm,
  title = 'Pilih Murid',
  defaultUnit = '',
}) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState(defaultUnit ? 'unit' : 'semua');
  const [selectedUnit, setSelectedUnit] = useState(defaultUnit || '');
  const [selectedKelas, setSelectedKelas] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [pickedMap, setPickedMap] = useState(() => buildPickedMap(initialSelected));
  const wasOpenRef = useRef(false);

  // Segerak semula pilihan & tapisan hanya apabila modal baru dibuka (elak reset semasa pengguna sedang memilih)
  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;
    setPickedMap(buildPickedMap(initialSelected));
    setSearch('');
    setSelectedKelas('');
    setFilterMode(defaultUnit ? 'unit' : 'semua');
    setSelectedUnit(defaultUnit || '');
    setVisibleLimit(60);
  }, [open, initialSelected, defaultUnit]);

  useEffect(() => {
    setVisibleLimit(60);
  }, [search, filterMode, selectedUnit, selectedKelas]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const kelasList = useMemo(() => {
    return Array.from(new Set(students.map((s) => s.Kelas).filter(Boolean))).sort();
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (filterMode === 'unit' && selectedUnit) {
        if (!isStudentInUnit(s, selectedUnit)) return false;
      }
      if (filterMode === 'kelas' && selectedKelas && s.Kelas !== selectedKelas) return false;
      if (q) {
        const hay = `${s.Nama} ${s.Kelas} ${s.Unit_Beruniform} ${s.Kelab_Persatuan} ${s.Sukan_Permainan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, filterMode, selectedUnit, selectedKelas, search]);

  if (!open) return null;

  const toPickedObj = (s) => ({
    idMurid: s.ID_Murid,
    nama: s.Nama,
    kelas: s.Kelas,
    unit:
      filterMode === 'unit' && selectedUnit && isStudentInUnit(s, selectedUnit)
        ? selectedUnit
        : s.Unit_Beruniform || s.Kelab_Persatuan || s.Sukan_Permainan || '',
  });

  const toggleOne = (s) => {
    setPickedMap((prev) => {
      const next = { ...prev };
      if (next[s.ID_Murid]) delete next[s.ID_Murid];
      else next[s.ID_Murid] = toPickedObj(s);
      return next;
    });
  };

  const selectAllFiltered = () => {
    setPickedMap((prev) => {
      const next = { ...prev };
      filtered.forEach((s) => {
        next[s.ID_Murid] = toPickedObj(s);
      });
      return next;
    });
  };

  const clearFiltered = () => {
    setPickedMap((prev) => {
      const next = { ...prev };
      filtered.forEach((s) => {
        delete next[s.ID_Murid];
      });
      return next;
    });
  };

  const pickedCount = Object.keys(pickedMap).length;
  const displayedStudents = filtered.slice(0, visibleLimit);
  const remainingCount = Math.max(0, filtered.length - displayedStudents.length);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#fdf2f3] text-[#a91d26] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-bold text-[15px] text-slate-950 leading-tight">{title}</h3>
              <p className="text-xs text-slate-500">
                Tapis mengikut Unit atau Kelas untuk pemilihan pukal (30+ murid serentak)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-zinc-200 bg-zinc-50/70 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              <input
                id="picker-search"
                name="pickerSearch"
                type="text"
                aria-label="Cari nama murid"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama murid..."
                className="k-input pl-9"
              />
            </div>

            <select
              id="picker-filter-mode"
              name="pickerFilterMode"
              aria-label="Mod tapisan murid"
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
              className="k-input"
            >
              <option value="semua">Semua Murid ({students.length})</option>
              <option value="unit">Tapis Ikut Unit</option>
              <option value="kelas">Tapis Ikut Kelas</option>
            </select>

            {filterMode === 'unit' ? (
              <select
                id="picker-unit"
                name="pickerUnit"
                aria-label="Pilih unit kokurikulum"
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className="k-input"
              >
                <option value="">-- Pilih Unit --</option>
                {UNITS.map((u) => (
                  <option key={u.id} value={u.nama}>
                    {u.nama}
                  </option>
                ))}
              </select>
            ) : filterMode === 'kelas' ? (
              <select
                id="picker-kelas"
                name="pickerKelas"
                aria-label="Pilih kelas murid"
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="k-input"
              >
                <option value="">-- Pilih Kelas --</option>
                {kelasList.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center text-xs text-zinc-500 px-2 tabular-nums">
                Memaparkan {filtered.length} murid
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button type="button" onClick={selectAllFiltered} className="k-btn-primary text-xs py-1.5">
                Pilih Semua Ditapis ({filtered.length})
              </button>
              <button type="button" onClick={clearFiltered} className="k-btn-secondary text-xs py-1.5">
                Nyahpilih Ditapis
              </button>
            </div>
            <span className="text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 px-2.5 py-1 rounded-md tabular-nums">
              Dipilih: <strong className="text-zinc-950">{pickedCount}</strong> murid
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              Tiada murid sepadan dengan tapisan ini.
            </div>
          ) : (
            <>
              {displayedStudents.map((s) => {
                const checked = Boolean(pickedMap[s.ID_Murid]);
                return (
                  <button
                    key={s.ID_Murid}
                    type="button"
                    onClick={() => toggleOne(s)}
                    className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition cursor-pointer ${
                      checked ? 'bg-[#fdf2f3]/65' : 'hover:bg-slate-50'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-[#a91d26] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-300 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-semibold text-zinc-900 truncate">{s.Nama}</div>
                      <div className="text-[11.5px] text-zinc-500 truncate">
                        {s.Kelas} · {s.Unit_Beruniform || '-'} · {s.Kelab_Persatuan || '-'} · {s.Sukan_Permainan || '-'}
                      </div>
                    </div>
                  </button>
                );
              })}
              {remainingCount > 0 && (
                <div className="p-3 text-center bg-zinc-50/60">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 60)}
                    className="k-btn-secondary text-xs py-1.5 px-4"
                  >
                    Papar 60 lagi ({remainingCount} murid berbaki)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/70 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPickedMap({})}
            className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
          >
            Kosongkan Semua
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="k-btn-secondary">
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm(Object.values(pickedMap));
                onClose();
              }}
              className="k-btn-primary"
            >
              Sahkan ({pickedCount} Murid)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
