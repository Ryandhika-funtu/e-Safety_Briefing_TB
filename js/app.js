/* =====================================================================
   e-Safety Briefing TB  |  app.js
   Frontend statis (GitHub Pages) yang memanggil Apps Script Web App.
   ===================================================================== */
(function () {
  'use strict';
  var CFG = window.APP_CONFIG;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var S = { token: null, user: null, view: 'dashboard', sbs: null, tpls: null, pref: {}, f: { sbs: { q: '', tahun: '', risk: '', status: 'OK' }, riwayat: { q: '', status: '' }, log: '' }, posterPre: null };

  /* ---------------- ikon ---------------- */
  var ICON = {
    chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
    db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    star: '<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z"/>',
    poster: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
    wa: '<path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.3-4.3A9 9 0 1 1 21 12z"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M17 4.5a3.5 3.5 0 0 1 0 7M22 20c0-2.6-1.7-4.6-4-5.5"/>',
    log: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 13h8M8 17h8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    jam: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    out: '<path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9"/>'
  };
  function ic(n) { return '<svg class="svg-icon" viewBox="0 0 24 24">' + ICON[n] + '</svg>'; }

  /* ---------------- util UI ---------------- */
  function toast(msg, type) {
    var t = document.createElement('div');
    t.className = 'toast toast-' + (type || 'ok');
    t.innerHTML = '<div class="toast-body">' + esc(msg) + '</div><button class="btn-x" style="width:22px;height:22px;font-size:16px">&times;</button>';
    t.querySelector('button').onclick = function () { t.remove(); };
    $('#toastRoot').appendChild(t);
    setTimeout(function () { t.remove(); }, type === 'err' ? 9000 : 4500);
  }
  function busy(text, p) {
    $('#loadingText').textContent = text;
    $('#loadingOverlay').classList.remove('hidden');
    return Promise.resolve(p).then(function (r) { $('#loadingOverlay').classList.add('hidden'); return r; }, function (e) { $('#loadingOverlay').classList.add('hidden'); throw e; });
  }
  function openModal(inner, size) {
    var ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.innerHTML = '<div class="modal-box ' + (size || '') + '">' + inner + '</div>';
    var rm = Element.prototype.remove;
    ov.remove = function () { rm.call(ov); if (!document.querySelector('.modal-overlay')) document.documentElement.classList.remove('modal-open'); };
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) ov.remove(); });
    ov.addEventListener('wheel', function (e) { if (e.target === ov) e.preventDefault(); }, { passive: false });
    document.documentElement.classList.add('modal-open');
    $('#modalRoot').appendChild(ov);
    $$('[data-close]', ov).forEach(function (b) { b.onclick = function () { ov.remove(); }; });
    ov.close = function () { ov.remove(); };
    return ov;
  }
  function confirmBox(msg, okLabel, danger) {
    return new Promise(function (resolve) {
      var ov = openModal('<div class="modal-head"><h3>Konfirmasi</h3></div><p style="margin:0">' + esc(msg) + '</p><div class="modal-foot"><button class="btn-ghost" data-close>Batal</button><button class="' + (danger ? 'btn-danger' : 'btn-accent') + '" id="cfOk">' + esc(okLabel || 'Lanjutkan') + '</button></div>');
      ov.querySelector('#cfOk').onclick = function () { ov.remove(); resolve(true); };
      ov.querySelector('[data-close]').addEventListener('click', function () { resolve(false); });
    });
  }
  function can(role) { var L = { viewer: 1, verifikator: 1, editor: 2, admin: 3 }; return (L[S.user.role] || 0) >= L[role]; }
  function spin(btn, on) { if (on) { btn.dataset.h = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span>'; btn.disabled = true; } else { btn.innerHTML = btn.dataset.h; btn.disabled = false; } }

  var STATUS_BADGE = { 'Draft': '', 'Menunggu Approval': 'badge-warn', 'Disetujui': 'badge-info', 'Ditolak': 'badge-danger', 'Terkirim': 'badge-ok', 'Simulasi Terkirim': 'badge-sim', 'Gagal Render': 'badge-danger', 'Gagal Kirim': 'badge-danger' };
  function stBadge(s) { return '<span class="badge ' + (STATUS_BADGE[s] || '') + '">' + esc(s) + '</span>'; }
  function riskBadge(c) { return '<span class="badge ' + (c === 'High' ? 'badge-danger' : c === 'Medium' ? 'badge-warn' : c === 'Low' ? 'badge-ok' : '') + '">' + esc(c) + '</span>'; }
  function driveFile(id) { return 'https://drive.google.com/file/d/' + id + '/view'; }
  function logoUrl(id) { return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w400'; }

  /* ---------------- API ---------------- */
  function api(action, params) {
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, token: S.token, params: params || {} }) })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { throw new Error('Server tidak mengembalikan JSON. Periksa URL deployment dan akses "Anyone".'); }
        if (!j.ok) {
          if (j.code === 'AUTH') { logout(true); }
          throw new Error(j.error || 'Terjadi kesalahan');
        }
        return j.data;
      });
  }

  /* ---------------- sesi ---------------- */
  function saveSess(d) { localStorage.setItem('esbs_sess', JSON.stringify({ token: d.token, user: d.user, exp: d.exp })); }
  function loadSess() {
    try { var s = JSON.parse(localStorage.getItem('esbs_sess') || 'null'); if (s && s.exp > Date.now()) return s; } catch (e) { }
    return null;
  }
  function logout(silent) {
    $('#modalRoot').innerHTML = ''; document.documentElement.classList.remove('modal-open');
    localStorage.removeItem('esbs_sess');
    document.documentElement.classList.remove('has-sess');
    S.token = null; S.user = null; S.sbs = null;
    $('#appShell').classList.add('hidden');
    $('#loginPage').classList.remove('hidden');
    document.body.classList.add('is-login');
    if (!silent) toast('Anda telah keluar', 'ok');
  }

  /* ---------------- login ---------------- */
  function initLogin() {
    var li = $('#loginLogo'); li.src = logoUrl(CFG.LOGO_BIRU_ID); li.onerror = function () { li.style.display = 'none'; };
    $('#loginEye').onclick = function () { var p = $('#loginPass'); p.type = p.type === 'password' ? 'text' : 'password'; this.textContent = p.type === 'password' ? 'Lihat' : 'Sembunyi'; };
    $('#loginPass').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
    $('#loginUser').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#loginPass').focus(); });
    $('#loginBtn').onclick = doLogin;
  }
  function doLogin() {
    var b = $('#loginBtn'), er = $('#loginError');
    er.classList.add('hidden');
    spin(b, true);
    api('login', { username: $('#loginUser').value, password: $('#loginPass').value }).then(function (d) {
      S.token = d.token; S.user = d.user; saveSess(d);
      $('#loginPass').value = '';
      startApp();
    }).catch(function (e) { er.textContent = e.message; er.classList.remove('hidden'); }).then(function () { spin(b, false); });
  }

  /* ---------------- kerangka ---------------- */
  var TITLES = {
    kalender: ['Jadwal Poster', 'Isi satu poster per hari, periksa, lalu setujui'],
    aturkirim: ['Jadwal Kirim', 'Atur hari dan jam pengiriman WhatsApp'],
    dashboard: ['Dashboard', 'Ringkasan database dan poster harian'],
    sbs: ['Database SBS', 'Hasil ekstraksi semua Safety Briefing Sheet lintas tahun'],
    ingest: ['Upload dan Sinkron', 'Masukkan PDF baru atau pindai folder Drive'],
    analytic: ['Analytic', 'Topik, jenis kejadian, tipe pesawat, dan kejadian berulang'],
    topik: ['Topik Custom', 'Tema safety baru yang ingin diangkat'],
    poster: ['Buat Poster', 'Susun Daily Safety Sheet A4 dari database atau topik'],
    riwayat: ['Semua Poster', 'Daftar poster, persetujuan, dan pengiriman'],
    fonnte: ['WhatsApp', 'Tujuan kiriman dan riwayat pengiriman'],
    pengaturan: ['Pengaturan', 'Tampilan poster dan pengaturan lanjutan'],
    users: ['Kelola User', 'Akun dan hak akses'],
    log: ['Log Aktivitas', 'Jejak aksi pengguna dan sistem'],
    profil: ['Profil', 'Akun dan password Anda']
  };
  function buildNav() {
    var utama = [['kalender', 'Jadwal Poster', 'history'], ['aturkirim', 'Jadwal Kirim', 'jam'], ['poster', 'Buat Poster', 'poster'], ['riwayat', 'Semua Poster', 'db']];
    var lain = [['dashboard', 'Ringkasan', 'home', 'viewer'], ['sbs', 'Database SBS', 'db', 'viewer'], ['ingest', 'Upload SBS', 'upload', 'editor'], ['analytic', 'Analytic', 'chart', 'viewer'], ['topik', 'Topik Custom', 'star', 'viewer'], ['fonnte', 'WhatsApp', 'wa', 'viewer'], ['pengaturan', 'Pengaturan', 'cog', 'admin'], ['users', 'Kelola User', 'users', 'admin'], ['log', 'Log Aktivitas', 'log', 'admin']];
    var tombol = function (it) { return '<button class="nav-btn" data-view="' + it[0] + '">' + ic(it[2]) + '<span>' + it[1] + '</span></button>'; };
    var h = utama.filter(function (it) { return it[0] === 'poster' ? can('editor') : it[0] !== 'aturkirim' || can('admin'); }).map(tombol).join('') +
      '<details class="nav-lain"><summary>Menu lainnya</summary>' + lain.filter(function (it) { return can(it[3]); }).map(tombol).join('') + '</details>';
    $('#sideNav').innerHTML = h;
    $('#navProfil').innerHTML = ic('user') + '<span>Profil</span>';
    $('#navLogout').innerHTML = ic('out') + '<span>Keluar</span>';
  }
  function startApp() {
    $('#loginPage').classList.add('hidden');
    $('#appShell').classList.remove('hidden');
    document.body.classList.remove('is-login');
    var sl = $('#sideLogo'); sl.src = logoUrl(CFG.LOGO_PUTIH_ID); sl.onerror = function () { sl.style.display = 'none'; };
    $('#userBadge').textContent = S.user.nama + ' (' + S.user.role + ')';
    buildNav();
    var v = (location.hash || '').replace('#', '');
    go(TITLES[v] ? v : 'kalender');
    cekWajibGanti();
  }
  /* ---------------- aturan password ---------------- */
  var SYARAT_PW = 'Minimal 8 karakter, wajib ada huruf besar, huruf kecil, dan karakter khusus (misalnya ! @ # $).';
  function pwSah(p) { return p.length >= 8 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /[^A-Za-z0-9\s]/.test(p); }
  function pwAcak() {
    var set = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '!@#$%*?'];
    var r = function (n) { var x = new Uint32Array(1); crypto.getRandomValues(x); return x[0] % n; };
    var out = set.map(function (s) { return s[r(s.length)]; }), semua = set.join('');
    while (out.length < 10) out.push(semua[r(semua.length)]);
    for (var i = out.length - 1; i > 0; i--) { var j = r(i + 1), t = out[i]; out[i] = out[j]; out[j] = t; }
    return out.join('');
  }
  /* Akun baru atau hasil reset wajib ganti password sebelum memakai aplikasi */
  function cekWajibGanti() {
    var token = S.token;
    api('me.password', { cek: true }).then(function (d) { if (d && d.wajib && S.token === token) wajibGanti(); }).catch(function () {});
  }
  function wajibGanti() {
    if ($('#wgSimpan')) return;
    var ov = openModal('<div class="modal-head"><h3>Ganti password dulu</h3></div><p class="note">Password Anda masih password sementara dari admin. Buat password baru untuk melanjutkan.</p><div class="form-grid mt">' +
      '<div class="fg"><label>Password sementara</label><input type="password" id="wgL" autocomplete="current-password"></div>' +
      '<div class="fg"><label>Password baru</label><input type="password" id="wgB" autocomplete="new-password"><div class="pw-syarat">' + SYARAT_PW + '</div></div>' +
      '<div class="fg"><label>Ulangi password baru</label><input type="password" id="wgU" autocomplete="new-password"></div></div>' +
      '<div class="form-error hidden" id="wgEr"></div><div class="modal-foot"><button class="btn-ghost" id="wgKeluar">Keluar</button><button class="btn-accent" id="wgSimpan">Simpan password</button></div>');
    ov.remove = ov.close = function () {};   /* tidak bisa ditutup dengan klik di luar */
    var tutup = function () { Element.prototype.remove.call(ov); if (!document.querySelector('.modal-overlay')) document.documentElement.classList.remove('modal-open'); };
    var er = ov.querySelector('#wgEr'), gagal = function (t) { er.textContent = t; er.classList.remove('hidden'); };
    ov.querySelector('#wgKeluar').onclick = function () { tutup(); $('#navLogout').click(); };
    ov.querySelector('#wgSimpan').onclick = function () {
      var b = this, lama = ov.querySelector('#wgL').value, baru = ov.querySelector('#wgB').value;
      er.classList.add('hidden');
      if (!lama) return gagal('Isi password sementara.');
      if (!pwSah(baru)) return gagal(SYARAT_PW);
      if (baru === lama) return gagal('Password baru harus berbeda dari password sementara.');
      if (baru !== ov.querySelector('#wgU').value) return gagal('Ulangan password belum sama.');
      spin(b, true);
      api('me.password', { lama: lama, baru: baru }).then(function () { tutup(); toast('Password diganti'); }).catch(function (e) { gagal(e.message); spin(b, false); });
    };
  }
  function go(view, pre) {
    if (pre) S.posterPre = pre;
    S.view = view;
    if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
    $$('.nav-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.view === view); });
    $('#pageTitle').textContent = TITLES[view][0];
    $('#pageSub').textContent = TITLES[view][1];
    var hero = $('#pageHero');
    if (hero) hero.classList.toggle('hidden', view === 'kalender');
    if (hero) hero.innerHTML = '<h2>' + esc(TITLES[view][0]) + '</h2><p>' + esc(TITLES[view][1]) + '</p>';
    $('#appShell').setAttribute('data-halaman', view);
    var el = $('#content');
    el.innerHTML = '<div class="section-card"><span class="spinner dark"></span> Memuat...</div>';
    el.onclick = null;
    var fn = VIEWS[view];
    Promise.resolve(fn(el)).catch(function (e) { el.innerHTML = '<div class="section-card"><div class="form-error">' + esc(e.message) + '</div></div>'; });
  }
  function refreshSim() { $('#simBanner').classList.toggle('hidden', S.pref.fonnteMode === 'LIVE'); }
  function ensureSbs(force) { if (S.sbs && !force) return Promise.resolve(S.sbs); return api('sbs.list').then(function (r) { S.sbs = r; return r; }); }
  function ensureTpls() { if (S.tpls) return Promise.resolve(S.tpls); return api('templates').then(function (r) { S.tpls = r; return r; }); }


  /* =====================================================================
     ANALYTIC
     ===================================================================== */
  function anaBars(obj, color) {
    var keys = Object.keys(obj).sort(function (x, y) { return obj[y] - obj[x]; });
    var max = Math.max.apply(null, keys.map(function (k) { return obj[k]; }).concat([1]));
    return keys.map(function (k) {
      return '<div class="bar-row bar-wide"><span class="lbl">' + esc(k) + '</span><div class="bar-track"><div class="bar-fill ' + (color || '') + '" style="width:' + Math.round(obj[k] / max * 100) + '%"></div></div><span class="num">' + obj[k] + '</span></div>';
    }).join('') || '<div class="muted">Tidak ada data</div>';
  }
  function viewAnalytic(el) {
    var F = S.ana || (S.ana = { dari: '', sampai: '', pesawat: '', kejadian: '', kategori: '' });
    function load() {
      el.querySelector('#anaBody') && (el.querySelector('#anaBody').style.opacity = .5);
      return api('analytics.get', F).then(function (d) { draw(d); }).catch(function (e) { el.innerHTML = '<div class="section-card"><div class="form-error">' + esc(e.message) + '</div></div>'; });
    }
    function opt(list, cur, all, key) {
      return '<option value="">' + all + '</option>' + list.map(function (o) { var v = key ? o[key] : o, t = key ? o.nama : o; return '<option value="' + esc(v) + '" ' + (String(v) === String(cur) ? 'selected' : '') + '>' + esc(t) + '</option>'; }).join('');
    }
    function draw(d) {
      var yrs = d.tahunTersedia, years = Object.keys(d.byYear).map(Number).sort();
      var ac = Object.keys(d.pesawat).filter(function (k) { return k !== 'Tidak disebut'; }).sort(function (x, y) { return d.pesawat[y] - d.pesawat[x]; })[0];
      var kejTop = Object.keys(d.kejadian).sort(function (x, y) { return d.kejadian[y] - d.kejadian[x]; })[0];
      var maxCell = 1; d.trendKategori.forEach(function (t) { years.forEach(function (y) { maxCell = Math.max(maxCell, (t.perTahun || {})[y] || 0); }); });
      el.innerHTML =
        '<div class="note">Angka dihitung dari isi database SBS dengan aturan kata kunci, bukan oleh AI, sehingga hasilnya sama setiap dihitung ulang. Periode memakai tahun pada nomor SBS karena tanggal kejadian tidak tercantum di dokumen. Ringkasan naratif oleh AI bersifat opsional dan memakai satu panggilan Gemini.</div>' +
        '<div class="section-card"><div class="form-grid">' +
        '<div class="fg c3"><label>Dari tahun</label><select id="fDari">' + opt(yrs, d.periode.dari, 'Awal') + '</select></div>' +
        '<div class="fg c3"><label>Sampai tahun</label><select id="fSampai">' + opt(yrs, d.periode.sampai, 'Akhir') + '</select></div>' +
        '<div class="fg c3"><label>Tipe pesawat</label><select id="fAc">' + opt(d.opsi.pesawat, F.pesawat, 'Semua') + '</select></div>' +
        '<div class="fg c3"><label>Jenis kejadian</label><select id="fEv">' + opt(d.opsi.kejadian, F.kejadian, 'Semua') + '</select></div>' +
        '<div class="fg c6"><label>Topik</label><select id="fKat">' + opt(d.opsi.kategori, F.kategori, 'Semua', 'kode') + '</select></div>' +
        '<div class="fg c6" style="display:flex;gap:8px;align-items:flex-end"><button class="btn-ghost" id="fReset">Atur ulang</button><button class="btn-accent" id="fAi">Ringkasan AI</button></div>' +
        '</div></div>' +
        '<div id="anaBody">' +
        '<div class="kpi-grid">' +
        '<div class="kpi k-accent"><div class="kpi-label">SBS dianalisis</div><div class="kpi-value">' + d.total + '</div><div class="kpi-sub">dari ' + d.totalSemua + ' SBS, periode ' + d.periode.dari + ' sampai ' + d.periode.sampai + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">Kelompok berulang</div><div class="kpi-value">' + d.jumlahCluster + '</div><div class="kpi-sub">' + d.sbsBerulang + ' SBS, ' + d.lintasTahun + ' kelompok lintas tahun</div></div>' +
        '<div class="kpi"><div class="kpi-label">Kejadian terbanyak</div><div class="kpi-value kpi-text">' + esc(kejTop || '-') + '</div><div class="kpi-sub">' + (kejTop ? d.kejadian[kejTop] + ' SBS' : '') + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">Pesawat terbanyak</div><div class="kpi-value kpi-text">' + esc(ac || '-') + '</div><div class="kpi-sub">' + (ac ? d.pesawat[ac] + ' SBS' : 'belum ada tipe yang disebut') + '</div></div>' +
        '</div>' +
        '<div id="aiBox"></div>' +
        '<div class="grid-2"><div class="section-card"><div class="section-title">Jenis kejadian</div><div class="mt">' + anaBars(d.kejadian) + '</div></div>' +
        '<div class="section-card"><div class="section-title">Topik utama</div><div class="mt">' + anaBars(d.kategori, 'green') + '</div></div></div>' +
        '<div class="grid-2"><div class="section-card"><div class="section-title">Tipe pesawat yang disebut</div><div class="mt">' + anaBars(d.pesawat) + '</div></div>' +
        '<div class="section-card"><div class="section-title">Tingkat risiko</div><div class="mt">' + anaBars(d.byRisk, 'green') + '</div></div></div>' +
        '<div class="section-card"><div class="section-title">Tren topik per tahun</div><div class="table-container mt"><table class="heat"><thead><tr><th>Topik</th>' + years.map(function (y) { return '<th class="c">' + y + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (d.trendKategori.map(function (t) { return '<tr><td class="cell-main">' + esc(t.nama) + '</td>' + years.map(function (y) { var v = (t.perTahun || {})[y] || 0; return '<td class="c"><span class="hc" style="background:rgba(11,94,158,' + (v ? (0.12 + 0.7 * v / maxCell).toFixed(2) : 0) + ');color:' + (v / maxCell > 0.5 ? '#fff' : 'var(--navy)') + '">' + (v || '') + '</span></td>'; }).join('') + '</tr>'; }).join('') || '<tr><td class="table-empty">Tidak ada data</td></tr>') +
        '</tbody></table></div></div>' +
        '<div class="section-card"><div class="section-title">Kejadian berulang</div><p class="section-hint">SBS dikelompokkan bila kata kuncinya mirip, atau jenis kejadian, tipe pesawat, dan topik utamanya sama dengan minimal dua kata kunci bersama. Kelompok lintas tahun menandakan masalah yang muncul kembali.</p><div class="mt">' +
        (d.clusters.length ? d.clusters.map(function (c) {
          return '<details class="clu"><summary><span class="clu-n">' + c.n + '</span><span class="clu-t">' + esc(c.label) + '</span><span class="clu-m">' + c.tahun.join(', ') + (c.lintasTahun ? ' <span class="badge badge-warn">lintas tahun</span>' : '') + '</span></summary>' +
            '<div class="clu-b">' + (c.kejadian.length ? '<div class="cell-sub">Kejadian: ' + esc(c.kejadian.join(', ')) + (c.pesawat.length ? ' &middot; Pesawat: ' + esc(c.pesawat.join(', ')) : '') + '</div>' : '') +
            c.items.map(function (i) { return '<div class="clu-i"><span class="badge">' + esc(i.no) + '</span> ' + esc(i.judul) + '</div>'; }).join('') + '</div></details>';
        }).join('') : '<div class="muted">Belum ada kejadian yang berulang pada filter ini.</div>') + '</div></div>' +
        '<div class="grid-2"><div class="section-card"><div class="section-title">Part number yang berulang</div><div class="mt">' + (d.partBerulang.length ? d.partBerulang.map(function (p) { return '<span class="chip">' + esc(p.nama) + ' <b>' + p.n + 'x</b></span>'; }).join('') : '<div class="muted">Tidak ada</div>') + '</div></div>' +
        '<div class="section-card"><div class="section-title">Kata kunci teratas</div><div class="mt">' + (d.kataKunci.length ? d.kataKunci.map(function (p) { return '<span class="chip">' + esc(p.nama) + ' <b>' + p.n + '</b></span>'; }).join('') : '<div class="muted">Tidak ada</div>') + '</div></div></div>' +
        '</div>';
      function pick() { F.dari = $('#fDari').value; F.sampai = $('#fSampai').value; F.pesawat = $('#fAc').value; F.kejadian = $('#fEv').value; F.kategori = $('#fKat').value; return load(); }
      ['#fDari', '#fSampai', '#fAc', '#fEv', '#fKat'].forEach(function (s) { $(s).onchange = pick; });
      $('#fReset').onclick = function () { S.ana = F = { dari: '', sampai: '', pesawat: '', kejadian: '', kategori: '' }; load(); };
      $('#fAi').onclick = function (e) {
        var b = e.currentTarget; if (!can('editor')) { toast('Hanya editor atau admin yang dapat memakai ringkasan AI', 'err'); return; }
        spin(b, true);
        api('analytics.ai', F).then(function (r) { $('#aiBox').innerHTML = '<div class="section-card ai-box"><div class="section-title">Ringkasan AI <span class="badge badge-info">' + esc(r.model) + '</span></div><div class="ai-text">' + esc(r.teks) + '</div></div>'; })
          .catch(function (er) { toast(er.message, 'err'); }).then(function () { spin(b, false); });
      };
    }
    return load();
  }

  /* =====================================================================
     DASHBOARD
     ===================================================================== */
  function barRows(obj, order) {
    var keys = order || Object.keys(obj).sort();
    var max = Math.max.apply(null, keys.map(function (k) { return obj[k] || 0; }).concat([1]));
    return keys.filter(function (k) { return obj[k]; }).map(function (k) {
      return '<div class="bar-row"><span class="lbl">' + esc(k) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.round((obj[k] / max) * 100) + '%"></div></div><span class="num">' + obj[k] + '</span></div>';
    }).join('') || '<div class="muted">Belum ada data</div>';
  }
  function viewDashboard(el) {
    return api('dashboard').then(function (d) {
      S.pref = d.pengaturan; refreshSim();
      var p = d.pengaturan, warn = [];
      if (!p.geminiKey) warn.push('GEMINI_API_KEY belum diisi. Isi di Script Properties atau menu Pengaturan.');
      if (!d.total) warn.push('Database SBS masih kosong. Buka menu Upload dan Sinkron.');
      if (!p.trigger) warn.push('Jadwal otomatis belum aktif. Aktifkan di menu WhatsApp dan Jadwal (admin).');
      var st = d.byStatus || {};
      el.innerHTML =
        (warn.length ? '<div class="note warn">' + warn.map(esc).join('<br>') + '</div>' : '') +
        '<div class="kpi-grid">' +
        '<div class="kpi k-navy"><div class="kpi-label">Total SBS</div><div class="kpi-value">' + d.total + '</div><div class="kpi-sub">' + (d.gagal ? d.gagal + ' gagal ekstraksi' : 'semua terekstrak') + '</div></div>' +
        '<div class="kpi k-accent"><div class="kpi-label">Poster dibuat</div><div class="kpi-value">' + d.genTotal + '</div><div class="kpi-sub">' + ((st['Terkirim'] || 0) + (st['Simulasi Terkirim'] || 0)) + ' sudah dikirim</div></div>' +
        '<div class="kpi k-amber"><div class="kpi-label">Menunggu approval</div><div class="kpi-value">' + (st['Menunggu Approval'] || 0) + '</div><div class="kpi-sub">' + (st['Disetujui'] || 0) + ' disetujui, belum kirim</div></div>' +
        '<div class="kpi k-violet"><div class="kpi-label">Topik custom antri</div><div class="kpi-value">' + d.topikAntri + '</div><div class="kpi-sub">diprioritaskan pada jadwal</div></div></div>' +
        '<div class="grid-2">' +
        '<div class="section-card"><div class="section-title">SBS per tahun</div><div class="mt">' + barRows(d.byYear) + '</div><div class="section-title mt">Level risiko</div><div class="mt">' + barRows(d.byRisk, ['High', 'Medium', 'Low', 'Lainnya']) + '</div></div>' +
        '<div class="section-card"><div class="section-title">Status sistem</div><dl class="kv mt">' +
        '<dt>Model Gemini</dt><dd>' + esc(p.model) + '</dd>' +
        '<dt>WhatsApp</dt><dd>' + (p.fonnteMode === 'LIVE' ? '<span class="badge badge-ok">LIVE</span>' : '<span class="badge badge-sim">SIMULASI</span>') + '</dd>' +
        '<dt>Persetujuan</dt><dd>' + (p.approval === 'wajib' ? 'Wajib approve' : 'Otomatis') + '</dd>' +
        '<dt>Jadwal</dt><dd>Buat ' + esc(p.jamGenerate) + ', kirim ' + esc(p.jamKirim) + ' (hari ' + esc(p.hari) + ')</dd>' +
        '<dt>Pemicu otomatis</dt><dd>' + (p.trigger ? '<span class="badge badge-ok">Aktif</span>' : '<span class="badge badge-warn">Nonaktif</span>') + '</dd></dl></div></div>' +
        '<div class="section-card"><div class="section-title">Poster terbaru</div><div class="table-container mt"><table><thead><tr><th>Tanggal</th><th>Nomor</th><th>Judul</th><th>Status</th></tr></thead><tbody>' +
        (d.terakhir.length ? d.terakhir.map(function (r) { return '<tr class="clickable" data-open="' + esc(r.id) + '"><td class="nw">' + esc(r.tanggal) + '</td><td class="nw">' + esc(r.nomor) + '</td><td>' + esc(r.judul) + '</td><td>' + stBadge(r.status) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="table-empty">Belum ada poster</td></tr>') +
        '</tbody></table></div></div>';
      el.onclick = function (e) { var r = e.target.closest('[data-open]'); if (r) openGen(r.dataset.open); };
    });
  }

  /* =====================================================================
     DATABASE SBS
     ===================================================================== */
  function viewSbs(el) {
    return ensureSbs(true).then(function (rows) {
      var years = {}; rows.forEach(function (r) { if (r.tahun) years[r.tahun] = 1; });
      var f = S.f.sbs;
      el.innerHTML = '<div class="section-card"><div class="section-toolbar"><div class="section-title">' + ic('db') + ' Database SBS <span class="badge" id="sbsCount"></span></div>' +
        (can('editor') ? '<button class="btn-accent" data-act="add">+ Tambah manual</button>' : '') + '</div>' +
        '<div class="filter-bar"><input class="search" id="fQ" placeholder="Cari judul, komponen, keyword, nomor..." value="' + esc(f.q) + '">' +
        '<select id="fTahun"><option value="">Semua tahun</option>' + Object.keys(years).sort().reverse().map(function (y) { return '<option ' + (f.tahun === y ? 'selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
        '<select id="fRisk"><option value="">Semua risiko</option>' + ['High', 'Medium', 'Low', 'Lainnya'].map(function (y) { return '<option ' + (f.risk === y ? 'selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
        '<select id="fStatus"><option value="OK"' + (f.status === 'OK' ? ' selected' : '') + '>Status OK</option><option value="GAGAL"' + (f.status === 'GAGAL' ? ' selected' : '') + '>Gagal ekstraksi</option><option value="DUPLIKAT"' + (f.status === 'DUPLIKAT' ? ' selected' : '') + '>Duplikat</option><option value=""' + (f.status === '' ? ' selected' : '') + '>Semua</option></select></div>' +
        '<div class="table-container"><table><thead><tr><th>No SBS</th><th>Judul</th><th>Komponen</th><th>Tahun</th><th>Risiko</th><th>Sumber</th><th>Status</th><th></th></tr></thead><tbody id="sbsBody"></tbody></table></div></div>';
      function draw() {
        var q = f.q.toLowerCase();
        var list = rows.filter(function (r) {
          if (f.tahun && String(r.tahun) !== f.tahun) return false;
          if (f.risk && r.riskClass !== f.risk) return false;
          if (f.status && r.status !== f.status) return false;
          if (q && (r.no + ' ' + r.judul + ' ' + r.komponen + ' ' + r.keywords + ' ' + r.partNumber).toLowerCase().indexOf(q) < 0) return false;
          return true;
        }).sort(function (a, b) { return String(b.tahun).localeCompare(String(a.tahun)) || String(b.no).localeCompare(String(a.no)); });
        $('#sbsCount').textContent = list.length + ' data';
        $('#sbsBody').innerHTML = list.length ? list.map(function (r) {
          return '<tr class="clickable" data-id="' + esc(r.id) + '"><td class="nw cell-main">' + esc(r.no || '-') + '</td><td>' + esc(r.judul) + (r.catatan ? '<div class="cell-sub">' + esc(r.catatan) + '</div>' : '') + '</td><td>' + esc(r.komponen) + '</td><td>' + esc(r.tahun) + '</td><td>' + riskBadge(r.riskClass) + '</td><td>' + esc(r.sumber) + '</td><td>' + (r.status === 'OK' ? '<span class="badge badge-ok">OK</span>' : '<span class="badge badge-danger">' + esc(r.status) + '</span>') + '</td><td class="nw">' + (r.fileId ? '<a href="' + driveFile(r.fileId) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">PDF</a>' : '') + '</td></tr>';
        }).join('') : '<tr><td colspan="8" class="table-empty">Tidak ada data</td></tr>';
      }
      draw();
      $('#fQ').oninput = function () { f.q = this.value; draw(); };
      $('#fTahun').onchange = function () { f.tahun = this.value; draw(); };
      $('#fRisk').onchange = function () { f.risk = this.value; draw(); };
      $('#fStatus').onchange = function () { f.status = this.value; draw(); };
      el.onclick = function (e) {
        var a = e.target.closest('[data-act="add"]'); if (a) return openSbs(null);
        var tr = e.target.closest('tr[data-id]'); if (tr) openSbs(rows.filter(function (r) { return r.id === tr.dataset.id; })[0]);
      };
    });
  }
  function tipsToText(tips) { return (tips || []).map(function (t) { return (t.judul || '') + ' | ' + (t.isi || ''); }).join('\n'); }
  function textToTips(t) {
    return String(t || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var i = l.indexOf('|'); return i < 0 ? { judul: l, isi: '' } : { judul: l.slice(0, i).trim(), isi: l.slice(i + 1).trim() };
    });
  }
  function openSbs(r) {
    var isNew = !r, ro = !can('editor');
    r = r || { id: '', no: '', tahun: new Date().getFullYear(), judul: '', komponen: '', risk: '', keywords: '', partNumber: '', linkSP: '', background: '', rootCause: '', tips: [], catatan: '', status: 'OK' };
    var d = ro ? 'disabled' : '';
    var ov = openModal('<div class="modal-head"><h3>' + (isNew ? 'Tambah SBS manual' : 'Detail SBS ' + esc(r.no)) + '</h3><button class="btn-x" data-close>&times;</button></div>' +
      '<div class="form-grid">' +
      '<div class="fg c4"><label>No SBS</label><input id="sNo" ' + d + ' value="' + esc(r.no) + '"></div>' +
      '<div class="fg c3"><label>Tahun</label><input id="sTahun" ' + d + ' value="' + esc(r.tahun) + '"></div>' +
      '<div class="fg c4"><label>Level risiko</label><input id="sRisk" ' + d + ' value="' + esc(r.risk) + '" placeholder="High Risk (4B)"></div>' +
      '<div class="fg"><label>Judul</label><input id="sJudul" ' + d + ' value="' + esc(r.judul) + '"></div>' +
      '<div class="fg c6"><label>Pesawat / komponen</label><input id="sKomp" ' + d + ' value="' + esc(r.komponen) + '"></div>' +
      '<div class="fg c6"><label>Part number</label><input id="sPN" ' + d + ' value="' + esc(r.partNumber) + '"></div>' +
      '<div class="fg"><label>Keywords (pisahkan koma)</label><input id="sKw" ' + d + ' value="' + esc(r.keywords) + '"></div>' +
      '<div class="fg"><label>Background</label><textarea id="sBg" rows="4" ' + d + '>' + esc(r.background) + '</textarea></div>' +
      '<div class="fg"><label>Root cause</label><textarea id="sRc" rows="2" ' + d + '>' + esc(r.rootCause) + '</textarea></div>' +
      '<div class="fg"><label>Maintenance tips (satu baris satu tip, format: judul | isi)</label><textarea id="sTips" rows="6" ' + d + '>' + esc(tipsToText(r.tips)) + '</textarea></div>' +
      '<div class="fg c8"><label>Link SharePoint</label><input id="sLink" ' + d + ' value="' + esc(r.linkSP) + '"></div>' +
      '<div class="fg c4"><label>Sumber / status</label><input disabled value="' + esc((r.sumber || 'Manual') + ' / ' + r.status) + '"></div>' +
      '<div class="fg"><label>Catatan</label><input id="sCat" ' + d + ' value="' + esc(r.catatan) + '"></div></div>' +
      '<div class="modal-foot">' +
      (!isNew && can('admin') ? '<button class="btn-outline-danger right" id="sDel">Hapus</button>' : '') +
      (!isNew && r.fileId ? '<a href="' + driveFile(r.fileId) + '" target="_blank" rel="noopener"><button class="btn-ghost" type="button">Buka PDF</button></a>' : '') +
      (!isNew && can('editor') && r.fileId ? '<button class="btn-ghost" id="sRe">Ekstrak ulang</button>' : '') +
      (!isNew && can('editor') && r.status === 'OK' ? '<button class="btn-ghost" id="sPoster">Buat poster</button>' : '') +
      (!ro ? '<button class="btn-accent" id="sSave">Simpan</button>' : '') + '</div>', 'lg');
    var g = function (id) { return ov.querySelector(id); };
    if (g('#sSave')) g('#sSave').onclick = function () {
      var b = this; spin(b, true);
      api('sbs.save', { data: { id: r.id, no: g('#sNo').value, tahun: g('#sTahun').value, judul: g('#sJudul').value, komponen: g('#sKomp').value, risk: g('#sRisk').value, keywords: g('#sKw').value, partNumber: g('#sPN').value, linkSP: g('#sLink').value, background: g('#sBg').value, rootCause: g('#sRc').value, tips: textToTips(g('#sTips').value), catatan: g('#sCat').value } })
        .then(function () { toast('Data SBS disimpan'); ov.close(); go('sbs'); }).catch(function (e) { toast(e.message, 'err'); spin(b, false); });
    };
    if (g('#sDel')) g('#sDel').onclick = function () {
      confirmBox('Hapus data SBS ini dari database? File PDF di Drive tidak ikut dihapus.', 'Hapus', true).then(function (ok) {
        if (ok) api('sbs.delete', { id: r.id }).then(function () { toast('Data dihapus'); ov.close(); go('sbs'); }).catch(function (e) { toast(e.message, 'err'); });
      });
    };
    if (g('#sRe')) g('#sRe').onclick = function () {
      busy('Gemini membaca ulang PDF...', api('sbs.reextract', { id: r.id })).then(function () { toast('Ekstraksi ulang selesai'); ov.close(); go('sbs'); }).catch(function (e) { toast(e.message, 'err'); });
    };
    if (g('#sPoster')) g('#sPoster').onclick = function () { ov.close(); go('poster', { tipe: 'SBS', refId: r.id }); };
  }

  /* =====================================================================
     UPLOAD DAN SINKRON
     ===================================================================== */
  function fileB64(f) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(f); });
  }
  function viewIngest(el) {
    el.innerHTML =
      '<div class="grid-2">' +
      '<div class="section-card"><div class="section-title">' + ic('upload') + ' Upload PDF manual</div><p class="section-hint">Satu atau banyak file PDF SBS (maks 10 MB per file). Gemini akan mengekstrak isinya dan menyimpannya ke database.</p>' +
      '<div class="drop" id="drop"><b>Klik atau seret PDF ke sini</b><div class="section-hint">format .pdf</div><input type="file" id="fileIn" accept="application/pdf" multiple class="hidden"></div></div>' +
      '<div class="section-card"><div class="section-title">' + ic('db') + ' Pindai folder Drive</div><p class="section-hint">Memproses semua PDF di folder DB_Safety_Briefing_TB (termasuk sub-folder tahun) yang belum ada di database. Cocok untuk memasukkan arsip lama sekaligus.</p>' +
      '<button class="btn-accent" id="scanBtn">Mulai pindai</button></div></div>' +
      '<div class="section-card"><div class="section-title">Log proses</div><div class="log-box mt" id="ingLog">Menunggu aksi...</div></div>' +
      '<div class="section-card"><div class="section-title">Jalur masuk otomatis dari SharePoint</div>' +
      '<p class="section-hint">Pilih salah satu sesuai lisensi Power Automate Anda. Langkah rinci ada di panduan (README).</p>' +
      '<dl class="kv"><dt>A. Salin manual</dt><dd>Unduh PDF dari SharePoint ke folder Drive di atas, lalu tekan Pindai folder.</dd>' +
      '<dt>B. Email</dt><dd>Power Automate (gratis) mengirim PDF baru sebagai lampiran email ke Gmail. Aktifkan "Ambil PDF dari Gmail" di Pengaturan.</dd>' +
      '<dt>C. Webhook HTTP</dt><dd>Hanya bila akun Anda memiliki aksi HTTP (berbayar). Isi token ingest di Pengaturan.</dd></dl></div>';
    var logBox = $('#ingLog');
    function log(t) { logBox.textContent += '\n' + t; logBox.scrollTop = logBox.scrollHeight; }
    logBox.textContent = 'Siap.';
    var drop = $('#drop'), inp = $('#fileIn');
    drop.onclick = function () { inp.click(); };
    ['dragover', 'dragenter'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { upload(e.dataTransfer.files); });
    inp.onchange = function () { upload(inp.files); inp.value = ''; };
    function upload(files) {
      var arr = Array.prototype.slice.call(files).filter(function (f) { return /\.pdf$/i.test(f.name); });
      if (!arr.length) return toast('Pilih file PDF', 'warn');
      var chain = Promise.resolve();
      arr.forEach(function (f) {
        chain = chain.then(function () {
          if (f.size > 10 * 1024 * 1024) { log('LEWATI ' + f.name + ' (lebih dari 10 MB)'); return; }
          log('Mengunggah ' + f.name + ' ...');
          return fileB64(f).then(function (b) { return api('sbs.upload', { filename: f.name, base64: b }); }).then(function (r) {
            log(r.dup ? 'DUPLIKAT ' + f.name + ' (sudah ada: ' + (r.no || r.id) + ')' : 'OK ' + f.name + ' -> ' + (r.no || '-') + ' | ' + r.judul);
          }).catch(function (e) { log('GAGAL ' + f.name + ': ' + e.message); });
        });
      });
      chain.then(function () { S.sbs = null; log('Selesai.'); });
    }
    $('#scanBtn').onclick = function () {
      var b = this; b.disabled = true; log('Memindai folder Drive. Setiap putaran memproses maksimal 3 PDF (sekitar 1 sampai 2 menit), mohon tunggu...');
      var rounds = 0, tot = 0;
      (function loop() {
        var t0 = Date.now();
        api('sbs.scan', {}).then(function (r) {
          rounds++; tot += r.diproses;
          (r.items || []).forEach(function (x) { log('  ' + x); });
          log('Putaran ' + rounds + ' (' + Math.round((Date.now() - t0) / 1000) + ' dtk): berhasil ' + r.diproses + ', gagal ' + r.gagal + ', duplikat ' + r.duplikat + ' | sisa ' + r.sisa + ' dari ' + r.baru + ' file baru (total PDF ' + r.totalPdf + ')');
          (r.errors || []).forEach(function (x) { log('  ! ' + x); });
          if (r.berhenti) { log('BERHENTI: kuota Gemini terbatas. Coba lagi nanti, file yang belum diproses tidak hilang.'); S.sbs = null; b.disabled = false; return; }
          if (r.sisa > 0 && (r.diproses + r.gagal + r.duplikat) > 0 && rounds < 200) return loop();
          S.sbs = null; log('Selesai. Total berhasil ' + tot + ' file.'); b.disabled = false;
        }).catch(function (e) { log('BERHENTI: ' + e.message + ' (tekan Mulai pindai lagi untuk melanjutkan, file yang sudah masuk dilewati)'); b.disabled = false; });
      })();
    };
    return Promise.resolve();
  }

  /* =====================================================================
     TOPIK CUSTOM
     ===================================================================== */
  var KATEGORI = ['Umum', 'Human Factor', 'Tool dan Equipment', 'Housekeeping', 'Fire dan Hazard', 'Dokumentasi', 'Lainnya'];
  function viewTopik(el) {
    return api('topik.list').then(function (rows) {
      el.innerHTML = '<div class="section-card"><div class="section-toolbar"><div class="section-title">' + ic('star') + ' Topik Custom</div>' + (can('editor') ? '<button class="btn-accent" data-act="add">+ Tambah topik</button>' : '') + '</div>' +
        '<div class="note">Topik berstatus Antri diprioritaskan oleh jadwal otomatis (Tinggi lebih dulu) sebelum SBS dari database. Tulis deskripsi berisi poin yang wajib diangkat; AI tidak akan menambahkan fakta teknis di luar itu.</div>' +
        '<div class="table-container"><table><thead><tr><th>Judul</th><th>Kategori</th><th>Prioritas</th><th>Status</th><th>Dibuat</th><th></th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (r) {
          return '<tr><td><div class="cell-main">' + esc(r.judul) + '</div><div class="cell-sub">' + esc(String(r.deskripsi).slice(0, 110)) + '</div></td><td>' + esc(r.kategori) + '</td><td>' + esc(r.prioritas) + '</td><td>' + (r.status === 'Antri' ? '<span class="badge badge-info">Antri</span>' : '<span class="badge">Terpakai</span>') + '</td><td class="nw">' + esc(String(r.tanggal).slice(0, 10)) + '<div class="cell-sub">' + esc(r.oleh) + '</div></td><td><div class="row-actions">' +
            (can('editor') ? '<button class="btn-ghost btn-sm" data-act="edit" data-id="' + esc(r.id) + '">Ubah</button><button class="btn-ghost btn-sm" data-act="poster" data-id="' + esc(r.id) + '">Buat poster</button><button class="btn-outline-danger btn-sm" data-act="del" data-id="' + esc(r.id) + '">Hapus</button>' : '') + '</div></td></tr>';
        }).join('') : '<tr><td colspan="6" class="table-empty">Belum ada topik custom</td></tr>') + '</tbody></table></div></div>';
      el.onclick = function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return;
        var r = rows.filter(function (x) { return x.id === b.dataset.id; })[0];
        if (b.dataset.act === 'add') openTopik(null);
        if (b.dataset.act === 'edit') openTopik(r);
        if (b.dataset.act === 'poster') go('poster', { tipe: 'TOPIK', refId: r.id });
        if (b.dataset.act === 'del') confirmBox('Hapus topik "' + r.judul + '"?', 'Hapus', true).then(function (ok) { if (ok) api('topik.delete', { id: r.id }).then(function () { toast('Topik dihapus'); go('topik'); }).catch(function (er) { toast(er.message, 'err'); }); });
      };
    });
  }
  function openTopik(r) {
    r = r || { id: '', judul: '', deskripsi: '', kategori: 'Umum', prioritas: 'Normal', status: 'Antri' };
    var ov = openModal('<div class="modal-head"><h3>' + (r.id ? 'Ubah topik' : 'Tambah topik') + '</h3><button class="btn-x" data-close>&times;</button></div><div class="form-grid">' +
      '<div class="fg"><label>Judul topik</label><input id="tJ" value="' + esc(r.judul) + '" placeholder="Contoh: Bahaya heat stress saat kerja di luar hangar"></div>' +
      '<div class="fg"><label>Deskripsi / poin wajib</label><textarea id="tD" rows="6" placeholder="Tulis kejadian, penyebab, dan poin yang harus disampaikan.">' + esc(r.deskripsi) + '</textarea></div>' +
      '<div class="fg c4"><label>Kategori</label><select id="tK">' + KATEGORI.map(function (k) { return '<option ' + (k === r.kategori ? 'selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
      '<div class="fg c4"><label>Prioritas</label><select id="tP">' + ['Tinggi', 'Normal', 'Rendah'].map(function (k) { return '<option ' + (k === r.prioritas ? 'selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
      '<div class="fg c4"><label>Status</label><select id="tS">' + ['Antri', 'Terpakai'].map(function (k) { return '<option ' + (k === r.status ? 'selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="modal-foot"><button class="btn-ghost" data-close>Batal</button><button class="btn-accent" id="tSave">Simpan</button></div>');
    ov.querySelector('#tSave').onclick = function () {
      var b = this; spin(b, true);
      api('topik.save', { data: { id: r.id, judul: ov.querySelector('#tJ').value, deskripsi: ov.querySelector('#tD').value, kategori: ov.querySelector('#tK').value, prioritas: ov.querySelector('#tP').value, status: ov.querySelector('#tS').value } })
        .then(function () { toast('Topik disimpan'); ov.close(); go('topik'); }).catch(function (e) { toast(e.message, 'err'); spin(b, false); });
    };
  }

  /* =====================================================================
     POSTER: detail bersama (generator dan riwayat)
     ===================================================================== */
  /* Verifikator, editor, dan admin boleh memeriksa, mengedit teks, menyetujui, dan mengunci. */
  function bisaPeriksa() { return can('editor') || S.user.role === 'verifikator'; }
  /* Poster layar penuh: ketuk gambar untuk beralih antara pas layar dan ukuran besar */
  function zoomPoster(src) {
    var z = document.createElement('div');
    z.className = 'zoom-layar';
    z.innerHTML = '<button class="zoom-tutup" type="button" aria-label="Tutup">&times;</button><div class="zoom-isi"><img src="' + src + '" alt="Poster diperbesar"></div><div class="zoom-petunjuk">Ketuk poster untuk memperbesar atau mengecilkan</div>';
    function tutup() { z.remove(); document.removeEventListener('keydown', tombol, true); }
    function tombol(e) { if (e.key === 'Escape') { e.stopPropagation(); tutup(); } }
    var isi = z.querySelector('.zoom-isi'), img = z.querySelector('img');
    img.onclick = function (e) {
      var r = img.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      if (z.classList.toggle('besar')) { isi.scrollLeft = x * img.offsetWidth - isi.clientWidth / 2; isi.scrollTop = y * img.offsetHeight - isi.clientHeight / 2; }
    };
    isi.onclick = function (e) { if (e.target === isi) tutup(); };
    z.querySelector('.zoom-tutup').onclick = tutup;
    document.addEventListener('keydown', tombol, true);
    document.body.appendChild(z);
  }

  function labelDesain(t) { return t.id + ' ' + t.nama + (t.tips ? ' \u00b7 ' + t.tips + ' tips' : ''); }
  function desainUntuk(jml) {
    var semua = S.tpls || [];
    var sama = semua.filter(function (t) { return !t.tips || t.tips === jml; });
    return sama.length ? sama : semua;
  }
  function genDetailHTML(g) {
    var locked = g.status === 'Terkirim';
    /* Poster yang sudah disetujui: hanya verifikator atau admin yang boleh mengubah */
    var setuju = g.status === 'Disetujui' || (!!g.disetujui && g.disetujui !== '-');
    var tahan = setuju && !(S.user.role === 'admin' || S.user.role === 'verifikator');
    var ed = can('editor') && !locked;
    var cek = bisaPeriksa() && !locked && !tahan;
    var jmlTip = ((g.konten || {}).tips || []).length, opsiTip = '';
    var pilihanTpl = desainUntuk(jmlTip);
    var ada = pilihanTpl.some(function (t) { return String(t.id) === String(g.template); });
    var tpls = '<select data-tplsel ' + (cek ? '' : 'disabled') + '>' + (ada ? '' : '<option value="' + esc(g.template) + '" selected>Desain sekarang (' + esc(g.template) + ')</option>') + pilihanTpl.map(function (t) { return '<option value="' + esc(t.id) + '" ' + (String(t.id) === String(g.template) ? 'selected' : '') + '>' + esc(labelDesain(t)) + '</option>'; }).join('') + '</select>';
    for (var n = 1; n <= jmlTip; n++) opsiTip += '<option value="' + n + '">Gambar tips ' + n + '</option>';
    var canApprove = cek && ['Draft', 'Menunggu Approval', 'Ditolak', 'Gagal Kirim'].indexOf(g.status) >= 0;
    var sim = S.pref.fonnteMode !== 'LIVE';
    return '<div class="poster-wrap"><div>' + (g.image ? '<img class="poster-img" src="' + g.image + '" alt="Poster" title="Ketuk untuk memperbesar"><button class="btn-ghost btn-sm btn-zoom" type="button">&#128269; Perbesar</button>' : '<div class="poster-empty">Belum ada gambar poster</div>') + '</div><div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">' + stBadge(g.status) + '<span class="badge">' + esc(g.nomor) + '</span><span class="badge">Poster untuk ' + esc(g.tanggal) + '</span><span class="badge">Dibuat ' + esc(g.dibuatPada || '-') + '</span><span class="badge badge-info">Gambar: ' + esc(g.gambarSumber || '-') + '</span></div>' +
      '<h3 style="color:var(--navy);margin-bottom:8px">' + esc(g.judul) + '</h3>' +
      '<dl class="kv"><dt>Sumber</dt><dd>' + esc(g.noSbs || '-') + '</dd><dt>Terkait lintas tahun</dt><dd>' + esc(g.terkait || '-') + '</dd><dt>Dibuat oleh</dt><dd>' + esc(g.dibuat || '-') + '</dd><dt>Disetujui oleh</dt><dd>' + esc(g.disetujui || '-') + '</dd>' +
      (g.waktuKirim ? '<dt>Waktu kirim</dt><dd>' + esc(g.waktuKirim) + '</dd>' : '') + (g.catatan ? '<dt>Catatan</dt><dd>' + esc(g.catatan) + '</dd>' : '') + '</dl>' +
      (tahan && !locked ? '<div class="note warn mt">Poster sudah disetujui. Hanya verifikator atau admin yang dapat mengubahnya.</div>' : '') +
      (bisaPeriksa() && !tahan ? '<details class="mt ubah"><summary>Ubah desain atau gambar</summary><div class="mt"><div class="section-hint" style="margin-bottom:6px">Desain untuk ' + jmlTip + ' tips (pilih untuk melihat pratinjau dulu; ganti desain tidak memakai kuota gambar AI)</div><div style="display:flex;gap:6px;flex-wrap:wrap">' + tpls + '</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + (ed && cek ? '<button class="btn-ghost btn-sm" data-act="gutama">Buat ulang gambar utama</button><button class="btn-ghost btn-sm" data-act="gunggah">Unggah gambar utama</button><select data-tipsel><option value="">Buat ulang gambar tips...</option>' + opsiTip + '</select>' : '') + '</div>' + (ed && cek ? '<div class="kq-mini" data-kuota="mini"></div>' : '') + '</div></details>' : '') +
      '<div class="mt" style="display:flex;gap:8px;flex-wrap:wrap">' +
      (cek ? '<button class="btn-ghost btn-sm" data-act="edit">Edit teks</button>' : '') +
      (canApprove ? '<button class="btn-ok btn-sm" data-act="approve">Setujui</button><button class="btn-outline-danger btn-sm" data-act="reject">Tolak</button>' : '') +
      (cek && g.status === 'Disetujui' ? '<button class="btn-ghost btn-sm" data-act="unapprove">Batalkan persetujuan</button>' : '') +
      (ed && g.fileId && g.status !== 'Terkirim' && !(sim && g.status === 'Simulasi Terkirim') ? '<button class="btn-accent btn-sm" data-act="send">' + (sim ? 'Kirim (simulasi)' : 'Kirim ke WhatsApp') + '</button>' : '') +
      (g.image ? '<a download="' + esc(g.nomor) + '.jpg" href="' + g.image + '"><button class="btn-ghost btn-sm" type="button">Unduh poster</button></a>' : '') +
      (g.link ? '<a href="' + esc(g.link) + '" target="_blank" rel="noopener"><button class="btn-ghost btn-sm" type="button">Buka di Drive</button></a>' : '') +
      (can('admin') ? '<button class="btn-outline-danger btn-sm right" data-act="del">Hapus</button>' : '') + '</div>' +
      '<div class="mt"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="color:var(--navy)">Caption WhatsApp</b><button class="btn-ghost btn-sm" data-act="copy">Salin</button></div><div class="pre">' + esc(g.caption) + '</div></div>' +
      '</div></div>';
  }
  /* Potong tengah ke 4:3 dan perkecil di browser sebelum dikirim */
  function pilihGambar(lanjut) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/jpeg,image/png';
    inp.onchange = function () {
      var file = inp.files[0]; if (!file) return;
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = 1024; c.height = 768;
        var k = Math.max(c.width / img.width, c.height / img.height), w = img.width * k, h = img.height * k, x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
        URL.revokeObjectURL(url);
        lanjut(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = function () { toast('Berkas bukan gambar yang valid', 'err'); };
      img.src = url;
    };
    inp.click();
  }
  function bindGen(root, g, after) {
    var gbr = root.querySelector('.poster-img'), tz = root.querySelector('.btn-zoom');
    if (gbr && tz) gbr.onclick = tz.onclick = function () { zoomPoster(g.image); };
    root.onchange = function (e) {
      var t = e.target, tugas;
      if (t.hasAttribute('data-tplsel')) {
        var pilih = t.value; t.value = String(g.template);
        return pratinjauDesain({ id: g.id, templateId: pilih, daftar: desainUntuk(((g.konten || {}).tips || []).length), pakai: function (tpl) {
          if (String(tpl) === String(g.template)) return;
          busy('Merender ulang poster...', api('gen.rerender', { id: g.id, templateId: tpl })).then(function (ng) { if (ng) after(ng); }).catch(function (er) { toast(er.message, 'err'); });
        } });
      }
      if (t.hasAttribute('data-tipsel') && t.value) tugas = { id: g.id, regenImage: true, gambarMode: 'tip:' + t.value };
      else return;
      busy('Merender ulang poster...', api('gen.rerender', tugas)).then(function (ng) { if (ng) after(ng); if (tugas.regenImage) kuotaBaru(); }).catch(function (er) { toast(er.message, 'err'); });
    };
    if (window.ESB.pasangKuota) window.ESB.pasangKuota();
    root.onclick = function (e) {
      var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
      var a = b.dataset.act;
      var run = function (txt, p) { return busy(txt, p).then(function (ng) { if (ng) after(ng); }).catch(function (er) { toast(er.message, 'err'); }); };
      var ganti = function (mode) { return run('Mengganti gambar dan merender ulang...', api('gen.rerender', { id: g.id, regenImage: true, gambarMode: mode })).then(kuotaBaru); };
      if (a === 'gutama') return ganti('utama');
      if (a === 'gunggah') return pilihGambar(function (uri) { ganti('unggah:' + uri); });
      if (a === 'edit') return openGenEdit(g, after);
      if (a === 'copy') { navigator.clipboard.writeText(g.caption || '').then(function () { toast('Caption disalin'); }); return; }
      var statusCall = function (st, msg) { return api('gen.status', { id: g.id, status: st }).then(function () { toast(msg); return api('gen.get', { id: g.id }); }); };
      if (a === 'approve') return run('Menyimpan persetujuan...', statusCall('Disetujui', 'Poster disetujui'));
      if (a === 'reject') return run('Menyimpan...', statusCall('Ditolak', 'Poster ditolak'));
      if (a === 'unapprove') return run('Menyimpan...', statusCall('Draft', 'Persetujuan dibatalkan'));
      if (a === 'send') {
        return confirmBox(S.pref.fonnteMode === 'LIVE' ? 'Kirim poster ini ke WhatsApp sekarang?' : 'Mode simulasi: pengiriman dicatat tetapi tidak dikirim ke WhatsApp. Lanjutkan?', 'Kirim').then(function (ok) {
          if (ok) run('Memproses pengiriman...', api('gen.send', { id: g.id }).then(function (r) { toast(r.simulasi ? 'Simulasi tercatat' : 'Terkirim'); return api('gen.get', { id: g.id }); }));
        });
      }
      if (a === 'del') return confirmBox('Hapus poster ini beserta file gambarnya?', 'Hapus', true).then(function (ok) { if (ok) api('gen.delete', { id: g.id }).then(function () { toast('Poster dihapus'); var m = root.closest('.modal-overlay'); if (m) m.remove(); go(S.view); }).catch(function (er) { toast(er.message, 'err'); }); });
    };
  }
  /* Pratinjau desain sebelum dipakai: HTML poster dari server ditampilkan langsung (tanpa render, tanpa kuota AI) */
  function pratinjauDesain(opsi) {
    var daftar = opsi.daftar || S.tpls || [], cache = {}, kini = String(opsi.templateId), besar = false;
    var z = document.createElement('div');
    z.className = 'pv-layar';
    z.innerHTML = '<div class="pv-atas"><button type="button" class="pv-nav" data-geser="-1" aria-label="Desain sebelumnya">&#8249;</button><select class="pv-pilih">' +
      daftar.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(labelDesain(t)) + '</option>'; }).join('') +
      '</select><button type="button" class="pv-nav" data-geser="1" aria-label="Desain berikutnya">&#8250;</button></div>' +
      '<div class="pv-isi"><div class="pv-status"></div><div class="pv-kertas"><iframe sandbox="allow-scripts" title="Pratinjau desain" scrolling="no" tabindex="-1"></iframe><div class="pv-kaca" title="Ketuk untuk memperbesar"></div></div></div>' +
      '<div class="pv-bawah"><div class="pv-ket"></div><div class="pv-tombol"><button type="button" class="pv-batal">Batal</button><button type="button" class="pv-zoom">Perbesar</button><button type="button" class="pv-pakai">Pakai desain ini</button></div></div>';
    var sel = z.querySelector('.pv-pilih'), isi = z.querySelector('.pv-isi'), kertas = z.querySelector('.pv-kertas'), frame = z.querySelector('iframe'),
      status = z.querySelector('.pv-status'), pakai = z.querySelector('.pv-pakai'), bzoom = z.querySelector('.pv-zoom'), ket = z.querySelector('.pv-ket');
    ket.textContent = opsi.id ? 'Pratinjau dengan isi poster ini. Ketuk poster untuk memperbesar.' : 'Contoh tata letak dan jumlah tips. Isi poster Anda nanti mengikuti SBS atau topik yang dipilih.';
    function ukur() {
      var pas = Math.min((isi.clientWidth - 16) / 1132, (isi.clientHeight - 16) / 1600);
      var k = besar ? Math.max(pas * 2, Math.min(1, 900 / 1132)) : pas;
      kertas.style.width = 1132 * k + 'px'; kertas.style.height = 1600 * k + 'px';
      frame.style.transform = 'scale(' + k + ')';
      bzoom.textContent = besar ? 'Perkecil' : 'Perbesar';
    }
    function perbesar(x, y) {
      besar = !besar; ukur();
      if (besar) { isi.scrollLeft = x * kertas.offsetWidth - isi.clientWidth / 2; isi.scrollTop = y * kertas.offsetHeight - isi.clientHeight / 2; }
    }
    function tampil(id) {
      kini = String(id); sel.value = kini;
      pakai.disabled = true; kertas.style.visibility = 'hidden';
      status.innerHTML = '<span class="spinner"></span> Memuat pratinjau...';
      var p = cache[kini] || (cache[kini] = api('gen.preview', { id: opsi.id || '', templateId: kini }));
      var minta = kini;
      p.then(function (r) {
        if (minta !== kini || !z.parentNode) return;
        frame.srcdoc = r.html; status.innerHTML = ''; kertas.style.visibility = ''; pakai.disabled = false; ukur();
      }).catch(function (e) {
        delete cache[minta];
        if (minta === kini) status.textContent = e.message;
      });
    }
    function tutup(dipakai) {
      z.remove(); document.removeEventListener('keydown', tombol, true); window.removeEventListener('resize', ukur);
      if (dipakai) opsi.pakai(kini); else if (opsi.batal) opsi.batal();
    }
    function tombol(e) { if (e.key === 'Escape') { e.stopPropagation(); tutup(false); } }
    /* jangan teruskan ke jendela di belakang */
    z.onchange = function (e) { e.stopPropagation(); if (e.target === sel) tampil(sel.value); };
    z.onclick = function (e) {
      e.stopPropagation();
      var g = e.target.closest('[data-geser]');
      if (g) { var n = daftar.length; return tampil(daftar[(sel.selectedIndex + Number(g.dataset.geser) + n) % n].id); }
      if (e.target.closest('.pv-kaca')) { var r = kertas.getBoundingClientRect(); return perbesar((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }
      if (e.target === bzoom) return perbesar(0.5, 0.3);
      if (e.target === pakai) return tutup(true);
      if (e.target.closest('.pv-batal')) return tutup(false);
    };
    document.addEventListener('keydown', tombol, true);
    window.addEventListener('resize', ukur);
    document.body.appendChild(z);
    tampil(kini);
  }
  function openGenEdit(g, after) {
    var k = g.konten || {}, tips = k.tips || [];
    var jml = tips.length, rows = '';
    for (var i = 0; i < jml; i++) rows += '<div class="tip-edit"><b>' + (i + 1) + '</b><input data-tj="' + i + '" maxlength="44" placeholder="Judul tip" value="' + esc(tips[i].judul || '') + '"><div><textarea data-ti="' + i + '" maxlength="120" rows="3" placeholder="Isi tip">' + esc(tips[i].isi || '') + '</textarea><small class="hitung" data-th="' + i + '"></small></div></div>';
    var ov = openModal('<div class="modal-head"><h3>Edit teks poster</h3><button class="btn-x" data-close>&times;</button></div><div class="form-grid">' +
      '<div class="fg"><label>Judul</label><input id="eJ" maxlength="90" value="' + esc(k.judul) + '"></div>' +
      '<div class="fg"><label>Background</label><textarea id="eB" maxlength="700" rows="4">' + esc(k.background) + '</textarea></div>' +
      '<div class="fg"><label>Maintenance tips (' + jml + ' tip, sesuai desain poster)</label>' + rows + '</div>' +
      '<div class="fg"><label>Pesan penutup</label><input id="eP" maxlength="130" value="' + esc(k.pesan_penutup) + '"></div>' +
      '<div class="fg"><label>Caption WhatsApp</label><textarea id="eC" rows="9">' + esc(g.caption) + '</textarea></div></div>' +
      '<div class="note warn mt">Mengubah teks akan merender ulang poster dan mengembalikan status ke Draft (perlu disetujui ulang). Pastikan fakta teknis sesuai dokumen sumber.</div>' +
      '<div class="modal-foot"><button class="btn-ghost" data-close>Batal</button><button class="btn-accent" id="eSave">Simpan dan render</button></div>', 'lg');
    [].forEach.call(ov.querySelectorAll('[data-ti]'), function (el) {
      var h = ov.querySelector('[data-th="' + el.getAttribute('data-ti') + '"]');
      var hitung = function () { h.textContent = el.value.length + ' / 120 huruf'; h.classList.toggle('penuh', el.value.length >= 120); };
      el.addEventListener('input', hitung); hitung();
    });
    ov.querySelector('#eSave').onclick = function () {
      var tp = [];
      for (var i = 0; i < jml; i++) {
        var j = ov.querySelector('[data-tj="' + i + '"]').value.trim(), s = ov.querySelector('[data-ti="' + i + '"]').value.trim();
        if (!s) { toast('Isi tip ' + (i + 1) + ' belum diisi', 'err'); return; }
        tp.push({ judul: j, isi: s });
      }
      var payload = { id: g.id, konten: { judul: ov.querySelector('#eJ').value, background: ov.querySelector('#eB').value, tips: tp, pesan_penutup: ov.querySelector('#eP').value }, caption: ov.querySelector('#eC').value };
      ov.close();
      busy('Menyimpan dan merender ulang poster...', api('gen.update', payload)).then(after).catch(function (e) { toast(e.message, 'err'); });
    };
  }
  function segarkan() {
    if (S.view === 'kalender' && window.ESB.segarkanKalender) return window.ESB.segarkanKalender();
    if (S.view === 'riwayat' || S.view === 'dashboard') go(S.view);
  }
  function kuotaBaru() { if (window.ESB.kuotaBaru) window.ESB.kuotaBaru(); }
  var sedangBuka = false;
  function openGen(id, sesudah) {
    /* Tanda memuat muncul sejak klik pertama; klik ulang selama memuat diabaikan */
    if (sedangBuka) return;
    sedangBuka = true;
    busy('Memuat poster...', Promise.all([ensureTpls(), api('gen.get', { id: id })])).then(function (r) {
      var g = r[1];
      sedangBuka = false;
      var ov = openModal('<div class="modal-head"><h3>Poster ' + esc(g.nomor) + '</h3><button class="btn-x" data-close>&times;</button></div><div id="gBody"></div>', 'xl');
      var body = ov.querySelector('#gBody');
      var berubah = false;
      function draw(x) { if (x !== g) berubah = true; g = x; body.innerHTML = genDetailHTML(g); bindGen(body, g, draw); }
      draw(g);
      /* Saat jendela ditutup, layar di belakangnya dimuat ulang bila poster berubah */
      var tutup = ov.remove, sudah = false;
      ov.close = ov.remove = function () {
        tutup.call(ov);
        if (sudah) return; sudah = true;
        if (sesudah) sesudah(); else if (berubah) segarkan();
      };
      $$('[data-close]', ov).forEach(function (b) { b.onclick = ov.close; });
    }).catch(function (e) { sedangBuka = false; toast(e.message, 'err'); });
  }

  /* =====================================================================
     BUAT POSTER
     ===================================================================== */
  function viewPoster(el) {
    return Promise.all([ensureSbs(true), api('topik.list'), ensureTpls()]).then(function (res) {
      var sbs = res[0].filter(function (s) { return s.status === 'OK'; }).sort(function (a, b) { return String(b.tahun).localeCompare(String(a.tahun)) || String(b.no).localeCompare(String(a.no)); });
      var topik = res[1];
      var tpls = res[2];
      var pre = S.posterPre || {}; S.posterPre = null;
      var src = pre.tipe || 'AUTO';
      el.innerHTML = '<div class="kq" data-kuota="penuh"><div class="kq-angka">Memuat kuota AI...</div></div><div class="grid-2-1 stack"><div class="section-card"><div class="section-title">' + ic('poster') + ' Pengaturan poster</div><div class="form-grid mt">' +
        '<div class="fg"><label>Sumber konten</label><div class="seg" id="srcSeg"><button data-s="AUTO">Otomatis</button><button data-s="SBS">Pilih SBS</button><button data-s="TOPIK">Pilih topik custom</button></div><div class="help" id="srcHelp"></div></div>' +
        '<div class="fg hidden" id="gSbs"><label>SBS sumber</label><select id="selSbs">' + sbs.map(function (s) { return '<option value="' + esc(s.id) + '" ' + (pre.refId === s.id ? 'selected' : '') + '>' + esc((s.no || '-') + ' (' + s.tahun + ') ' + s.judul) + '</option>'; }).join('') + '</select></div>' +
        '<div class="fg hidden" id="gTopik"><label>Topik custom</label><select id="selTopik">' + topik.map(function (t) { return '<option value="' + esc(t.id) + '" ' + (pre.refId === t.id ? 'selected' : '') + '>' + esc(t.judul + ' [' + t.status + ']') + '</option>'; }).join('') + '</select></div>' +
        '<div class="fg"><label>Desain</label><select id="selTpl"><option value="">Acak (tidak berulang dalam bulan yang sama)</option>' + tpls.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(labelDesain(t)) + '</option>'; }).join('') + '</select></div>' +
        '<div class="fg c6"><label>Tanggal poster</label><input type="date" id="selDate"></div></div>' +
        '<div class="mt"><button class="btn-accent" id="btnGen">Buat poster</button><div class="kq-mini" data-kuota="mini"></div></div></div>' +
        '<div class="section-card" id="resCard"><div class="section-title">Hasil</div><div class="poster-empty mt">Poster akan tampil di sini setelah dibuat. Proses biasanya 1 sampai 3 menit.</div></div></div>';
      $('#selDate').value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      var helps = { AUTO: 'Sistem memilih topik custom berstatus Antri (prioritas tertinggi), atau SBS yang belum dipakai dalam beberapa hari terakhir dengan bobot lebih besar untuk risiko High.', SBS: 'Poster disusun dari SBS yang Anda pilih, dengan pembanding dari SBS terkait tahun lain.', TOPIK: 'Poster disusun dari deskripsi topik custom Anda.' };
      function setSrc(s) {
        src = s;
        $$('#srcSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.s === s); });
        $('#gSbs').classList.toggle('hidden', s !== 'SBS'); $('#gTopik').classList.toggle('hidden', s !== 'TOPIK');
        $('#srcHelp').textContent = helps[s];
      }
      setSrc(src);
      if (window.ESB.pasangKuota) window.ESB.pasangKuota();
      $('#srcSeg').onclick = function (e) { var b = e.target.closest('button'); if (b) setSrc(b.dataset.s); };
      var selT = $('#selTpl'), tplLalu = selT.value;
      selT.onchange = function () {
        if (!selT.value) { tplLalu = ''; return; }
        pratinjauDesain({ templateId: selT.value, pakai: function (t) { selT.value = tplLalu = String(t); }, batal: function () { selT.value = tplLalu; } });
      };
      $('#btnGen').onclick = function () {
        var params = { tipe: src, templateId: $('#selTpl').value, tanggal: $('#selDate').value };
        if (src === 'SBS') params.refId = $('#selSbs').value;
        if (src === 'TOPIK') params.refId = $('#selTopik').value;
        if ((src === 'SBS' || src === 'TOPIK') && !params.refId) return toast('Pilih sumber terlebih dahulu', 'warn');
        busy('AI menyusun teks, gambar, dan poster. Mohon tunggu 1 sampai 3 menit...', api('gen.create', params)).then(function (g) {
          toast('Poster dibuat dengan status Draft');
          var rc = $('#resCard');
          function draw(x) { g = x; rc.innerHTML = '<div class="section-title">Hasil</div><div class="mt" id="gBody2">' + genDetailHTML(g) + '</div>'; bindGen($('#gBody2'), g, draw); }
          draw(g);
          kuotaBaru();
        }).catch(function (e) { toast(e.message, 'err'); kuotaBaru(); });
      };
    });
  }

  /* =====================================================================
     RIWAYAT
     ===================================================================== */
  var THUMBS = {};
  function viewRiwayat(el) {
    return Promise.all([api('gen.list'), ensureTpls()]).then(function (res) {
      var rows = res[0], f = S.f.riwayat;
      if (!f.mode) f.mode = 'galeri';
      var sts = {}; rows.forEach(function (r) { sts[r.status] = 1; });
      el.innerHTML = '<div class="section-card"><div class="section-toolbar"><div class="section-title">' + ic('history') + ' Riwayat poster <span class="badge" id="rwCount"></span></div>' +
        '<div class="seg" id="rwMode"><button data-m="galeri">Galeri</button><button data-m="tabel">Tabel</button></div></div>' +
        '<div class="filter-bar"><input class="search" id="rQ" placeholder="Cari judul, nomor, sumber..." value="' + esc(f.q) + '"><select id="rS"><option value="">Semua status</option>' + Object.keys(sts).map(function (s) { return '<option ' + (f.status === s ? 'selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></div>' +
        '<div id="rwView"></div></div>';
      function loadThumbs(list) {
        var need = list.filter(function (r) { return r.fileId && !(r.id in THUMBS); }).map(function (r) { return r.id; });
        function paint() { $$('[data-th]').forEach(function (d) { var u = THUMBS[d.dataset.th]; if (u) d.innerHTML = '<img alt="Poster" src="' + u + '">'; else if (d.dataset.th in THUMBS) d.innerHTML = '<span class="faint">Tanpa pratinjau</span>'; }); }
        paint();
        var chain = Promise.resolve();
        for (var i = 0; i < need.length; i += 6) (function (chunk) {
          chain = chain.then(function () {
            if (S.view !== 'riwayat' || f.mode !== 'galeri') return;
            return api('gen.thumbs', { ids: chunk.slice(0, 6) }).then(function (r) {
              chunk.forEach(function (id) { THUMBS[id] = r[id] || ''; });
              paint();
            }).catch(function () { chunk.forEach(function (id) { THUMBS[id] = ''; }); paint(); });
          });
        })(need.slice(i, i + 6));
      }
      function draw() {
        var q = f.q.toLowerCase();
        var list = rows.filter(function (r) { return (!f.status || r.status === f.status) && (!q || (r.judul + ' ' + r.nomor + ' ' + r.noSbs).toLowerCase().indexOf(q) >= 0); });
        $('#rwCount').textContent = list.length + ' poster';
        $$('#rwMode button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === f.mode); });
        if (f.mode === 'galeri') {
          $('#rwView').innerHTML = list.length ? '<div class="gal">' + list.map(function (r) {
            return '<div class="gal-item" data-open="' + esc(r.id) + '"><div class="gal-img" data-th="' + esc(r.id) + '">' + (r.fileId ? '<span class="spinner dark"></span>' : '<span class="faint">Belum ada gambar</span>') + '</div><div class="gal-meta"><div class="cell-main gal-title">' + esc(r.judul) + '</div><div class="cell-sub">' + esc(r.nomor) + ' &middot; ' + esc(r.tanggal) + '</div><div class="gal-badges">' + stBadge(r.status) + '<span class="badge">' + esc(r.template) + '</span>' + (r.gambarSumber ? '<span class="badge badge-info">' + esc(r.gambarSumber) + '</span>' : '') + '</div></div></div>';
          }).join('') + '</div>' : '<div class="table-empty">Belum ada poster</div>';
          loadThumbs(list);
        } else {
          $('#rwView').innerHTML = '<div class="table-container"><table><thead><tr><th>Untuk tanggal</th><th>Dibuat</th><th>Nomor</th><th>Judul</th><th>Sumber</th><th>Desain</th><th>Gambar</th><th>Status</th><th>Terkirim</th></tr></thead><tbody>' + (list.length ? list.map(function (r) {
            return '<tr class="clickable" data-open="' + esc(r.id) + '"><td class="nw">' + esc(r.tanggal) + '</td><td class="nw">' + esc(r.dibuatPada || '-') + '</td><td class="nw cell-main">' + esc(r.nomor) + '</td><td>' + esc(r.judul) + '</td><td>' + esc(r.noSbs) + '</td><td>' + esc(r.template) + '</td><td>' + esc(r.gambarSumber || '-') + '</td><td>' + stBadge(r.status) + '</td><td class="nw">' + esc(r.waktuKirim || '-') + '</td></tr>';
          }).join('') : '<tr><td colspan="8" class="table-empty">Belum ada poster</td></tr>') + '</tbody></table></div>';
        }
      }
      draw();
      $('#rQ').oninput = function () { f.q = this.value; draw(); };
      $('#rS').onchange = function () { f.status = this.value; draw(); };
      $('#rwMode').onclick = function (e) { var b = e.target.closest('button'); if (b) { f.mode = b.dataset.m; draw(); } };
      el.onclick = function (e) { var r = e.target.closest('[data-open]'); if (r) openGen(r.dataset.open); };
    });
  }

  /* =====================================================================
     PENGATURAN (form generik dari definisi backend)
     ===================================================================== */
  var OPT_LABEL = {
    APPROVAL_MODE: { wajib: 'Wajib approve', otomatis: 'Otomatis tanpa approve' },
    GAMBAR_MODE: { pdf_ikon: 'Foto PDF, jika tidak ada pakai ilustrasi/ikon (disarankan)', pdf_poll: 'Foto PDF, lalu Pollinations AI, lalu ikon', poll: 'Pollinations AI, lalu ikon', pdf: 'Hanya foto dari PDF', ikon: 'Hanya ilustrasi/ikon bermerek', gemini: 'Hanya Gemini (berbayar)', auto: 'PDF, Gemini, lalu ikon (berbayar)', none: 'Tanpa gambar' },
    DEFAULT_TEMPLATE: { T1: 'T1 GMF Classic', T2: 'T2 Navy Bold', T3: 'T3 Fresh Light', T4: 'T4 Hero Foto', T5: 'T5 Majalah', T6: 'T6 Daftar Periksa', ACAK: 'Acak (berganti tiap poster)' },
    FONNTE_MODE: { SIMULASI: 'SIMULASI (tidak mengirim)', LIVE: 'LIVE (kirim nyata)' },
    GMAIL_INTAKE: { OFF: 'Nonaktif', ON: 'Aktif' }
  };
  var DAYS = [[1, 'Sen'], [2, 'Sel'], [3, 'Rab'], [4, 'Kam'], [5, 'Jum'], [6, 'Sab'], [0, 'Min']];
  var FONTS = ['Montserrat', 'Roboto', 'Poppins', 'Open Sans', 'Lato', 'Nunito', 'Inter', 'Raleway', 'Source Sans 3', 'Oswald', 'Merriweather', 'Playfair Display', 'Work Sans', 'Barlow', 'Rubik', 'Quicksand', 'Noto Sans', 'Ubuntu', 'Mulish', 'PT Sans', 'Arimo'];
  var FONT_SAMPLE = 'Correct Hydraulic Line Installation 0123';
  function fontField(d) {
    var cur = d.value || (d.key === 'FONT_JUDUL' ? 'Montserrat' : 'Roboto'), bold = d.key === 'FONT_JUDUL' ? 700 : 400;
    return '<div class="fontpick" data-fontpick data-bold="' + bold + '"><input type="hidden" data-key="' + d.key + '" value="' + esc(cur) + '">' +
      '<button type="button" class="fp-btn" data-fp-toggle><span class="fp-name" style="font-family:\'' + esc(cur) + '\';font-weight:' + bold + '">' + esc(cur) + '</span><span class="fp-caret">&#9662;</span></button>' +
      '<div class="fp-list hidden">' + FONTS.map(function (f) { return '<div class="fp-item ' + (f === cur ? 'on' : '') + '" data-font="' + esc(f) + '"><span class="fp-n">' + esc(f) + '</span><span class="fp-s" style="font-family:\'' + esc(f) + '\';font-weight:' + bold + '">' + FONT_SAMPLE + '</span></div>'; }).join('') + '</div>' +
      '<div class="fp-prev" style="font-family:\'' + esc(cur) + '\';font-weight:' + bold + '">' + FONT_SAMPLE + '</div></div>';
  }
  function fieldHTML(d) {
    var dis = d.ro ? 'disabled' : '', h = '<div class="fg c6"><label>' + esc(d.label) + '</label>';
    if (d.key === 'HARI_KIRIM') {
      var on = String(d.value).split(',');
      h += '<div style="display:flex;gap:10px;flex-wrap:wrap;padding-top:6px">' + DAYS.map(function (x) { return '<label style="text-transform:none;font-size:13px;color:var(--text);font-weight:500"><input type="checkbox" data-day="' + x[0] + '" ' + (on.indexOf(String(x[0])) >= 0 ? 'checked' : '') + '> ' + x[1] + '</label>'; }).join('') + '</div>';
    } else if (d.type === 'select') {
      h += '<select data-key="' + d.key + '" ' + dis + '>' + d.options.map(function (o) {
        var lock = d.key === 'FONNTE_MODE' && o === 'LIVE' && !d.livePossible;
        return '<option value="' + o + '" ' + (o === d.value ? 'selected' : '') + ' ' + (lock ? 'disabled' : '') + '>' + esc((OPT_LABEL[d.key] || {})[o] || o) + (lock ? ' (terkunci)' : '') + '</option>';
      }).join('') + '</select>';
    } else if (d.type === 'font') {
      h += fontField(d);
    } else if (d.type === 'time') {
      h += '<input type="time" data-key="' + d.key + '" value="' + esc(d.value) + '" ' + dis + '>';
    } else if (d.secret) {
      h += '<input type="password" data-key="' + d.key + '" placeholder="' + (d.isSet ? 'Tersimpan (kosongkan jika tidak diubah)' : 'Belum diisi') + '" autocomplete="new-password" ' + dis + '>';
    } else {
      h += '<input data-key="' + d.key + '" value="' + esc(d.value) + '" ' + dis + '>';
    }
    return h + (d.help ? '<div class="help">' + esc(d.help) + '</div>' : '') + '</div>';
  }
  function settingsCard(defs, group, title, extra) {
    var list = defs.filter(function (d) { return d.group === group; });
    return '<div class="section-card" data-group="' + esc(group) + '"><div class="section-toolbar"><div class="section-title">' + esc(title || group) + '</div><button class="btn-accent btn-sm" data-act="save">Simpan</button></div>' + (extra || '') + '<div class="form-grid">' + list.map(fieldHTML).join('') + '</div></div>';
  }
  function collect(card) {
    var v = {};
    $$('[data-key]', card).forEach(function (i) { v[i.dataset.key] = i.value; });
    var days = $$('[data-day]', card);
    if (days.length) v.HARI_KIRIM = days.filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.day; }).join(',');
    return v;
  }
  function bindSettings(el, extraHandlers) {
    el.onclick = function (e) {
      var fp = e.target.closest('[data-fontpick]');
      if (fp) {
        var list = $('.fp-list', fp);
        if (e.target.closest('[data-fp-toggle]')) { $$('.fp-list', el).forEach(function (l) { if (l !== list) l.classList.add('hidden'); }); list.classList.toggle('hidden'); return; }
        var it = e.target.closest('[data-font]');
        if (it) {
          var f = it.dataset.font, bd = fp.dataset.bold;
          $('input', fp).value = f;
          $('.fp-name', fp).textContent = f; $('.fp-name', fp).style.fontFamily = "'" + f + "'";
          $('.fp-prev', fp).style.fontFamily = "'" + f + "'";
          $$('.fp-item', fp).forEach(function (x) { x.classList.toggle('on', x === it); });
          list.classList.add('hidden');
        }
        return;
      }
      $$('.fp-list', el).forEach(function (l) { l.classList.add('hidden'); });
      var b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'save') {
        var card = b.closest('[data-group]'); spin(b, true);
        api('settings.set', { values: collect(card) }).then(function (r) { toast('Pengaturan disimpan' + (r.changed.length ? ' (' + r.changed.length + ' diubah)' : '')); S.pref = {}; return api('dashboard').then(function (d) { S.pref = d.pengaturan; refreshSim(); }); })
          .catch(function (er) { toast(er.message, 'err'); }).then(function () { spin(b, false); });
        return;
      }
      if (extraHandlers && extraHandlers[b.dataset.act]) extraHandlers[b.dataset.act](b);
    };
  }
  function viewPengaturan(el) {
    return api('settings.get').then(function (defs) {
      /* kunci yang sudah tersimpan tidak perlu ditampilkan lagi */
      var tampil = defs.filter(function (d) { return !(d.secret && d.isSet); });
      var kartu = function (g, t) { return tampil.some(function (d) { return d.group === g; }) ? settingsCard(tampil, g, t) : ''; };
      el.innerHTML = kartu('Poster', 'Tampilan poster') +
        '<details class="lanjutan"><summary>Pengaturan lanjutan <small>AI, penyimpanan, SharePoint, alat uji</small></summary>' +
        kartu('AI Gemini', 'AI Gemini') + kartu('Penyimpanan', 'Penyimpanan dan logo') + kartu('Ingest', 'Ingest dari SharePoint') +
        '<div class="section-card"><div class="section-title">Alat uji</div><div style="display:flex;gap:8px;flex-wrap:wrap" class="mt"><button class="btn-ghost" data-act="tg">Uji koneksi Gemini</button><button class="btn-ghost" data-act="models">Daftar model tersedia</button><button class="btn-ghost" data-act="trender">Uji render poster A4</button></div></div></details>';
      bindSettings(el, {        tg: function (b) { spin(b, true); api('settings.testGemini').then(function (r) { toast('Gemini OK: model ' + r.model + ' menjawab "' + r.jawaban.trim() + '" dalam ' + r.ms + ' ms'); }).catch(function (e) { toast(e.message, 'err'); }).then(function () { spin(b, false); }); },
        models: function () {
          busy('Membaca daftar model...', api('settings.models')).then(function (ms) {
            var ov = openModal('<div class="modal-head"><h3>Model Gemini tersedia</h3><button class="btn-x" data-close>&times;</button></div><div class="table-container"><table><thead><tr><th>Model</th><th>Metode</th><th></th></tr></thead><tbody>' + ms.map(function (m) { return '<tr><td class="cell-main">' + esc(m.nama) + '</td><td class="cell-sub">' + esc(m.metode) + '</td><td><button class="btn-ghost btn-sm" data-use="' + esc(m.nama) + '" data-t="text">Pakai teks</button> <button class="btn-ghost btn-sm" data-use="' + esc(m.nama) + '" data-t="image">Pakai gambar</button></td></tr>'; }).join('') + '</tbody></table></div><p class="section-hint">Tombol hanya mengisi kolom. Tekan Simpan pada kartu AI Gemini untuk menerapkan.</p>', 'lg');
            ov.onclick = function (e) { var u = e.target.closest('[data-use]'); if (!u) return; var k = u.dataset.t === 'image' ? 'GEMINI_IMAGE_MODEL' : 'GEMINI_MODEL'; var inp = $('[data-key="' + k + '"]'); if (inp) inp.value = u.dataset.use; toast('Kolom ' + k + ' diisi. Jangan lupa Simpan.'); ov.close(); };
          }).catch(function (e) { toast(e.message, 'err'); });
        },
        trender: function () {
          busy('Merender poster uji A4...', api('settings.testRender')).then(function (r) {
            openModal('<div class="modal-head"><h3>Hasil uji render</h3><button class="btn-x" data-close>&times;</button></div><img class="poster-img" style="max-width:420px;margin:auto" src="' + r.image + '"><p class="section-hint">Jika proporsi bukan A4 portrait atau muncul galat ukuran halaman, isi SLIDES_BASE_ID (lihat README).</p>');
          }).catch(function (e) { toast(e.message, 'err'); });
        }
      });
    });
  }

  /* =====================================================================
     FONNTE DAN JADWAL
     ===================================================================== */
  function viewFonnte(el) {
    var admin = can('admin');
    return Promise.all([api('dashboard'), api('gen.list'), admin ? api('settings.get') : Promise.resolve(null), api('jadwal.get'), api('kal.data')]).then(function (res) {
      var d = res[0], gens = res[1], defs = res[2], lama = res[3], kal = res[4];
      S.pref = d.pengaturan; refreshSim();
      var sent = gens.filter(function (g) { return g.waktuKirim; }).slice(0, 25);
      var status = '<div class="status-grid">' +
        '<div class="status-ubin"><small>Mode kirim</small><b>' + (kal.live ? 'Kirim nyata' : 'Simulasi') + '</b><span>' + (kal.live ? 'Pesan sampai ke WhatsApp' : 'Belum ada pesan yang dikirim') + '</span></div>' +
        '<div class="status-ubin"><small>Kirim otomatis ' + ('0' + (kal.jamKirim == null ? 6 : kal.jamKirim)).slice(-2) + '.00 WIB</small><b>' + (kal.aktif ? 'Aktif' : 'Mati') + '</b><button class="btn-ghost btn-sm" data-act="kal">' + (admin ? 'Ubah hari dan jam' : 'Lihat jadwal') + '</button></div></div>' +
        (lama.aktif ? '<div class="note warn">Jadwal otomatis versi lama masih aktif. ' + (admin ? '<button class="btn-ghost btn-sm" data-act="lama">Matikan jadwal lama</button>' : 'Minta admin mematikannya.') + '</div>' : '');
      var tujuan = admin ? kartuTujuan(defs) : '';
      var logTbl = '<div class="section-card"><div class="section-title">Riwayat pengiriman</div><div class="table-container mt"><table><thead><tr><th>Waktu</th><th>Nomor</th><th>Judul</th><th>Status</th><th>Catatan</th></tr></thead><tbody>' +
        (sent.length ? sent.map(function (g) { return '<tr><td class="nw">' + esc(g.waktuKirim) + '</td><td class="nw">' + esc(g.nomor) + '</td><td>' + esc(g.judul) + '</td><td>' + stBadge(g.status) + '</td><td class="cell-sub">' + esc(String(g.catatan).slice(0, 160)) + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="table-empty">Belum ada pengiriman</td></tr>') + '</tbody></table></div></div>';
      el.innerHTML = status + tujuan + logTbl;
      if (admin) ringkasTujuan(el);
      bindSettings(el, {
        kal: function () { go(admin ? 'aturkirim' : 'kalender'); },
        lama: function (b) { spin(b, true); api('jadwal.set', { aktif: false }).then(function () { toast('Jadwal lama dimatikan'); go('fonnte'); }).catch(function (e) { toast(e.message, 'err'); spin(b, false); }); },
        grup: function (b) { b.disabled = true; busy('Memuat daftar grup WhatsApp...', api('wa.groups')).then(function (daftar) { pilihGrup(el, daftar); }).catch(function (e) { toast(e.message, 'err'); }).then(function () { b.disabled = false; }); },
        tf: function (b) { spin(b, true); api('settings.testFonnte').then(function (r) { toast(r.catatan, r.simulasi ? 'warn' : 'ok'); }).catch(function (e) { toast(e.message, 'err'); }).then(function () { spin(b, false); }); }
      });
    });
  }

  /* Tujuan kirim: nilai disimpan di input tersembunyi, admin melihat ringkasannya. */
  var namaGrup = {};
  try { namaGrup = JSON.parse(localStorage.getItem('esbs_grup') || '{}') || {}; } catch (e) { }
  function pecahTujuan(v) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function labelTujuan(t) { return t.indexOf('@g.us') < 0 ? t : (namaGrup[t] || 'Grup ' + t.replace('@g.us', '').slice(-6)); }
  function chipTujuan(t, teks) { return '<span class="chip' + (t.indexOf('@g.us') < 0 ? '' : ' grup') + '">' + esc(teks) + '<button type="button" data-hapus="' + esc(t) + '" aria-label="Hapus ' + esc(teks) + '">&times;</button></span>'; }
  function kartuTujuan(defs) {
    var mode = defs.filter(function (x) { return x.key === 'FONNTE_MODE'; })[0];
    var target = defs.filter(function (x) { return x.key === 'FONNTE_TARGET'; })[0] || { value: '' };
    return '<div class="section-card tj-kartu" data-group="Fonnte"><div class="section-toolbar"><div class="section-title">Tujuan pengiriman</div><button class="btn-accent btn-sm" data-act="save">Simpan</button></div>' +
      '<div class="form-grid">' + (mode ? fieldHTML(mode).replace('class="fg c6"', 'class="fg tj-panel tj-mode"') : '') +
      '<div class="fg tj-panel tj-wa"><label>Tujuan</label><div class="tj-tombol"><button type="button" class="tj-uji" data-act="tf">Uji koneksi</button><button type="button" class="tj-pilih" data-act="grup">Pilih tujuan</button></div>' +
      '<input type="hidden" data-key="FONNTE_TARGET" value="' + esc(target.value) + '"><div class="chips" id="tjRingkas"></div></div></div></div>';
  }
  function ringkasTujuan(el) {
    var box = el.querySelector('#tjRingkas'), input = el.querySelector('[data-key="FONNTE_TARGET"]');
    if (!box || !input) return;
    var list = pecahTujuan(input.value);
    box.innerHTML = list.length ? list.map(function (t) { return '<span class="chip' + (t.indexOf('@g.us') < 0 ? '' : ' grup') + '">' + esc(labelTujuan(t)) + '</span>'; }).join('') : '<span class="help">Belum ada tujuan</span>';
  }

  /* Pilih banyak tujuan: nomor pribadi (dikunci jadi chip) dan grup dari Fonnte. Berlaku setelah Simpan. */
  function pilihGrup(el, daftar) {
    var input = el.querySelector('[data-key="FONNTE_TARGET"]'), kini = pecahTujuan(input.value);
    daftar.forEach(function (g) { namaGrup[g.id] = g.nama; });
    try { localStorage.setItem('esbs_grup', JSON.stringify(namaGrup)); } catch (e) { }
    var nomor = kini.filter(function (x) { return x.indexOf('@g.us') < 0; });
    var grup = kini.filter(function (x) { return x.indexOf('@g.us') >= 0; });
    var ov = openModal('<div class="modal-head"><h3>Pilih tujuan</h3><button class="btn-x" data-close>&times;</button></div>' +
      '<div class="form-grid"><div class="fg"><label for="tjNo">Nomor pribadi</label><div class="chip-input"><span class="chips" id="tjNomor"></span><input id="tjNo" inputmode="tel" autocomplete="off" placeholder="Ketik nomor lalu koma"></div></div>' +
      '<div class="fg"><label for="tjCari">Grup</label><input id="tjCari" placeholder="Cari nama grup"><div class="tj-daftar">' +
      (daftar.length ? daftar.map(function (g) { return '<label data-nama="' + esc(g.nama.toLowerCase()) + '"><input type="checkbox" value="' + esc(g.id) + '" ' + (grup.indexOf(g.id) >= 0 ? 'checked' : '') + '><span>' + esc(g.nama) + '</span></label>'; }).join('')
        : '<p class="section-hint">Tidak ada grup. Pastikan nomor pengirim sudah menjadi anggota grup.</p>') +
      '</div></div><div class="fg"><label>Tujuan terpilih</label><div class="chips tj-terpilih" id="tjPilih"></div></div></div><p class="section-hint" id="tjInfo"></p>' +
      '<div class="modal-foot"><button class="btn-ghost" data-close>Batal</button><button class="btn-accent" id="tjPakai">Pakai pilihan</button></div>');
    var no = ov.querySelector('#tjNo');
    var gambar = function () {
      ov.querySelector('#tjNomor').innerHTML = nomor.map(function (n) { return chipTujuan(n, n); }).join('');
      var semua = grup.concat(nomor);
      ov.querySelector('#tjPilih').innerHTML = semua.length ? semua.map(function (t) { return chipTujuan(t, labelTujuan(t)); }).join('') : '<span class="section-hint">Belum ada</span>';
      ov.querySelector('#tjInfo').textContent = grup.length + ' grup, ' + nomor.length + ' nomor. Setiap tujuan memakai 1 kuota Fonnte per kiriman.';
    };
    /* kunci nomor: 0 di depan langsung menjadi 62; yang tidak dikenali tetap di kolom */
    var kunci = function (teks) {
      var salah = [];
      teks.split(/[,;\n]+/).forEach(function (t) {
        t = t.trim(); if (!t) return;
        var n = t.replace(/[\s().-]/g, '').replace(/^\+/, '').replace(/^0/, '62');
        if (/^\d{9,15}$/.test(n)) { if (nomor.indexOf(n) < 0) nomor.push(n); } else salah.push(t);
      });
      no.value = salah.join(', ');
      if (salah.length) toast('Nomor tidak dikenali: ' + salah.join(', '), 'err');
      gambar();
      return !salah.length;
    };
    gambar();
    no.addEventListener('input', function () { if (/[,;]/.test(no.value)) kunci(no.value); });
    no.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); kunci(no.value); }
      else if (e.key === 'Backspace' && !no.value && nomor.length) { nomor.pop(); gambar(); }
    });
    no.addEventListener('paste', function (e) {
      var t = (e.clipboardData || window.clipboardData).getData('text');
      if (/[,;\n]/.test(t)) { e.preventDefault(); kunci(no.value + t); }
    });
    no.addEventListener('blur', function () { if (/^[\d\s().+-]{9,}$/.test(no.value.trim())) kunci(no.value); });
    ov.addEventListener('change', function (e) {
      var c = e.target.closest('input[type=checkbox]'); if (!c) return;
      grup = grup.filter(function (x) { return x !== c.value; });
      if (c.checked) grup.push(c.value);
      gambar();
    });
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hapus]'); if (!b) return;
      var t = b.dataset.hapus, hapus = function (x) { return x !== t; };
      nomor = nomor.filter(hapus); grup = grup.filter(hapus);
      $$('input[type=checkbox]', ov).forEach(function (c) { if (c.value === t) c.checked = false; });
      gambar();
    });
    ov.querySelector('#tjCari').addEventListener('input', function () {
      var q = this.value.trim().toLowerCase();
      $$('label[data-nama]', ov).forEach(function (l) { l.style.display = l.dataset.nama.indexOf(q) >= 0 ? 'flex' : 'none'; });
    });
    ov.querySelector('#tjPakai').onclick = function () {
      if (no.value.trim() && !kunci(no.value)) return;
      var semua = grup.concat(nomor);
      if (!semua.length) return toast('Pilih minimal satu grup atau isi satu nomor', 'err');
      input.value = semua.join(',');
      ov.remove();
      ringkasTujuan(el);
      toast(semua.length + ' tujuan terpilih. Tekan Simpan untuk memakainya.', 'warn');
    };
  }

  /* =====================================================================
     USER, LOG, PROFIL
     ===================================================================== */
  function viewUsers(el) {
    return api('users.list').then(function (rows) {
      el.innerHTML = '<div class="section-card"><div class="section-toolbar"><div class="section-title">' + ic('users') + ' Kelola User</div><button class="btn-accent" data-act="add">+ Tambah user</button></div>' +
        '<div class="note"><b>Admin</b>: semua menu. <b>Editor</b>: upload, topik, buat poster, approve, kirim. <b>Verifikator</b>: memeriksa, edit teks, setujui/tolak, kunci jadwal. <b>Viewer</b>: hanya melihat.</div>' +
        '<div class="table-container"><table class="tb-user"><thead><tr><th>Username</th><th>Nama</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody>' +
        rows.map(function (u) { return '<tr><td class="cell-main">' + esc(u.username) + '</td><td>' + esc(u.nama) + '</td><td>' + esc(u.role) + '</td><td>' + (u.status === 'Aktif' ? '<span class="badge badge-ok">Aktif</span>' : '<span class="badge badge-danger">Nonaktif</span>') + (u.wajib ? ' <span class="badge badge-warn">Belum ganti password</span>' : '') + '</td><td class="nw">' + esc(u.login || '-') + '</td><td><div class="row-actions"><button class="btn-ghost btn-sm" data-act="edit" data-u="' + esc(u.username) + '">Ubah</button>' + (String(u.username) !== String(S.user.username) ? '<button class="btn-ghost btn-sm" data-act="reset" data-u="' + esc(u.username) + '">Reset password</button><button class="btn-outline-danger btn-sm" data-act="del" data-u="' + esc(u.username) + '">Hapus</button>' : '') + '</div></td></tr>'; }).join('') + '</tbody></table></div></div>';
      el.onclick = function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return;
        var u = rows.filter(function (x) { return String(x.username) === b.dataset.u; })[0];
        if (b.dataset.act === 'reset') resetPw(u);
        if (b.dataset.act === 'add') openUser(null);
        if (b.dataset.act === 'edit') openUser(u);
        if (b.dataset.act === 'del') confirmBox('Hapus user ' + u.username + '?', 'Hapus', true).then(function (ok) { if (ok) api('users.delete', { username: u.username }).then(function () { toast('User dihapus'); go('users'); }).catch(function (er) { toast(er.message, 'err'); }); });
      };
    });
  }
  function resetPw(u) {
    var ov = openModal('<div class="modal-head"><h3>Reset password</h3><button class="btn-x" data-close>&times;</button></div><p class="note">Akun <b>' + esc(u.username) + '</b> (' + esc(u.nama) + '). Berikan password sementara ini kepada orangnya. Ia wajib menggantinya saat masuk.</p>' +
      '<div class="form-grid mt"><div class="fg"><label>Password sementara</label><input type="text" id="rP" autocomplete="off" spellcheck="false" value="' + esc(pwAcak()) + '"><div class="pw-syarat">' + SYARAT_PW + '</div></div></div>' +
      '<div class="modal-foot"><button class="btn-ghost" data-close>Batal</button><button class="btn-ghost" id="rSalin">Salin</button><button class="btn-accent" id="rSave">Reset password</button></div>');
    ov.querySelector('#rSalin').onclick = function () { var i = ov.querySelector('#rP'); i.select(); (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).then(function () { toast('Password disalin'); }).catch(function () { toast('Salin manual dari kolom', 'warn'); }); };
    ov.querySelector('#rSave').onclick = function () {
      var b = this, pw = ov.querySelector('#rP').value;
      if (!pwSah(pw)) return toast(SYARAT_PW, 'err');
      spin(b, true);
      api('users.save', { username: String(u.username), nama: u.nama, role: u.role, status: u.status, password: pw })
        .then(function () { toast('Password direset. Sampaikan password sementara ke pengguna.'); ov.close(); go('users'); }).catch(function (e) { toast(e.message, 'err'); spin(b, false); });
    };
  }
  function openUser(u) {
    var isNew = !u; u = u || { username: '', nama: '', role: 'viewer', status: 'Aktif' };
    var ov = openModal('<div class="modal-head"><h3>' + (isNew ? 'Tambah user' : 'Ubah user') + '</h3><button class="btn-x" data-close>&times;</button></div><div class="form-grid">' +
      '<div class="fg"><label>Username (ID pegawai)</label><input id="uU" value="' + esc(u.username) + '" ' + (isNew ? 'inputmode="numeric" maxlength="6" autocomplete="off"' : 'readonly') + ' placeholder="6 digit angka"></div>' +
      '<div class="fg"><label>Nama lengkap</label><input id="uN" value="' + esc(u.nama) + '"></div>' +
      '<div class="fg c6"><label>Peran</label><select id="uR">' + ['admin', 'editor', 'verifikator', 'viewer'].map(function (r) { return '<option ' + (r === u.role ? 'selected' : '') + '>' + r + '</option>'; }).join('') + '</select></div>' +
      '<div class="fg c6"><label>Status</label><select id="uS">' + ['Aktif', 'Nonaktif'].map(function (r) { return '<option ' + (r === u.status ? 'selected' : '') + '>' + r + '</option>'; }).join('') + '</select></div>' +
      '<div class="fg"><label>' + (isNew ? 'Password awal' : 'Password baru (kosongkan jika tidak diubah)') + '</label><input type="password" id="uP" autocomplete="new-password"><div class="pw-syarat">' + SYARAT_PW + ' Pengguna wajib menggantinya saat masuk.</div></div></div>' +
      '<div class="modal-foot"><button class="btn-ghost" data-close>Batal</button><button class="btn-accent" id="uSave">Simpan</button></div>');
    if (isNew) ov.querySelector('#uU').oninput = function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); };
    ov.querySelector('#uSave').onclick = function () {
      var b = this, pw = ov.querySelector('#uP').value;
      if (isNew && !/^\d{6}$/.test(ov.querySelector('#uU').value)) return toast('Username wajib ID pegawai 6 digit.', 'err');
      if ((isNew || pw) && !pwSah(pw)) return toast(SYARAT_PW, 'err');
      spin(b, true);
      api('users.save', { username: ov.querySelector('#uU').value, nama: ov.querySelector('#uN').value, role: ov.querySelector('#uR').value, status: ov.querySelector('#uS').value, password: ov.querySelector('#uP').value })
        .then(function () { toast('User disimpan'); ov.close(); go('users'); }).catch(function (e) { toast(e.message, 'err'); spin(b, false); });
    };
  }
  function viewLog(el) {
    return api('log.list', { limit: 400 }).then(function (rows) {
      el.innerHTML = '<div class="section-card"><div class="section-toolbar"><div class="section-title">' + ic('log') + ' Log aktivitas</div></div><div class="filter-bar"><input class="search" id="lq" placeholder="Cari user, aksi, detail..." value="' + esc(S.f.log) + '"></div><div class="table-container"><table><thead><tr><th>Waktu</th><th>User</th><th>Aksi</th><th>Detail</th></tr></thead><tbody id="lb"></tbody></table></div></div>';
      function draw() {
        var q = S.f.log.toLowerCase();
        var list = rows.filter(function (r) { return !q || (r.User + ' ' + r.Aksi + ' ' + r.Detail).toLowerCase().indexOf(q) >= 0; });
        $('#lb').innerHTML = list.length ? list.map(function (r) { return '<tr><td class="nw">' + esc(r.Waktu) + '</td><td>' + esc(r.User) + '</td><td><span class="badge">' + esc(r.Aksi) + '</span></td><td class="cell-sub" style="font-size:12px">' + esc(r.Detail) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="table-empty">Tidak ada log</td></tr>';
      }
      draw();
      $('#lq').oninput = function () { S.f.log = this.value; draw(); };
    });
  }
  function viewProfil(el) {
    el.innerHTML = '<div class="grid-2"><div class="section-card"><div class="section-title">' + ic('user') + ' Akun</div><dl class="kv mt"><dt>Username</dt><dd>' + esc(S.user.username) + '</dd><dt>Nama</dt><dd>' + esc(S.user.nama) + '</dd><dt>Peran</dt><dd>' + esc(S.user.role) + '</dd></dl></div>' +
      '<div class="section-card"><div class="section-title">Ganti password</div><div class="form-grid mt"><div class="fg"><label>Password lama</label><input type="password" id="pL" autocomplete="current-password"></div><div class="fg"><label>Password baru</label><input type="password" id="pB" autocomplete="new-password"><div class="pw-syarat">' + SYARAT_PW + '</div></div></div><div class="mt"><button class="btn-accent" id="pSave">Simpan password</button></div></div></div>';
    $('#pSave').onclick = function () {
      var b = this;
      if (!pwSah($('#pB').value)) return toast(SYARAT_PW, 'err');
      spin(b, true);
      api('me.password', { lama: $('#pL').value, baru: $('#pB').value }).then(function () { toast('Password diganti'); $('#pL').value = ''; $('#pB').value = ''; }).catch(function (e) { toast(e.message, 'err'); }).then(function () { spin(b, false); });
    };
    return Promise.resolve();
  }

  var VIEWS = { analytic: viewAnalytic, dashboard: viewDashboard, sbs: viewSbs, ingest: viewIngest, topik: viewTopik, poster: viewPoster, riwayat: viewRiwayat, fonnte: viewFonnte, pengaturan: viewPengaturan, users: viewUsers, log: viewLog, profil: viewProfil };
  window.ESB = { api: api, busy: busy, toast: toast, openModal: openModal, confirmBox: confirmBox, esc: esc, can: can, bisaPeriksa: bisaPeriksa, go: go, openGen: openGen, zoomPoster: zoomPoster, VIEWS: VIEWS, view: function () { return S.view; } };

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    initLogin();
    (function () {
      var shell = $('#appShell'), kecil = window.matchMedia('(max-width: 900px)');
      try { if (localStorage.getItem('esbs_pin') === '1') shell.classList.add('pin'); } catch (e) { }
      if ($('#btnMenu')) $('#btnMenu').onclick = function () {
        if (kecil.matches) return shell.classList.toggle('laci');
        var pin = shell.classList.toggle('pin');
        try { localStorage.setItem('esbs_pin', pin ? '1' : ''); } catch (e) { }
      };
      var tutup = function () { shell.classList.remove('laci'); };
      if ($('#tirai')) $('#tirai').onclick = tutup;
      $('.app-sidebar').addEventListener('click', function (e) { if (e.target.closest('[data-view], #navLogout')) tutup(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tutup(); });
    })();
    $('#sideNav').onclick = function (e) { var b = e.target.closest('[data-view]'); if (b) go(b.dataset.view); };
    $('#navProfil').onclick = function () { go('profil'); };
    $('#navLogout').onclick = function () { logout(); };
    var s = loadSess();
    if (s) {
      S.token = s.token; S.user = s.user;
      startApp();   // langsung buka aplikasi dari sesi tersimpan; token diverifikasi server lewat panggilan pertama
      api('dashboard').then(function (d) { S.pref = d.pengaturan; S.pref.defaultTpl = ''; refreshSim(); }).catch(function () { });
    } else { document.documentElement.classList.remove('has-sess'); }
  });
})();
