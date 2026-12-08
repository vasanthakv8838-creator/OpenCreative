(function(root){
  "use strict";
  const MAX_TEXT = 20 * 1024 * 1024;
  const MAX_ITEMS = 100000;
  const RECOVERY_SUFFIX = ":recovery-v1";
  function validate(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Backup must contain a JSON object.");
    const doc = value.doc;
    if (!doc || typeof doc !== "object" || typeof doc.title !== "string" || typeof doc.html !== "string") throw new Error("Backup document data is missing or invalid.");
    for (const key of ["tasks","notes","events","responses"]) {
      if (!Array.isArray(value[key])) throw new Error("Backup section " + key + " is missing or invalid.");
      if (value[key].length > MAX_ITEMS) throw new Error("Backup section " + key + " contains too many records.");
    }
    if (!Array.isArray(value.sheet) || value.sheet.length > 1048576) throw new Error("Backup spreadsheet data is missing or invalid.");
    let cellCount = 0;
    for (const row of value.sheet) {
      if (!Array.isArray(row) || row.length > 16384) throw new Error("Backup contains an invalid spreadsheet row.");
      cellCount += row.length;
      if (cellCount > 1000000) throw new Error("Backup spreadsheet exceeds the supported cell safety limit.");
      for (const cell of row) if (cell !== null && !["string","number","boolean"].includes(typeof cell)) throw new Error("Backup contains an unsupported cell value.");
    }
    if (value.sheets !== undefined) {
      if (!Array.isArray(value.sheets) || value.sheets.length > 50) throw new Error("Backup contains an invalid worksheet collection.");
      for (const sheet of value.sheets) {
        if (!sheet || typeof sheet !== "object" || !Array.isArray(sheet.cells) || sheet.cells.length > 5000) throw new Error("Backup contains an invalid worksheet.");
        let count = 0;
        for (const row of sheet.cells) { if (!Array.isArray(row) || row.length > 256) throw new Error("Backup contains an invalid worksheet row."); count += row.length; }
        if (count > 250000) throw new Error("A worksheet exceeds the supported cell safety limit.");
      }
    }
    if (!value.form || typeof value.form !== "object") throw new Error("Backup form settings are missing or invalid.");
    return value;
  }
  function parse(text) {
    if (typeof text !== "string" || text.length > MAX_TEXT) throw new Error("Backup is too large or is not text.");
    const parsed = JSON.parse(text);
    const data = parsed && parsed.app === "OpenCreative" && parsed.backupVersion === 1 ? parsed.data : parsed;
    return validate(data);
  }
  function serialize(data) {
    validate(data);
    return JSON.stringify({app:"OpenCreative",backupVersion:1,exportedAt:new Date().toISOString(),data:data},null,2);
  }
  function saveRecovery(key, raw) {
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    validate(parsed);
    root.localStorage.setItem(key + RECOVERY_SUFFIX, JSON.stringify({savedAt:new Date().toISOString(),data:parsed}));
    return true;
  }
  function readRecovery(key) {
    const raw = root.localStorage.getItem(key + RECOVERY_SUFFIX);
    if (!raw) return null;
    const wrapper = JSON.parse(raw);
    return validate(wrapper && wrapper.data);
  }
  root.OpenCreativeBackup = Object.freeze({validate,parse,serialize,saveRecovery,readRecovery});
})(typeof window !== "undefined" ? window : globalThis);
