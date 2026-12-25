/* Halaman Jadwal Poster: satu kartu per hari, satu tombol utama per kartu */
(function () {
  var A = window.ESB, esc = A.esc;
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var D = null, EL = null, jumlah = 14;

  function tambah(tgl, n) { var d = new Date(tgl + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function label(tgl) { var d = new Date(tgl + 'T12:00:00Z'); return HARI[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + BLN[d.getUTCMonth()]; }
  function slot(tgl) { return D.slot.filter(function (s) { return s.tanggal === tgl; })[0]; }
  function kirim(teks, aksi, data) {
    return A.busy(teks, A.api(aksi, data)).then(function (d) { D = d; gambar(); return true; }).catch(function (e) { A.toast(e.message, 'err'); });
  }
  function status(s) {
    if (!s) return ['', 'Kosong'];
    if (s.status === 'Terkirim') return ['badge-ok', 'Terkirim'];
    if (s.status === 'Simulasi') return ['badge-sim', 'Terkirim (simulasi)'];
    if (s.status === 'Gagal') return ['badge-danger', 'Gagal kirim'];
    if (s.hilang) return ['badge-danger', 'Poster sudah dihapus'];
    if (s.jenis === 'UNGGAH' || s.statusPoster === 'Disetujui') return ['badge-info', 'Siap kirim'];
    return ['badge-warn', 'Perlu disetujui'];
  }

  function gambar() {
    var edit = A.can('editor'), kartu = '';
    for (var i = 0; i < jumlah; i++) {
      var t = tambah(D.hariIni, i), s = slot(t), st = status(s), selesai = s && (s.status === 'Terkirim' || s.status === 'Simulasi');
      var utama = '', lain = '';
      if (!s) utama = edit ? '<button class="btn-accent" data-k="isi">Isi</button>' : '';
      else {
        if (s.jenis === 'POSTER' && !s.hilang) utama = '<button class="' + (s.statusPoster === 'Disetujui' || selesai ? 'btn-ghost' : 'btn-accent') + '" data-k="lihat">' + (s.statusPoster === 'Disetujui' || selesai ? 'Lihat' : 'Periksa dan setujui') + '</button>';
        if (edit && !selesai) lain = '<button class="btn-ghost" data-k="atur">Atur</button>';
      }
      kartu += '<div class="kal-kartu" data-t="' + t + '"><div class="kal-gbr" data-th="' + esc(s && s.ref || '') + '">' + (s ? '<span>&#128247;</span>' : '<span>+</span>') + '</div>' +
        '<div class="kal-isi"><b>' + (i === 0 ? 'Hari ini, ' : i === 1 ? 'Besok, ' : '') + label(t) + (s && s.kunci ? ' &#128274;' : '') + '</b>' +
        '<div class="kal-judul">' + (s ? esc(s.judul || '(tanpa judul)') : 'Belum ada konten') + '</div><span class="badge ' + st[0] + '">' + st[1] + '</span>' +
        (s && s.catatan ? '<div class="kal-catatan">' + esc(s.catatan) + '</div>' : '') + '</div><div class="kal-aksi">' + utama + lain + '</div></div>';
    }
    EL.innerHTML = '<div class="section-card kal-atas"><div><b>Kirim otomatis pukul 06.00 sampai 07.00: ' + (D.aktif ? 'AKTIF' : 'MATI') + '</b>' +
      '<div class="section-hint">' + (D.live ? 'Pesan benar-benar dikirim ke WhatsApp.' : 'Mode simulasi: belum ada pesan yang dikirim.') + ' Stok cadangan: ' + D.stok.length + ' poster disetujui.</div></div>' +
      (A.can('admin') ? '<button class="' + (D.aktif ? 'btn-ghost' : 'btn-ok') + '" data-k="auto">' + (D.aktif ? 'Matikan' : 'Aktifkan') + '</button>' : '') + '</div>' +
      kartu + '<div class="kal-lagi"><button class="btn-ghost" data-k="lagi">Tampilkan 14 hari lagi</button></div>';
    foto();
  }
  function foto() {
    var ids = D.slot.filter(function (s) { return s.jenis === 'POSTER' && s.fileId; }).map(function (s) { return s.ref; });
    for (var i = 0; i < ids.length; i += 6) A.api('gen.thumbs', { ids: ids.slice(i, i + 6) }).then(function (r) {
      Object.keys(r).forEach(function (id) { var el = EL.querySelector('[data-th="' + id + '"]'); if (el) el.innerHTML = '<img alt="Poster" src="' + r[id] + '">'; });
    }).catch(function () { });
  }

  function jendela(judul, isi) {
    return A.openModal('<div class="modal-head"><h3>' + esc(judul) + '</h3><button class="btn-x" data-close>&times;</button></div>' + isi);
  }

  function pilihIsi(tgl) {
    var ov = jendela('Isi ' + label(tgl),
      '<div class="kal-pilihan"><button class="btn-accent" data-p="ai">Buat poster otomatis (AI)</button>' +
      '<button class="btn-ghost" data-p="stok">Pakai poster yang sudah disetujui (' + D.stok.length + ')</button>' +
      '<button class="btn-ghost" data-p="unggah">Unggah gambar sendiri</button></div><div id="kalForm"></div>');
    var f = ov.querySelector('#kalForm');
    ov.querySelector('.kal-pilihan').onclick = function (e) {
      var p = e.target.getAttribute('data-p');
      if (p === 'ai') formAI(ov, f, tgl);
      if (p === 'stok') formStok(ov, f, tgl);
      if (p === 'unggah') formUnggah(ov, f, tgl);
    };
  }
  function formAI(ov, f, tgl) {
    f.innerHTML = '<p>Memuat daftar SBS...</p>';
    A.api('sbs.list').then(function (rows) {
      f.innerHTML = '<div class="fg"><label>Topik</label><select id="kSbs"><option value="">Pilihkan otomatis</option>' + rows.filter(function (r) { return r.status === 'OK'; }).map(function (r) { return '<option value="' + esc(r.id) + '">' + esc((r.no || '-') + ' ' + r.judul) + '</option>'; }).join('') + '</select></div><button class="btn-accent btn-wide" id="kBuat">Buat poster</button>';
      f.querySelector('#kBuat').onclick = function () {
        var id = f.querySelector('#kSbs').value;
        ov.close();
        A.busy('AI menyusun teks, gambar, dan poster. Mohon tunggu 1 sampai 3 menit...', A.api('gen.create', id ? { tipe: 'SBS', refId: id, tanggal: tgl } : { tipe: 'AUTO', tanggal: tgl }))
          .then(function (g) { return kirim('Memasang ke jadwal...', 'kal.isi', { tanggal: tgl, jenis: 'POSTER', ref: g.id }).then(function (ok) { if (ok) A.openGen(g.id); }); })
          .catch(function (e) { A.toast(e.message, 'err'); });
      };
    }).catch(function (e) { A.toast(e.message, 'err'); });
  }
  function formStok(ov, f, tgl) {
    f.innerHTML = D.stok.length ? '<div class="kal-pilihan">' + D.stok.map(function (g) { return '<button class="btn-ghost" data-id="' + esc(g.id) + '">' + esc(g.judul) + '</button>'; }).join('') + '</div>' : '<p>Belum ada poster disetujui yang menganggur.</p>';
    f.onclick = function (e) {
      var id = e.target.getAttribute('data-id'); if (!id) return;
      ov.close();
      kirim('Memasang ke jadwal...', 'kal.isi', { tanggal: tgl, jenis: 'POSTER', ref: id });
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
    var s = slot(tgl);
    var ov = jendela('Atur ' + label(tgl),
      '<div class="kal-pilihan"><button class="btn-ghost" data-a="ganti">Ganti isi</button>' +
      '<button class="btn-ghost" data-a="kunci">' + (s.kunci ? 'Buka kunci' : 'Kunci tanggal ini') + '</button>' +
      '<button class="btn-outline-danger" data-a="hapus">Kosongkan</button></div>' +
      '<div class="fg"><label>Pindahkan ke tanggal</label><input type="date" id="kKe" min="' + D.hariIni + '" value="' + tambah(tgl, 1) + '"></div>' +
      '<div class="fg"><label>Jika tanggal tujuan sudah terisi</label><select id="kCara"><option value="sisip">Sisipkan, yang lain mundur sehari</option><option value="tukar">Tukar tempat</option><option value="timpa">Timpa isi tujuan</option></select></div>' +
      '<button class="btn-accent btn-wide" data-a="pindah">Pindahkan</button>');
    ov.querySelector('.modal-box').onclick = function (e) {
      var a = e.target.getAttribute('data-a'); if (!a) return;
      var ke = ov.querySelector('#kKe').value, cara = ov.querySelector('#kCara').value;
      ov.close();
      if (a === 'ganti') return pilihIsi(tgl);
      if (a === 'kunci') return kirim('Menyimpan...', 'kal.kunci', { tanggal: tgl });
      if (a === 'hapus') return A.confirmBox('Kosongkan ' + label(tgl) + '?', 'Kosongkan', true).then(function (ok) { if (ok) kirim('Menghapus...', 'kal.hapus', { tanggal: tgl }); });
      kirim('Memindahkan jadwal...', 'kal.pindah', { dari: tgl, ke: ke, cara: cara });
    };
  }

  A.VIEWS.kalender = function (el) {
    EL = el;
    return A.api('kal.data').then(function (d) {
      D = d; gambar();
      el.onclick = function (e) {
        var b = e.target.closest('[data-k]'); if (!b) return;
        var k = b.getAttribute('data-k'), kartu = b.closest('[data-t]'), t = kartu && kartu.getAttribute('data-t');
        if (k === 'isi') pilihIsi(t);
        if (k === 'atur') atur(t);
        if (k === 'lihat') A.openGen(slot(t).ref, function () { if (A.view() === 'kalender') A.go('kalender'); });
        if (k === 'lagi') { jumlah += 14; gambar(); }
        if (k === 'auto') A.confirmBox(D.aktif ? 'Matikan kirim otomatis?' : 'Aktifkan kirim otomatis setiap pagi? Jadwal otomatis lama akan dihentikan.', D.aktif ? 'Matikan' : 'Aktifkan').then(function (ok) { if (ok) kirim('Menyimpan...', 'kal.auto', { aktif: !D.aktif }); });
      };
    });
  };
})();
