<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <?!= include('Stylesheet'); ?>
</head>
<body>

<!-- Bar Navigasi Atas -->
<nav class="navbar navbar-dark bg-dark px-3 py-2 shadow-sm flex-wrap gap-2">
  <div class="d-flex align-items-center gap-2">
    <span class="navbar-brand mb-0 h6 fw-bold">🏥 Pergerakan Staf Klinik</span>
  </div>
  <div class="text-light small ms-auto">
    <span id="userBadge" class="badge bg-primary me-1"></span>
    <span id="userNameDisplay" class="fw-semibold"></span>
  </div>
</nav>

<div class="container-fluid py-3">
  <!-- Kawalan Bulan/Tahun & Tab Navigasi -->
  <div class="row g-2 align-items-center mb-3">
    <div class="col-12 col-md-auto d-flex flex-wrap gap-2 align-items-center">
      <select id="selMonth" class="form-select form-select-sm flex-grow-1 flex-sm-grow-0" style="min-width:120px;width:auto;"></select>
      <select id="selYear" class="form-select form-select-sm flex-grow-1 flex-sm-grow-0" style="min-width:90px;width:auto;"></select>
      <button class="btn btn-sm btn-primary" onclick="loadAll()">Muat</button>
      <button class="btn btn-sm btn-outline-secondary" onclick="scrollToToday()">Hari Ini</button>
    </div>

    <div class="col-12 col-md-auto ms-md-auto">
      <ul class="nav nav-pills nav-fill small flex-nowrap overflow-auto pb-1" id="mainTabs">
        <li class="nav-item"><button class="nav-link active py-2 px-3" onclick="switchTab('board', this)">Jadual Utama</button></li>
        <li class="nav-item"><button class="nav-link py-2 px-3" onclick="switchTab('personal', this)">Ruang Peribadi Saya</button></li>
        <li class="nav-item admin-only d-none"><button class="nav-link py-2 px-3" onclick="switchTab('adminStats', this)">Statistik Semua Staf</button></li>
        <li class="nav-item admin-only d-none"><button class="nav-link py-2 px-3" onclick="switchTab('adminConfig', this)">Tetapan Admin</button></li>
      </ul>
    </div>
  </div>

  <div id="loadingIndicator" class="alert alert-info py-2 small">Memuatkan data terkini...</div>

 <!-- TAB 1: JADUAL MATRIKS UTAMA (SEMUA STAF) -->
  <div id="tab-board" class="tab-section">
    <!-- Baris Tapisan Jawatan, Carian Nama & Butang Cetak -->
    <div class="row g-2 align-items-center mb-2">
      <div class="col-12 col-sm-6 col-md-4 col-lg-3">
        <input type="text" id="searchStaffName" class="form-control form-control-sm"
          placeholder="🔍 Cari nama anggota..." oninput="renderBoard()">
      </div>
      <div class="col-12 col-sm-6 col-md-4 col-lg-3">
        <select id="filterJawatan" class="form-select form-select-sm" onchange="renderBoard()">
          <option value="ALL">Semua Jawatan</option>
        </select>
      </div>
      <div class="col-12 col-lg-6 d-flex flex-wrap justify-content-lg-end align-items-center gap-2 small">
        <div class="form-check form-switch mb-0">
          <input class="form-check-input" type="checkbox" id="toggleWeekend" checked onchange="onHolidayToggleChange()">
          <label class="form-check-label text-dark" for="toggleWeekend">
            <span class="badge border" style="background:#f1f5f9;color:#334155;">Hujung Minggu</span>
          </label>
        </div>

        <div class="form-check form-switch mb-0">
          <input class="form-check-input" type="checkbox" id="togglePublic" checked onchange="onHolidayToggleChange()">
          <label class="form-check-label text-dark" for="togglePublic">
            <span class="badge border" style="background:#fee2e2;color:#991b1b;">Cuti Umum</span>
          </label>
        </div>

        <button class="btn btn-sm btn-dark" onclick="printMonthlyRoster()">
          🖨️ Cetak / Simpan PDF (A4)
        </button>
      </div>
    </div>

    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
      <div class="btn-group btn-group-sm" role="group" aria-label="Mod Paparan Jadual">
        <button type="button" id="btnViewMatrix" class="btn btn-outline-primary active" onclick="setBoardView('matrix')">Jadual Matriks</button>
        <button type="button" id="btnViewDaily" class="btn btn-outline-primary" onclick="setBoardView('daily')">Kad Harian</button>
      </div>

      <div id="dailyControls" class="d-none d-flex align-items-center gap-1 flex-grow-1 flex-sm-grow-0">
        <button type="button" class="btn btn-sm btn-outline-secondary" onclick="changeDailyDate(-1)" aria-label="Hari Sebelum">◀</button>
        <select id="dailyDateSelect" class="form-select form-select-sm flex-grow-1" style="min-width:165px;" onchange="onDailyDateChange()"></select>
        <button type="button" class="btn btn-sm btn-outline-secondary" onclick="changeDailyDate(1)" aria-label="Hari Berikut">▶</button>
      </div>
    </div>

    <div class="d-flex flex-wrap justify-content-between align-items-center gap-1 mb-2 small text-muted">
      <span id="adminHint">Paparan jadual pergerakan harian sesi AM dan PM.</span>
      <span id="boardStaffCount" class="fw-semibold"></span>
    </div>

    <div class="roster-wrapper" id="rosterWrapper">
      <table class="roster-table" id="rosterTable"></table>
    </div>

    <div id="dailyCardView" class="d-none"></div>
  </div>

  <!-- TAB 2: RUANG PERIBADI STAF (PERANCANGAN AM/PM, STATISTIK SENDIRI & SENARAI MC/CUTI/EL) -->
  <div id="tab-personal" class="tab-section d-none">
    <div class="row g-3">
      <!-- Kiri: Perancangan Peribadi Mengikut Hari (AM/PM) -->
      <div class="col-lg-7">
        <div class="card shadow-sm">
          <div class="card-header bg-white fw-bold">Perancangan Peribadi Saya (Bulan Dipilih)</div>
          <div class="card-body p-0 personal-plan-scroll" style="max-height:65vh;overflow-y:auto;">
            <div class="table-responsive">
              <table class="table table-sm table-bordered mb-0 align-middle personal-plan-table">
                <thead class="table-light sticky-top">
                  <tr>
                    <th style="width:105px;">Tarikh</th>
                    <th style="width:135px;">Set Sehari</th>
                    <th>Perancangan AM</th>
                    <th>Perancangan PM</th>
                  </tr>
                </thead>
                <tbody id="personalPlanBody"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <!-- Kanan: Statistik Sendiri & Rekod MC/CUTI/EL Mengikut Tahun -->
      <div class="col-lg-5">
        <div class="card shadow-sm mb-3">
          <div class="card-header bg-white fw-bold">Statistik Tugasan Saya</div>
          <div class="card-body" id="myStatsBox"></div>
        </div>

        <div class="card shadow-sm">
          <div class="card-header bg-white fw-bold d-flex justify-content-between align-items-center">
            <span>Senarai Tarikh MC / CUTI / EL</span>
            <span class="badge bg-secondary" id="leaveYearLabel"></span>
          </div>
          <div class="card-body p-2" id="myLeaveBox"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- TAB 3: STATISTIK SEMUA STAF (ADMIN SAHAJA) -->
  <div id="tab-adminStats" class="tab-section d-none">
    <div class="card shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span class="fw-bold">Statistik Keseluruhan Staf Mengikut Jenis Tugasan</span>
        <select id="statsScope" class="form-select form-select-sm" style="width:auto;min-width:180px;" onchange="loadAdminStats()">
          <option value="MONTH">Bulan Dipilih Sahaja</option>
          <option value="ALL">Keseluruhan Tahun Dipilih</option>
        </select>
      </div>
      <div class="card-body table-responsive" id="adminStatsContainer"></div>
    </div>
  </div>

  <!-- TAB 4: PANEL TETAPAN ADMIN (JANA BULAN, STAF & ARKIB, TASK, CUTI) -->
  <div id="tab-adminConfig" class="tab-section d-none">
    <div class="row g-3">
      <!-- 1. Jana Jadual Bulan Baru -->
      <div class="col-md-6">
        <div class="card shadow-sm h-100">
          <div class="card-header bg-white fw-bold">1. Jana Jadual Bulan Baru</div>
          <div class="card-body">
            <p class="small text-muted">Menyediakan jadual bulan yang dipilih pada penapis di atas serta menandakan hujung minggu secara automatik.</p>
            <label class="form-label small">Tetapan Hari Hujung Minggu:</label>
            <select id="weekendPattern" class="form-select form-select-sm mb-2">
              <option value="FRI_SAT">Jumaat & Sabtu (Kelantan/Terengganu/Kedah)</option>
              <option value="SAT_SUN">Sabtu & Ahad</option>
              <option value="NONE">Jangan tanda automatik</option>
            </select>
            <div class="form-check mb-3">
              <input class="form-check-input" type="checkbox" id="chkClearMonth">
              <label class="form-check-label small text-danger" for="chkClearMonth">Kosongkan semua tugasan sedia ada pada bulan ini</label>
            </div>
            <button class="btn btn-sm btn-primary" onclick="runGenerateMonth()">Jana Bulan Ini</button>
          </div>
        </div>
      </div>

      <!-- 2. Urus Cuti Umum & Hujung Minggu -->
      <div class="col-md-6">
        <div class="card shadow-sm h-100">
          <div class="card-header bg-white fw-bold">2. Tambah / Buang Cuti Umum & Hujung Minggu</div>
          <div class="card-body">
            <div class="row g-2 mb-2">
              <div class="col-12 col-sm-5"><input type="date" id="holDate" class="form-control form-control-sm"></div>
              <div class="col-7 col-sm-4"><input type="text" id="holName" class="form-control form-control-sm" placeholder="Nama Cuti"></div>
              <div class="col-5 col-sm-3">
                <select id="holType" class="form-select form-select-sm">
                  <option value="Public">Cuti Umum</option>
                  <option value="Weekend">Hujung Minggu</option>
                </select>
              </div>
            </div>
            <button class="btn btn-sm btn-success mb-2" onclick="addHolidayUI()">Simpan Tarikh Cuti</button>
            <div id="holidayListAdmin" class="small border rounded p-2" style="max-height:130px;overflow-y:auto;"></div>
          </div>
        </div>
      </div>

      <!-- 3. Urus Jenis Tugasan (Tasks) -->
      <div class="col-md-6">
        <div class="card shadow-sm h-100">
          <div class="card-header bg-white fw-bold">3. Jenis Tugasan Harian (Tasks)</div>
          <div class="card-body">
            <div class="row g-2 mb-2">
              <div class="col-4 col-sm-3"><input type="text" id="tskKod" class="form-control form-control-sm" placeholder="Kod (OPD)"></div>
              <div class="col-8 col-sm-4"><input type="text" id="tskNama" class="form-control form-control-sm" placeholder="Nama Penuh"></div>
              <div class="col-8 col-sm-3">
                <select id="tskKat" class="form-select form-select-sm">
                  <option value="Kerja">Kerja</option>
                  <option value="Luar">Luar/Kursus</option>
                  <option value="Cuti">Cuti/MC</option>
                </select>
              </div>
              <div class="col-4 col-sm-2"><input type="color" id="tskWarna" class="form-control form-control-sm form-control-color w-100" value="#dbeafe"></div>
            </div>
            <button class="btn btn-sm btn-success mb-2" onclick="addTaskUI()">Tambah Task</button>
            <div id="taskListAdmin" class="d-flex flex-wrap gap-1 mt-2"></div>
          </div>
        </div>
      </div>

      <!-- 4. Urus Staf Aktif & Senarai Staf Pindah (Arkib) -->
      <div class="col-md-6">
        <div class="card shadow-sm h-100">
          <div class="card-header bg-white fw-bold">4. Pengurusan Staf & Arkib Staf Pindah</div>
          <div class="card-body">
            <div class="row g-2 mb-2">
              <div class="col-12 col-sm-4"><input type="text" id="stfNama" class="form-control form-control-sm" placeholder="Nama Staf"></div>
              <div class="col-12 col-sm-4"><input type="email" id="stfEmail" class="form-control form-control-sm" placeholder="email@gmail.com"></div>
              <div class="col-12 col-sm-4"><input type="text" id="stfJawatan" class="form-control form-control-sm" placeholder="Jawatan (JM/PPP)"></div>
              <div class="col-6">
                <select id="stfRole" class="form-select form-select-sm">
                  <option value="STAFF">STAFF Biasa</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div class="col-6"><button class="btn btn-sm btn-success w-100" onclick="addStaffUI()">+ Tambah Staf</button></div>
            </div>
            <hr class="my-2">
            <div class="fw-semibold small mb-1">Staf Aktif Semasa:</div>
            <div id="activeStaffAdmin" class="small border rounded p-2 mb-2" style="max-height:130px;overflow-y:auto;"></div>
            <div class="fw-semibold small mb-1 text-secondary">Ruangan Staf Pindah / Arkib (Rekod Lama Kekal):</div>
            <div id="archivedStaffAdmin" class="small border rounded p-2 bg-light" style="max-height:110px;overflow-y:auto;"></div>
          </div>
        </div>
      </div>

      <!-- 5. Tetapkan Tugasan Sebulan Penuh (Kecuali Hujung Minggu & Cuti Umum) -->
      <div class="col-12">
        <div class="card shadow-sm">
          <div class="card-header bg-white fw-bold">5. Tetapkan Tugasan Sebulan Penuh (Kecuali Hujung Minggu & Cuti Umum)</div>
          <div class="card-body">
            <p class="small text-muted mb-2">Pilih anggota dan tugasan untuk ditetapkan sepanjang bulan yang dipilih pada penapis di atas. Tarikh dalam senarai Cuti Umum &amp; Hujung Minggu akan dilangkau secara automatik.</p>
            <div class="row g-2 align-items-end">
              <div class="col-12 col-md-4">
                <label class="form-label small mb-1">Anggota</label>
                <select id="bulkCfgStaff" class="form-select form-select-sm"></select>
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label small mb-1">Tugasan</label>
                <select id="bulkCfgTask" class="form-select form-select-sm"></select>
              </div>
              <div class="col-12 col-md-2">
                <label class="form-label small mb-1">Sesi</label>
                <select id="bulkCfgSession" class="form-select form-select-sm">
                  <option value="BOTH">AM &amp; PM (Sehari)</option>
                  <option value="AM">Sesi AM Sahaja</option>
                  <option value="PM">Sesi PM Sahaja</option>
                </select>
              </div>
              <div class="col-12 col-md-2">
                <button class="btn btn-sm btn-primary w-100" onclick="runBulkAssignFromConfig()">Tetapkan Sebulan</button>
              </div>
            </div>
            <div class="form-check mt-2">
              <input class="form-check-input" type="checkbox" id="bulkCfgOverwrite" checked>
              <label class="form-check-label small" for="bulkCfgOverwrite">Timpa tugasan sedia ada jika sel sudah diisi</label>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- MODAL TETAPAN TUGASAN HARIAN (KLIK SEL UNTUK ADMIN) -->
<div class="modal fade" id="cellModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-sm">
    <div class="modal-content">
      <div class="modal-header py-2">
        <h6 class="modal-title fw-bold" id="modalTitle">Tetapkan Tugasan</h6>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body">
        <div class="small text-muted mb-2" id="modalSub"></div>
        <div class="d-grid gap-2" id="modalTaskButtons"></div>
      </div>
    </div>
  </div>
</div>
<!-- RUANGAN KHAS CETAKAN A4 LANDSCAPE (HANYA MUNCUL SEMASA PRINT / SAVE PDF) -->
<!-- MODAL KEMASKINI MAKLUMAT STAF (ADMIN) -->
<div class="modal fade" id="editStaffModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">
      <div class="modal-header py-2">
        <h6 class="modal-title fw-bold">Kemaskini Maklumat Anggota</h6>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body">
        <input type="hidden" id="editStfId">
        <div class="mb-2">
          <label class="form-label small mb-1">Nama Penuh</label>
          <input type="text" id="editStfNama" class="form-control form-control-sm">
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">E-mel Gmail</label>
          <input type="email" id="editStfEmail" class="form-control form-control-sm">
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Jawatan</label>
          <input type="text" id="editStfJawatan" class="form-control form-control-sm" placeholder="Contoh: JM, PPP, Jururawat">
        </div>
        <div class="mb-3">
          <label class="form-label small mb-1">Peranan Sistem</label>
          <select id="editStfRole" class="form-select form-select-sm">
            <option value="STAFF">STAFF Biasa</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>
        <div class="d-flex justify-content-end gap-2">
          <button class="btn btn-sm btn-secondary" data-bs-dismiss="modal">Batal</button>
          <button class="btn btn-sm btn-primary" onclick="saveEditStaffUI()">Simpan Perubahan</button>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- MODAL KEMASKINI JENIS TUGASAN HARIAN (ADMIN) -->
<div class="modal fade" id="editTaskModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">
      <div class="modal-header py-2">
        <h6 class="modal-title fw-bold">Kemaskini Jenis Tugasan Harian</h6>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body">
        <input type="hidden" id="editTskId">
        <div class="row g-2 mb-2">
          <div class="col-4">
            <label class="form-label small mb-1">Kod Task</label>
            <input type="text" id="editTskKod" class="form-control form-control-sm">
          </div>
          <div class="col-8">
            <label class="form-label small mb-1">Nama Tugasan</label>
            <input type="text" id="editTskNama" class="form-control form-control-sm">
          </div>
        </div>
        <div class="row g-2 mb-3">
          <div class="col-7">
            <label class="form-label small mb-1">Kategori</label>
            <select id="editTskKat" class="form-select form-select-sm">
              <option value="Kerja">Kerja</option>
              <option value="Luar">Luar/Kursus</option>
              <option value="Cuti">Cuti/MC</option>
            </select>
          </div>
          <div class="col-5">
            <label class="form-label small mb-1">Warna Lencana</label>
            <input type="color" id="editTskWarna" class="form-control form-control-sm form-control-color w-100">
          </div>
        </div>
        <div class="d-flex justify-content-end gap-2">
          <button class="btn btn-sm btn-secondary" data-bs-dismiss="modal">Batal</button>
          <button class="btn btn-sm btn-primary" onclick="saveEditTaskUI()">Simpan Perubahan</button>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- MODAL PINTASAN TETAPAN SEBULAN PENUH (JADUAL UTAMA ADMIN) -->
<div class="modal fade" id="bulkAssignModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">
      <div class="modal-header py-2">
        <h6 class="modal-title fw-bold">Tetapkan Tugasan Sebulan Penuh</h6>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body">
        <div class="small text-muted mb-2">Bulan: <b id="bulkModalMonthLabel"></b> (Hujung minggu &amp; cuti umum dilangkau automatik)</div>
        <div class="mb-2">
          <label class="form-label small mb-1">Anggota</label>
          <select id="bulkModalStaffId" class="form-select form-select-sm"></select>
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Tugasan</label>
          <select id="bulkModalTask" class="form-select form-select-sm"></select>
        </div>
        <div class="mb-2">
          <label class="form-label small mb-1">Sesi</label>
          <select id="bulkModalSession" class="form-select form-select-sm">
            <option value="BOTH">AM &amp; PM (Sehari Penuh)</option>
            <option value="AM">Sesi AM Sahaja</option>
            <option value="PM">Sesi PM Sahaja</option>
          </select>
        </div>
        <div class="form-check mb-3">
          <input class="form-check-input" type="checkbox" id="bulkModalOverwrite" checked>
          <label class="form-check-label small" for="bulkModalOverwrite">Timpa tugasan sedia ada jika sel sudah diisi</label>
        </div>
        <div class="d-flex justify-content-end gap-2">
          <button class="btn btn-sm btn-secondary" data-bs-dismiss="modal">Batal</button>
          <button class="btn btn-sm btn-primary" onclick="runBulkAssignFromModal()">Tetapkan Sebulan</button>
        </div>
      </div>
    </div>
  </div>
</div>

<div id="printArea" class="d-none"></div>
<script>
  const CURRENT_USER = <?!= userJson ?>;
</script>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<?!= include('JavaScript'); ?>
</body>
</html>
