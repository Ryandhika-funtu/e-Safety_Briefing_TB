/* Halaman Jadwal Poster: kalender bulanan dan tampilan satu hari, berpindah dengan transisi halus */
(function () {
  var A = window.ESB, esc = A.esc;
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var D = null, EL = null, bulan = '', pilih = null, tetap = false, TH = {}, diminta = {};
  var KUOTA = null, kuotaWaktu = 0;

  function tambah(tgl, n) { var d = new Date(tgl + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function hariKe(tgl) { return new Date(tgl + 'T12:00:00Z').getUTCDay(); }
  function label(tgl) { return HARI[hariKe(tgl)] + ', ' + Number(tgl.slice(8)) + ' ' + BLN[Number(tgl.slice(5, 7)) - 1]; }
  function geserBulan(b, n) { var d = new Date(b + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); }
  function slot(tgl) { return D.slot.filter(function (s) { return s.tanggal === tgl; })[0]; }
  function dua(n) { return (n < 10 ? '0' : '') + n; }
  function jamTeks(j) { return dua(j) + '.00 sampai ' + dua((j + 1) % 24) + '.00'; }
  var URUT = [1, 2, 3, 4, 5, 6, 0];
  function hariKirim() { return D.hariKirim || URUT; }
  function kirimPada(tgl) { return hariKirim().indexOf(hariKe(tgl)) >= 0; }
  function hariTeks() {
    var h = URUT.filter(function (x) { return hariKirim().indexOf(x) >= 0; });
    if (h.length === 7) return 'Setiap hari';
    var i = URUT.indexOf(h[0]);
    if (h.length > 2 && URUT.slice(i, i + h.length).join() === h.join()) return HARI[h[0]] + ' sampai ' + HARI[h[h.length - 1]];
    return h.map(function (x) { return HARI[x]; }).join(', ');
  }
  function selesai(s) { return !!s && (s.status === 'Terkirim' || s.status === 'Simulasi'); }
  function kirim(teks, aksi, data) {
    return A.busy(teks, A.api(aksi, data)).then(function (d) { D = d; gambar(); return true; }).catch(function (e) { A.toast(e.message, 'err'); });
  }
  function status(s) {
    if (!s) return ['kosong', 'Kosong'];
    if (s.status === 'Terkirim') return ['kirim', 'Terkirim'];
    if (s.status === 'Simulasi') return ['kirim', 'Terkirim (simulasi)'];
    if (s.status === 'Gagal') return ['gagal', 'Gagal kirim'];
    if (s.hilang) return ['gagal', 'Poster sudah dihapus'];
    if (s.jenis === 'UNGGAH' || s.statusPoster === 'Disetujui') return ['siap', 'Siap kirim'];
    return ['cek', 'Perlu disetujui'];
  }

  /* Transisi: elemen asal membesar menjadi elemen tujuan. Browser lama langsung berpindah dengan efek muncul. */
  function transisi(jenis, asal, ubah, tujuan) {
    var diam = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || diam) { ubah(); var w = EL.firstElementChild; if (w) w.classList.add('kal-muncul'); return; }
    var akar = document.documentElement, el = null;
    akar.setAttribute('data-kal', jenis);
    if (asal) asal.style.viewTransitionName = 'kal-fokus';
    var t = document.startViewTransition(function () {
      if (asal) asal.style.viewTransitionName = '';
      ubah();
      el = EL.querySelector(tujuan);
      if (el) el.style.viewTransitionName = 'kal-fokus';
    });
    t.finished.finally(function () { akar.removeAttribute('data-kal'); if (el) el.style.viewTransitionName = ''; });
  }
  function bukaHari(tgl, asal) { transisi('zoom', asal, function () { pilih = tgl; bulan = tgl.slice(0, 7); gambar(); window.scrollTo(0, 0); }, '.kd-kartu'); }
  function tutupHari() {
    var t = pilih;
    transisi('zoom', EL.querySelector('.kd-kartu'), function () { pilih = null; gambar(); }, '.kc[data-t="' + t + '"]');
  }
  function geserHari(tgl) {
    if (tgl < D.hariIni || tgl === pilih) return;
    transisi(tgl > pilih ? 'maju' : 'mundur', EL.querySelector('.kd-kartu'), function () { pilih = tgl; bulan = tgl.slice(0, 7); gambar(); }, '.kd-kartu');
  }
  function gantiBulan(n) {
    var baru = geserBulan(bulan, n);
    if (baru < D.hariIni.slice(0, 7)) return;
    transisi(n > 0 ? 'maju' : 'mundur', EL.querySelector('.kg'), function () { bulan = baru; gambar(); }, '.kg');
  }

  function ringkas() {
    var n = { siap: 0, cek: 0, kosong: 0 };
    for (var i = 0; i < 7; i++) { var x = tambah(D.hariIni, i); if (!kirimPada(x)) continue; var k = status(slot(x))[0]; if (k === 'kirim') k = 'siap'; if (k === 'gagal') k = 'cek'; n[k]++; }
    return '<div class="kh-ringkas"><span>7 hari ke depan</span><i class="s-siap"><b>' + n.siap + '</b> siap</i><i class="s-cek"><b>' + n.cek + '</b> perlu dicek</i><i class="s-kosong"><b>' + n.kosong + '</b> kosong</i></div>';
  }

  /* Kuota AI Cloudflare: sisa neuron dan jam reset menurut waktu Jakarta */
  function angka(n) { return Number(n).toLocaleString('id-ID'); }
  function kuotaHTML(q) {
    var jam = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(q.reset));
    var menit = Math.max(0, Math.round((q.reset - Date.now()) / 60000));
    var ada = q.terpakai !== null, sisa = ada ? Math.max(0, q.batas - q.terpakai) : 0, persen = ada ? Math.min(100, Math.round(q.terpakai / q.batas * 100)) : 0;
    var keadaan = q.status === 'HABIS' ? ['habis', ada && sisa > 0 ? 'Diblokir Cloudflare' : 'Kuota habis'] : q.status === 'AKTIF' ? (ada && persen >= 80 ? ['tipis', 'Hampir habis'] : ['aktif', 'Bisa dipakai']) : ['galat', 'Tidak bisa dicek'];
    return '<div class="kq-atas"><b>Kuota AI Cloudflare' + (q.sementara ? ' (akun sementara)' : '') + '</b><span class="kq-st ' + keadaan[0] + '">' + keadaan[1] + '</span></div>' +
      (ada ? '<div class="kq-bar ' + keadaan[0] + '"><i style="width:' + persen + '%"></i></div><div class="kq-angka">Sisa <b>' + angka(sisa) + '</b> dari ' + angka(q.batas) + ' neuron (terpakai ' + angka(q.terpakai) + ')</div>'
        : '<div class="kq-angka">' + (q.izin ? 'Angka pemakaian belum tersedia.' : 'Angka sisa belum bisa dibaca. Token Cloudflare perlu izin Account Analytics: Read.') + '</div>') +
      '<small>Reset ' + jam.replace(' pukul ', ' ').replace(',', ' pukul') + ' WIB, ' + Math.floor(menit / 60) + ' jam ' + (menit % 60) + ' menit lagi</small>' +
      (q.status === 'HABIS' && ada && sisa > 0 ? '<small>Cloudflare menolak permintaan walaupun pemakaian hari ini masih di bawah batas.</small>' : '');
  }
  /* Kartu lengkap (data-kuota="penuh") dan keterangan singkat di bawah tombol (data-kuota="mini") */
  function miniHTML(q) {
    var dasar = 'Membuat teks dan gambar dengan AI memakai kuota Cloudflare.';
    if (!q) return dasar;
    var jam = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(q.reset));
    if (q.status === 'HABIS') return '<b class="kq-merah">Kuota AI habis.</b> Kuota terisi lagi pukul ' + jam + ' WIB.';
    if (q.terpakai === null) return dasar;
    return 'Sisa kuota AI: <b>' + angka(Math.max(0, q.batas - q.terpakai)) + '</b> dari ' + angka(q.batas) + ' neuron. Setiap pembuatan teks atau gambar mengurangi kuota.';
  }
  function lukisKuota() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-kuota]'), function (el) {
      if (el.getAttribute('data-kuota') === 'mini') el.innerHTML = miniHTML(KUOTA);
      else if (KUOTA) el.innerHTML = kuotaHTML(KUOTA);
    });
  }
  function isiKuota() {
    lukisKuota();
    if (!document.querySelector('[data-kuota]') || Date.now() - kuotaWaktu < 300000) return;
    kuotaWaktu = Date.now();
    A.api('kuota.get').then(function (q) { KUOTA = q; lukisKuota(); }).catch(function () {
      kuotaWaktu = 0;
      if (!KUOTA) Array.prototype.forEach.call(document.querySelectorAll('[data-kuota="penuh"]'), function (x) { x.innerHTML = '<div class="kq-angka">Kuota belum bisa dimuat.</div>'; });
    });
  }
  A.pasangKuota = isiKuota;
  A.kuotaBaru = function () { kuotaWaktu = 0; isiKuota(); };
  var MINI = '<div class="kq-mini" data-kuota="mini"></div>';

  function viewBulan() {
    var awal = bulan + '-01', geser = (hariKe(awal) + 6) % 7, sel = '';
    var jml = new Date(Date.UTC(Number(bulan.slice(0, 4)), Number(bulan.slice(5)), 0)).getUTCDate();
    for (var i = 0; i < geser; i++) sel += '<div></div>';
    for (var h = 1; h <= jml; h++) {
      var t = bulan + '-' + (h < 10 ? '0' : '') + h, s = slot(t), st = status(s), lewat = t < D.hariIni;
      /* Tanggal lewat tetap menampilkan riwayatnya; poster bisa dibuka lagi */
      var arsip = lewat && s && s.jenis === 'POSTER' && !s.hilang;
      if (lewat && s && !selesai(s) && s.status !== 'Gagal') st = ['lewat', 'Tidak terkirim'];
      var libur = !lewat && !kirimPada(t);
      if (libur && !s) st = ['libur', 'Libur kirim'];
      var warna = !lewat ? st[0] : s ? st[0] + ' lalu' : 'lewat';
      sel += '<button class="kc s-' + warna + (t === D.hariIni ? ' ini' : '') + '" data-k="' + (lewat ? 'arsip' : 'hari') + '" data-t="' + t + '"' + (lewat && !arsip ? ' disabled' : '') +
        ' aria-label="' + label(t) + ', ' + (lewat && !s ? 'sudah lewat' : st[1]) + '" style="--i:' + (geser + h - 1) + '">' +
        '<span class="kc-gbr" data-th="' + esc(s && s.ref || '') + '"></span><span class="kc-tgl">' + h + '</span>' + (s && s.kunci && !lewat ? '<span class="kc-kunci">&#128274;</span>' : '') +
        (s ? '<span class="kc-judul">' + esc(s.judul || '(tanpa judul)') + '</span><span class="kc-st">' + st[1] + '</span>' : lewat ? '' : (libur ? '<span class="kc-st">Libur</span>' : '') + '<span class="kc-plus">+</span>') + '</button>';
    }
    var bulanAwal = D.slot.reduce(function (m, x) { var b = String(x.tanggal).slice(0, 7); return b < m ? b : m; }, D.hariIni.slice(0, 7));
    return '<div class="kal-wrap">' +
      '<div class="kh"><div class="kh-atas"><button class="kh-btn" data-k="bln" data-n="-1" aria-label="Bulan sebelumnya"' + (bulan <= bulanAwal ? ' disabled' : '') + '>&#8249;</button>' +
      '<h2>' + BLN[Number(bulan.slice(5)) - 1] + ' ' + bulan.slice(0, 4) + '</h2><button class="kh-btn" data-k="bln" data-n="1" aria-label="Bulan berikutnya">&#8250;</button>' +
      '<button class="kh-btn kh-ini" data-k="hari" data-t="' + D.hariIni + '">Hari ini</button></div>' + ringkas() +
      '<div class="kh-auto"><div><b>Kirim otomatis ' + jamTeks(D.jamKirim == null ? 6 : D.jamKirim) + '</b><small>' + hariTeks() + ' &middot; ' + (D.aktif ? 'Aktif' : 'Mati') + ' &middot; ' + (D.live ? 'pesan benar-benar terkirim' : 'mode simulasi') + ' &middot; stok cadangan ' + D.stok.length + '</small></div>' +
      (A.can('admin') ? '<button class="kh-btn kh-ubah" data-k="aturkirim">Ubah</button><button class="saklar' + (D.aktif ? ' on' : '') + '" data-k="auto" role="switch" aria-checked="' + !!D.aktif + '" aria-label="Kirim otomatis"><span></span></button>' : '') + '</div></div>' +
      '<div class="kq" data-kuota="penuh"><div class="kq-angka">Memuat kuota AI...</div></div>' +
      '<div class="kg"><div class="kg-hari"><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span></div><div class="kg-sel">' + sel + '</div></div>' +
      '<div class="kal-legenda"><i class="s-kosong">Kosong</i><i class="s-cek">Perlu disetujui</i><i class="s-siap">Siap kirim</i><i class="s-kirim">Terkirim</i><i class="s-gagal">Gagal</i>' + (hariKirim().length < 7 ? '<i class="s-libur">Libur</i>' : '') + '</div></div>';
  }

  function viewHari() {
    var t = pilih, s = slot(t), st = status(s), edit = A.can('editor'), pita = '';
    var mulai = tambah(t, -3) < D.hariIni ? D.hariIni : tambah(t, -3);
    for (var i = 0; i < 7; i++) {
      var x = tambah(mulai, i);
      pita += '<button class="kp s-' + status(slot(x))[0] + (x === t ? ' aktif' : '') + '" data-k="geser" data-t="' + x + '"><small>' + HARI[hariKe(x)].slice(0, 3) + '</small><b>' + Number(x.slice(8)) + '</b><i></i></button>';
    }
    var aksi = '';
    if (!s && edit) aksi = '<div class="kd-pilihan">' +
      '<button class="kt utama" data-p="ai"><em>&#10024;</em><b>Buat otomatis</b><small>AI menyusun teks dan gambar</small></button>' +
      '<button class="kt" data-p="stok"><em>&#128450;</em><b>Pakai stok</b><small>' + D.stok.length + ' poster disetujui</small></button>' +
      '<button class="kt" data-p="unggah"><em>&#11014;</em><b>Unggah sendiri</b><small>Gambar dan caption Anda</small></button></div>' + MINI;
    else if (s) {
      if (s.jenis === 'POSTER' && !s.hilang) aksi += '<button class="kd-utama" data-k="lihat">' + (s.statusPoster === 'Disetujui' || selesai(s) ? 'Lihat poster' : 'Periksa dan setujui') + '</button>';
      if (!edit && A.bisaPeriksa() && !selesai(s)) aksi += '<div class="kd-kecil"><button data-k="kunci">' + (s.kunci ? 'Buka kunci' : 'Kunci') + '</button></div>';
      if (edit && !selesai(s)) aksi += '<div class="kd-kecil"><button data-k="ganti">Ganti isi</button><button data-k="atur">Pindahkan</button><button data-k="kunci">' + (s.kunci ? 'Buka kunci' : 'Kunci') + '</button><button class="bahaya" data-k="hapus">Kosongkan</button></div>';
    }
    return '<div class="kal-wrap kd"><button class="kd-kembali" data-k="kembali">&#8249; Kalender</button><div class="kp-pita">' + pita + '</div>' +
      '<div class="kd-kartu s-' + st[0] + '"><div class="kd-gbr" data-th="' + esc(s && s.ref || '') + '" data-besar="1"><span>' + (s ? '&#128247;' : '&#43;') + '</span></div>' +
      '<div class="kd-isi"><span class="kd-st">' + st[1] + (s && s.kunci ? ' &#128274;' : '') + '</span><h2>' + label(t) + '</h2>' +
      '<p>' + (s ? esc(s.judul || '(tanpa judul)') : 'Belum ada konten untuk hari ini. Pilih cara mengisinya.') + '</p>' +
      (!kirimPada(t) && !selesai(s) ? '<div class="kd-catatan">Hari ini di luar hari kirim, jadi tidak terkirim otomatis.</div>' : '') +
      (s && s.catatan ? '<div class="kd-catatan">' + esc(s.catatan) + '</div>' : '') + aksi + '<div id="kalForm"></div></div></div></div>';
  }

  function gambar() {
    EL.innerHTML = pilih ? viewHari() : viewBulan();
    foto();
    isiKuota();
  }
  function pasang(id) {
    Array.prototype.forEach.call(EL.querySelectorAll('[data-th="' + id + '"]'), function (el) {
      el.innerHTML = '<img alt="Poster" src="' + TH[id] + '">'; el.parentNode.classList.add('berfoto');
    });
  }
  function foto() {
    var ids = D.slot.filter(function (s) { return s.jenis === 'POSTER' && s.fileId && (s.tanggal >= D.hariIni || s.tanggal.slice(0, 7) === bulan); }).map(function (s) { return s.ref; });
    ids.forEach(function (id) { if (TH[id]) pasang(id); });
    var kurang = ids.filter(function (id) { return !TH[id] && !diminta[id]; });
    kurang.forEach(function (id) { diminta[id] = 1; });
    for (var i = 0; i < kurang.length; i += 6) A.api('gen.thumbs', { ids: kurang.slice(i, i + 6) }).then(function (r) {
      Object.keys(r).forEach(function (id) { TH[id] = r[id]; pasang(id); });
    }).catch(function () { kurang.forEach(function (id) { delete diminta[id]; }); });
  }

  function jendela(judul, isi) {
    return A.openModal('<div class="modal-head"><h3>' + esc(judul) + '</h3><button class="btn-x" data-close>&times;</button></div>' + isi);
  }

  function formAI(ov, f, tgl) {
    f.innerHTML = '<p>Memuat daftar SBS...</p>';
    A.api('sbs.list').then(function (rows) {
      f.innerHTML = '<div class="fg"><label>Topik</label><select id="kSbs"><option value="">Pilihkan otomatis</option>' + rows.filter(function (r) { return r.status === 'OK'; }).map(function (r) { return '<option value="' + esc(r.id) + '">' + esc((r.no || '-') + ' ' + r.judul) + '</option>'; }).join('') + '</select></div><button class="btn-accent btn-wide" id="kBuat">Buat poster</button>' + MINI;
      isiKuota();
      f.querySelector('#kBuat').onclick = function () {
        var id = f.querySelector('#kSbs').value;
        ov.close();
        A.busy('AI menyusun teks, gambar, dan poster. Mohon tunggu 1 sampai 3 menit...', A.api('gen.create', id ? { tipe: 'SBS', refId: id, tanggal: tgl } : { tipe: 'AUTO', tanggal: tgl }))
          .then(function (g) { A.kuotaBaru(); return kirim('Memasang ke jadwal...', 'kal.isi', { tanggal: tgl, jenis: 'POSTER', ref: g.id }).then(function (ok) { if (ok) A.openGen(g.id); }); })
          .catch(function (e) { A.kuotaBaru(); A.toast(e.message, 'err'); });
      };
    }).catch(function (e) { A.toast(e.message, 'err'); });
  }
  /* Pratinjau dulu: poster bisa diperbesar, baru dipasang lewat tombol Pakai */
  function pratinjauStok(ov, id, tgl) {
    A.busy('Memuat poster...', A.api('gen.get', { id: id })).then(function (g) {
      var p = A.openModal('<div class="modal-head"><h3>' + esc((g.konten || {}).judul || g.judul || 'Pratinjau poster') + '</h3><button class="btn-x" data-close>&times;</button></div>' +
        (g.image ? '<img class="stok-besar" alt="Poster" src="' + g.image + '" title="Ketuk untuk memperbesar">' : '<p>Belum ada gambar poster.</p>') +
        '<div class="modal-foot">' + (g.image ? '<button class="btn-ghost" type="button" data-a="zoom">&#128269; Perbesar</button>' : '') +
        '<button class="btn-ghost" type="button" data-close>Kembali</button><button class="btn-accent" type="button" data-a="pakai">Pakai poster ini</button></div>');
      var img = p.querySelector('.stok-besar'), z = p.querySelector('[data-a="zoom"]');
      if (img) img.onclick = z.onclick = function () { A.zoomPoster(g.image); };
      p.querySelector('[data-a="pakai"]').onclick = function () {
        p.close(); ov.close();
        kirim('Memasang ke jadwal...', 'kal.isi', { tanggal: tgl, jenis: 'POSTER', ref: id });
      };
    }).catch(function (e) { A.toast(e.message, 'err'); });
  }

  /* Stok ditampilkan sebagai kartu bergambar agar mudah dipilih */
  function formStok(ov, f, tgl) {
    if (!D.stok.length) { f.innerHTML = '<p>Belum ada poster disetujui yang menganggur.</p>'; return; }
    f.innerHTML = '<div class="stok-grid">' + D.stok.map(function (g) {
      return '<button type="button" class="stok-kartu" data-id="' + esc(g.id) + '"><span class="stok-gbr">Memuat foto...</span><b>' + esc(g.judul) + '</b></button>';
    }).join('') + '</div>';
    function isiFoto() {
      Array.prototype.forEach.call(f.querySelectorAll('.stok-kartu'), function (k) {
        var id = k.getAttribute('data-id');
        if (TH[id]) k.firstChild.innerHTML = '<img alt="Poster" src="' + TH[id] + '">';
      });
    }
    isiFoto();
    var kurang = D.stok.map(function (g) { return g.id; }).filter(function (id) { return !TH[id]; });
    function gagal() { Array.prototype.forEach.call(f.querySelectorAll('.stok-gbr'), function (el) { if (!el.querySelector('img')) el.textContent = 'Tanpa pratinjau'; }); }
    var antre = [];
    for (var i = 0; i < kurang.length; i += 6) antre.push(A.api('gen.thumbs', { ids: kurang.slice(i, i + 6) }).then(function (r) {
      Object.keys(r).forEach(function (id) { TH[id] = r[id]; });
      isiFoto();
    }));
    Promise.all(antre).then(gagal).catch(gagal);
    f.onclick = function (e) {
      var k = e.target.closest('[data-id]'); if (!k) return;
      pratinjauStok(ov, k.getAttribute('data-id'), tgl);
    };
  }
  function formUnggah(ov, f, tgl) {
    f.innerHTML = '<div class="fg"><label>Gambar (JPG atau PNG)</label><input type="file" id="kFile" accept="image/jpeg,image/png"></div><div class="fg"><label>Caption WhatsApp</label><textarea id="kCap" rows="6"></textarea></div><button class="btn-accent btn-wide" id="kSimpan">Simpan</button>';
    f.querySelector('#kSimpan').onclick = function () {
      var file = f.querySelector('#kFile').files[0], cap = f.querySelector('#kCap').value.trim();
      if (!file || !cap) return A.toast('Pilih gambar dan isi caption', 'warn');
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ov.close();
        kirim('Mengunggah...', 'kal.isi', { tanggal: tgl, jenis: 'UNGGAH', base64: c.toDataURL('image/jpeg', 0.88), caption: cap });
      };
      img.onerror = function () { A.toast('Berkas bukan gambar yang valid', 'err'); };
      img.src = url;
    };
  }

  function atur(tgl) {
    var ov = jendela('Pindahkan ' + label(tgl),
      '<div class="fg"><label>Pindahkan ke tanggal</label><input type="date" id="kKe" min="' + D.hariIni + '" value="' + tambah(tgl, 1) + '"></div>' +
      '<div class="fg"><label>Jika tanggal tujuan sudah terisi</label><select id="kCara"><option value="sisip">Sisipkan, yang lain mundur sehari</option><option value="tukar">Tukar tempat</option><option value="timpa">Timpa isi tujuan</option></select></div>' +
      '<button class="btn-accent btn-wide" id="kPindah">Pindahkan</button>');
    ov.querySelector('#kPindah').onclick = function () {
      var ke = ov.querySelector('#kKe').value, cara = ov.querySelector('#kCara').value;
      ov.close();
      kirim('Memindahkan jadwal...', 'kal.pindah', { dari: tgl, ke: ke, cara: cara });
    };
  }

  function isiLewat(p, tgl) {
    var f = EL.querySelector('#kalForm'), ov = { close: function () { } };
    Array.prototype.forEach.call(EL.querySelectorAll('[data-p]'), function (b) { b.classList.toggle('dipilih', b.getAttribute('data-p') === p); });
    f.onclick = null;
    if (p === 'ai') formAI(ov, f, tgl);
    if (p === 'stok') formStok(ov, f, tgl);
    if (p === 'unggah') formUnggah(ov, f, tgl);
  }
  function ganti(tgl) {
    var ov = jendela('Ganti isi ' + label(tgl),
      '<div class="kal-pilihan"><button class="btn-accent" data-p="ai">Buat poster otomatis (AI)</button>' +
      '<button class="btn-ghost" data-p="stok">Pakai poster yang sudah disetujui (' + D.stok.length + ')</button>' +
      '<button class="btn-ghost" data-p="unggah">Unggah gambar sendiri</button></div><div id="kalForm"></div>');
    var f = ov.querySelector('#kalForm');
    ov.querySelector('.kal-pilihan').onclick = function (e) {
      var p = e.target.getAttribute('data-p');
      f.onclick = null;
      if (p === 'ai') formAI(ov, f, tgl);
      if (p === 'stok') formStok(ov, f, tgl);
      if (p === 'unggah') formUnggah(ov, f, tgl);
    };
  }

  A.segarkanKalender = function () { if (A.view() === 'kalender') { tetap = true; TH = {}; diminta = {}; A.go('kalender'); } };

  /* Halaman khusus: hari dan jam kirim WhatsApp */
  A.VIEWS.aturkirim = function (el) {
    return A.api('kal.data').then(function (d) {
      D = d;
      var admin = A.can('admin'), jam = D.jamKirim == null ? 6 : D.jamKirim, opsi = '';
      for (var j = 0; j < 24; j++) opsi += '<option value="' + j + '"' + (j === jam ? ' selected' : '') + '>' + jamTeks(j) + ' WIB</option>';
      var jamOpsi = opsi;
      el.innerHTML = '<div class="ak"><div class="section-card ak-atur">' +
        '<div class="ak-kepala"><div class="section-title">1. Hari kirim</div>' + (admin ? '<div class="ak-cepat"><button type="button" data-pilih="1,2,3,4,5">Senin sampai Jumat</button><button type="button" data-pilih="1,2,3,4,5,6,0">Setiap hari</button></div>' : '') + '</div>' +
        '<p class="ak-ket">Ketuk hari untuk mengubah antara <b class="ya">Kirim</b> dan <b>Libur</b>.</p>' +
        '<div class="ak-hari">' + URUT.map(function (x) { return '<label><input type="checkbox" value="' + x + '"' + (hariKirim().indexOf(x) >= 0 ? ' checked' : '') + (admin ? '' : ' disabled') + '><span><i></i><b>' + HARI[x] + '</b><small></small></span></label>'; }).join('') + '</div>' +
        '<div class="section-title">2. Jam kirim (WIB)</div><select id="akJam"' + (admin ? '' : ' disabled') + '>' + jamOpsi + '</select>' +
        '<p class="ak-ket">Server mengirim satu kali, pada waktu acak di dalam rentang jam ini.</p></div>' +
        '<aside class="section-card ak-ringkas"><div class="section-title">Ringkasan</div><div id="akIsi" aria-live="polite"></div>' +
        (D.aktif ? '' : '<div class="note warn">Kirim otomatis sedang mati. Nyalakan saklarnya di Jadwal Poster.</div>') +
        (admin ? '<button type="button" class="btn-accent" id="akSimpan">Simpan jadwal</button>' : '') + '<button type="button" class="btn-ghost" id="akKembali">Kembali ke Jadwal Poster</button></aside></div>';
      var kotak = function () { return Array.prototype.slice.call(el.querySelectorAll('.ak-hari input')); };
      var terpilih = function () { return kotak().filter(function (c) { return c.checked; }).map(function (c) { return Number(c.value); }); };
      var awal = terpilih().join() + '|' + jam;
      function ringkasan() {
        var h = terpilih(), jm = Number(el.querySelector('#akJam').value), berubah = h.join() + '|' + jm !== awal;
        var kini = Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta', hour: 'numeric', hourCycle: 'h23' })), dekat = [];
        for (var i = kini < jm ? 0 : 1; h.length && dekat.length < 3 && i < 30; i++) { var t = tambah(D.hariIni, i); if (h.indexOf(hariKe(t)) >= 0) dekat.push(label(t)); }
        kotak().forEach(function (c) { c.parentNode.querySelector('small').textContent = c.checked ? 'Kirim' : 'Libur'; });
        el.querySelector('#akIsi').innerHTML = h.length ? '<div class="ak-besar">' + jamTeks(jm) + '</div><div>' + h.length + ' hari dalam seminggu</div>' +
          '<div class="ak-ket">Pengiriman berikutnya</div><ul>' + dekat.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
          (berubah ? '<div class="ak-belum">Perubahan belum disimpan</div>' : '') : '<div class="note warn">Pilih minimal satu hari kirim.</div>';
        var tb = el.querySelector('#akSimpan'); if (tb) tb.disabled = !h.length;
      }
      ringkasan();
      el.onchange = ringkasan;
      el.onclick = function (e) {
        var p = e.target.getAttribute('data-pilih');
        if (p) { kotak().forEach(function (c) { c.checked = p.split(',').indexOf(c.value) >= 0; }); ringkasan(); }
        if (e.target.id === 'akKembali') A.go('kalender');
        if (e.target.id === 'akSimpan') {
          var hari = terpilih().join(',');
          A.busy('Menyimpan jadwal kirim...', A.api('kal.aturan', { hari: hari, jam: Number(el.querySelector('#akJam').value) }))
            .then(function (x) { D = x; A.toast('Jadwal kirim disimpan'); A.go('kalender'); })
            .catch(function (er) { A.toast(er.message, 'err'); });
        }
      };
    });
  };

  A.VIEWS.kalender = function (el) {
    EL = el;
    if (!tetap) pilih = null;
    tetap = false;
    return A.api('kal.data').then(function (d) {
      D = d;
      if (!bulan || bulan < D.hariIni.slice(0, 7)) bulan = D.hariIni.slice(0, 7);
      gambar();
      el.onclick = function (e) {
        if (A.view() !== 'kalender') return;
        var p = e.target.closest('.kd-pilihan [data-p]'); if (p) return isiLewat(p.getAttribute('data-p'), pilih);
        var b = e.target.closest('[data-k]'); if (!b) return;
        var k = b.getAttribute('data-k'), t = b.getAttribute('data-t');
        if (k === 'hari') bukaHari(t, b.classList.contains('kc') ? b : EL.querySelector('.kc[data-t="' + t + '"]'));
        if (k === 'arsip') A.openGen(slot(t).ref);
        if (k === 'aturkirim') A.go('aturkirim');
        if (k === 'kembali') tutupHari();
        if (k === 'geser') geserHari(t);
        if (k === 'bln') gantiBulan(Number(b.getAttribute('data-n')));
        if (k === 'ganti') ganti(pilih);
        if (k === 'atur') atur(pilih);
        if (k === 'kunci') kirim('Menyimpan...', 'kal.kunci', { tanggal: pilih });
        if (k === 'hapus') { var h = pilih; A.confirmBox('Kosongkan ' + label(h) + '?', 'Kosongkan', true).then(function (ok) { if (ok) kirim('Menghapus...', 'kal.hapus', { tanggal: h }); }); }
        if (k === 'lihat') A.openGen(slot(pilih).ref, function () { if (A.view() === 'kalender') { tetap = true; TH = {}; diminta = {}; A.go('kalender'); } });
        if (k === 'auto') A.confirmBox(D.aktif ? 'Matikan kirim otomatis?' : 'Aktifkan kirim otomatis setiap pagi? Jadwal otomatis lama akan dihentikan.', D.aktif ? 'Matikan' : 'Aktifkan').then(function (ok) { if (ok) kirim('Menyimpan...', 'kal.auto', { aktif: !D.aktif }); });
      };
      var x0 = null, y0 = 0;
      el.ontouchstart = function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
      el.ontouchend = function (e) {
        if (x0 === null || A.view() !== 'kalender') return;
        var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || e.target.closest('.kp-pita, #kalForm')) return;
        if (pilih) geserHari(tambah(pilih, dx < 0 ? 1 : -1)); else gantiBulan(dx < 0 ? 1 : -1);
      };
    });
  };
})();
