/* Rekap HMCRG — vanilla JS, tanpa dependensi */
(function () {
  'use strict';

  var LS_DATA = 'rekap_hmcrg_data_v1';
  var LS_CFG = 'rekap_hmcrg_cfg_v1';
  var LS_TOKEN = 'rekap_hmcrg_token_v1';
  var OPS = ['IM3', 'TRI', 'XL', 'AXIS', 'BYU', 'SMART'];
  var STOCK_CATS = ['ACC', 'VCR', 'HP'];
  var APP_VERSION = '1.0.0';
  var DEFAULT_CFG = {
    owner: 'dailicius',
    repo: 'rekap-hmcrg-data',
    branch: 'main',
    path: 'data.json'
  };

  var data, cfg, token;
  var tab = 'dash';
  var salesDate = todayISO();
  var hasLocalData = false;
  var saveTimer = null;
  var saving = false;
  var pendingFocus = null;
  var connInfo = '';
  var toastTimer = null;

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

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function dateFromISO(iso) {
    var p = String(iso).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function fmtDate(iso) {
    try {
      return dateFromISO(iso).toLocaleDateString('id-ID', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });
    } catch (e) { return iso; }
  }

  function shiftDate(iso, days) {
    var d = dateFromISO(iso);
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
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

  /* ---------------- data ---------------- */
  function newType(id, name) { return { id: id, name: name }; }

  function defaultData() {
    var sp = {};
    OPS.forEach(function (op) {
      sp[op] = [newType('sp-' + op.toLowerCase() + '-reg', 'Reguler')];
    });
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      types: {
        VCR: [newType('vcr-reg', 'Reguler')],
        SP: sp
      },
      sales: {},
      stock: { ACC: [], VCR: [], HP: [] }
    };
  }

  function normType(t, prefix) {
    if (!t || typeof t !== 'object') return null;
    var name = String(t.name == null ? '' : t.name).trim();
    if (!name) return null;
    var id = String(t.id || '').trim() || uid(prefix);
    return { id: id, name: name.slice(0, 40) };
  }

  function normTypes(arr, prefix) {
    if (!Array.isArray(arr)) return null;
    return arr.map(function (t) { return normType(t, prefix); }).filter(Boolean);
  }

  function normalizeData(raw) {
    var base = defaultData();
    if (!raw || typeof raw !== 'object') return base;

    var out = {
      version: 1,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      types: { VCR: [], SP: {} },
      sales: {},
      stock: { ACC: [], VCR: [], HP: [] }
    };

    var vcr = normTypes(raw.types && raw.types.VCR, 'vcr');
    out.types.VCR = vcr === null ? base.types.VCR : vcr;

    OPS.forEach(function (op) {
      var list = raw.types && raw.types.SP ? normTypes(raw.types.SP[op], 'sp-' + op.toLowerCase()) : null;
      out.types.SP[op] = list === null ? base.types.SP[op] : list;
    });

    var sales = raw.sales && typeof raw.sales === 'object' ? raw.sales : {};
    Object.keys(sales).forEach(function (day) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
      var src = sales[day] || {};
      var rec = { VCR: {}, SP: {} };
      ['VCR', 'SP'].forEach(function (cat) {
        var m = src[cat];
        if (!m || typeof m !== 'object') return;
        Object.keys(m).forEach(function (id) {
          var q = parseInt(m[id], 10);
          if (isFinite(q) && q > 0) rec[cat][id] = q;
        });
      });
      out.sales[day] = rec;
    });

    STOCK_CATS.forEach(function (cat) {
      var list = raw.stock && Array.isArray(raw.stock[cat]) ? raw.stock[cat] : [];
      out.stock[cat] = list.map(function (it) {
        if (!it || typeof it !== 'object') return null;
        var q = parseInt(it.qty, 10);
        return {
          id: String(it.id || '').trim() || uid('it'),
          name: String(it.name == null ? '' : it.name).slice(0, 60),
          qty: isFinite(q) && q > 0 ? q : 0
        };
      }).filter(Boolean);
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
    if (saving) return Promise.resolve(false);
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
      return ok;
    });
  }

  function pullRemote(manual) {
    if (!token) {
      if (manual) toast('Isi token GitHub dulu di Pengaturan.', 'error');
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
      if (e.status === 404) {
        return pushRemote(manual);
      }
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
      if (e.status === 404) {
        return pushRemote(false);
      }
      connInfo = 'Gagal memuat: ' + e.message;
      setPill('error', 'Gagal');
      renderSettingsStatus();
    });
  }

  /* ---------------- totals ---------------- */
  function recFor(day) {
    return data.sales[day] || { VCR: {}, SP: {} };
  }

  function vcrTotal(rec) {
    var sum = 0;
    (data.types.VCR || []).forEach(function (t) {
      sum += qtyNum(rec.VCR && rec.VCR[t.id]);
    });
    return sum;
  }

  function opTotal(rec, op) {
    var sum = 0;
    (data.types.SP[op] || []).forEach(function (t) {
      sum += qtyNum(rec.SP && rec.SP[t.id]);
    });
    return sum;
  }

  function spTotal(rec) {
    return OPS.reduce(function (a, op) { return a + opTotal(rec, op); }, 0);
  }

  function stockTotal(cat) {
    return (data.stock[cat] || []).reduce(function (a, it) { return a + qtyNum(it.qty); }, 0);
  }

  function countTypes(rec, cat, op) {
    var n = 0;
    function add(t) { if (qtyNum(rec[cat] && rec[cat][t.id]) > 0) n++; }
    if (cat === 'VCR') (data.types.VCR || []).forEach(add);
    else (data.types.SP[op] || []).forEach(add);
    return n;
  }

  /* ---------------- render: dashboard ---------------- */
  function renderDash() {
    var today = todayISO();
    var rec = recFor(today);
    var vcr = vcrTotal(rec);
    var sp = spTotal(rec);

    $('#dashDate').textContent = 'Ringkasan ' + fmtDate(today);
    $('#dashTotal').textContent = num(vcr + sp);
    $('#dashVcr').textContent = num(vcr);
    $('#dashSp').textContent = num(sp);
    $('#dashVcrTypes').textContent = countTypes(rec, 'VCR') + ' jenis';
    $('#dashSpTypes').textContent = countTypes(rec, 'SP') + ' jenis';

    STOCK_CATS.forEach(function (cat) {
      var key = cat === 'ACC' ? 'Acc' : cat === 'VCR' ? 'Vcr' : 'Hp';
      $('#dashStock' + key).textContent = num(stockTotal(cat));
      $('#dashStock' + key + 'Items').textContent = (data.stock[cat] || []).length + ' item';
    });

    renderSpBreakdown(rec);
    renderChart7(today);
    renderSoldToday(rec);
  }

  function renderSpBreakdown(rec) {
    var vals = OPS.map(function (op) { return { op: op, qty: opTotal(rec, op) }; });
    var max = vals.reduce(function (a, v) { return Math.max(a, v.qty); }, 0);
    if (!max) {
      $('#spBreakdown').innerHTML = '<div class="bd-empty">Belum ada penjualan SP hari ini.</div>';
      return;
    }
    $('#spBreakdown').innerHTML = vals.map(function (v) {
      var pct = Math.round(v.qty / max * 100);
      return '<div class="bd-row">' +
        '<span class="bd-op">' + esc(v.op) + '</span>' +
        '<div class="bd-track"><div class="bd-fill" style="width:' + pct + '%"></div></div>' +
        '<span class="bd-val">' + num(v.qty) + '</span>' +
        '</div>';
    }).join('');
  }

  function renderChart7(today) {
    var days = [];
    for (var i = 6; i >= 0; i--) days.push(shiftDate(today, -i));
    var rows = days.map(function (d) {
      var rec = recFor(d);
      return { day: d, vcr: vcrTotal(rec), sp: spTotal(rec), total: vcrTotal(rec) + spTotal(rec) };
    });
    var max = rows.reduce(function (a, r) { return Math.max(a, r.total); }, 0);
    if (!max) {
      $('#chart7').innerHTML = '<div class="chart-empty">Belum ada data 7 hari terakhir.</div>';
      return;
    }
    $('#chart7').innerHTML = rows.map(function (r) {
      var h = Math.max(3, Math.round(r.total / max * 82));
      var vh = r.total ? Math.round(r.vcr / r.total * h) : 0;
      var sh = r.total ? h - vh : 0;
      var label;
      try { label = dateFromISO(r.day).toLocaleDateString('id-ID', { weekday: 'short' }); }
      catch (e) { label = r.day.slice(5); }
      var title = fmtDate(r.day) + ' · VCR ' + r.vcr + ' · SP ' + r.sp + ' · total ' + r.total;
      return '<div class="chart-col">' +
        '<div class="chart-bar" style="height:' + h + 'px" title="' + esc(title) + '">' +
        '<div class="chart-seg chart-seg-vcr" style="height:' + vh + 'px"></div>' +
        '<div class="chart-seg chart-seg-sp" style="height:' + sh + 'px"></div>' +
        '</div>' +
        '<div class="chart-label"><strong>' + num(r.total) + '</strong>' + esc(label) + '</div>' +
        '</div>';
    }).join('');
  }

  function renderSoldToday(rec) {
    var sold = [];
    (data.types.VCR || []).forEach(function (t) {
      var q = qtyNum(rec.VCR && rec.VCR[t.id]);
      if (q > 0) sold.push({ name: t.name, group: 'VCR', qty: q });
    });
    OPS.forEach(function (op) {
      (data.types.SP[op] || []).forEach(function (t) {
        var q = qtyNum(rec.SP && rec.SP[t.id]);
        if (q > 0) sold.push({ name: t.name, group: op, qty: q });
      });
    });
    sold.sort(function (a, b) { return b.qty - a.qty; });
    $('#soldCount').textContent = sold.length + ' jenis';
    if (!sold.length) {
      $('#soldList').innerHTML = '<div class="empty">Belum ada jenis yang terjual hari ini.</div>';
      return;
    }
    $('#soldList').innerHTML = sold.slice(0, 14).map(function (s) {
      return '<div class="sold-row">' +
        '<span class="group">' + esc(s.group) + '</span>' +
        '<span class="name">' + esc(s.name) + '</span>' +
        '<span class="qty">' + num(s.qty) + '</span>' +
        '</div>';
    }).join('');
  }

  /* ---------------- render: sales ---------------- */
  function salesRowHTML(t, cat, value) {
    return '<div class="type-row">' +
      '<div class="type-name" title="' + esc(t.name) + '">' + esc(t.name) + '</div>' +
      '<div class="type-actions">' +
      '<button type="button" class="mini" data-edit-jenis="' + esc(t.id) + '" title="Ubah nama">&#9998;</button>' +
      '<button type="button" class="mini is-danger" data-del-jenis="' + esc(t.id) + '" title="Hapus jenis">&#215;</button>' +
      '</div>' +
      '<input class="qty" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="' + qtyNum(value) + '" data-sale-id="' + esc(t.id) + '" data-cat="' + cat + '" aria-label="Qty ' + esc(t.name) + '">' +
      '</div>';
  }

  function addFormHTML(group) {
    return '<form class="add-form" data-form="' + esc(group) + '" hidden>' +
      '<input type="text" maxlength="28" placeholder="Nama jenis baru" aria-label="Nama jenis baru">' +
      '<button type="submit" class="btn btn-primary btn-sm">Tambah</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-cancel-add>Batal</button>' +
      '</form>';
  }

  function renderSales() {
    $('#salesDate').value = salesDate;
    var rec = recFor(salesDate);

    $('#vcrRows').innerHTML = data.types.VCR.length
      ? data.types.VCR.map(function (t) { return salesRowHTML(t, 'VCR', rec.VCR[t.id]); }).join('')
      : '<div class="empty">Belum ada jenis VCR.</div>';

    $('#spCards').innerHTML = OPS.map(function (op) {
      var list = data.types.SP[op] || [];
      return '<div class="card sales-card">' +
        '<div class="card-head"><h3><span class="tag tag-sp">SP</span>' + esc(op) + '</h3>' +
        '<span class="subtotal" data-sub="SP:' + esc(op) + '">0</span></div>' +
        '<div class="type-rows">' +
        (list.length ? list.map(function (t) { return salesRowHTML(t, 'SP', rec.SP[t.id]); }).join('') : '<div class="empty">Belum ada jenis.</div>') +
        '</div>' +
        '<button type="button" class="add-btn" data-add-jenis="SP:' + esc(op) + '">+ Tambah jenis</button>' +
        addFormHTML('SP:' + op) +
        '</div>';
    }).join('');

    updateSalesTotals();
    focusPending();
  }

  function updateSalesTotals() {
    var rec = recFor(salesDate);
    var vcr = vcrTotal(rec);
    var sp = spTotal(rec);
    $('#salesVcrTotal').textContent = num(vcr);
    $('#salesSpTotal').textContent = num(sp);
    $('#salesGrandTotal').textContent = num(vcr + sp);
    $$('[data-sub]').forEach(function (el) {
      var key = el.getAttribute('data-sub');
      var val = key === 'VCR' ? vcr : opTotal(rec, key.slice(3));
      el.textContent = num(val);
    });
  }

  /* ---------------- render: stock ---------------- */
  function stockRowHTML(cat, it) {
    return '<div class="stock-row">' +
      '<input class="item-name" type="text" maxlength="60" value="' + esc(it.name) + '" placeholder="Nama item" data-stock-name="' + esc(it.id) + '" data-cat="' + cat + '" aria-label="Nama item">' +
      '<input class="qty" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="' + qtyNum(it.qty) + '" data-stock-qty="' + esc(it.id) + '" data-cat="' + cat + '" aria-label="Qty ' + esc(it.name || 'item') + '">' +
      '<button type="button" class="mini is-danger" data-del-stock="' + esc(it.id) + '" data-cat="' + cat + '" title="Hapus item">&#215;</button>' +
      '</div>';
  }

  function renderStock() {
    var swatch = { ACC: 'acc', VCR: 'stock-vcr', HP: 'hp' };
    $('#stockCards').innerHTML = STOCK_CATS.map(function (cat) {
      var items = data.stock[cat] || [];
      return '<div class="card">' +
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

  /* ---------------- render: settings ---------------- */
  function renderSettings() {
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
    renderDash();
    renderSales();
    renderStock();
    renderSettings();
    setPill(token ? 'saved' : '', token ? 'Tersimpan' : 'Lokal');
  }

  function focusPending() {
    if (!pendingFocus) return;
    var sel = pendingFocus.kind === 'stock'
      ? '[data-stock-name="' + pendingFocus.id + '"]'
      : '[data-sale-id="' + pendingFocus.id + '"]';
    var el = $(sel);
    pendingFocus = null;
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
      saveTimer = setTimeout(function () { pushRemote(false); }, 1000);
    } else {
      setPill('', 'Lokal');
    }
    if (render) render();
  }

  function findType(id) {
    var i;
    for (i = 0; i < data.types.VCR.length; i++) {
      if (data.types.VCR[i].id === id) {
        return { cat: 'VCR', op: null, list: data.types.VCR, index: i, type: data.types.VCR[i] };
      }
    }
    for (var k = 0; k < OPS.length; k++) {
      var op = OPS[k];
      var list = data.types.SP[op] || [];
      for (i = 0; i < list.length; i++) {
        if (list[i].id === id) return { cat: 'SP', op: op, list: list, index: i, type: list[i] };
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

  function openAddForm(group) {
    $$('form[data-form]').forEach(function (f) {
      if (f.getAttribute('data-form') !== group) f.hidden = true;
    });
    var form = $('form[data-form="' + group + '"]');
    if (!form) return;
    form.hidden = false;
    var input = form.querySelector('input');
    input.value = '';
    input.focus();
  }

  function addJenis(group, name) {
    name = String(name || '').trim();
    if (!name) {
      toast('Nama jenis wajib diisi.', 'error');
      return false;
    }
    var list = group === 'VCR' ? data.types.VCR : (data.types.SP[group.slice(3)] || null);
    if (!list) return false;
    var dup = list.some(function (t) { return t.name.toLowerCase() === name.toLowerCase(); });
    if (dup) {
      toast('Jenis itu sudah ada.', 'error');
      return false;
    }
    var t = { id: uid(group === 'VCR' ? 'vcr' : 'sp'), name: name.slice(0, 40) };
    list.push(t);
    pendingFocus = { kind: 'sale', id: t.id };
    return true;
  }

  function deleteJenis(id) {
    var found = findType(id);
    if (!found) return;
    var label = found.cat === 'VCR' ? 'VCR' : found.cat + ' ' + found.op;
    if (!confirm('Hapus jenis "' + found.type.name + '" dari ' + label + '?\nQty jenis ini di semua tanggal juga dihapus.')) return;
    found.list.splice(found.index, 1);
    Object.keys(data.sales).forEach(function (day) {
      if (data.sales[day] && data.sales[day][found.cat]) delete data.sales[day][found.cat][id];
    });
    commitChange(renderSales);
    toast('Jenis dihapus.', 'ok');
  }

  function editJenis(id) {
    var found = findType(id);
    if (!found) return;
    var name = prompt('Nama jenis', found.type.name);
    if (name === null) return;
    name = String(name).trim();
    if (!name) return;
    var dup = found.list.some(function (t) {
      return t !== found.type && t.name.toLowerCase() === name.toLowerCase();
    });
    if (dup) {
      toast('Nama itu sudah dipakai.', 'error');
      return;
    }
    found.type.name = name.slice(0, 40);
    commitChange(renderSales);
    toast('Nama jenis diperbarui.', 'ok');
  }

  function addStock(cat) {
    if (!data.stock[cat]) data.stock[cat] = [];
    var item = { id: uid('it'), name: '', qty: 0 };
    data.stock[cat].push(item);
    pendingFocus = { kind: 'stock', id: item.id };
    commitChange(renderStock);
  }

  function deleteStock(cat, id) {
    var found = findStock(cat, id);
    if (!found) return;
    if (!confirm('Hapus item "' + (found.item.name || 'tanpa nama') + '" dari stok ' + cat + '?')) return;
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
    if (name === 'dash') renderDash();
    if (name === 'sales') renderSales();
    if (name === 'stock') renderStock();
    if (name === 'settings') renderSettings();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }

  /* ---------------- connect ---------------- */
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
    a.download = 'rekap-hmcrg-' + todayISO() + '.json';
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
    if (!confirm('Ganti data lokal dengan isi file?\nData saat ini akan ditimpa.')) return;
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
    if (!confirm('Reset SEMUA data rekap? Tindakan ini tidak bisa dibatalkan.')) return;
    if (!confirm('Yakin? Data di GitHub juga akan ditimpa setelah tersambung.')) return;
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
    $('#btnDashRefresh').addEventListener('click', function () {
      if (token) pullRemote(true);
      else { renderDash(); toast('Data lokal dimuat ulang.', 'ok'); }
    });

    $('#salesDate').addEventListener('change', function () {
      var v = this.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
      salesDate = v;
      renderSales();
    });
    $('#btnToday').addEventListener('click', function () {
      salesDate = todayISO();
      renderSales();
    });

    document.addEventListener('click', function (e) {
      var add = e.target.closest('[data-add-jenis]');
      if (add) { openAddForm(add.getAttribute('data-add-jenis')); return; }
      var cancel = e.target.closest('[data-cancel-add]');
      if (cancel) { cancel.closest('form').hidden = true; return; }
      var del = e.target.closest('[data-del-jenis]');
      if (del) { deleteJenis(del.getAttribute('data-del-jenis')); return; }
      var edit = e.target.closest('[data-edit-jenis]');
      if (edit) { editJenis(edit.getAttribute('data-edit-jenis')); return; }
      var addStockBtn = e.target.closest('[data-add-stock]');
      if (addStockBtn) { addStock(addStockBtn.getAttribute('data-add-stock')); return; }
      var delStock = e.target.closest('[data-del-stock]');
      if (delStock) { deleteStock(delStock.getAttribute('data-cat'), delStock.getAttribute('data-del-stock')); }
    });

    document.addEventListener('submit', function (e) {
      var form = e.target.closest('form[data-form]');
      if (!form) return;
      e.preventDefault();
      var group = form.getAttribute('data-form');
      var input = form.querySelector('input');
      if (addJenis(group, input.value)) {
        form.hidden = true;
        form.reset();
        commitChange(renderSales);
        toast('Jenis ditambahkan.', 'ok');
      } else {
        input.focus();
      }
    });

    document.addEventListener('input', function (e) {
      var el = e.target;

      if (el.matches('[data-sale-id]')) {
        var clean = digits(el.value);
        if (el.value !== clean) el.value = clean;
        var id = el.getAttribute('data-sale-id');
        var cat = el.getAttribute('data-cat');
        if (!data.sales[salesDate]) data.sales[salesDate] = { VCR: {}, SP: {} };
        var rec = data.sales[salesDate];
        if (!rec[cat]) rec[cat] = {};
        var n = qtyNum(clean);
        if (n > 0) rec[cat][id] = n;
        else delete rec[cat][id];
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
        if (foundName) foundName.item.name = el.value.slice(0, 60);
        commitChange();
      }
    });

    /* settings */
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
      if (!confirm('Ambil data terbaru dari GitHub?\nPerubahan lokal yang belum terkirim bisa tertimpa.')) return;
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
      if (!confirm('Hapus token dari browser ini? Data lokal tetap ada.')) return;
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
    $('#salesDate').value = salesDate;
    bindEvents();
    renderAll();
    initialSync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
