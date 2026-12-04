/* Rekap HMCRG — rekap penjualan bulanan SP/VCR per tanggal. Tanpa dependensi. */
(function () {
  'use strict';

  var LS_DATA = 'rekap_hmcrg_data_v4';
  var LS_CFG = 'rekap_hmcrg_cfg_v3';
  var LS_TOKEN = 'rekap_hmcrg_token_v1';

  var CATS = ['SP', 'VCR'];
  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var APP_VERSION = '3.1.0';

  var DEFAULT_CFG = {
    owner: 'dailicius',
    repo: 'rekap-hmcrg-data',
    branch: 'main',
    path: 'data-v4.json'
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

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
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

  function daysInMonth(m) {
    var p = String(m).split('-');
    return new Date(Number(p[0]), Number(p[1]), 0).getDate();
  }

  function dateInPeriod(date, m) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(date)) &&
      validMonth(m) && String(date).slice(0, 7) === m;
  }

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

      var ordered = defaults.map(function (dg) {
        var g = byId[dg.id];
        if (!g) return cloneGroups([dg])[0];
        g.name = dg.name;
        g.flat = false;
        g.locked = true;
        return g;
      });

      catalog[cat].forEach(function (g) {
        if (!defaults.some(function (dg) { return dg.id === g.id; })) ordered.push(g);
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
      version: 4,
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
  var saleDate = '';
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

    Object.keys(rawSales).forEach(function (m) {
      if (!validMonth(m)) return;
      var rec = rawSales[m];
      if (!rec || typeof rec !== 'object') return;

      var days = {};
      var keys = Object.keys(rec);
      var hasDayMap = keys.some(function (k) {
        return /^\d{2}$/.test(k) && rec[k] && typeof rec[k] === 'object';
      });

      function cleanItems(obj) {
        var clean = {};
        Object.keys(obj).forEach(function (id) {
          if (!known[id]) return;
          var q = parseInt(obj[id], 10);
          if (isFinite(q) && q > 0) clean[id] = Math.min(q, 999999999);
        });
        return clean;
      }

      if (hasDayMap) {
        keys.forEach(function (d) {
          if (!/^(0[1-9]|[12]\d|3[01])$/.test(d)) return;
          if (Number(d) > daysInMonth(m)) return;
          if (!rec[d] || typeof rec[d] !== 'object') return;
          var clean = cleanItems(rec[d]);
          if (Object.keys(clean).length) days[d] = clean;
        });
      } else {
        /* data lama: qty bulanan tanpa tanggal -> taruh di tanggal 1 */
        var legacy = cleanItems(rec);
        if (Object.keys(legacy).length) days['01'] = legacy;
      }

      if (Object.keys(days).length) out[m] = days;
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
      version: 4,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      catalog: catalog,
      sales: normalizeSales(raw.sales, known),
      branch: String(raw.branch == null ? 'HMCRG' : raw.branch).trim().slice(0, 40) || 'HMCRG'
    };
  }

  function loadState() {
    cfg = Object.assign({}, DEFAULT_CFG, readJSON(LS_CFG, {}));
    token = localStorage.getItem(LS_TOKEN) || '';
    var raw = readJSON(LS_DATA, null);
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

  function daySales(m, d) { return monthSales(m)[d] || {}; }

  function itemDayQty(m, d, id) { return qtyNum(daySales(m, d)[id]); }

  function itemQty(m, id) {
    var days = monthSales(m);
    var total = 0;
    Object.keys(days).forEach(function (d) {
      total += qtyNum(days[d][id]);
    });
    return total;
  }

  function groupTotal(group, m) {
    return group.items.reduce(function (sum, it) { return sum + itemQty(m, it.id); }, 0);
  }

  function catTotal(cat, m) {
    return data.catalog[cat].reduce(function (sum, g) { return sum + groupTotal(g, m); }, 0);
  }

  function grandTotal(m) { return catTotal('SP', m) + catTotal('VCR', m); }

  function itemEntries(m, id) {
    var days = monthSales(m);
    var out = [];
    Object.keys(days).sort().forEach(function (d) {
      var q = qtyNum(days[d][id]);
      if (q > 0) out.push({ day: d, qty: q });
    });
    return out;
  }

  function itemDateBreakdown(m, id) {
    return itemEntries(m, id).map(function (e) {
      return Number(e.day) + ': ' + e.qty;
    }).join(' · ');
  }

  function dayLabel(day) {
    var p = String(period).split('-');
    var mo = Number(p[1]) - 1;
    return Number(day) + ' ' + (MONTHS_SHORT[mo] || '');
  }

  function groupDayTotal(group, m, d) {
    var rec = daySales(m, d);
    return group.items.reduce(function (sum, it) { return sum + qtyNum(rec[it.id]); }, 0);
  }

  function catDayTotal(cat, m, d) {
    return data.catalog[cat].reduce(function (sum, g) { return sum + groupDayTotal(g, m, d); }, 0);
  }

  function dayTotal(m, d) { return catDayTotal('SP', m, d) + catDayTotal('VCR', m, d); }

  function dayKey() {
    return /^\d{4}-\d{2}-\d{2}$/.test(saleDate) ? saleDate.slice(8, 10) : '01';
  }

  function setSale(m, d, id, q) {
    if (q > 0) {
      if (!data.sales[m]) data.sales[m] = {};
      if (!data.sales[m][d]) data.sales[m][d] = {};
      data.sales[m][d][id] = q;
      return;
    }
    if (!data.sales[m]) return;
    if (data.sales[m][d]) {
      delete data.sales[m][d][id];
      if (!Object.keys(data.sales[m][d]).length) delete data.sales[m][d];
    }
    if (!Object.keys(data.sales[m]).length) delete data.sales[m];
  }

  function removeSalesFor(ids) {
    var set = {};
    ids.forEach(function (id) { set[id] = true; });
    Object.keys(data.sales).forEach(function (m) {
      var days = data.sales[m];
      Object.keys(days).forEach(function (d) {
        var rec = days[d];
        Object.keys(rec).forEach(function (id) {
          if (set[id]) delete rec[id];
        });
        if (!Object.keys(rec).length) delete days[d];
      });
      if (!Object.keys(days).length) delete data.sales[m];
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
  function ensureSaleDate() {
    if (!dateInPeriod(saleDate, period)) {
      saleDate = period === currentMonth() ? todayISO() : period + '-01';
    }
  }

  function renderPeriod() {
    var picker = $('#monthPicker');
    if (picker) picker.value = period;
    var label = $('#periodLabel');
    if (label) label.textContent = monthLabel(period);

    ensureSaleDate();
    var dateInput = $('#saleDate');
    if (dateInput) {
      dateInput.min = period + '-01';
      dateInput.max = period + '-' + pad(daysInMonth(period));
      dateInput.value = saleDate;
    }
  }

  function groupCardHTML(cat, g) {
    var total = groupTotal(g, period);
    var rows = g.items.length
      ? g.items.map(function (it) { return itemRowHTML(cat, g, it); }).join('')
      : '<div class="empty">Belum ada produk.</div>';

    var actions = g.locked
      ? '<span class="lock-badge" title="Grup tetap, tidak bisa diubah">terkunci</span>'
      : '<label class="flat-toggle" title="Sembunyikan judul grup di laporan">' +
        '<input type="checkbox" data-group-flat="' + esc(g.id) + '" data-cat="' + cat + '"' + (g.flat ? ' checked' : '') + '> flat</label>' +
        '<button type="button" class="mini" data-edit-group="' + esc(g.id) + '" data-cat="' + cat + '" title="Ubah nama grup">&#9998;</button>' +
        '<button type="button" class="mini is-danger" data-del-group="' + esc(g.id) + '" data-cat="' + cat + '" title="Hapus grup">&#215;</button>';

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
    return itemEntries(period, id).map(function (e) {
      return '<span class="sale-chip">' +
        '<span class="sale-chip-date">' + esc(dayLabel(e.day)) + '</span>' +
        '<span class="sale-chip-qty">' + num(e.qty) + '</span>' +
        '<button type="button" class="chip-x" data-del-entry="' + esc(id) + '" data-day="' + esc(e.day) +
        '" title="Hapus entri ' + esc(dayLabel(e.day)) + '">&times;</button>' +
        '</span>';
    }).join('');
  }

  function itemRowHTML(cat, g, it) {
    var dq = itemDayQty(period, dayKey(), it.id);
    var mq = itemQty(period, it.id);
    var breakdown = itemDateBreakdown(period, it.id);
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
      '<button type="button" class="mini is-danger" data-del-item="' + esc(it.id) + '" data-cat="' + cat + '" data-group="' + esc(g.id) + '" title="Hapus produk">&#215;</button>' +
      '</div>' +
      '<input class="qty" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="' + (dq > 0 ? dq : '') + '" placeholder="0" ' +
      'data-sale-item="' + esc(it.id) + '" data-cat="' + cat + '" aria-label="Qty ' + esc(it.name) + '">' +
      '</div>' +
      '<div class="sale-history" data-history-for="' + esc(it.id) + '"' + (mq > 0 ? '' : ' hidden') + '>' +
      historyHTML(it.id) + '</div>' +
      '</div>';
  }

  function renderSales() {
    var label = $('#salesMonthLabel');
    if (label) label.textContent = monthLabel(period) + ' · qty per tanggal';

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
    var d = dayKey();
    var sp = catTotal('SP', period);
    var vcr = catTotal('VCR', period);

    var setText = function (sel, val) {
      var el = $(sel);
      if (el) el.textContent = num(val);
    };
    setText('#salesDayTotal', dayTotal(period, d));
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
      var breakdown = itemDateBreakdown(period, id);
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
  function buildReport() {
    var lines = [];
    lines.push('Laporan perhitungan penjualan produk bulan ' + monthLabel(period));
    lines.push('Cabang: ' + (data.branch || ''));
    lines.push('');

    CATS.forEach(function (cat) {
      data.catalog[cat].forEach(function (g) {
        var items = g.items.filter(function (it) {
          return !onlySold || itemQty(period, it.id) > 0;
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
    $('#cfgToken').value = token;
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
    if (plan.kind === 'sale') {
      el = $('[data-sale-item="' + plan.id + '"]');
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
    var name = window.prompt('Nama grup (tanpa awalan ' + (cat === 'SP' ? 'SP' : 'V') + ')', found.group.name);
    if (name === null) return;
    name = String(name).trim();
    if (!name) return;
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
  }

  function deleteGroup(cat, id) {
    var found = findGroup(cat, id);
    if (!found) return;
    if (found.group.locked) {
      toast('Grup ini tetap dan tidak bisa dihapus.', 'error');
      return;
    }
    var g = found.group;
    if (!window.confirm('Hapus grup "' + g.name + '"?\nSemua produk dan qty-nya di semua bulan ikut terhapus.')) return;
    removeSalesFor(g.items.map(function (it) { return it.id; }));
    found.list.splice(found.index, 1);
    commitChange(renderSales);
    renderReport();
    toast('Grup dihapus.', 'ok');
  }

  function editItem(id) {
    var found = findItem(id);
    if (!found) return;
    var name = window.prompt('Nama produk', found.item.name);
    if (name === null) return;
    name = String(name).trim();
    if (!name) return;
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
  }

  function deleteItem(id) {
    var found = findItem(id);
    if (!found) return;
    if (!window.confirm('Hapus produk "' + found.item.name + '"?\nQty produk ini di semua bulan ikut terhapus.')) return;
    removeSalesFor([id]);
    found.list.splice(found.index, 1);
    commitChange(renderSales);
    renderReport();
    toast('Produk dihapus.', 'ok');
  }

  function deleteSaleEntry(id, day) {
    var rec = data.sales[period] && data.sales[period][day];
    if (!rec || !rec[id]) return;
    delete rec[id];
    if (!Object.keys(rec).length) delete data.sales[period][day];
    if (!Object.keys(data.sales[period]).length) delete data.sales[period];
    commitChange(renderSales);
    renderReport();
    toast('Entri ' + dayLabel(day) + ' dihapus.', 'ok');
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
      path: $('#cfgPath').value.trim() || 'data-v4.json'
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
    if (!window.confirm('Ganti data lokal dengan isi file?\nData saat ini akan ditimpa.')) return;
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
  }

  function resetData() {
    if (!window.confirm('Reset SEMUA data rekap? Tindakan ini tidak bisa dibatalkan.')) return;
    if (!window.confirm('Yakin? Data di GitHub juga akan ditimpa setelah tersambung.')) return;
    data = defaultData();
    persistLocal(true);
    renderAll();
    commitChange();
    toast('Data direset.', 'ok');
  }

  /* ---------------- events ---------------- */
  function bindEvents() {
    $('#tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tab]');
      if (btn) switchTab(btn.getAttribute('data-tab'));
    });

    $('#btnSettings').addEventListener('click', function () { switchTab('settings'); });
    $('#btnSalesReport').addEventListener('click', function () { switchTab('report'); });

    $('#btnPrevMonth').addEventListener('click', function () {
      period = shiftMonth(period, -1);
      renderAll();
    });
    $('#btnNextMonth').addEventListener('click', function () {
      period = shiftMonth(period, 1);
      renderAll();
    });
    $('#btnThisMonth').addEventListener('click', function () {
      period = currentMonth();
      saleDate = todayISO();
      renderAll();
    });
    $('#monthPicker').addEventListener('change', function () {
      var v = this.value;
      if (!validMonth(v)) return;
      period = v;
      renderAll();
    });

    $('#saleDate').addEventListener('change', function () {
      var v = this.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
      saleDate = v;
      if (v.slice(0, 7) !== period) {
        period = v.slice(0, 7);
        renderAll();
      } else {
        renderSales();
      }
    });

    $('#btnSaleToday').addEventListener('click', function () {
      period = currentMonth();
      saleDate = todayISO();
      renderAll();
      toast('Kembali ke tanggal hari ini.', 'ok');
    });

    document.addEventListener('click', function (e) {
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
        deleteSaleEntry(delEntryBtn.getAttribute('data-del-entry'), delEntryBtn.getAttribute('data-day'));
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
          pendingFocus = { kind: 'sale', id: item.id };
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
      if (!el.matches || !el.matches('[data-sale-item]')) return;

      var clean = digits(el.value);
      if (el.value !== clean) el.value = clean;
      setSale(period, dayKey(), el.getAttribute('data-sale-item'), qtyNum(clean));
      updateSalesTotals();
      commitChange();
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

      if (el.matches('[data-sale-item]')) {
        e.preventDefault();
        var sales = $$('#tab-sales [data-sale-item]');
        var idx = sales.indexOf(el);
        var next = e.shiftKey ? sales[idx - 1] : sales[idx + 1];
        if (next) { next.focus(); next.select(); }
        else { el.blur(); }
      }
    });

    document.addEventListener('focusin', function (e) {
      if (e.target.matches('[data-sale-item]') && e.target.value) {
        e.target.select();
      }
    });

    document.addEventListener('blur', function (e) {
      if (e.target.matches && e.target.matches('[data-sale-item]') && qtyNum(e.target.value) === 0) {
        e.target.value = '';
      }
    }, true);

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
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      this.textContent = show ? 'Sembunyikan' : 'Lihat';
    });

    $('#btnConnect').addEventListener('click', connect);

    $('#btnPull').addEventListener('click', function () {
      if (!applyCfgFromForm()) return;
      token = $('#cfgToken').value.trim();
      if (!token) { toast('Isi token GitHub dulu.', 'error'); return; }
      saveConfig();
      if (!window.confirm('Ambil data terbaru dari GitHub?\nPerubahan lokal yang belum terkirim bisa tertimpa.')) return;
      clearTimeout(saveTimer);
      pullRemote(true);
    });

    $('#btnPush').addEventListener('click', function () {
      if (!applyCfgFromForm()) return;
      token = $('#cfgToken').value.trim();
      if (!token) { toast('Isi token GitHub dulu.', 'error'); return; }
      saveConfig();
      pushRemote(true);
    });

    $('#btnForget').addEventListener('click', function () {
      if (!window.confirm('Hapus token dari browser ini? Data lokal tetap ada.')) return;
      token = '';
      connInfo = 'Token dihapus. Mode lokal.';
      saveConfig();
      renderSettings();
      setPill('', 'Lokal');
      toast('Token dihapus. Data tetap tersimpan lokal.', 'ok');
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
