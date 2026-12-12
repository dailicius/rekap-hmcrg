/* Rekap HMCRG — rekap penjualan bulanan SP/VCR. Tanpa dependensi. */
(function () {
  'use strict';

  var LS_DATA = 'rekap_hmcrg_data_v5';
  var LS_CFG = 'rekap_hmcrg_cfg_v4';
  var LS_TOKEN = 'rekap_hmcrg_token_v1';

  var CATS = ['SP', 'VCR'];
  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var APP_VERSION = '4.4.0';

  var DEFAULT_CFG = {
    owner: 'dailicius',
    repo: 'rekap-hmcrg-data',
    branch: 'main',
    path: 'data-v4.json',
    megasoft: 'https://coj-beige.vercel.app'
  };

  /* ---------------- util ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function digits(v) {
    var s = String(v == null ? '' : v).replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
    return s.slice(0, 9);
  }

  function qtyNum(v) {
    var n = parseInt(v, 10);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function num(n) {
    return new Intl.NumberFormat('id-ID').format(n || 0);
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function currentMonth() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }

  function monthToDate(m) {
    var p = String(m).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, 1);
  }

  function monthLabel(m) {
    var p = String(m).split('-');
    var mo = Number(p[1]) - 1;
    return (MONTHS[mo] || '') + ' ' + p[0];
  }

  function shiftMonth(m, delta) {
    var d = monthToDate(m);
    d.setMonth(d.getMonth() + delta);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }

  function validMonth(m) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m)); }

  function timeNow() {
    try {
      return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  /* ---------------- default catalog ---------------- */
  function mkItems(prefix, names) {
    return names.map(function (name, i) {
      return { id: prefix + '-' + pad(i + 1), name: name };
    });
  }

  function mkGroup(id, name, flat, prefix, names, locked) {
    return {
      id: id,
      name: name,
      flat: !!flat,
      locked: !!locked,
      items: mkItems(prefix, names)
    };
  }

  var DEFAULT_SP = [
    mkGroup('sp-im3', 'IM3', false, 'sp-im3', [], true),
    mkGroup('sp-tri', 'TRI', false, 'sp-tri', [], true),
    mkGroup('sp-xl', 'XL', false, 'sp-xl', [], true),
    mkGroup('sp-axis', 'AXIS', false, 'sp-axis', [], true),
    mkGroup('sp-tsel', 'TSEL', false, 'sp-tsel', [], true),
    mkGroup('sp-byu', 'BYU', false, 'sp-byu', [], true),
    mkGroup('sp-smart', 'SMART', false, 'sp-smart', [], true)
  ];

  var DEFAULT_VCR = [
    mkGroup('vcr-smart', 'SMART', false, 'vcr-smart', [], true),
    mkGroup('vcr-tsel', 'TSEL', false, 'vcr-tsel', [], true),
    mkGroup('vcr-byu', 'BYU', false, 'vcr-byu', [], true),
    mkGroup('vcr-xl', 'XL', false, 'vcr-xl', [], true),
    mkGroup('vcr-aigo', 'AIGO', false, 'vcr-aigo', [], true),
    mkGroup('vcr-isat', 'ISAT', false, 'vcr-isat', [], true),
    mkGroup('vcr-tri', 'TRI', false, 'vcr-tri', [], true)
  ];

  function cloneGroups(groups) {
    return groups.map(function (g) {
      return {
        id: g.id,
        name: g.name,
        flat: !!g.flat,
        locked: !!g.locked,
        items: g.items.map(function (it) { return { id: it.id, name: it.name }; })
      };
    });
  }

  function ensureDefaultGroups(catalog) {
    CATS.forEach(function (cat) {
      var defaults = cat === 'SP' ? DEFAULT_SP : DEFAULT_VCR;
      var byId = {};
      catalog[cat].forEach(function (g) { byId[g.id] = g; });

      /* Pertahankan urutan pilihan pengguna; grup bawaan hanya ditambahkan
         kalau belum ada, tidak dipaksa ke urutan awal. */
      var ordered = catalog[cat].slice();

      defaults.forEach(function (dg) {
        var g = byId[dg.id];
        if (g) {
          g.name = dg.name;
          g.flat = false;
          g.locked = true;
        } else {
          ordered.push(cloneGroups([dg])[0]);
        }
      });
      catalog[cat] = ordered;
    });
    return catalog;
  }

  function groupLabel(cat, g) {
    var prefix = cat === 'SP' ? 'SP ' : 'V ';
    var name = String(g && g.name != null ? g.name : '').trim();
    if (name.toUpperCase().indexOf(prefix.toUpperCase()) === 0) return name;
    return prefix + name;
  }

  function defaultData() {
    return {
      version: 5,
      updatedAt: new Date().toISOString(),
      catalog: {
        SP: cloneGroups(DEFAULT_SP),
        VCR: cloneGroups(DEFAULT_VCR)
      },
      sales: {},
      branch: 'HMCRG'
    };
  }

  /* ---------------- state ---------------- */
  var data, cfg, token;
  var tab = 'report';
  var period = currentMonth();
  var popYear = Number(period.slice(0, 4));
  var onlySold = false;
  var includeTotals = false;
  var hasLocalData = false;
  var saveTimer = null;
  var saving = false;
  var queuedPush = false;
  var pendingFocus = null;
  var connInfo = '';
  var toastTimer = null;

  /* ---------------- normalize ---------------- */
  function normCatalog(rawCatalog) {
    var out = { SP: [], VCR: [] };
    var seenGroups = {};
    var seenItems = {};

    CATS.forEach(function (cat) {
      var list = rawCatalog && Array.isArray(rawCatalog[cat]) ? rawCatalog[cat] : null;
      if (!list) {
        out[cat] = cloneGroups(cat === 'SP' ? DEFAULT_SP : DEFAULT_VCR);
        out[cat].forEach(function (g) {
          seenGroups[g.id] = true;
          g.items.forEach(function (it) { seenItems[it.id] = true; });
        });
        return;
      }

      list.forEach(function (g) {
        if (!g || typeof g !== 'object') return;
        var gname = String(g.name == null ? '' : g.name).trim();
        if (!gname) return;
        var gid = String(g.id || '').trim();
        if (!gid || seenGroups[gid]) gid = uid('grp');
        seenGroups[gid] = true;

        var items = [];
        var rawItems = Array.isArray(g.items) ? g.items : [];
        rawItems.forEach(function (it) {
          if (!it || typeof it !== 'object') return;
          var iname = String(it.name == null ? '' : it.name).trim();
          if (!iname) return;
          var iid = String(it.id || '').trim();
          if (!iid || seenItems[iid]) iid = uid('it');
          seenItems[iid] = true;
          items.push({ id: iid, name: iname.slice(0, 80) });
        });

        out[cat].push({
          id: gid,
          name: gname.slice(0, 48),
          flat: !!g.flat,
          locked: !!g.locked,
          items: items
        });
      });
    });

    return out;
  }

  function normalizeSales(rawSales, known) {
    var out = {};
    if (!rawSales || typeof rawSales !== 'object') return out;

    function pushEntry(bucket, id, val) {
      if (!known[id]) return;
      var q = parseInt(val, 10);
      if (!isFinite(q) || q <= 0) return;
      if (!bucket[id]) bucket[id] = [];
      bucket[id].push(Math.min(q, 999999999));
    }

    Object.keys(rawSales).forEach(function (m) {
      if (!validMonth(m)) return;
      var rec = rawSales[m];
      if (!rec || typeof rec !== 'object') return;

      var clean = {};
      var keys = Object.keys(rec);
      var hasDayMap = keys.some(function (k) {
        return /^\d{2}$/.test(k) && rec[k] && typeof rec[k] === 'object';
      });

      if (hasDayMap) {
        /* format lama: sales[bulan][tanggal][produk] = qty */
        keys.filter(function (k) { return /^\d{2}$/.test(k); }).sort().forEach(function (d) {
          var day = rec[d];
          if (!day || typeof day !== 'object') return;
          Object.keys(day).forEach(function (id) { pushEntry(clean, id, day[id]); });
        });
      } else {
        /* format baru: sales[bulan][produk] = [qty, qty, ...] */
        keys.forEach(function (id) {
          var v = rec[id];
          if (Array.isArray(v)) {
            v.forEach(function (q) { pushEntry(clean, id, q); });
          } else if (v && typeof v === 'object') {
            Object.keys(v).forEach(function (q) { pushEntry(clean, id, v[q]); });
          } else {
            pushEntry(clean, id, v);
          }
        });
      }

      if (Object.keys(clean).length) out[m] = clean;
    });

    return out;
  }

  function normalizeData(raw) {
    var base = defaultData();
    if (!raw || typeof raw !== 'object') return base;

    var catalog = (raw.version >= 3 && raw.catalog)
      ? normCatalog(raw.catalog)
      : { SP: cloneGroups(DEFAULT_SP), VCR: cloneGroups(DEFAULT_VCR) };
    ensureDefaultGroups(catalog);

    var known = {};
    CATS.forEach(function (cat) {
      catalog[cat].forEach(function (g) {
        g.items.forEach(function (it) { known[it.id] = true; });
      });
    });

    return {
      version: 5,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      catalog: catalog,
      sales: normalizeSales(raw.sales, known),
      branch: String(raw.branch == null ? 'HMCRG' : raw.branch).trim().slice(0, 40) || 'HMCRG'
    };
  }

  function loadState() {
    cfg = Object.assign({}, DEFAULT_CFG, readJSON(LS_CFG, readJSON('rekap_hmcrg_cfg_v3', {})));
    token = localStorage.getItem(LS_TOKEN) || '';
    var raw = readJSON(LS_DATA, readJSON('rekap_hmcrg_data_v4', null));
    hasLocalData = !!raw;
    data = normalizeData(raw);
  }

  function persistLocal(touch) {
    if (touch !== false) data.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(LS_DATA, JSON.stringify(data));
      hasLocalData = true;
    } catch (e) {
      toast('Gagal menyimpan ke browser: ' + e.message, 'error');
    }
  }

  function saveConfig() {
    try {
      localStorage.setItem(LS_CFG, JSON.stringify(cfg));
      if (token) localStorage.setItem(LS_TOKEN, token);
      else localStorage.removeItem(LS_TOKEN);
    } catch (e) {
      toast('Gagal menyimpan pengaturan: ' + e.message, 'error');
    }
  }

  /* ---------------- github ---------------- */
  function apiPath() {
    var p = String(cfg.path || 'data-v4.json').replace(/^\/+/, '');
    return '/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) +
      '/contents/' + p.split('/').map(encodeURIComponent).join('/');
  }

  function ghError(message, status, body) {
    var e = new Error(message);
    e.status = status;
    e.body = body;
    return e;
  }

  function gh(path, opts) {
    opts = opts || {};
    var headers = {
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + token,
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch('https://api.github.com' + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body || undefined,
      cache: 'no-store'
    }).then(function (r) {
      return r.text().then(function (txt) {
        var body = null;
        try { body = txt ? JSON.parse(txt) : null; } catch (e) { body = txt; }
        if (!r.ok) throw ghError(body && body.message ? body.message : ('HTTP ' + r.status), r.status, body);
        return body;
      });
    });
  }

  function b64encode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64decode(b64) {
    var bin = atob(String(b64 || '').replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function ghGetFile() {
    return gh(apiPath() + '?ref=' + encodeURIComponent(cfg.branch)).then(function (res) {
      if (!res || typeof res.content !== 'string') throw ghError('Isi file data tidak valid.', 0, res);
      var text = b64decode(res.content);
      var obj;
      try { obj = JSON.parse(text); } catch (e) { throw ghError('Isi ' + cfg.path + ' bukan JSON valid.', 0); }
      return { sha: res.sha, size: res.size, data: normalizeData(obj) };
    });
  }

  function ghHead() {
    return gh(apiPath() + '?ref=' + encodeURIComponent(cfg.branch)).then(function (res) {
      return { sha: res.sha, size: res.size };
    });
  }

  function setPill(kind, text) {
    var el = $('#syncPill');
    var t = $('#syncText');
    if (!el || !t) return;
    el.className = 'pill' + (kind ? ' is-' + kind : '');
    t.textContent = text;
    el.title = text + (connInfo ? ' · ' + connInfo : '');
  }

  function pushRemote(manual) {
    if (!token) {
      if (manual) toast('Isi token GitHub dulu di Pengaturan.', 'error');
      return Promise.resolve(false);
    }
    if (saving) {
      queuedPush = true;
      return Promise.resolve(false);
    }
    saving = true;
    setPill('syncing', 'Mengirim…');

    var body = {
      message: 'rekap: ' + new Date().toISOString(),
      content: b64encode(JSON.stringify(data, null, 2)),
      branch: cfg.branch
    };

    function put() {
      return ghHead().then(function (meta) {
        body.sha = meta.sha;
      }).catch(function (e) {
        if (e.status !== 404) throw e;
        delete body.sha;
      }).then(function () {
        return gh(apiPath(), { method: 'PUT', body: JSON.stringify(body) });
      });
    }

    return put().catch(function (e) {
      if (e.status === 409 || e.status === 422) {
        delete body.sha;
        return put();
      }
      throw e;
    }).then(function () {
      persistLocal(false);
      connInfo = 'Tersimpan ' + timeNow();
      setPill('saved', 'Tersimpan');
      renderSettingsStatus();
      if (manual) toast('Data terkirim ke GitHub.', 'ok');
      return true;
    }).catch(function (e) {
      connInfo = 'Gagal mengirim: ' + e.message;
      setPill('error', 'Gagal');
      renderSettingsStatus();
      if (manual) toast('Gagal mengirim: ' + e.message, 'error');
      return false;
    }).then(function (ok) {
      saving = false;
      if (queuedPush) {
        queuedPush = false;
        setTimeout(function () { pushRemote(false); }, 250);
      }
      return ok;
    });
  }

  function pullRemote(manual) {
    if (!token) {
      if (manual) toast('Isi token GitHub dulu di Pengaturan.', 'error');
      return Promise.resolve(false);
    }
    if (saving) {
      if (manual) toast('Tunggu pengiriman selesai sebentar.', 'error');
      return Promise.resolve(false);
    }
    setPill('syncing', 'Menarik…');
    return ghGetFile().then(function (file) {
      data = file.data;
      persistLocal(false);
      renderAll();
      connInfo = 'Data ditarik ' + timeNow();
      setPill('saved', 'Tersimpan');
      renderSettingsStatus();
      if (manual) toast('Data terbaru diambil dari GitHub.', 'ok');
      return true;
    }).catch(function (e) {
      if (e.status === 404) return pushRemote(manual);
      connInfo = 'Gagal menarik: ' + e.message;
      setPill('error', 'Gagal');
      renderSettingsStatus();
      if (manual) toast('Gagal menarik: ' + e.message, 'error');
      return false;
    });
  }

  function initialSync() {
    if (!token) {
      setPill('', 'Lokal');
      return;
    }
    setPill('syncing', 'Menghubungkan…');
    ghGetFile().then(function (file) {
      var remote = file.data;
      var remoteTs = Date.parse(remote.updatedAt) || 0;
      var localTs = Date.parse(data.updatedAt) || 0;
      if (!hasLocalData || remoteTs >= localTs) {
        data = remote;
        persistLocal(false);
        renderAll();
        connInfo = 'Data GitHub dimuat ' + timeNow();
        setPill('saved', 'Tersimpan');
      } else {
        return pushRemote(false).then(function (ok) {
          if (ok) connInfo = 'Data lokal dikirim ' + timeNow();
        });
      }
    }).catch(function (e) {
      if (e.status === 404) return pushRemote(false);
      connInfo = 'Gagal memuat: ' + e.message;
      setPill('error', 'Gagal');
      renderSettingsStatus();
    });
  }

  /* ---------------- totals ---------------- */
  function monthSales(m) { return data.sales[m] || {}; }

  function itemEntries(m, id) {
    var arr = monthSales(m)[id];
    return Array.isArray(arr) ? arr.slice() : [];
  }

  function itemQty(m, id) {
    return itemEntries(m, id).reduce(function (sum, q) { return sum + qtyNum(q); }, 0);
  }

  function groupTotal(group, m) {
    return group.items.reduce(function (sum, it) { return sum + itemQty(m, it.id); }, 0);
  }

  function catTotal(cat, m) {
    return data.catalog[cat].reduce(function (sum, g) { return sum + groupTotal(g, m); }, 0);
  }

  function grandTotal(m) { return catTotal('SP', m) + catTotal('VCR', m); }

  function itemBreakdown(m, id) {
    return itemEntries(m, id).map(function (q) { return qtyNum(q); })
      .filter(function (q) { return q > 0; }).join(' + ');
  }

  function addSaleEntry(id, q) {
    q = qtyNum(q);
    if (!q) return false;
    if (!data.sales[period]) data.sales[period] = {};
    if (!Array.isArray(data.sales[period][id])) data.sales[period][id] = [];
    data.sales[period][id].push(q);
    return true;
  }

  function removeSalesFor(ids) {
    var set = {};
    ids.forEach(function (id) { set[id] = true; });
    Object.keys(data.sales).forEach(function (m) {
      var rec = data.sales[m];
      Object.keys(rec).forEach(function (id) {
        if (set[id]) delete rec[id];
      });
      if (!Object.keys(rec).length) delete data.sales[m];
    });
  }

  /* ---------------- lookup ---------------- */
  function findGroup(cat, id) {
    var list = data.catalog[cat] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return { cat: cat, group: list[i], index: i, list: list };
    }
    return null;
  }

  function findItem(id) {
    for (var c = 0; c < CATS.length; c++) {
      var cat = CATS[c];
      var groups = data.catalog[cat];
      for (var g = 0; g < groups.length; g++) {
        var items = groups[g].items;
        for (var i = 0; i < items.length; i++) {
          if (items[i].id === id) {
            return { cat: cat, group: groups[g], item: items[i], index: i, list: items };
          }
        }
      }
    }
    return null;
  }

  /* ---------------- render: period + sales ---------------- */
  function renderMonthGrid() {
    var grid = $('#monthGrid');
    if (!grid) return;
    var yearLabel = $('#popYearLabel');
    if (yearLabel) yearLabel.textContent = popYear;

    var selY = Number(period.slice(0, 4));
    var selM = Number(period.slice(5, 7));
    var now = currentMonth();
    var nowY = Number(now.slice(0, 4));
    var nowM = Number(now.slice(5, 7));

    grid.innerHTML = MONTHS.map(function (name, i) {
      var m = i + 1;
      var cls = 'month-cell';
      if (popYear === selY && m === selM) cls += ' is-current';
      else if (popYear === nowY && m === nowM) cls += ' is-today';
      return '<button type="button" class="' + cls + '" data-month-pick="' + m + '">' +
        name.slice(0, 3) + '</button>';
    }).join('');
  }

  function openMonthPicker() {
    popYear = Number(period.slice(0, 4));
    renderMonthGrid();
    var pop = $('#monthPop');
    var btn = $('#monthPickerBtn');
    if (pop) pop.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function closeMonthPicker() {
    var pop = $('#monthPop');
    var btn = $('#monthPickerBtn');
    if (pop) pop.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function renderPeriod() {
    var text = $('#monthPickerText');
    if (text) text.textContent = monthLabel(period);
    var pop = $('#monthPop');
    if (pop && !pop.hidden) {
      popYear = Number(period.slice(0, 4));
      renderMonthGrid();
    }
  }

  function groupCardHTML(cat, g) {
    var total = groupTotal(g, period);
    var rows = g.items.length
      ? g.items.map(function (it) { return itemRowHTML(cat, g, it); }).join('')
      : '<div class="empty">Belum ada produk.</div>';

    var list = data.catalog[cat] || [];
    var idx = list.indexOf(g);
    var upOff = idx <= 0 ? ' disabled' : '';
    var downOff = idx < 0 || idx >= list.length - 1 ? ' disabled' : '';
    var orderBtns =
      '<button type="button" class="mini" data-move-group="up" data-cat="' + cat + '" data-group="' + esc(g.id) +
      '" title="Naikkan grup" aria-label="Naikkan grup"' + upOff + '>&#8593;</button>' +
      '<button type="button" class="mini" data-move-group="down" data-cat="' + cat + '" data-group="' + esc(g.id) +
      '" title="Turunkan grup" aria-label="Turunkan grup"' + downOff + '>&#8595;</button>';

    var actions = orderBtns + (g.locked
      ? '<span class="lock-badge" title="Grup tetap, tidak bisa diubah">terkunci</span>'
      : '<label class="flat-toggle" title="Sembunyikan judul grup di laporan">' +
        '<input type="checkbox" data-group-flat="' + esc(g.id) + '" data-cat="' + cat + '"' + (g.flat ? ' checked' : '') + '> flat</label>' +
        '<button type="button" class="mini" data-edit-group="' + esc(g.id) + '" data-cat="' + cat + '" title="Ubah nama grup">&#9998;</button>' +
        '<button type="button" class="mini" data-move-group-cat="' + esc(g.id) + '" data-cat="' + cat +
        '" title="Pindah grup ke ' + (cat === 'SP' ? 'VCR' : 'SP') + '">&#8644;</button>' +
        '<button type="button" class="mini is-danger" data-del-group="' + esc(g.id) + '" data-cat="' + cat + '" title="Hapus grup">&#215;</button>');

    return '<div class="card group-card" data-group-card="' + esc(g.id) + '">' +
      '<div class="card-head">' +
      '<div class="group-title"><h3 title="' + esc(groupLabel(cat, g)) + '">' + esc(groupLabel(cat, g)) + '</h3>' +
      '<span class="group-total" data-group-total="' + esc(g.id) + '" data-cat="' + cat + '">' + num(total) + '</span></div>' +
      '<div class="group-actions">' + actions + '</div>' +
      '</div>' +
      '<div class="group-rows">' + rows + '</div>' +
      '<button type="button" class="add-btn" data-add-item="' + esc(g.id) + '" data-cat="' + cat + '">+ Tambah produk</button>' +
      '<form class="add-form item-add-form" data-item-form="' + esc(g.id) + '" data-cat="' + cat + '" hidden>' +
      '<input type="text" maxlength="80" placeholder="Nama produk baru" aria-label="Nama produk baru">' +
      '<button type="submit" class="btn btn-primary btn-sm">Tambah</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-cancel-item>Batal</button>' +
      '</form>' +
      '</div>';
  }

  function historyHTML(id) {
    return itemEntries(period, id).map(function (q, idx) {
      var n = qtyNum(q);
      return '<span class="sale-chip">' +
        '<span class="sale-chip-qty">' + num(n) + '</span>' +
        '<button type="button" class="chip-x" data-del-entry="' + esc(id) + '" data-entry-index="' + idx +
        '" title="Hapus entri ' + num(n) + '">&times;</button>' +
        '</span>';
    }).join('');
  }

  function itemRowHTML(cat, g, it) {
    var mq = itemQty(period, it.id);
    var breakdown = itemBreakdown(period, it.id);
    return '<div class="item-block" data-item-block="' + esc(it.id) + '">' +
      '<div class="item-row">' +
      '<div class="sale-label">' +
      '<span class="sale-name" title="' + esc(it.name) + '">' + esc(it.name) + '</span>' +
      '<span class="month-qty" data-month-item="' + esc(it.id) + '" title="' +
      esc('Total bulan ini' + (breakdown ? ': ' + breakdown : '')) + '"' +
      (mq > 0 ? '' : ' hidden') + '>' + num(mq) + '</span>' +
      '</div>' +
      '<div class="row-actions">' +
      '<button type="button" class="mini" data-edit-item="' + esc(it.id) + '" data-cat="' + cat + '" data-group="' + esc(g.id) + '" title="Ubah nama produk">&#9998;</button>' +
      '<button type="button" class="mini" data-move-item="' + esc(it.id) + '" title="Pindah grup / kategori">&#8644;</button>' +
      '<button type="button" class="mini is-danger" data-del-item="' + esc(it.id) + '" data-cat="' + cat + '" data-group="' + esc(g.id) + '" title="Hapus produk">&#215;</button>' +
      '</div>' +
      '<div class="entry-add">' +
      '<input class="qty" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="" placeholder="0" ' +
      'data-entry-input="' + esc(it.id) + '" aria-label="Tambah qty ' + esc(it.name) + '">' +
      '<button type="button" class="entry-add-btn" data-add-entry="' + esc(it.id) + '" title="Tambah entri" aria-label="Tambah entri">&plus;</button>' +
      '</div>' +
      '</div>' +
      '<div class="sale-history" data-history-for="' + esc(it.id) + '"' + (mq > 0 ? '' : ' hidden') + '>' +
      historyHTML(it.id) + '</div>' +
      '</div>';
  }

  function renderSales() {
    var label = $('#salesMonthLabel');
    if (label) label.textContent = monthLabel(period) + ' · isi qty sebanyak yang dijual';

    var spHost = $('#spGroups');
    if (spHost) {
      spHost.innerHTML = data.catalog.SP.length
        ? data.catalog.SP.map(function (g) { return groupCardHTML('SP', g); }).join('')
        : '<div class="empty card">Belum ada grup SP. Tambah grup di atas.</div>';
    }

    var vcrHost = $('#vcrGroups');
    if (vcrHost) {
      vcrHost.innerHTML = data.catalog.VCR.length
        ? data.catalog.VCR.map(function (g) { return groupCardHTML('VCR', g); }).join('')
        : '<div class="empty card">Belum ada grup VCR. Tambah grup di atas.</div>';
    }

    updateSalesTotals();
    focusPending();
  }

  function updateSalesTotals() {
    var sp = catTotal('SP', period);
    var vcr = catTotal('VCR', period);

    var setText = function (sel, val) {
      var el = $(sel);
      if (el) el.textContent = num(val);
    };
    setText('#salesSpTotal', sp);
    setText('#salesVcrTotal', vcr);
    setText('#salesGrandTotal', sp + vcr);

    $$('[data-group-total]').forEach(function (el) {
      var found = findGroup(el.getAttribute('data-cat'), el.getAttribute('data-group-total'));
      el.textContent = num(found ? groupTotal(found.group, period) : 0);
    });

    $$('[data-month-item]').forEach(function (el) {
      var id = el.getAttribute('data-month-item');
      var q = itemQty(period, id);
      var breakdown = itemBreakdown(period, id);
      el.textContent = num(q);
      el.title = 'Total bulan ini' + (breakdown ? ': ' + breakdown : '');
      if (q > 0) el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    });

    $$('[data-history-for]').forEach(function (el) {
      var id = el.getAttribute('data-history-for');
      var entries = itemEntries(period, id);
      el.innerHTML = historyHTML(id);
      if (entries.length) el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    });
  }

  /* ---------------- render: report ---------------- */
  function isScanItem(id) {
    return /^ms-(sp|vcr)-/.test(String(id || ''));
  }

  function buildReport() {
    var lines = [];
    lines.push('Laporan perhitungan penjualan produk bulan ' + monthLabel(period));
    lines.push('Cabang: ' + (data.branch || ''));
    lines.push('');

    CATS.forEach(function (cat) {
      data.catalog[cat].forEach(function (g) {
        var items = g.items.filter(function (it) {
          var q = itemQty(period, it.id);
          if (q > 0) return true;
          if (onlySold) return false;
          /* Produk hasil scan tidak ditampilkan kalau tidak terjual bulan ini. */
          return !isScanItem(it.id);
        });
        if (!items.length) return;

        if (!g.flat) {
          lines.push(groupLabel(cat, g) + ':');
        }
        items.forEach(function (it) {
          var q = itemQty(period, it.id);
          lines.push(it.name + ':' + (q > 0 ? ' ' + q : ''));
        });
        lines.push('');
      });
    });

    if (includeTotals) {
      var sp = catTotal('SP', period);
      var vcr = catTotal('VCR', period);
      lines.push('Total SP: ' + sp);
      lines.push('Total VCR: ' + vcr);
      lines.push('Total: ' + (sp + vcr));
    }

    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    if (!lines.length || lines[lines.length - 1] === 'Cabang: ' + (data.branch || '')) {
      lines.push('');
      lines.push('(Belum ada produk)');
    }
    return lines.join('\n');
  }

  function renderReport() {
    var so = $('#onlySold');
    var it = $('#includeTotals');
    if (so) so.checked = onlySold;
    if (it) it.checked = includeTotals;

    var label = $('#reportMonthLabel');
    if (label) label.textContent = monthLabel(period) + ' · siap disalin';

    var setText = function (sel, val) {
      var el = $(sel);
      if (el) el.textContent = num(val);
    };
    setText('#reportSpTotal', catTotal('SP', period));
    setText('#reportVcrTotal', catTotal('VCR', period));
    setText('#reportGrandTotal', grandTotal(period));

    var pre = $('#reportText');
    if (pre) pre.textContent = buildReport();
  }

  /* ---------------- render: settings ---------------- */
  function renderSettings() {
    $('#cfgBranchName').value = data.branch || 'HMCRG';
    $('#cfgOwner').value = cfg.owner;
    $('#cfgRepo').value = cfg.repo;
    $('#cfgBranch').value = cfg.branch;
    $('#cfgPath').value = cfg.path;
    var tokenInput = $('#cfgToken');
    if (tokenInput) {
      tokenInput.value = token;
      tokenInput.classList.add('is-masked');
    }
    var toggle = $('#btnToggleToken');
    if (toggle) toggle.textContent = 'Lihat';
    var msInput = $('#cfgMegasoft');
    if (msInput) msInput.value = cfg.megasoft || DEFAULT_CFG.megasoft;
    $('#appVersion').textContent = APP_VERSION;
    renderSettingsStatus();
  }

  function renderSettingsStatus() {
    var pill = $('#connPill');
    if (pill) {
      pill.textContent = token ? 'Terhubung' : 'Belum terhubung';
      pill.className = 'pill pill-sm' + (token ? ' is-saved' : '');
    }
    var status = $('#connStatus');
    if (status) {
      var text = connInfo || (token
        ? 'Siap. Repo ' + cfg.owner + '/' + cfg.repo + ' · ' + cfg.branch + ' · ' + cfg.path
        : 'Belum ada token. Data tetap bisa dipakai dan tersimpan lokal.');
      status.textContent = text;
      status.className = 'status-line' + (/Gagal/.test(text) ? ' is-err' : (connInfo ? ' is-ok' : ''));
    }
    var hint = $('#tokenRepoHint');
    if (hint) hint.textContent = cfg.repo || 'rekap-hmcrg-data';
  }

  function renderAll() {
    renderPeriod();
    renderSales();
    renderReport();
    renderSettings();
  }

  function focusPending() {
    if (!pendingFocus) return;
    var plan = pendingFocus;
    pendingFocus = null;
    var el = null;
    if (plan.kind === 'entry') {
      el = $('[data-entry-input="' + plan.id + '"]');
    } else if (plan.kind === 'item-form') {
      var form = $('form[data-item-form="' + plan.groupId + '"]');
      if (form) {
        form.hidden = false;
        el = form.querySelector('input[type="text"]');
      }
    }
    if (el) {
      el.focus();
      if (el.select) el.select();
    }
  }

  /* ---------------- actions ---------------- */
  function toast(msg, kind) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (kind === 'error' ? ' is-error' : kind === 'ok' ? ' is-ok' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 3400);
  }

  /* ---------------- modal ---------------- */
  var modalResolve = null;

  function closeModal(result) {
    var back = $('#modal');
    if (!back || back.hasAttribute('hidden')) return;
    back.classList.remove('show');
    back.setAttribute('hidden', '');
    document.body.classList.remove('modal-open');
    if (modalResolve) {
      var fn = modalResolve;
      modalResolve = null;
      fn(result);
    }
  }

  function openModal(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var back = $('#modal');
      if (!back) {
        resolve(window.confirm(opts.message || opts.title || '') ? (opts.input ? window.prompt(opts.title, opts.value) : true) : null);
        return;
      }
      if (modalResolve) closeModal(null);

      var titleEl = $('#modalTitle');
      var msgEl = $('#modalMsg');
      var inputEl = $('#modalInput');
      var selectEl = $('#modalSelect');
      var okBtn = $('#modalOk');
      var cancelBtn = $('#modalCancel');
      var iconEl = $('#modalIcon');

      titleEl.textContent = opts.title || 'Konfirmasi';
      iconEl.textContent = (opts.input || opts.select) ? '\u270E' : (opts.danger ? '!' : '?');
      iconEl.className = 'modal-icon' + (opts.danger ? ' is-danger' : '');
      if (opts.message) {
        msgEl.textContent = opts.message;
        msgEl.hidden = false;
      } else {
        msgEl.hidden = true;
      }
      if (opts.input) {
        inputEl.hidden = false;
        inputEl.value = opts.value == null ? '' : String(opts.value);
        inputEl.placeholder = opts.placeholder || '';
        inputEl.maxLength = opts.maxLength || 80;
      } else {
        inputEl.hidden = true;
        inputEl.value = '';
      }
      if (opts.select && opts.select.length) {
        selectEl.hidden = false;
        selectEl.innerHTML = opts.select.map(function (opt) {
          return '<option value="' + esc(opt.value) + '">' + esc(opt.label) + '</option>';
        }).join('');
        selectEl.value = opts.selectValue != null ? String(opts.selectValue) : String(opts.select[0].value);
        if (selectEl.selectedIndex < 0) selectEl.selectedIndex = 0;
      } else {
        selectEl.hidden = true;
        selectEl.innerHTML = '';
      }
      okBtn.textContent = opts.okText || 'OK';
      cancelBtn.textContent = opts.cancelText || 'Batal';
      okBtn.className = 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary');
      cancelBtn.hidden = !!opts.alert;

      back.removeAttribute('hidden');
      document.body.classList.add('modal-open');
      if (window.requestAnimationFrame) {
        window.requestAnimationFrame(function () { back.classList.add('show'); });
      } else {
        back.classList.add('show');
      }

      modalResolve = resolve;
      setTimeout(function () {
        if (opts.input) { inputEl.focus(); inputEl.select(); }
        else if (opts.select && opts.select.length) selectEl.focus();
        else okBtn.focus();
      }, 40);
    });
  }

  function modalValue() {
    var inputEl = $('#modalInput');
    var selectEl = $('#modalSelect');
    if (selectEl && !selectEl.hidden) return selectEl.value;
    if (inputEl && !inputEl.hidden) return inputEl.value;
    return true;
  }

  function modalConfirm(title, message, opts) {
    return openModal(Object.assign({ title: title, message: message }, opts || {}));
  }

  function modalPrompt(title, message, value, opts) {
    return openModal(Object.assign({
      title: title, message: message, input: true, value: value
    }, opts || {})).then(function (v) {
      return v === null ? null : String(v).trim();
    });
  }

  function modalChoose(title, message, options, value, opts) {
    return openModal(Object.assign({
      title: title, message: message, select: options, selectValue: value
    }, opts || {})).then(function (v) {
      return v === null ? null : String(v);
    });
  }

  function commitChange(render) {
    persistLocal(true);
    if (token) {
      setPill('saving', 'Menyimpan…');
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () { pushRemote(false); }, 1200);
    } else {
      setPill('', 'Lokal');
    }
    if (render) render();
  }

  /* ---------------- MegaSoft scan ---------------- */
  function megasoftBase() {
    return String(cfg.megasoft || DEFAULT_CFG.megasoft || '').trim().replace(/\/+$/, '');
  }

  function msGroupFor(cat, name) {
    var n = ' ' + String(name || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ') + ' ';
    function has(token) { return n.indexOf(' ' + token + ' ') !== -1; }
    if (cat === 'SP') {
      if (has('IM3')) return 'sp-im3';
      if (has('TRI')) return 'sp-tri';
      if (has('AXIS')) return 'sp-axis';
      if (has('TSEL') || has('TELKOMSEL')) return 'sp-tsel';
      if (has('BYU')) return 'sp-byu';
      if (has('XL')) return 'sp-xl';
      if (has('SMART')) return 'sp-smart';
    } else {
      if (has('AIGO')) return 'vcr-aigo';
      if (has('TSEL') || has('TELKOMSEL')) return 'vcr-tsel';
      if (has('SMART')) return 'vcr-smart';
      if (has('ISAT') || has('INDOSAT')) return 'vcr-isat';
      if (has('BYU')) return 'vcr-byu';
      /* AON, HAPPY, dan MINI adalah varian Tri. */
      if (has('TRI') || has('AON') || has('HAPPY') || has('MINI')) return 'vcr-tri';
      if (has('XL')) return 'vcr-xl';
    }
    return '';
  }

  function msFallbackGroup(cat) {
    var id = cat === 'SP' ? 'sp-lain' : 'vcr-lain';
    var found = findGroup(cat, id);
    if (found) return found.group;
    var g = { id: id, name: 'LAINNYA', flat: false, locked: false, items: [] };
    data.catalog[cat].push(g);
    return g;
  }

  function msItemId(cat, p) {
    var key = String(p.sku || p.nama || '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
    return 'ms-' + cat.toLowerCase() + '-' + (key || 'tanpa-kode');
  }

  function ensureMsItem(cat, p) {
    var id = msItemId(cat, p);
    /* Kalau produk sudah dipindah pengguna ke grup/kategori lain, hormati
       posisi itu dan jangan buat duplikat. */
    var found = findItem(id);
    if (found) return found;

    var name = String(p.nama || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!name) name = 'SKU ' + (p.sku || '');
    var gid = msGroupFor(cat, name);
    var group = gid ? findGroup(cat, gid) : null;
    if (!group) group = { group: msFallbackGroup(cat) };

    /*
     * Sengaja tidak memakai ulang produk manual yang namanya sama: entri scan
     * disimpan terpisah dengan ID stabil supaya input manual tidak tertimpa
     * saat scan diulang.
     */
    var item = { id: id, name: name };
    group.group.items.push(item);
    return { cat: cat, group: group.group, item: item };
  }

  function applyMegasoft(month, payload) {
    var wanted = {};
    CATS.forEach(function (cat) {
      var list = (payload.categories && payload.categories[cat]) || [];
      list.forEach(function (p) {
        var entries = (Array.isArray(p.entries) ? p.entries : [p.qty])
          .map(qtyNum).filter(function (q) { return q > 0; });
        if (!entries.length) return;
        var res = ensureMsItem(cat, p);
        wanted[res.item.id] = entries;
      });
    });

    if (!data.sales[month]) data.sales[month] = {};
    var rec = data.sales[month];
    Object.keys(rec).forEach(function (id) {
      if (/^ms-(sp|vcr)-/.test(id) && !wanted[id]) delete rec[id];
    });
    Object.keys(wanted).forEach(function (id) { rec[id] = wanted[id]; });
    if (!Object.keys(rec).length) delete data.sales[month];

    return { products: Object.keys(wanted).length };
  }

  function setScanBusy(busy) {
    ['#btnScanMegasoft', '#btnScanMegasoft2'].forEach(function (sel) {
      var btn = $(sel);
      if (!btn) return;
      btn.disabled = !!busy;
      btn.textContent = busy ? 'Memindai…' : 'Scan MegaSoft';
    });
  }

  function fetchRecapJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (resp) {
      return resp.text().then(function (txt) {
        var obj = null;
        try { obj = JSON.parse(txt); } catch (e) {}
        if (!resp.ok || !obj || obj.ok === false) {
          throw new Error((obj && obj.error) || ('HTTP ' + resp.status));
        }
        return obj;
      });
    });
  }

  /*
   * Kalau server MegaSoft tidak bisa dijangkau dari cloud, pakai snapshot
   * rekap bulanan yang dibuat oleh refresh harian (maksimal sehari sekali).
   */
  function loadRecapSnapshot(month, originalError) {
    return fetch(megasoftBase() + '/rekap_bulanan.json', { cache: 'no-store' })
      .then(function (resp) {
        if (!resp.ok) throw originalError;
        return resp.json();
      })
      .then(function (snap) {
        var found = snap && snap.months && snap.months[month];
        if (!found || found.ok === false) throw originalError;
        var out = Object.assign({}, found);
        out.fromSnapshot = snap.generatedAt || 'cadangan';
        return out;
      })
      .catch(function () { throw originalError; });
  }

  function scanMegasoft() {
    var base = megasoftBase();
    if (!base) {
      toast('Isi URL API MegaSoft di Pengaturan dulu.', 'error');
      return;
    }
    var month = period;
    modalConfirm('Scan MegaSoft?',
      'Tarik penjualan SP/VCR ' + monthLabel(month) + ' dari database MegaSoft. ' +
      'Entri hasil scan untuk bulan ini akan disinkronkan; entri manual tidak diubah.',
      { okText: 'Scan sekarang' }
    ).then(function (ok) {
      if (!ok) return;
      setScanBusy(true);
      setPill('syncing', 'Memindai…');

      fetchRecapJson(base + '/api/rekap?bulan=' + encodeURIComponent(month))
        .catch(function (e) {
          setPill('syncing', 'Data cadangan…');
          return loadRecapSnapshot(month, e);
        })
        .then(function (obj) {
          if (!obj.products) {
            setPill(token ? 'saved' : '', token ? 'Tersimpan' : 'Lokal');
            toast('MegaSoft tidak menemukan penjualan SP/VCR untuk ' + monthLabel(month) + '.');
            return;
          }
          var res = applyMegasoft(month, obj);
          commitChange(renderAll);
          var t = obj.totals || {};
          var sumber = obj.fromSnapshot ? ' · cadangan ' + obj.fromSnapshot : '';
          toast('Scan selesai: ' + res.products + ' produk · SP ' + num(t.SP) +
            ' · VCR ' + num(t.VCR) + sumber + '.', 'ok');
        })
        .catch(function (e) {
          setPill('error', 'Gagal');
          toast('Scan MegaSoft gagal: ' + e.message, 'error');
        })
        .then(function () { setScanBusy(false); });
    });
  }

  function openGroupForm(cat) {
    $$('form[data-group-form]').forEach(function (f) { f.hidden = true; });
    var form = $('form[data-group-form="' + cat + '"]');
    if (!form) return;
    form.hidden = false;
    var input = form.querySelector('input[type="text"]');
    var flat = form.querySelector('[data-flat-input]');
    if (input) input.value = '';
    if (flat) flat.checked = false;
    if (input) input.focus();
  }

  function openItemForm(cat, groupId) {
    $$('form[data-item-form]').forEach(function (f) { f.hidden = true; });
    var form = $('form[data-item-form="' + groupId + '"]');
    if (!form) return;
    form.hidden = false;
    var input = form.querySelector('input[type="text"]');
    if (input) { input.value = ''; input.focus(); }
  }

  function addGroup(cat, name, flat) {
    name = String(name || '').trim();
    if (!name) {
      toast('Nama grup wajib diisi.', 'error');
      return null;
    }
    var list = data.catalog[cat];
    if (!list) return null;
    var dup = list.some(function (g) { return g.name.toLowerCase() === name.toLowerCase(); });
    if (dup) {
      toast('Grup itu sudah ada.', 'error');
      return null;
    }
    var g = { id: uid('grp'), name: name.slice(0, 48), flat: !!flat, locked: false, items: [] };
    list.push(g);
    return g;
  }

  function addItem(cat, groupId, name) {
    name = String(name || '').trim();
    if (!name) {
      toast('Nama produk wajib diisi.', 'error');
      return null;
    }
    var found = findGroup(cat, groupId);
    if (!found) return null;
    var dup = found.group.items.some(function (it) { return it.name.toLowerCase() === name.toLowerCase(); });
    if (dup) {
      toast('Produk itu sudah ada di grup ini.', 'error');
      return null;
    }
    var item = { id: uid('it'), name: name.slice(0, 80) };
    found.group.items.push(item);
    return item;
  }

  function editGroup(cat, id) {
    var found = findGroup(cat, id);
    if (!found) return;
    if (found.group.locked) {
      toast('Grup ini tetap dan tidak bisa diubah.', 'error');
      return;
    }
    var prefix = cat === 'SP' ? 'SP' : 'V';
    modalPrompt('Ubah nama grup', 'Nama tanpa awalan "' + prefix + '".', found.group.name, {
      okText: 'Simpan', maxLength: 48
    }).then(function (name) {
      if (name === null || !name) return;
      var dup = found.list.some(function (g) {
        return g !== found.group && g.name.toLowerCase() === name.toLowerCase();
      });
      if (dup) {
        toast('Nama grup itu sudah dipakai.', 'error');
        return;
      }
      found.group.name = name.slice(0, 48);
      commitChange(renderSales);
      renderReport();
      toast('Nama grup diperbarui.', 'ok');
    });
  }

  function deleteGroup(cat, id) {
    var found = findGroup(cat, id);
    if (!found) return;
    if (found.group.locked) {
      toast('Grup ini tetap dan tidak bisa dihapus.', 'error');
      return;
    }
    var g = found.group;
    modalConfirm('Hapus grup?',
      'Grup "' + g.name + '" beserta semua produk dan qty-nya di semua bulan akan dihapus.',
      { okText: 'Hapus', danger: true }
    ).then(function (ok) {
      if (!ok) return;
      removeSalesFor(g.items.map(function (it) { return it.id; }));
      found.list.splice(found.index, 1);
      commitChange(renderSales);
      renderReport();
      toast('Grup dihapus.', 'ok');
    });
  }

  function reorderGroup(cat, id, dir) {
    var found = findGroup(cat, id);
    if (!found) return;
    var target = dir === 'up' ? found.index - 1 : found.index + 1;
    if (target < 0 || target >= found.list.length) return;
    var tmp = found.list[found.index];
    found.list[found.index] = found.list[target];
    found.list[target] = tmp;
    commitChange(renderSales);
    renderReport();
  }

  function moveGroupCategory(cat, id) {
    var found = findGroup(cat, id);
    if (!found) return;
    if (found.group.locked) {
      toast('Grup bawaan tidak bisa dipindah kategori. Pindahkan produknya satu per satu.', 'error');
      return;
    }
    var other = cat === 'SP' ? 'VCR' : 'SP';
    var g = found.group;
    var dup = data.catalog[other].some(function (x) {
      return x.name.toLowerCase() === g.name.toLowerCase();
    });
    if (dup) {
      toast('Di ' + other + ' sudah ada grup bernama "' + g.name + '".', 'error');
      return;
    }
    modalConfirm('Pindah grup ke ' + other + '?',
      'Grup "' + g.name + '" dan ' + g.items.length + ' produknya akan pindah dari ' +
      cat + ' ke ' + other + '. Qty yang sudah diisi tetap ikut.',
      { okText: 'Pindah ke ' + other }
    ).then(function (ok) {
      if (!ok) return;
      found.list.splice(found.index, 1);
      data.catalog[other].push(g);
      commitChange(renderSales);
      renderReport();
      toast('Grup dipindah ke ' + other + '.', 'ok');
    });
  }

  function moveItem(id) {
    var found = findItem(id);
    if (!found) return;
    var options = [];
    CATS.forEach(function (cat) {
      data.catalog[cat].forEach(function (g) {
        options.push({
          value: cat + '|' + g.id,
          label: groupLabel(cat, g) + (g.items.length ? ' · ' + g.items.length + ' produk' : '')
        });
      });
    });
    var current = found.cat + '|' + found.group.id;

    modalChoose('Pindah produk',
      'Pilih grup tujuan untuk "' + found.item.name + '". Bisa pindah ke SP atau VCR.',
      options, current, { okText: 'Pindah' }
    ).then(function (choice) {
      if (!choice) return;
      var sep = choice.indexOf('|');
      var targetCat = choice.slice(0, sep);
      var targetId = choice.slice(sep + 1);
      if (targetCat === found.cat && targetId === found.group.id) return;

      var target = findGroup(targetCat, targetId);
      if (!target) return;
      var dup = target.group.items.some(function (it) {
        return it !== found.item && it.name.toLowerCase() === found.item.name.toLowerCase();
      });
      if (dup) {
        toast('Produk dengan nama itu sudah ada di grup tujuan.', 'error');
        return;
      }
      found.list.splice(found.index, 1);
      target.group.items.push(found.item);
      commitChange(renderSales);
      renderReport();
      toast('Produk dipindah ke ' + groupLabel(targetCat, target.group) + '.', 'ok');
    });
  }

  function editItem(id) {
    var found = findItem(id);
    if (!found) return;
    modalPrompt('Ubah nama produk', '', found.item.name, { okText: 'Simpan' }).then(function (name) {
      if (name === null || !name) return;
      var dup = found.list.some(function (it) {
        return it !== found.item && it.name.toLowerCase() === name.toLowerCase();
      });
      if (dup) {
        toast('Nama produk itu sudah ada.', 'error');
        return;
      }
      found.item.name = name.slice(0, 80);
      commitChange(renderSales);
      renderReport();
      toast('Nama produk diperbarui.', 'ok');
    });
  }

  function deleteItem(id) {
    var found = findItem(id);
    if (!found) return;
    modalConfirm('Hapus produk?',
      'Produk "' + found.item.name + '" dan qty-nya di semua bulan akan dihapus.',
      { okText: 'Hapus', danger: true }
    ).then(function (ok) {
      if (!ok) return;
      removeSalesFor([id]);
      found.list.splice(found.index, 1);
      commitChange(renderSales);
      renderReport();
      toast('Produk dihapus.', 'ok');
    });
  }

  function submitEntry(id, value) {
    if (!addSaleEntry(id, value)) return;
    pendingFocus = { kind: 'entry', id: id };
    commitChange(renderSales);
    renderReport();
  }

  function deleteSaleEntry(id, idx) {
    var arr = data.sales[period] && data.sales[period][id];
    if (!Array.isArray(arr)) return;
    idx = parseInt(idx, 10);
    if (!isFinite(idx) || idx < 0 || idx >= arr.length) return;
    var q = arr[idx];
    arr.splice(idx, 1);
    if (!arr.length) delete data.sales[period][id];
    if (!Object.keys(data.sales[period]).length) delete data.sales[period];
    commitChange(renderSales);
    renderReport();
    toast('Entri ' + num(q) + ' dihapus.', 'ok');
  }

  function switchTab(name) {
    tab = name;
    $$('#tabs .tab').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    $$('.tab-panel').forEach(function (p) {
      p.classList.toggle('active', p.id === 'tab-' + name);
    });
    var bar = $('#periodBar');
    if (bar) bar.hidden = (name === 'settings');

    if (name === 'sales') renderSales();
    if (name === 'report') renderReport();
    if (name === 'settings') renderSettings();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }

  /* ---------------- report actions ---------------- */
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = !!(document.execCommand && document.execCommand('copy')); } catch (e) {}
    ta.remove();
    toast(ok ? 'Laporan disalin.' : 'Pilih teks laporan lalu salin manual.', ok ? 'ok' : 'error');
  }

  function copyReport() {
    var text = buildReport();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('Laporan disalin.', 'ok');
      }).catch(function () { legacyCopy(text); });
      return;
    }
    legacyCopy(text);
  }

  function downloadReport() {
    var blob = new Blob([buildReport()], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'laporan-rekap-' + period + '.txt';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 500);
    toast('Laporan diunduh.', 'ok');
  }

  /* ---------------- settings actions ---------------- */
  function applyCfgFromForm() {
    var next = {
      owner: $('#cfgOwner').value.trim(),
      repo: $('#cfgRepo').value.trim(),
      branch: $('#cfgBranch').value.trim() || 'main',
      path: $('#cfgPath').value.trim() || 'data-v4.json',
      megasoft: cfg.megasoft || DEFAULT_CFG.megasoft
    };
    if (!next.owner || !next.repo) {
      toast('Owner dan repo wajib diisi.', 'error');
      return false;
    }
    if (!/^[\w.-]+$/.test(next.owner) || !/^[\w.-]+$/.test(next.repo)) {
      toast('Nama owner/repo tidak valid.', 'error');
      return false;
    }
    cfg = next;
    return true;
  }

  function connect() {
    if (!applyCfgFromForm()) return;
    token = $('#cfgToken').value.trim();
    if (!token) {
      toast('Token GitHub wajib diisi.', 'error');
      return;
    }
    saveConfig();
    connInfo = 'Mengecek ' + cfg.owner + '/' + cfg.repo + '…';
    renderSettingsStatus();
    setPill('syncing', 'Menghubungkan…');

    gh('/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo)).then(function (repo) {
      if (!repo || !repo.full_name) throw ghError('Repo tidak ditemukan.', 404);
      return ghGetFile().catch(function (e) {
        if (e.status !== 404) throw e;
        return null;
      }).then(function (file) {
        if (!file) {
          return pushRemote(false).then(function (ok) {
            if (!ok) throw ghError('Gagal membuat ' + cfg.path + '.', 0);
            connInfo = 'Terhubung. File ' + cfg.path + ' dibuat di ' + repo.full_name + '.';
            toast('Terhubung. Database baru dibuat.', 'ok');
          });
        }
        var remote = file.data;
        var remoteTs = Date.parse(remote.updatedAt) || 0;
        var localTs = Date.parse(data.updatedAt) || 0;
        if (!hasLocalData || remoteTs >= localTs) {
          data = remote;
          persistLocal(false);
          renderAll();
          connInfo = 'Terhubung. Data dari ' + repo.full_name + ' dimuat.';
          toast('Terhubung. Data GitHub dimuat.', 'ok');
        } else {
          return pushRemote(false).then(function (ok) {
            if (!ok) throw ghError('Gagal mengirim data lokal.', 0);
            connInfo = 'Terhubung. Data lokal dikirim ke ' + repo.full_name + '.';
            toast('Terhubung. Data lokal dikirim ke GitHub.', 'ok');
          });
        }
      });
    }).then(function () {
      if (!/Gagal/.test(connInfo)) setPill('saved', 'Tersimpan');
      renderSettingsStatus();
    }).catch(function (e) {
      connInfo = 'Gagal: ' + e.message + ' (cek token, owner, dan nama repo)';
      setPill('error', 'Gagal');
      renderSettingsStatus();
      toast('Koneksi gagal: ' + e.message, 'error');
    });
  }

  function exportJSON() {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'rekap-hmcrg-' + period + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 500);
    toast('File JSON diunduh.', 'ok');
  }

  function importJSON(file) {
    if (!file) return;
    modalConfirm('Impor data?', 'Data lokal saat ini akan diganti dengan isi file.', {
      okText: 'Impor', danger: true
    }).then(function (ok) {
      if (!ok) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var obj = JSON.parse(reader.result);
          data = normalizeData(obj);
          persistLocal(true);
          renderAll();
          commitChange();
          toast('Data berhasil diimpor.', 'ok');
        } catch (e) {
          toast('File JSON tidak valid.', 'error');
        }
      };
      reader.readAsText(file);
    });
  }

  function resetData() {
    modalConfirm('Reset semua data?', 'Seluruh rekap akan dikosongkan. Tindakan ini tidak bisa dibatalkan.', {
      okText: 'Lanjut', danger: true
    }).then(function (ok) {
      if (!ok) return;
      return modalConfirm('Yakin reset?', 'Data di GitHub juga akan ditimpa setelah tersambung.', {
        okText: 'Reset sekarang', danger: true
      });
    }).then(function (ok2) {
      if (!ok2) return;
      data = defaultData();
      persistLocal(true);
      renderAll();
      commitChange();
      toast('Data direset.', 'ok');
    });
  }

  /* ---------------- events ---------------- */
  function bindEvents() {
    $('#tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tab]');
      if (btn) switchTab(btn.getAttribute('data-tab'));
    });

    $('#btnSettings').addEventListener('click', function () { switchTab('settings'); });
    $('#btnSalesReport').addEventListener('click', function () { switchTab('report'); });

    var scanBtn = $('#btnScanMegasoft');
    if (scanBtn) scanBtn.addEventListener('click', scanMegasoft);
    var scanBtn2 = $('#btnScanMegasoft2');
    if (scanBtn2) scanBtn2.addEventListener('click', scanMegasoft);

    $('#btnPrevMonth').addEventListener('click', function () {
      closeMonthPicker();
      period = shiftMonth(period, -1);
      renderAll();
    });
    $('#btnNextMonth').addEventListener('click', function () {
      closeMonthPicker();
      period = shiftMonth(period, 1);
      renderAll();
    });
    $('#monthPickerBtn').addEventListener('click', function () {
      var pop = $('#monthPop');
      if (pop && !pop.hidden) closeMonthPicker();
      else openMonthPicker();
    });
    $('#popPrevYear').addEventListener('click', function () {
      popYear -= 1;
      renderMonthGrid();
    });
    $('#popNextYear').addEventListener('click', function () {
      popYear += 1;
      renderMonthGrid();
    });
    $('#monthGrid').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-month-pick]');
      if (!btn) return;
      var m = parseInt(btn.getAttribute('data-month-pick'), 10);
      if (!m) return;
      period = popYear + '-' + pad(m);
      closeMonthPicker();
      renderAll();
    });
    $('#popThisMonth').addEventListener('click', function () {
      period = currentMonth();
      closeMonthPicker();
      renderAll();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var pop = $('#monthPop');
      if (pop && !pop.hidden) closeMonthPicker();
    });

    document.addEventListener('click', function (e) {
      if (!e.target.closest('#periodPicker')) closeMonthPicker();

      var moveGroupBtn = e.target.closest('[data-move-group]');
      if (moveGroupBtn) {
        reorderGroup(moveGroupBtn.getAttribute('data-cat'), moveGroupBtn.getAttribute('data-group'),
          moveGroupBtn.getAttribute('data-move-group'));
        return;
      }

      var moveGroupCatBtn = e.target.closest('[data-move-group-cat]');
      if (moveGroupCatBtn) {
        moveGroupCategory(moveGroupCatBtn.getAttribute('data-cat'), moveGroupCatBtn.getAttribute('data-move-group-cat'));
        return;
      }

      var moveItemBtn = e.target.closest('[data-move-item]');
      if (moveItemBtn) {
        moveItem(moveItemBtn.getAttribute('data-move-item'));
        return;
      }

      var addGroupBtn = e.target.closest('[data-add-group]');
      if (addGroupBtn) { openGroupForm(addGroupBtn.getAttribute('data-add-group')); return; }

      var cancelGroup = e.target.closest('[data-cancel-group]');
      if (cancelGroup) { cancelGroup.closest('form').hidden = true; return; }

      var addItemBtn = e.target.closest('[data-add-item]');
      if (addItemBtn) {
        openItemForm(addItemBtn.getAttribute('data-cat'), addItemBtn.getAttribute('data-add-item'));
        return;
      }

      var cancelItem = e.target.closest('[data-cancel-item]');
      if (cancelItem) { cancelItem.closest('form').hidden = true; return; }

      var addEntryBtn = e.target.closest('[data-add-entry]');
      if (addEntryBtn) {
        var entryId = addEntryBtn.getAttribute('data-add-entry');
        var input = $('[data-entry-input="' + entryId + '"]');
        submitEntry(entryId, input ? input.value : '');
        return;
      }

      var editGroupBtn = e.target.closest('[data-edit-group]');
      if (editGroupBtn) {
        editGroup(editGroupBtn.getAttribute('data-cat'), editGroupBtn.getAttribute('data-edit-group'));
        return;
      }

      var delGroupBtn = e.target.closest('[data-del-group]');
      if (delGroupBtn) {
        deleteGroup(delGroupBtn.getAttribute('data-cat'), delGroupBtn.getAttribute('data-del-group'));
        return;
      }

      var editItemBtn = e.target.closest('[data-edit-item]');
      if (editItemBtn) { editItem(editItemBtn.getAttribute('data-edit-item')); return; }

      var delItemBtn = e.target.closest('[data-del-item]');
      if (delItemBtn) { deleteItem(delItemBtn.getAttribute('data-del-item')); return; }

      var delEntryBtn = e.target.closest('[data-del-entry]');
      if (delEntryBtn) {
        deleteSaleEntry(delEntryBtn.getAttribute('data-del-entry'), delEntryBtn.getAttribute('data-entry-index'));
      }
    });

    document.addEventListener('submit', function (e) {
      var groupForm = e.target.closest('form[data-group-form]');
      if (groupForm) {
        e.preventDefault();
        var cat = groupForm.getAttribute('data-group-form');
        var input = groupForm.querySelector('input[type="text"]');
        var flat = groupForm.querySelector('[data-flat-input]');
        var g = addGroup(cat, input.value, flat && flat.checked);
        if (g) {
          groupForm.hidden = true;
          groupForm.reset();
          pendingFocus = { kind: 'item-form', groupId: g.id };
          commitChange(renderSales);
          renderReport();
          toast('Grup ditambahkan. Sekarang tambah produknya.', 'ok');
        } else {
          input.focus();
        }
        return;
      }

      var itemForm = e.target.closest('form[data-item-form]');
      if (itemForm) {
        e.preventDefault();
        var itemCat = itemForm.getAttribute('data-cat');
        var groupId = itemForm.getAttribute('data-item-form');
        var itemInput = itemForm.querySelector('input[type="text"]');
        var item = addItem(itemCat, groupId, itemInput.value);
        if (item) {
          itemForm.hidden = true;
          itemForm.reset();
          pendingFocus = { kind: 'entry', id: item.id };
          commitChange(renderSales);
          renderReport();
          toast('Produk ditambahkan.', 'ok');
        } else {
          itemInput.focus();
        }
      }
    });

    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!el.matches || !el.matches('[data-entry-input]')) return;
      var clean = digits(el.value);
      if (el.value !== clean) el.value = clean;
    });

    document.addEventListener('change', function (e) {
      var flat = e.target.closest('[data-group-flat]');
      if (flat) {
        var found = findGroup(flat.getAttribute('data-cat'), flat.getAttribute('data-group-flat'));
        if (found) {
          found.group.flat = flat.checked;
          commitChange();
          renderReport();
          toast(flat.checked ? 'Judul grup disembunyikan di laporan.' : 'Judul grup ditampilkan di laporan.', 'ok');
        }
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var el = e.target;
      if (el.matches && el.matches('[data-entry-input]')) {
        e.preventDefault();
        submitEntry(el.getAttribute('data-entry-input'), el.value);
      }
    });

    document.addEventListener('focusin', function (e) {
      if (e.target.matches('[data-entry-input]') && e.target.value) {
        e.target.select();
      }
    });

    document.addEventListener('blur', function (e) {
      if (e.target.matches && e.target.matches('[data-entry-input]') && qtyNum(e.target.value) === 0) {
        e.target.value = '';
      }
    }, true);

    /* modal */
    $('#modalOk').addEventListener('click', function () {
      closeModal(modalValue());
    });
    $('#modalCancel').addEventListener('click', function () { closeModal(null); });
    $('#modal').addEventListener('click', function (e) {
      if (e.target === this) closeModal(null);
    });
    document.addEventListener('keydown', function (e) {
      var back = $('#modal');
      if (!back || back.hasAttribute('hidden')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal(null);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        closeModal(modalValue());
      }
    });

    $('#btnCopyReport').addEventListener('click', copyReport);
    $('#btnCopyReport2').addEventListener('click', copyReport);
    $('#btnDownloadReport').addEventListener('click', downloadReport);

    $('#onlySold').addEventListener('change', function () {
      onlySold = this.checked;
      renderReport();
    });
    $('#includeTotals').addEventListener('change', function () {
      includeTotals = this.checked;
      renderReport();
    });

    /* settings */
    $('#btnSaveBranch').addEventListener('click', function () {
      var name = $('#cfgBranchName').value.trim().slice(0, 40) || 'HMCRG';
      data.branch = name;
      commitChange();
      renderReport();
      renderSettingsStatus();
      toast('Nama cabang disimpan.', 'ok');
    });

    $('#btnToggleToken').addEventListener('click', function () {
      var input = $('#cfgToken');
      var masked = input.classList.toggle('is-masked');
      this.textContent = masked ? 'Lihat' : 'Sembunyikan';
    });

    var saveMs = $('#btnSaveMegasoft');
    if (saveMs) saveMs.addEventListener('click', function () {
      var url = $('#cfgMegasoft').value.trim().replace(/\/+$/, '');
      if (url && !/^https?:\/\//i.test(url)) {
        toast('URL harus diawali http:// atau https://', 'error');
        return;
      }
      cfg.megasoft = url || DEFAULT_CFG.megasoft;
      saveConfig();
      toast('URL API MegaSoft disimpan.', 'ok');
    });

    $('#btnConnect').addEventListener('click', connect);

    $('#btnPull').addEventListener('click', function () {
      if (!applyCfgFromForm()) return;
      token = $('#cfgToken').value.trim();
      if (!token) { toast('Isi token GitHub dulu.', 'error'); return; }
      saveConfig();
      modalConfirm('Tarik dari GitHub?', 'Perubahan lokal yang belum terkirim bisa tertimpa.', {
        okText: 'Tarik'
      }).then(function (ok) {
        if (!ok) return;
        clearTimeout(saveTimer);
        pullRemote(true);
      });
    });

    $('#btnPush').addEventListener('click', function () {
      if (!applyCfgFromForm()) return;
      token = $('#cfgToken').value.trim();
      if (!token) { toast('Isi token GitHub dulu.', 'error'); return; }
      saveConfig();
      pushRemote(true);
    });

    $('#btnForget').addEventListener('click', function () {
      modalConfirm('Hapus token?', 'Token akan dihapus dari browser ini. Data lokal tetap ada.', {
        okText: 'Hapus token', danger: true
      }).then(function (ok) {
        if (!ok) return;
        token = '';
        connInfo = 'Token dihapus. Mode lokal.';
        saveConfig();
        renderSettings();
        setPill('', 'Lokal');
        toast('Token dihapus. Data tetap tersimpan lokal.', 'ok');
      });
    });

    $('#btnExport').addEventListener('click', exportJSON);
    $('#fileImport').addEventListener('change', function () {
      importJSON(this.files && this.files[0]);
      this.value = '';
    });
    $('#btnReset').addEventListener('click', resetData);
  }

  /* ---------------- init ---------------- */
  function init() {
    loadState();
    bindEvents();
    renderAll();
    if (!token) setPill('', 'Lokal');
    renderSettingsStatus();
    initialSync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
