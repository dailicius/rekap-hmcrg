/* Rekap HMCRG — rekap bulanan SP/VCR, stok ACC/VCR/HP. Tanpa dependensi. */
(function () {
  'use strict';

  var LS_DATA = 'rekap_hmcrg_data_v2';
  var LS_CFG = 'rekap_hmcrg_cfg_v1';
  var LS_TOKEN = 'rekap_hmcrg_token_v1';

  var STOCK_CATS = ['ACC', 'VCR', 'HP'];
  var CATS = ['SP', 'VCR'];
  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var APP_VERSION = '2.0.0';

  var DEFAULT_CFG = {
    owner: 'dailicius',
    repo: 'rekap-hmcrg-data',
    branch: 'main',
    path: 'data.json'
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

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function monthToDate(m) {
    var p = String(m).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, 1);
  }

  function monthLabel(m) {
    var p = String(m).split('-');
    var mo = Number(p[1]) - 1;
    return (MONTHS[mo] || '') + ' ' + p[0];
  }

  function monthShort(m) {
    var p = String(m).split('-');
    var mo = Number(p[1]) - 1;
    return (MONTHS_SHORT[mo] || '') + ' ' + String(p[0]).slice(2);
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
      return { id: prefix + '-' + pad2(i + 1), name: name };
    });
  }

  function mkGroup(id, name, flat, prefix, names) {
    return { id: id, name: name, flat: !!flat, items: mkItems(prefix, names) };
  }

  var DEFAULT_SP = [
    mkGroup('sp-im3-3', 'IM3 3', false, 'sp-im3-3', [
      'VOC IM3 2.5/5', 'VOC FU 5.5', 'VOC FU 10', 'VOC FU 20', 'VOC FU 35',
      'VOC FU 45', 'VOC FI 7', 'VOC FI 10', 'VOC FI 16', 'VOC FR COMBO 10',
      'VOC FI 20', 'VOC FI 3.5/5', 'VOC FI 9GB 5 H', 'VOC FI 13GB 7 H',
      'VOC FI 22/7', 'VOC FI 5/1', 'VOC FI 6/2', 'VOC FI 3.5/3'
    ]),
    mkGroup('sp-xl-3-30', 'XL 3/30', false, 'sp-xl-3-30', [
      'V XL BEBAS PUAS 3/1', 'V XL BEBAS PUAS 6/2', 'V XL BEBAS PUAS 3/3',
      'V XL FLEX MINI 4/3', 'V XL FLEX MINI 6/3', 'V XL 3/5', 'V XL 4/5',
      'V XL BEBAS PUAS 5/5', 'V XL 7/5', 'V XL BEBAS PUAS 7/7',
      'V XL FLEX MINI 20/7', 'V XL FLEX 7', 'V XL FLEX 8', 'V XL FLEX 16',
      'V XL FLEX 23'
    ]),
    mkGroup('sp-axis', 'AXIS', true, 'sp-axis', [
      'AXIS 3GB', 'AXIS 4,5'
    ]),
    mkGroup('sp-aigo', 'AIGO', true, 'sp-aigo', [
      'AIGO 5/1', 'AIGO 15/1', 'AIGO 5/2', 'AIGO 3.5/3', 'AIGO 5.5/3',
      'AIGO 9/3', 'AIGO 13/3', 'AIGO 4/5', 'AIGO 5/5', 'AIGO 16/5',
      'AIGO 24/5', 'AIGO 10/7', 'AIGO 8/14', 'AIGO 25/14', 'AIGO 7',
      'AIGO 10', 'AIGO 16', 'AIGO 26'
    ]),
    mkGroup('sp-tsel', 'TSEL', true, 'sp-tsel', [
      'TSEL 3 11 DIGIT', 'TSEL 3GB PROMO', 'V TSEL 4/1', 'V TSEL 6/2',
      'V TSEL 4/5', 'V TSEL 6/5', 'V TSEL 5/7', 'V TSEL 7/7', 'V TSEL 5/3',
      'V TSEL 7/3', 'V TSEL 7GB', 'V TSEL 10GB', 'V TSEL 18GB', 'V TSEL 25GB'
    ]),
    mkGroup('sp-byu-3', 'SP BYU 3', false, 'sp-byu-3', [
      'V BYU 6/2', 'V BYU 6/7', 'V BYU 7/28', 'V BYU 6/3', 'V BYU 7.5/5'
    ]),
    mkGroup('sp-happy-3', 'SP HAPPY 3', false, 'sp-happy-3', [
      'V AON 4GB', 'V AON 5GB', 'V AON 6GB', 'V HAPPY 5.5/3', 'V HAPPY 11/5',
      'V HAPPY 6/1', 'V HAPPY 7/2', 'V HAPPY 10/3', 'V HAPPY 10/5',
      'V HAPPY 15/7', 'V HAPPY 18/7', 'V HAPPY 7/28'
    ]),
    mkGroup('sp-smart', 'SMART', true, 'sp-smart', [
      'VOC SMART ION 2', 'VOC SMART 6/7', 'VOC SMART UNLI', 'VOC SMART LITE',
      'VOC SMART UNLI/7', 'VOC SMART UNS 10', 'VOC SMART UNS 2.5',
      'VOC SMART UNS 24', 'VOC SMART 4GB/14H', 'VOC SMART 10/14',
      'VOC SMART LD 4/5', 'VOC SMART LD 1/3', 'VOC SMART LD 4/3',
      'VOC SMART 10/6', 'VOC SMART 20/14'
    ]),
    mkGroup('sp-lain', 'Lain-lain', true, 'sp-lain', [
      'SMART UNLI NS6', 'SMARTFREN 3GB/14H', 'SP AXIS', 'SP XL', 'SP TSEL 0K',
      'SP IM3', 'SP KPK TRI', 'SP SMARTFREN'
    ])
  ];

  var DEFAULT_VCR = [
    mkGroup('vcr-vcr', 'VCR', true, 'vcr-vcr', [
      'V KOSONG TRI', 'VD BLANK', 'V KOSONG TSEL', 'V KOSONG BYU',
      'V BLANK INDOSAT', 'V KOSONG XL', 'V KOSONG AXIS'
    ])
  ];

  function cloneGroups(groups) {
    return groups.map(function (g) {
      return {
        id: g.id,
        name: g.name,
        flat: !!g.flat,
        items: g.items.map(function (it) { return { id: it.id, name: it.name }; })
      };
    });
  }

  function defaultData() {
    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      catalog: {
        SP: cloneGroups(DEFAULT_SP),
        VCR: cloneGroups(DEFAULT_VCR)
      },
      sales: {},
      stock: { ACC: [], VCR: [], HP: [] },
      branch: 'HMCRG'
    };
  }

  /* ---------------- state ---------------- */
  var data, cfg, token;
  var tab = 'dash';
  var period = currentMonth();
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
          items: items
        });
      });
    });

    return out;
  }

  function normalizeData(raw) {
    var base = defaultData();
    if (!raw || typeof raw !== 'object') return base;

    var catalog = normCatalog(raw.catalog);
    var out = {
      version: 2,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      catalog: catalog,
      sales: {},
      stock: { ACC: [], VCR: [], HP: [] },
      branch: String(raw.branch == null ? 'HMCRG' : raw.branch).trim().slice(0, 40) || 'HMCRG'
    };

    var known = {};
    CATS.forEach(function (cat) {
      catalog[cat].forEach(function (g) {
        g.items.forEach(function (it) { known[it.id] = true; });
      });
    });

    var rawSales = raw.sales && typeof raw.sales === 'object' ? raw.sales : {};
    Object.keys(rawSales).forEach(function (m) {
      if (!validMonth(m)) return;
      var rec = rawSales[m];
      if (!rec || typeof rec !== 'object') return;
      var clean = {};
      Object.keys(rec).forEach(function (id) {
        if (!known[id]) return;
        var q = parseInt(rec[id], 10);
        if (isFinite(q) && q > 0) clean[id] = Math.min(q, 999999999);
      });
      if (Object.keys(clean).length) out.sales[m] = clean;
    });

    STOCK_CATS.forEach(function (cat) {
      var list = raw.stock && Array.isArray(raw.stock[cat]) ? raw.stock[cat] : [];
      var seen = {};
      out.stock[cat] = [];
      list.forEach(function (it) {
        if (!it || typeof it !== 'object') return;
        var id = String(it.id || '').trim();
        if (!id || seen[id]) id = uid('stk');
        seen[id] = true;
        var q = parseInt(it.qty, 10);
        out.stock[cat].push({
          id: id,
          name: String(it.name == null ? '' : it.name).slice(0, 80),
          qty: isFinite(q) && q > 0 ? Math.min(q, 999999999) : 0
        });
      });
    });

    return out;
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
    var p = String(cfg.path || 'data.json').replace(/^\/+/, '');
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

  function itemQty(m, id) { return qtyNum(monthSales(m)[id]); }

  function groupTotal(group, m) {
    var rec = monthSales(m);
    return group.items.reduce(function (sum, it) { return sum + qtyNum(rec[it.id]); }, 0);
  }

  function catTotal(cat, m) {
    return data.catalog[cat].reduce(function (sum, g) { return sum + groupTotal(g, m); }, 0);
  }

  function grandTotal(m) { return catTotal('SP', m) + catTotal('VCR', m); }

  function soldGroups(cat, m) {
    return data.catalog[cat].filter(function (g) { return groupTotal(g, m) > 0; }).length;
  }

  function stockTotal(cat) {
    return (data.stock[cat] || []).reduce(function (a, it) { return a + qtyNum(it.qty); }, 0);
  }

  function setSale(m, id, q) {
    if (q > 0) {
      if (!data.sales[m]) data.sales[m] = {};
      data.sales[m][id] = q;
    } else if (data.sales[m]) {
      delete data.sales[m][id];
      if (!Object.keys(data.sales[m]).length) delete data.sales[m];
    }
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

  function findStock(cat, id) {
    var list = data.stock[cat] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return { list: list, index: i, item: list[i] };
    }
    return null;
  }

  /* ---------------- render: dashboard ---------------- */
  function renderPeriod() {
    var picker = $('#monthPicker');
    if (picker) picker.value = period;
    var label = $('#periodLabel');
    if (label) label.textContent = monthLabel(period);
  }

  function renderDash() {
    var sp = catTotal('SP', period);
    var vcr = catTotal('VCR', period);
    var total = sp + vcr;

    $('#dashMonth').textContent = 'Ringkasan ' + monthLabel(period);
    $('#dashTotal').textContent = num(total);
    $('#dashSp').textContent = num(sp);
    $('#dashVcr').textContent = num(vcr);
    $('#dashSpGroups').textContent = soldGroups('SP', period) + ' grup';
    $('#dashVcrGroups').textContent = soldGroups('VCR', period) + ' grup';

    var sold = soldItems();
    $('#dashItems').textContent = sold.length + ' item terjual';

    renderBreakdown('SP', '#spBreakdown');
    renderBreakdown('VCR', '#vcrBreakdown');
    renderChart6();
    renderSold(sold);
  }

  function renderBreakdown(cat, sel) {
    var host = $(sel);
    if (!host) return;
    var groups = data.catalog[cat] || [];
    if (!groups.length) {
      host.innerHTML = '<div class="bd-empty">Belum ada grup.</div>';
      return;
    }
    var max = groups.reduce(function (a, g) { return Math.max(a, groupTotal(g, period)); }, 0);
    if (!max) {
      host.innerHTML = '<div class="bd-empty">Belum ada penjualan ' + cat + ' bulan ini.</div>';
      return;
    }
    host.innerHTML = groups.map(function (g) {
      var q = groupTotal(g, period);
      var pct = Math.round(q / max * 100);
      return '<div class="bd-row" title="' + esc(g.name + ': ' + num(q)) + '">' +
        '<span class="bd-op">' + esc(g.name) + '</span>' +
        '<div class="bd-track"><div class="bd-fill' + (cat === 'VCR' ? ' bd-fill-vcr' : '') +
        '" style="width:' + pct + '%"></div></div>' +
        '<span class="bd-val">' + num(q) + '</span>' +
        '</div>';
    }).join('');
  }

  function renderChart6() {
    var host = $('#chart6');
    if (!host) return;
    var months = [];
    for (var i = 5; i >= 0; i--) months.push(shiftMonth(period, -i));
    var rows = months.map(function (m) {
      var sp = catTotal('SP', m);
      var vcr = catTotal('VCR', m);
      return { m: m, sp: sp, vcr: vcr, total: sp + vcr };
    });
    var max = rows.reduce(function (a, r) { return Math.max(a, r.total); }, 0);
    if (!max) {
      host.innerHTML = '<div class="chart-empty">Belum ada data 6 bulan terakhir.</div>';
      return;
    }
    host.innerHTML = rows.map(function (r) {
      var h = Math.max(3, Math.round(r.total / max * 82));
      var vh = r.total ? Math.round(r.vcr / r.total * h) : 0;
      var sh = r.total ? h - vh : 0;
      var title = monthLabel(r.m) + ' · SP ' + r.sp + ' · VCR ' + r.vcr + ' · total ' + r.total;
      return '<div class="chart-col">' +
        '<div class="chart-bar" style="height:' + h + 'px" title="' + esc(title) + '">' +
        '<div class="chart-seg chart-seg-vcr" style="height:' + vh + 'px"></div>' +
        '<div class="chart-seg chart-seg-sp" style="height:' + sh + 'px"></div>' +
        '</div>' +
        '<div class="chart-label"><strong>' + num(r.total) + '</strong>' + esc(monthShort(r.m)) + '</div>' +
        '</div>';
    }).join('');
  }

  function soldItems() {
    var sold = [];
    CATS.forEach(function (cat) {
      data.catalog[cat].forEach(function (g) {
        g.items.forEach(function (it) {
          var q = itemQty(period, it.id);
          if (q > 0) sold.push({ cat: cat, group: g.name, name: it.name, qty: q });
        });
      });
    });
    sold.sort(function (a, b) {
      if (b.qty !== a.qty) return b.qty - a.qty;
      return a.name.localeCompare(b.name);
    });
    return sold;
  }

  function renderSold(sold) {
    $('#soldCount').textContent = sold.length + ' item';
    if (!sold.length) {
      $('#soldList').innerHTML = '<div class="empty">Belum ada item terjual bulan ini.</div>';
      return;
    }
    $('#soldList').innerHTML = sold.slice(0, 40).map(function (s) {
      return '<div class="sold-row">' +
        '<span class="group">' + esc(s.cat + ' · ' + s.group) + '</span>' +
        '<span class="name" title="' + esc(s.name) + '">' + esc(s.name) + '</span>' +
        '<span class="qty">' + num(s.qty) + '</span>' +
        '</div>';
    }).join('');
  }

  /* ---------------- render: sales ---------------- */
  function groupCardHTML(cat, g) {
    var total = groupTotal(g, period);
    var rows = g.items.length
      ? g.items.map(function (it) { return itemRowHTML(cat, g, it); }).join('')
      : '<div class="empty">Belum ada produk.</div>';

    return '<div class="card group-card" data-group-card="' + esc(g.id) + '">' +
      '<div class="card-head">' +
      '<div class="group-title"><h3 title="' + esc(g.name) + '">' + esc(g.name) + '</h3>' +
      '<span class="group-total" data-group-total="' + esc(g.id) + '" data-cat="' + cat + '">' + num(total) + '</span></div>' +
      '<div class="group-actions">' +
      '<label class="flat-toggle" title="Sembunyikan judul grup di laporan">' +
      '<input type="checkbox" data-group-flat="' + esc(g.id) + '" data-cat="' + cat + '"' + (g.flat ? ' checked' : '') + '> flat</label>' +
      '<button type="button" class="mini" data-edit-group="' + esc(g.id) + '" data-cat="' + cat + '" title="Ubah nama grup">&#9998;</button>' +
      '<button type="button" class="mini is-danger" data-del-group="' + esc(g.id) + '" data-cat="' + cat + '" title="Hapus grup">&#215;</button>' +
      '</div>' +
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

  function itemRowHTML(cat, g, it) {
    var q = itemQty(period, it.id);
    return '<div class="item-row">' +
      '<span class="sale-name" title="' + esc(it.name) + '">' + esc(it.name) + '</span>' +
      '<div class="row-actions">' +
      '<button type="button" class="mini" data-edit-item="' + esc(it.id) + '" data-cat="' + cat + '" data-group="' + esc(g.id) + '" title="Ubah nama produk">&#9998;</button>' +
      '<button type="button" class="mini is-danger" data-del-item="' + esc(it.id) + '" data-cat="' + cat + '" data-group="' + esc(g.id) + '" title="Hapus produk">&#215;</button>' +
      '</div>' +
      '<input class="qty" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="' + (q > 0 ? q : '') + '" placeholder="0" ' +
      'data-sale-item="' + esc(it.id) + '" data-cat="' + cat + '" aria-label="Qty ' + esc(it.name) + '">' +
      '</div>';
  }

  function renderSales() {
    $('#salesMonthLabel').textContent = monthLabel(period) + ' · masukkan qty terjual';

    var spHost = $('#spGroups');
    var vcrHost = $('#vcrGroups');
    spHost.innerHTML = data.catalog.SP.length
      ? data.catalog.SP.map(function (g) { return groupCardHTML('SP', g); }).join('')
      : '<div class="empty card">Belum ada grup SP. Tambah grup di atas.</div>';
    vcrHost.innerHTML = data.catalog.VCR.length
      ? data.catalog.VCR.map(function (g) { return groupCardHTML('VCR', g); }).join('')
      : '<div class="empty card">Belum ada grup VCR. Tambah grup di atas.</div>';

    updateSalesTotals();
    focusPending();
  }

  function updateSalesTotals() {
    var sp = catTotal('SP', period);
    var vcr = catTotal('VCR', period);
    $('#salesSpTotal').textContent = num(sp);
    $('#salesVcrTotal').textContent = num(vcr);
    $('#salesGrandTotal').textContent = num(sp + vcr);

    $$('[data-group-total]').forEach(function (el) {
      var found = findGroup(el.getAttribute('data-cat'), el.getAttribute('data-group-total'));
      el.textContent = num(found ? groupTotal(found.group, period) : 0);
    });
  }

  /* ---------------- render: stock ---------------- */
  function stockRowHTML(cat, it) {
    return '<div class="stock-row">' +
      '<input class="item-name" type="text" maxlength="80" value="' + esc(it.name) + '" placeholder="Nama item" ' +
      'data-stock-name="' + esc(it.id) + '" data-cat="' + cat + '" aria-label="Nama item">' +
      '<input class="qty" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="' + (qtyNum(it.qty) || '') + '" placeholder="0" ' +
      'data-stock-qty="' + esc(it.id) + '" data-cat="' + cat + '" aria-label="Qty ' + esc(it.name || 'item') + '">' +
      '<button type="button" class="mini is-danger" data-del-stock="' + esc(it.id) + '" data-cat="' + cat + '" title="Hapus item">&#215;</button>' +
      '</div>';
  }

  function renderStock() {
    var swatch = { ACC: 'acc', VCR: 'stock-vcr', HP: 'hp' };
    $('#stockCards').innerHTML = STOCK_CATS.map(function (cat) {
      var items = data.stock[cat] || [];
      return '<div class="card" data-stock-card="' + cat + '">' +
        '<div class="card-head"><h3 class="stock-head-cat"><i class="swatch swatch-' + swatch[cat] + '"></i>' + cat + '</h3>' +
        '<span class="subtotal" data-stock-sub="' + cat + '">0</span></div>' +
        '<div class="stock-rows">' +
        (items.length ? items.map(function (it) { return stockRowHTML(cat, it); }).join('') : '<div class="empty">Belum ada item.</div>') +
        '</div>' +
        '<button type="button" class="add-btn" data-add-stock="' + cat + '">+ Tambah item</button>' +
        '</div>';
    }).join('');
    updateStockTotals();
    focusPending();
  }

  function updateStockTotals() {
    var grand = 0;
    STOCK_CATS.forEach(function (cat) {
      var t = stockTotal(cat);
      grand += t;
      $$('[data-stock-sub="' + cat + '"]').forEach(function (el) { el.textContent = num(t); });
    });
    $('#stockAccTotal').textContent = num(stockTotal('ACC'));
    $('#stockVcrTotal').textContent = num(stockTotal('VCR'));
    $('#stockHpTotal').textContent = num(stockTotal('HP'));
    $('#stockGrandTotal').textContent = num(grand);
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
          lines.push(g.name + ':');
          lines.push('');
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
    $('#reportMonthLabel').textContent = monthLabel(period) + ' · siap disalin';
    $('#reportText').textContent = buildReport();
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
    renderDash();
    renderSales();
    renderReport();
    renderStock();
    renderSettings();
  }

  function focusPending() {
    if (!pendingFocus) return;
    var plan = pendingFocus;
    pendingFocus = null;
    var el = null;
    if (plan.kind === 'sale') {
      el = $('[data-sale-item="' + plan.id + '"]');
    } else if (plan.kind === 'stock') {
      el = $('[data-stock-name="' + plan.id + '"]');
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
    var g = { id: uid('grp'), name: name.slice(0, 48), flat: !!flat, items: [] };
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
    var name = window.prompt('Nama grup', found.group.name);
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
    toast('Nama grup diperbarui.', 'ok');
  }

  function deleteGroup(cat, id) {
    var found = findGroup(cat, id);
    if (!found) return;
    var g = found.group;
    if (!window.confirm('Hapus grup "' + g.name + '"?\nSemua produk dan qty-nya di semua bulan ikut terhapus.')) return;
    removeSalesFor(g.items.map(function (it) { return it.id; }));
    found.list.splice(found.index, 1);
    commitChange(renderSales);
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
    toast('Nama produk diperbarui.', 'ok');
  }

  function deleteItem(id) {
    var found = findItem(id);
    if (!found) return;
    if (!window.confirm('Hapus produk "' + found.item.name + '"?\nQty produk ini di semua bulan ikut terhapus.')) return;
    removeSalesFor([id]);
    found.list.splice(found.index, 1);
    commitChange(renderSales);
    toast('Produk dihapus.', 'ok');
  }

  function addStock(cat) {
    if (!data.stock[cat]) data.stock[cat] = [];
    var item = { id: uid('stk'), name: '', qty: 0 };
    data.stock[cat].push(item);
    pendingFocus = { kind: 'stock', id: item.id };
    commitChange(renderStock);
  }

  function deleteStock(cat, id) {
    var found = findStock(cat, id);
    if (!found) return;
    if (!window.confirm('Hapus item "' + (found.item.name || 'tanpa nama') + '" dari stok ' + cat + '?')) return;
    found.list.splice(found.index, 1);
    commitChange(renderStock);
    toast('Item dihapus.', 'ok');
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
    if (bar) bar.hidden = !(name === 'dash' || name === 'sales' || name === 'report');

    if (name === 'dash') renderDash();
    if (name === 'sales') renderSales();
    if (name === 'report') renderReport();
    if (name === 'stock') renderStock();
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
      path: $('#cfgPath').value.trim() || 'data.json'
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
  function hideAllForms() {
    $$('form[data-group-form], form[data-item-form]').forEach(function (f) { f.hidden = true; });
  }

  function bindEvents() {
    $('#tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tab]');
      if (btn) switchTab(btn.getAttribute('data-tab'));
    });

    $('#btnSettings').addEventListener('click', function () { switchTab('settings'); });
    $('#btnDashReport').addEventListener('click', function () { switchTab('report'); });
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
      renderAll();
    });
    $('#monthPicker').addEventListener('change', function () {
      var v = this.value;
      if (!validMonth(v)) return;
      period = v;
      renderAll();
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

      var addStockBtn = e.target.closest('[data-add-stock]');
      if (addStockBtn) { addStock(addStockBtn.getAttribute('data-add-stock')); return; }

      var delStockBtn = e.target.closest('[data-del-stock]');
      if (delStockBtn) {
        deleteStock(delStockBtn.getAttribute('data-cat'), delStockBtn.getAttribute('data-del-stock'));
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
          toast('Produk ditambahkan.', 'ok');
        } else {
          itemInput.focus();
        }
      }
    });

    document.addEventListener('input', function (e) {
      var el = e.target;

      if (el.matches('[data-sale-item]')) {
        var clean = digits(el.value);
        if (el.value !== clean) el.value = clean;
        setSale(period, el.getAttribute('data-sale-item'), qtyNum(clean));
        updateSalesTotals();
        commitChange();
        return;
      }

      if (el.matches('[data-stock-qty]')) {
        var cleanQ = digits(el.value);
        if (el.value !== cleanQ) el.value = cleanQ;
        var found = findStock(el.getAttribute('data-cat'), el.getAttribute('data-stock-qty'));
        if (found) found.item.qty = qtyNum(cleanQ);
        updateStockTotals();
        commitChange();
        return;
      }

      if (el.matches('[data-stock-name]')) {
        var foundName = findStock(el.getAttribute('data-cat'), el.getAttribute('data-stock-name'));
        if (foundName) foundName.item.name = el.value.slice(0, 80);
        commitChange();
      }
    });

    document.addEventListener('change', function (e) {
      var flat = e.target.closest('[data-group-flat]');
      if (flat) {
        var found = findGroup(flat.getAttribute('data-cat'), flat.getAttribute('data-group-flat'));
        if (found) {
          found.group.flat = flat.checked;
          commitChange(renderReport);
          toast(flat.checked ? 'Judul grup disembunyikan di laporan.' : 'Judul grup ditampilkan di laporan.', 'ok');
        }
        return;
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
        return;
      }

      if (el.matches('[data-stock-name]')) {
        e.preventDefault();
        var row = el.closest('.stock-row');
        var q = row && row.querySelector('[data-stock-qty]');
        if (q) { q.focus(); q.select(); }
        return;
      }

      if (el.matches('[data-stock-qty]')) {
        e.preventDefault();
        var qtys = $$('#tab-stock [data-stock-qty]');
        var qi = qtys.indexOf(el);
        var qn = e.shiftKey ? qtys[qi - 1] : qtys[qi + 1];
        if (qn) { qn.focus(); qn.select(); }
        else { el.blur(); }
      }
    });

    document.addEventListener('focusin', function (e) {
      if (e.target.matches('[data-sale-item], [data-stock-qty]') && e.target.value) {
        e.target.select();
      }
    });

    document.addEventListener('blur', function (e) {
      if (e.target.matches && e.target.matches('[data-sale-item], [data-stock-qty]') && qtyNum(e.target.value) === 0) {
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
      commitChange(renderReport);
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
