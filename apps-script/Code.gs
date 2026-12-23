/**
 * Timeline Produksi Ringkas - server (Apps Script) untuk halaman web di GitHub Pages.
 * Pasang di sheet "Timeline Produksi 2026 - Ringkas (Job Load & Work Load)":
 * Extensions > Apps Script, tempel file ini, isi Script property OAUTH_CLIENT_ID,
 * lalu Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * Setiap permintaan wajib membawa login Google. Email harus ada di tab "Users" kolom A
 * (pemilik script selalu boleh).
 * @OnlyCurrentDoc
 */

// Range yang boleh DIBACA halaman.
const READ_OK = [
  "'Input Permintaan'!A3:M45", "'Input Stok'!A6:H40", "'Data Master V2'!AH5:AJ60", "LIST!A2:B1000",
  "'Data Master V2'!L32:R37", "Ringkasan!A1:O300", "'Line Produksi New'!A1:O400",
  "'Line Produksi New'!Q4:W29", "'Line Produksi New'!Q34:X53"
];
// Range yang boleh DITULIS (hanya sel input, tidak pernah sel rumus).
const WRITE_OK = {
  "'Input Permintaan'!C3": [1, 1], "'Input Permintaan'!B6:B45": [40, 1], "'Input Permintaan'!E6:K45": [40, 7],
  "'Input Stok'!B6:B40": [35, 1], "'Input Stok'!E6:F40": [35, 2], "'Input Stok'!H6:H40": [35, 1],
  "'Line Produksi New'!Q34:X53": [20, 8]
};

function doGet() {
  return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:20px">Server Timeline Produksi aktif. Buka halaman web Timeline Produksi.</p>')
    .setTitle('Timeline Produksi');
}

function getRanges(list) {
  if (!Array.isArray(list) || !list.length || list.length > 20) throw new Error('Permintaan tidak valid.');
  const ss = SpreadsheetApp.getActive(), out = {};
  list.forEach(a1 => {
    if (READ_OK.indexOf(a1) < 0) throw new Error('Range tidak diizinkan: ' + a1);
    out[a1] = ss.getRange(a1).getDisplayValues();
  });
  return out;
}

function clean_(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  return String(v).slice(0, 300);
}

function setRanges(list) {
  if (!Array.isArray(list) || !list.length || list.length > 6) throw new Error('Permintaan tidak valid.');
  const ss = SpreadsheetApp.getActive();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    list.forEach(item => {
      const a1 = String(item && item.range || ''), vals = item && item.values;
      let rows, cols;
      const aj = a1.match(/^'Data Master V2'!AJ(\d+):AJ(\d+)$/);
      if (aj) {
        const a = +aj[1], b = +aj[2];
        if (a < 5 || b > 60 || b < a) throw new Error('Range kehadiran tidak valid.');
        rows = b - a + 1; cols = 1;
      } else if (WRITE_OK[a1]) { rows = WRITE_OK[a1][0]; cols = WRITE_OK[a1][1]; }
      else throw new Error('Range tidak boleh ditulis: ' + a1);
      if (!Array.isArray(vals) || vals.length !== rows || vals.some(r => !Array.isArray(r) || r.length !== cols))
        throw new Error('Ukuran data tidak cocok untuk ' + a1);
      const rg = ss.getRange(a1), old = rg.getValues();
      const v = vals.map((r, i) => r.map((x, j) => {
        x = clean_(x);
        if (x === null) return old[i][j];                 // null = biarkan isi lama
        if (aj) { x = String(x).toUpperCase(); if (x !== 'Y' && x !== 'T') throw new Error('Kehadiran harus Y atau T.'); }
        if (a1 === "'Input Permintaan'!C3") {
          const m = String(x).match(/^(\d{4})-(\d{2})-(\d{2})$/);
          if (!m) throw new Error('Tanggal permintaan tidak valid.');
          return new Date(+m[1], +m[2] - 1, +m[3]);
        }
        return x;
      }));
      rg.setValues(v);
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return true;
}

// =====================================================================
// Laporan mingguan & bulanan: total raw material dan finish good per tanggal. Hanya membaca.
// Tab "Input Produksi" = salinan otomatis (IMPORTRANGE) sheet DAILY REPORT: kolom A tanggal, E jenis, K kg.
// Bulan yang tidak ada di sana (Oktober 2026) diambil dari tab "Report Harian" (tanggal, raw, finish good).
// =====================================================================
function kg_(v) {
  if (typeof v === 'number') return v;
  const n = Number(String(v || '').trim().replace(/\./g, '').replace(',', '.'));
  return isFinite(n) ? n : 0;
}
function tgl_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  if (typeof v === 'number') return v > 40000 ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : '';
  const m = String(v || '').trim().match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
  return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : '';
}
// Hasil: [["2026-01-01", raw kg, finish good kg], ...] urut tanggal.
function getLaporan() {
  const cache = CacheService.getScriptCache(), hit = cache.get('laporan');
  if (hit) return JSON.parse(hit);
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), hari = {}, bulan = {};
  const inp = ss.getSheetByName('Input Produksi');
  if (!inp || inp.getLastRow() < 2) throw new Error('Tab Input Produksi kosong atau tidak ada.');
  inp.getRange(2, 1, inp.getLastRow() - 1, 11).getValues().forEach(r => {
    const t = tgl_(r[0], tz); if (!t) return;
    const h = hari[t] = hari[t] || [0, 0]; bulan[t.slice(0, 7)] = true;
    if (r[4] === 'Raw Material') h[0] += kg_(r[10]); else if (r[4] === 'Finish Good') h[1] += kg_(r[10]);
  });
  const rep = ss.getSheetByName('Report Harian');
  if (rep && rep.getLastRow() > 1) rep.getRange(2, 1, rep.getLastRow() - 1, 3).getValues().forEach(r => {
    const t = tgl_(r[0], tz); if (!t || bulan[t.slice(0, 7)]) return;
    const h = hari[t] = hari[t] || [0, 0]; h[0] += kg_(r[1]); h[1] += kg_(r[2]);
  });
  const out = Object.keys(hari).sort().filter(t => hari[t][0] || hari[t][1])
    .map(t => [t, Math.round(hari[t][0] * 100) / 100, Math.round(hari[t][1] * 100) / 100]);
  if (!out.length) throw new Error('Data DAILY REPORT belum terbaca.');
  try { cache.put('laporan', JSON.stringify(out), 300); } catch (e) {}
  return out;
}

// =====================================================================
// JSON API (sama seperti StokPas): token login Google dicek ke Google, email harus ada di tab Users.
// Script property OAUTH_CLIENT_ID = Client ID OAuth Web (boleh sama dengan StokPas).
// =====================================================================
const API_FNS = { getRanges: getRanges, setRanges: setRanges, getLaporan: getLaporan };

function doPost(e) {
  let body;
  try { body = JSON.parse(e && e.postData ? e.postData.contents : '{}'); }
  catch (err) { return json_({ ok: false, error: 'Bad request.' }); }
  let email;
  try { email = verifyToken_(String(body.token || '')); }
  catch (err) { return json_({ ok: false, auth: true, error: err.message }); }
  if (!isAllowed_(email)) return json_({ ok: false, auth: true, denied: true,
    error: email + ' belum diizinkan. Minta admin menambahkannya di tab Users.' });
  const fn = API_FNS[String(body.fn || '')];
  if (!fn) return json_({ ok: false, error: 'Unknown action.' });
  try { return json_({ ok: true, result: fn.apply(null, Array.isArray(body.args) ? body.args : []), email: email }); }
  catch (err) { return json_({ ok: false, error: err && err.message ? err.message : String(err) }); }
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function verifyToken_(tok) {
  if (!tok || tok.length > 4096) throw new Error('Silakan login.');
  const clientId = PropertiesService.getScriptProperties().getProperty('OAUTH_CLIENT_ID');
  if (!clientId) throw new Error('Server belum disiapkan: script property OAUTH_CLIENT_ID belum diisi.');
  const key = 'tok:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tok));
  const cache = CacheService.getScriptCache(), hit = cache.get(key);
  if (hit) return hit;
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tok),
    { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Login sudah kedaluwarsa. Silakan login lagi.');
  const t = JSON.parse(res.getContentText()), now = Math.floor(Date.now() / 1000), exp = Number(t.exp) || 0;
  if (t.aud !== clientId) throw new Error('Login untuk aplikasi lain.');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0) throw new Error('Login tidak valid.');
  if (String(t.email_verified) !== 'true' || !t.email) throw new Error('Email Google belum terverifikasi.');
  if (exp <= now + 30) throw new Error('Login sudah kedaluwarsa. Silakan login lagi.');
  const email = String(t.email).toLowerCase();
  cache.put(key, email, Math.min(exp - now - 30, 3000));
  return email;
}
// Tab Users: A Email (judul di baris 1). Isi * untuk semua email, atau @domain.com. Disimpan sementara 5 menit.
function isAllowed_(email) {
  email = String(email || '').toLowerCase();
  if (!email) return false;
  if (email === String(Session.getEffectiveUser().getEmail()).toLowerCase()) return true;
  const cache = CacheService.getScriptCache();
  let list = cache.get('users');
  if (list === null) {
    const sh = SpreadsheetApp.getActive().getSheetByName('Users');
    const n = sh ? sh.getLastRow() - 1 : 0;
    list = n > 0 ? sh.getRange(2, 1, n, 1).getValues().map(r => String(r[0]).trim().toLowerCase()).filter(String).join('\n') : '';
    cache.put('users', list, 300);
  }
  // Baris berisi * = semua email boleh; @domain.com = semua email domain itu.
  const dom = email.slice(email.indexOf('@'));
  return list.split('\n').some(x => x === email || x === '*' || (x.charAt(0) === '@' && x === dom));
}

// Jalankan sekali dari editor Apps Script (pilih testSetup, klik Run, izinkan semua).
function testSetup() {
  const out = [];
  const cid = PropertiesService.getScriptProperties().getProperty('OAUTH_CLIENT_ID');
  out.push('OAUTH_CLIENT_ID: ' + (cid ? 'OK (' + cid.slice(0, 12) + '...)' : 'BELUM DIISI'));
  try {
    const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=test', { muteHttpExceptions: true });
    out.push('Cek login Google: OK (HTTP ' + r.getResponseCode() + ')');
  } catch (e) { out.push('Cek login Google: GAGAL ' + e.message); }
  try { getRanges(READ_OK); out.push('Baca sheet: OK'); } catch (e) { out.push('Baca sheet: GAGAL ' + e.message); }
  try { out.push('Laporan DAILY REPORT: OK, ' + getLaporan().length + ' hari'); } catch (e) { out.push('Laporan DAILY REPORT: GAGAL ' + e.message); }
  const sh = SpreadsheetApp.getActive().getSheetByName('Users');
  out.push('Tab Users: ' + (sh ? Math.max(sh.getLastRow() - 1, 0) + ' email' : 'TIDAK ADA (hanya pemilik yang bisa login)'));
  out.push('Pemilik: ' + Session.getEffectiveUser().getEmail());
  Logger.log(out.join('\n'));
  return out.join('\n');
}
