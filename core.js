/* Pure, testable rules. Existing list identity and rounding intentionally preserved. */
(function (global) {
  'use strict';
  const rates = Object.freeze({ Bike: 3.15, Car: 7.25 });
  const normalize = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  // Do not change: historic RowKeys use trimmed lowercase, not collapsed whitespace.
  function rowKey(row) {
    return [row.DATE, row['Engineer Name'], row['Machine No.']]
      .map(value => String(value || '').trim().toLowerCase()).join('|');
  }
  function numberOrZero(value) {
    if (value === '' || value == null) return 0;
    return Number(value);
  }
  function calculate({ mode, kmText, manualTaText, daType, otherDaText, hotelText }) {
    const km = Number(kmText);
    const validKm = String(kmText ?? '') !== '' && Number.isFinite(km) && km >= 0;
    const isBike = mode === 'Bike';
    const isCar = mode === 'Car';
    const isPerKm = isBike || isCar;
    const applicableRate = rates[mode] ?? null;
    const manualTaRaw = numberOrZero(manualTaText);
    const validManualTa = Number.isFinite(manualTaRaw) && manualTaRaw >= 0;
    const totalTa = isPerKm ? (validKm ? Math.round(km * applicableRate) : 0)
      : (validManualTa ? Math.round(manualTaRaw) : 0);
    const customDa = numberOrZero(otherDaText);
    const validDa = daType !== 'Other' || (Number.isFinite(customDa) && customDa >= 0);
    const daAmount = daType === 'Half' ? 125 : daType === 'Full' ? 250 :
      daType === 'Other' && validDa ? Math.round(customDa) : 0;
    const hotelRaw = numberOrZero(hotelText);
    const validHotel = Number.isFinite(hotelRaw) && hotelRaw >= 0;
    const hotelCharges = validHotel ? Math.round(hotelRaw) : 0;
    return { km, validKm, modeOfTransport: mode, isBike, isCar, isPerKm,
      applicableRate, totalTa, validManualTa, validDa, daType, daAmount,
      hotelCharges, validHotel, totalTaDa: totalTa + daAmount + hotelCharges };
  }
  function createIndex(rows) {
    const machines = new Map(), calls = new Map(), engineers = new Map(), names = new Map();
    const put = (map, key, row) => {
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    };
    for (const row of rows) {
      put(machines, normalize(row['Machine No.']), row);
      put(calls, normalize(row['Call ID']), row);
      const engineer = normalize(row['Engineer Name']);
      put(engineers, engineer, row);
      if (engineer && !names.has(engineer)) names.set(engineer, String(row['Engineer Name']).trim());
    }
    return { rows, machines, calls, engineers,
      names: [...names.values()].sort((a,b)=>a.localeCompare(b)) };
  }
  function search(index, type, query, exactEngineer = false) {
    const value = normalize(query);
    if (!value) return [];
    if (type === 'machine') return index.machines.get(value) || [];
    if (type === 'call') return index.calls.get(value) || [];
    if (type === 'engineer' && exactEngineer) return index.engineers.get(value) || [];
    if (type === 'engineer') {
      const result = [];
      for (const [name, rows] of index.engineers) if (name.includes(value)) result.push(...rows);
      return result;
    }
    return [];
  }
  global.TadaCore = Object.freeze({ rates, normalize, rowKey, calculate, createIndex, search });
})(window);
