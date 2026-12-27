/* =========================================================================
   BAHAGIAN 1: LALUAN MASUK WEBAPP & KAWALAN AKSES E-MEL
   ========================================================================= */
function doGet() {
  const userEmail = Session.getActiveUser().getEmail().toLowerCase().trim();
  
  if (!userEmail) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif;padding:30px;text-align:center;">' +
      '<h3>Sila Log Masuk Akaun Google</h3>' +
      '<p>Pastikan anda telah log masuk ke akaun Gmail pada pelayar ini dan muat semula halaman.</p></div>'
    ).addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  const userInfo = getUserRole(userEmail);
  if (!userInfo) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif;padding:30px;max-width:500px;margin:40px auto;border:1px solid #fca5a5;background:#fef2f2;border-radius:8px;text-align:center;">' +
      '<h3 style="color:#b91c1c;">Akses Tidak Dibenarkan</h3>' +
      '<p>E-mel Google anda (<b>' + userEmail + '</b>) belum didaftarkan atau tidak aktif dalam sistem klinik.</p>' +
      '<p>Sila berikan alamat e-mel ini kepada Admin klinik untuk didaftarkan.</p></div>'
    ).addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  const template = HtmlService.createTemplateFromFile('Index');
  template.userJson = JSON.stringify(userInfo);
  return template.evaluate()
    .setTitle('Pergerakan Staf Klinik')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function formatDateISO(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  return String(val).trim().substring(0, 10);
}

function getUserRole(email) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Staff');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    const rowEmail = String(data[i][2]).toLowerCase().trim();
    const status = String(data[i][5]).trim();
    if (rowEmail === email && status === 'Aktif') {
      return {
        staffId: String(data[i][0]),
        nama: String(data[i][1]),
        email: rowEmail,
        jawatan: String(data[i][3]),
        role: String(data[i][4]).toUpperCase().trim() // 'ADMIN' atau 'STAFF'
      };
    }
  }
  return null;
}

function requireAdmin() {
  const email = Session.getActiveUser().getEmail().toLowerCase().trim();
  const user = getUserRole(email);
  if (!user || user.role !== 'ADMIN') {
    throw new Error('Akses Ditolak: Fungsi ini hanya untuk ADMIN.');
  }
  return user;
}

/* =========================================================================
   BAHAGIAN 2: PAPARAN JADUAL UTAMA (SEMUA PENGGUNA)
   ========================================================================= */
function getMonthlyBoardData(year, month) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(); // Kekalkan getDB() jika anda guna getDB() sebelum ini
  const ymPrefix = year + '-' + String(month).padStart(2, '0');

  const callerEmail = Session.getActiveUser().getEmail().toLowerCase().trim();
  const caller = getUserRole(callerEmail);
  if (!caller) throw new Error('Pengguna tidak sah.');

  const staffRows = ss.getSheetByName('Staff').getDataRange().getValues();
  const activeStaff = [];
  const archivedStaff = [];
  const emailToStaffId = {};

  for (let i = 1; i < staffRows.length; i++) {
    if (!staffRows[i][0]) continue;
    const cleanMail = String(staffRows[i][2]).toLowerCase().trim();
    const sId = String(staffRows[i][0]);
    emailToStaffId[cleanMail] = sId;

    const item = {
      staffId: sId,
      nama: String(staffRows[i][1]),
      email: cleanMail,
      jawatan: String(staffRows[i][3]),
      role: String(staffRows[i][4]),
      status: String(staffRows[i][5]),
      tarikhMasuk: formatDateISO(staffRows[i][6]),
      tarikhPindah: formatDateISO(staffRows[i][7])
    };
    if (item.status === 'Aktif') {
      activeStaff.push({
        staffId: item.staffId,
        nama: item.nama,
        jawatan: item.jawatan,
        email: caller.role === 'ADMIN' ? item.email : '',
        role: caller.role === 'ADMIN' ? item.role : ''
      });
    } else if (caller.role === 'ADMIN') {
      archivedStaff.push(item);
    }
  }

  const taskRows = ss.getSheetByName('Tasks').getDataRange().getValues();
  const tasks = [];
  for (let i = 1; i < taskRows.length; i++) {
    if (!taskRows[i][1]) continue;
    if (String(taskRows[i][5]) === 'Aktif') {
      tasks.push({
        taskId: String(taskRows[i][0]),
        kod: String(taskRows[i][1]).toUpperCase().trim(),
        nama: String(taskRows[i][2]),
        kategori: String(taskRows[i][3]),
        warna: String(taskRows[i][4] || '#e2e8f0')
      });
    }
  }

  const holRows = ss.getSheetByName('Holidays').getDataRange().getValues();
  const holidays = {};
  for (let i = 1; i < holRows.length; i++) {
    const d = formatDateISO(holRows[i][0]);
    if (d.startsWith(ymPrefix)) {
      holidays[d] = { nama: String(holRows[i][1]), jenis: String(holRows[i][2]) };
    }
  }

  const rosterRows = ss.getSheetByName('Roster_Data').getDataRange().getValues();
  const rosterMap = {};
  for (let i = 1; i < rosterRows.length; i++) {
    const d = formatDateISO(rosterRows[i][1]);
    if (d.startsWith(ymPrefix)) {
      const sesi = String(rosterRows[i][2]).toUpperCase().trim();
      const sId = String(rosterRows[i][3]);
      const kod = String(rosterRows[i][4]).toUpperCase().trim();
      rosterMap[sId + '_' + d + '_' + sesi] = kod;
    }
  }

  // BAHARU: Hantar semua perancangan staf pada bulan ini HANYA jika pemanggil ialah ADMIN
  const plansForAdmin = {};
  if (caller.role === 'ADMIN') {
    const planRows = ss.getSheetByName('Personal_Plan').getDataRange().getValues();
    for (let i = 1; i < planRows.length; i++) {
      const d = formatDateISO(planRows[i][1]);
      if (d.startsWith(ymPrefix)) {
        const sesi = String(planRows[i][2]).toUpperCase().trim();
        const rowEmail = String(planRows[i][3]).toLowerCase().trim();
        const note = String(planRows[i][4] || '').trim();
        const sId = emailToStaffId[rowEmail];
        if (sId && note) {
          plansForAdmin[sId + '_' + d + '_' + sesi] = note;
        }
      }
    }
  }

  return {
    year: Number(year),
    month: Number(month),
    staff: activeStaff,
    archivedStaff: archivedStaff,
    tasks: tasks,
    holidays: holidays,
    roster: rosterMap,
    plans: plansForAdmin
  };
}

/* =========================================================================
   BAHAGIAN 3: FUNGSI KHAS ADMIN (6 FUNGSI UTAMA)
   ========================================================================= */

// Admin #1: Jana Jadual Bulan Baru Kosong (+ Auto-isi Hujung Minggu pilihan)
function generateEmptyMonth(year, month, weekendPattern, clearExisting) {
  requireAdmin();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ymPrefix = year + '-' + String(month).padStart(2, '0');

  // Jika Admin minta kosongkan jadual sedia ada pada bulan tersebut
  if (clearExisting) {
    const rSheet = ss.getSheetByName('Roster_Data');
    const rData = rSheet.getDataRange().getValues();
    for (let i = rData.length - 1; i >= 1; i--) {
      if (formatDateISO(rData[i][1]).startsWith(ymPrefix)) {
        rSheet.deleteRow(i + 1);
      }
    }
  }

  // Auto-tandakan hari hujung minggu bagi bulan tersebut jika dipilih
  // weekendPattern: 'FRI_SAT' (Jumaat/Sabtu), 'SAT_SUN' (Sabtu/Ahad), atau 'NONE'
  if (weekendPattern !== 'NONE') {
    const hSheet = ss.getSheetByName('Holidays');
    const hData = hSheet.getDataRange().getValues();
    const existingDates = new Set();
    for (let i = 1; i < hData.length; i++) {
      existingDates.add(formatDateISO(hData[i][0]));
    }

    const daysInMonth = new Date(year, month, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month - 1, d);
      const dayOfWeek = dateObj.getDay(); // 0=Ahad, 5=Jumaat, 6=Sabtu
      const dateStr = ymPrefix + '-' + String(d).padStart(2, '0');

      let isWeekend = false;
      if (weekendPattern === 'FRI_SAT' && (dayOfWeek === 5 || dayOfWeek === 6)) isWeekend = true;
      if (weekendPattern === 'SAT_SUN' && (dayOfWeek === 6 || dayOfWeek === 0)) isWeekend = true;

      if (isWeekend && !existingDates.has(dateStr)) {
        hSheet.appendRow([dateStr, 'Hujung Minggu', 'Weekend']);
      }
    }
  }
  return { success: true };
}

// Admin #2A: Tambah Staf Baru
function addStaff(nama, email, jawatan, role) {
  requireAdmin();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Staff');
  const cleanEmail = String(email).toLowerCase().trim();
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][2]).toLowerCase().trim() === cleanEmail && data[i][5] === 'Aktif') {
      throw new Error('E-mel ini sudah berdaftar sebagai staf Aktif.');
    }
  }

  const newId = 'STF-' + Utilities.getUuid().slice(0, 6).toUpperCase();
  const today = formatDateISO(new Date());
  sheet.appendRow([newId, nama.trim(), cleanEmail, jawatan.trim(), role || 'STAFF', 'Aktif', today, '']);
  return { success: true, staffId: newId };
}

// Admin #2B: Pindah / Arkibkan Staf (Data lama kekal tersimpan)
function archiveStaff(staffId) {
  const admin = requireAdmin();
  if (admin.staffId === String(staffId)) {
    throw new Error('Anda tidak boleh mengarkibkan akaun Admin anda sendiri.');
  }
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Staff');
  const data = sheet.getDataRange().getValues();
  const today = formatDateISO(new Date());

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(staffId)) {
      sheet.getRange(i + 1, 6).setValue('Arkib');
      sheet.getRange(i + 1, 8).setValue(today);
      return { success: true };
    }
  }
  throw new Error('Rekod staf tidak dijumpai.');
}
// Admin #2C: Kemaskini maklumat Staf sedia ada
function updateStaffInfo(staffId, nama, email, jawatan, role) {
  requireAdmin();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Staff'); // Tukar ke getDB() jika guna getDB()
  const cleanId = String(staffId).trim();
  const cleanEmail = String(email).toLowerCase().trim();
  const cleanRole = String(role || 'STAFF').toUpperCase().trim();
  const data = sheet.getDataRange().getValues();

  if (!nama || !cleanEmail) {
    throw new Error('Nama dan e-mel staf tidak boleh kosong.');
  }

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() !== cleanId) {
      if (String(data[i][2]).toLowerCase().trim() === cleanEmail && String(data[i][5]).trim() === 'Aktif') {
        throw new Error('E-mel ini sudah digunakan oleh staf Aktif lain.');
      }
    }
  }

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === cleanId) {
      // Kolum B(2)=Nama, C(3)=Email, D(4)=Jawatan, E(5)=Role
      sheet.getRange(i + 1, 2, 1, 4).setValues([[
        String(nama).trim(),
        cleanEmail,
        String(jawatan || '').trim(),
        cleanRole
      ]]);
      return { success: true };
    }
  }

  throw new Error('Rekod staf tidak dijumpai untuk dikemas kini.');
}

// Admin #3B: Kemaskini maklumat Jenis Tugasan Harian (Tasks)
function updateTaskType(taskId, kod, nama, kategori, warna) {
  requireAdmin();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tasks'); // Tukar ke getDB() jika guna getDB()
  const cleanId = String(taskId).trim();
  const cleanKod = String(kod || '').toUpperCase().trim();
  const data = sheet.getDataRange().getValues();

  if (!cleanKod || !nama) {
    throw new Error('Kod dan nama tugasan tidak boleh kosong.');
  }

  for (let i = 1; i < data.length; i++) {
    const rowId = String(data[i][0]).trim();
    const rowKod = String(data[i][1]).toUpperCase().trim();
    const rowAktif = String(data[i][5]).trim();
    if (rowId !== cleanId && rowKod === cleanKod && rowAktif === 'Aktif') {
      throw new Error('Kod tugasan ' + cleanKod + ' sudah digunakan oleh tugasan aktif lain.');
    }
  }

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === cleanId) {
      // Kolum B(2)=Kod_Task, C(3)=Nama_Task, D(4)=Kategori, E(5)=Warna_Hex
      sheet.getRange(i + 1, 2, 1, 4).setValues([[
        cleanKod,
        String(nama).trim(),
        String(kategori || 'Kerja').trim(),
        String(warna || '#e2e8f0').trim()
      ]]);
      return { success: true };
    }
  }

  throw new Error('Rekod tugasan tidak dijumpai untuk dikemas kini.');
}

// Admin #3: Tambah & Buang Jenis Task
function addTaskType(kod, nama, kategori, warna) {
  requireAdmin();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tasks');
  const cleanKod = String(kod).toUpperCase().trim();
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][1]).toUpperCase().trim() === cleanKod && data[i][5] === 'Aktif') {
      throw new Error('Kod tugasan ' + cleanKod + ' sudah wujud.');
    }
  }
  const id = 'TSK-' + Utilities.getUuid().slice(0, 5).toUpperCase();
  sheet.appendRow([id, cleanKod, nama.trim(), kategori, warna || '#e2e8f0', 'Aktif']);
  return { success: true };
}

function removeTaskType(kod) {
  requireAdmin();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tasks');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][1]).toUpperCase().trim() === String(kod).toUpperCase().trim()) {
      sheet.getRange(i + 1, 6).setValue('Tidak Aktif');
      return { success: true };
    }
  }
  return { success: false };
}

// Admin #4: Tambah & Buang Tarikh Cuti Umum / Hujung Minggu
function saveHoliday(dateStr, namaCuti, jenis) {
  requireAdmin();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Holidays');
  const target = formatDateISO(dateStr);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (formatDateISO(data[i][0]) === target) {
      sheet.getRange(i + 1, 2, 1, 2).setValues([[namaCuti, jenis]]);
      return { success: true };
    }
  }
  sheet.appendRow([target, namaCuti, jenis]);
  return { success: true };
}

function deleteHoliday(dateStr) {
  requireAdmin();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Holidays');
  const target = formatDateISO(dateStr);
  const data = sheet.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) {
    if (formatDateISO(data[i][0]) === target) {
      sheet.deleteRow(i + 1);
    }
  }
  return { success: true };
}

// Admin #5: Tetapkan Tugasan Harian dari Jadual Utama
function saveRosterCell(date, session, staffId, taskCode) {
  const admin = requireAdmin();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Roster_Data');
    const data = sheet.getDataRange().getValues();
    const targetDate = formatDateISO(date);
    const targetSession = String(session).toUpperCase().trim();
    const cleanTask = taskCode ? String(taskCode).toUpperCase().trim() : '';
    const now = new Date();

    for (let i = 1; i < data.length; i++) {
      if (
        formatDateISO(data[i][1]) === targetDate &&
        String(data[i][2]).toUpperCase().trim() === targetSession &&
        String(data[i][3]) === String(staffId)
      ) {
        if (cleanTask === '') {
          sheet.deleteRow(i + 1);
          return { success: true };
        }
        sheet.getRange(i + 1, 5, 1, 3).setValues([[cleanTask, admin.email, now]]);
        return { success: true };
      }
    }

    if (cleanTask !== '') {
      const recId = 'REC-' + Utilities.getUuid().slice(0, 8);
      sheet.appendRow([recId, targetDate, targetSession, String(staffId), cleanTask, admin.email, now]);
    }
    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Pre-assigns a task for an entire month for a specific staff member,
 * skipping weekends and public holidays listed in the Holidays sheet.
 *
 * @param {number} year The target year.
 * @param {number} month The target month (1-12).
 * @param {string} staffId The staff ID to assign.
 * @param {string} taskCode The task code to assign.
 * @param {string} sessionMode 'BOTH', 'AM', or 'PM'.
 * @param {boolean} overwriteExisting Whether to overwrite existing assigned cells.
 * @returns {{success: boolean, assignedCount: number, skippedHolidays: number, skippedExisting: number}}
 */
function assignTaskWholeMonth(year, month, staffId, taskCode, sessionMode, overwriteExisting) {
  const admin = requireAdmin();
  const cleanStaffId = String(staffId || '').trim();
  const cleanTask = String(taskCode || '').toUpperCase().trim();
  if (!cleanStaffId) throw new Error('Sila pilih staf.');
  if (!cleanTask) throw new Error('Sila pilih kod tugasan.');

  const mode = String(sessionMode || 'BOTH').toUpperCase().trim();
  const sessions = mode === 'AM' ? ['AM'] : (mode === 'PM' ? ['PM'] : ['AM', 'PM']);
  const shouldOverwrite = overwriteExisting !== false;

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const ymPrefix = Number(year) + '-' + String(Number(month)).padStart(2, '0');

    const holRows = ss.getSheetByName('Holidays').getDataRange().getValues();
    const holidayDates = new Set();
    for (let i = 1; i < holRows.length; i++) {
      const d = formatDateISO(holRows[i][0]);
      if (d.startsWith(ymPrefix)) {
        holidayDates.add(d);
      }
    }

    const rSheet = ss.getSheetByName('Roster_Data');
    const rData = rSheet.getDataRange().getValues();
    const existingRowMap = {};
    for (let i = 1; i < rData.length; i++) {
      const d = formatDateISO(rData[i][1]);
      if (d.startsWith(ymPrefix) && String(rData[i][3]).trim() === cleanStaffId) {
        const s = String(rData[i][2]).toUpperCase().trim();
        existingRowMap[d + '_' + s] = i + 1;
      }
    }

    const daysInMonth = new Date(Number(year), Number(month), 0).getDate();
    const now = new Date();
    const newRows = [];
    let assignedCount = 0;
    let skippedHolidays = 0;
    let skippedExisting = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = ymPrefix + '-' + String(d).padStart(2, '0');
      if (holidayDates.has(dateStr)) {
        skippedHolidays++;
        continue;
      }

      sessions.forEach(sesi => {
        const key = dateStr + '_' + sesi;
        const existingRowIdx = existingRowMap[key];
        if (existingRowIdx) {
          if (shouldOverwrite) {
            rSheet.getRange(existingRowIdx, 5, 1, 3).setValues([[cleanTask, admin.email, now]]);
            assignedCount++;
          } else {
            skippedExisting++;
          }
        } else {
          const recId = 'REC-' + Utilities.getUuid().slice(0, 8);
          newRows.push([recId, dateStr, sesi, cleanStaffId, cleanTask, admin.email, now]);
          assignedCount++;
        }
      });
    }

    if (newRows.length > 0) {
      rSheet.getRange(rSheet.getLastRow() + 1, 1, newRows.length, 7).setValues(newRows);
    }

    console.log(`assignTaskWholeMonth: ${cleanStaffId} -> ${cleanTask} (${ymPrefix}), assigned=${assignedCount}, skippedHolidays=${skippedHolidays}`);
    return {
      success: true,
      assignedCount: assignedCount,
      skippedHolidays: skippedHolidays,
      skippedExisting: skippedExisting
    };
  } finally {
    lock.releaseLock();
  }
}

// Admin #6: Lihat Statistik Semua Staf (termasuk pilihan tapis Bulan atau Keseluruhan Tahun)
function getAllStaffStats(year, monthFilter) {

  requireAdmin();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const prefix = monthFilter === 'ALL'
    ? String(year) + '-'
    : year + '-' + String(monthFilter).padStart(2, '0');

  const staffRows = ss.getSheetByName('Staff').getDataRange().getValues();
  const staffMap = {};
  for (let i = 1; i < staffRows.length; i++) {
    if (!staffRows[i][0]) continue;
    staffMap[String(staffRows[i][0])] = {
      staffId: String(staffRows[i][0]),
      nama: String(staffRows[i][1]),
      status: String(staffRows[i][5]),
      counts: {}
    };
  }

  const taskSet = new Set();
  const rosterRows = ss.getSheetByName('Roster_Data').getDataRange().getValues();
  for (let i = 1; i < rosterRows.length; i++) {
    const d = formatDateISO(rosterRows[i][1]);
    if (d.startsWith(prefix)) {
      const sId = String(rosterRows[i][3]);
      const kod = String(rosterRows[i][4]).toUpperCase().trim();
      if (staffMap[sId] && kod) {
        taskSet.add(kod);
        staffMap[sId].counts[kod] = (staffMap[sId].counts[kod] || 0) + 1;
      }
    }
  }

  return {
    taskCodes: Array.from(taskSet).sort(),
    rows: Object.values(staffMap)
  };
}

/* =========================================================================
   BAHAGIAN 4: FUNGSI PERIBADI STAF (PERANCANGAN, STATISTIK & MC/CUTI/EL)
   ========================================================================= */
function getMyPersonalData(year, month) {
  const email = Session.getActiveUser().getEmail().toLowerCase().trim();
  const user = getUserRole(email);
  if (!user) throw new Error('Akses tidak sah.');

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const yearPrefix = String(year) + '-';
  const ymPrefix = year + '-' + String(month).padStart(2, '0');

  // 1. Ambil Perancangan Peribadi bulan semasa
  const planRows = ss.getSheetByName('Personal_Plan').getDataRange().getValues();
  const myPlans = {};
  for (let i = 1; i < planRows.length; i++) {
    const rowEmail = String(planRows[i][3]).toLowerCase().trim();
    const d = formatDateISO(planRows[i][1]);
    if (rowEmail === email && d.startsWith(ymPrefix)) {
      const sesi = String(planRows[i][2]).toUpperCase().trim();
      myPlans[d + '_' + sesi] = String(planRows[i][4]);
    }
  }

  // 2. Kira Statistik Sendiri & Senarai MC / CUTI / EL mengikut tahun dipilih
  const rosterRows = ss.getSheetByName('Roster_Data').getDataRange().getValues();
  const statsMonthly = {};
  const statsYearly = {};
  const leaveByDate = {};
  const leaveCodes = ['MC', 'CUTI', 'EL'];

  for (let i = 1; i < rosterRows.length; i++) {
    if (String(rosterRows[i][3]) !== user.staffId) continue;
    const d = formatDateISO(rosterRows[i][1]);
    const sesi = String(rosterRows[i][2]).toUpperCase().trim();
    const kod = String(rosterRows[i][4]).toUpperCase().trim();

    if (d.startsWith(yearPrefix) && kod) {
      statsYearly[kod] = (statsYearly[kod] || 0) + 1;
      if (d.startsWith(ymPrefix)) {
        statsMonthly[kod] = (statsMonthly[kod] || 0) + 1;
      }
      if (leaveCodes.includes(kod)) {
        const key = d + '_' + kod;
        if (!leaveByDate[key]) leaveByDate[key] = { tarikh: d, jenis: kod, sesiList: [] };
        leaveByDate[key].sesiList.push(sesi);
      }
    }
  }

  const leaveRecords = Object.values(leaveByDate)
    .map(item => {
      const full = item.sesiList.includes('AM') && item.sesiList.includes('PM');
      return {
        tarikh: item.tarikh,
        jenis: item.jenis,
        sesi: full ? 'Hari Penuh (AM & PM)' : item.sesiList[0],
        hari: full ? 1.0 : 0.5
      };
    })
    .sort((a, b) => a.tarikh.localeCompare(b.tarikh));

  return {
    personalPlans: myPlans,
    statsBulanan: statsMonthly,
    statsTahunan: statsYearly,
    senaraiCutiMC: leaveRecords
  };
}

function saveMyPersonalPlan(dateStr, session, note) {
  const email = Session.getActiveUser().getEmail().toLowerCase().trim();
  const user = getUserRole(email);
  if (!user) throw new Error('Akses tidak sah.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Personal_Plan');
    const data = sheet.getDataRange().getValues();
    const targetDate = formatDateISO(dateStr);
    const targetSesi = String(session).toUpperCase().trim();
    const cleanNote = note ? String(note).trim() : '';
    const now = new Date();

    for (let i = 1; i < data.length; i++) {
      if (
        formatDateISO(data[i][1]) === targetDate &&
        String(data[i][2]).toUpperCase().trim() === targetSesi &&
        String(data[i][3]).toLowerCase().trim() === email
      ) {
        if (cleanNote === '') {
          sheet.deleteRow(i + 1);
          return { success: true };
        }
        sheet.getRange(i + 1, 5, 1, 2).setValues([[cleanNote, now]]);
        return { success: true };
      }
    }

    if (cleanNote !== '') {
      const id = 'PLN-' + Utilities.getUuid().slice(0, 8);
      sheet.appendRow([id, targetDate, targetSesi, email, cleanNote, now]);
    }
    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

// BAHARU (Admin): Tetapkan CUTI / EL / MC atau tugasan untuk SEHARI PENUH (AM & PM serentak)
function saveRosterFullDay(date, staffId, taskCode) {
  const admin = requireAdmin();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Roster_Data'); // Tukar ke getDB() jika guna getDB()
    const targetDate = formatDateISO(date);
    const cleanTask = taskCode ? String(taskCode).toUpperCase().trim() : '';
    const now = new Date();

    ['AM', 'PM'].forEach(targetSession => {
      const data = sheet.getDataRange().getValues();
      let found = false;
      for (let i = data.length - 1; i >= 1; i--) {
        if (
          formatDateISO(data[i][1]) === targetDate &&
          String(data[i][2]).toUpperCase().trim() === targetSession &&
          String(data[i][3]) === String(staffId)
        ) {
          found = true;
          if (cleanTask === '') {
            sheet.deleteRow(i + 1);
          } else {
            sheet.getRange(i + 1, 5, 1, 3).setValues([[cleanTask, admin.email, now]]);
          }
          break;
        }
      }
      if (!found && cleanTask !== '') {
        const recId = 'REC-' + Utilities.getUuid().slice(0, 8);
        sheet.appendRow([recId, targetDate, targetSession, String(staffId), cleanTask, admin.email, now]);
      }
    });

    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

// BAHARU (Staf): Simpan Perancangan Peribadi SEHARI PENUH (AM & PM serentak, cth: CUTI / EL / MC)
function saveMyPersonalPlanFullDay(dateStr, note) {
  const email = Session.getActiveUser().getEmail().toLowerCase().trim();
  const user = getUserRole(email);
  if (!user) throw new Error('Akses tidak sah.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Personal_Plan'); // Tukar ke getDB() jika guna getDB()
    const targetDate = formatDateISO(dateStr);
    const cleanNote = note ? String(note).trim() : '';
    const now = new Date();

    ['AM', 'PM'].forEach(targetSesi => {
      const data = sheet.getDataRange().getValues();
      let found = false;
      for (let i = data.length - 1; i >= 1; i--) {
        if (
          formatDateISO(data[i][1]) === targetDate &&
          String(data[i][2]).toUpperCase().trim() === targetSesi &&
          String(data[i][3]).toLowerCase().trim() === email
        ) {
          found = true;
          if (cleanNote === '') {
            sheet.deleteRow(i + 1);
          } else {
            sheet.getRange(i + 1, 5, 1, 2).setValues([[cleanNote, now]]);
          }
          break;
        }
      }
      if (!found && cleanNote !== '') {
        const id = 'PLN-' + Utilities.getUuid().slice(0, 8);
        sheet.appendRow([id, targetDate, targetSesi, email, cleanNote, now]);
      }
    });

    return { success: true };
  } finally {
    lock.releaseLock();
  }
}
