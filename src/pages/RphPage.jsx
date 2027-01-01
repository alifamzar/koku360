import React, { useEffect, useState } from 'react';
import { MASA_PRESETS, UNITS } from '../data/sksjData';
import RphWorkspace from '../components/shared/RphWorkspace';

export default function RphPage({ db, initialUnit, onSaveAction, showToast, onDirtyChange }) {
  const [selectedUnit, setSelectedUnit] = useState(initialUnit || UNITS[0].nama);

  useEffect(() => {
    if (initialUnit) setSelectedUnit(initialUnit);
  }, [initialUnit]);

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="k-eyebrow">Pengurusan Mingguan</div>
        <RphWorkspace
          isTahun3={false}
          units={UNITS}
          selectedUnit={selectedUnit}
          onSelectUnit={setSelectedUnit}
          rphList={db.rph || []}
          sessionsList={db.kehadiranSesi || []}
          takwimObj={db.takwim || {}}
          tetapan={db.tetapan || {}}
          masaPresets={MASA_PRESETS}
          defaultMasa={MASA_PRESETS[0]}
          saveActionName="saveRph"
          deleteActionName="deleteRph"
          onSaveAction={onSaveAction}
          showToast={showToast}
          onDirtyChange={onDirtyChange}
        />
      </div>
    </div>
  );
}
