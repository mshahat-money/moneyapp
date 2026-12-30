/* App: state, storage, routing, events. Depends on window.H and window.Views. */
(function () {
    'use strict';
    var H = window.H;
    var V = window.Views;

    var KEY = 'moneyapp.v1';

    var CATS0 = [
        { id: 'food', name: 'أكل' },
        { id: 'drink', name: 'شرب' },
        { id: 'transport', name: 'نقل ومواصلات' },
        { id: 'fuel', name: 'بنزين' },
        { id: 'bike', name: 'صيانة الموتوسيكل' },
        { id: 'buy', name: 'حاجات بشتريها' },
        { id: 'personal', name: 'مصروف شخصي' },
        { id: 'home', name: 'بيت وفواتير' },
        { id: 'health', name: 'صحة' },
        { id: 'fun', name: 'ترفيه' },
        { id: 'donate', name: 'تبرعات وزكاة' },
        { id: 'other', name: 'تاني' }
    ];
    var SRCS0 = [
        { id: 'salary', name: 'المرتب' },
        { id: 'uber', name: 'أوبر' },
        { id: 'freelance', name: 'فريلانس' },
        { id: 'external', name: 'مصادر خارجية' },
        { id: 'other', name: 'تاني' }
    ];
    var ACC0 = [
        { id: 'cash', name: 'كاش معايا' },
        { id: 'wallet', name: 'محفظة الموبايل' },
        { id: 'bank', name: 'حساب البنك' }
    ];

    var storageOk = true;
    var memoryOnly = null;

    function fresh() {
        return {
            tx: [], cats: CATS0.slice(), srcs: SRCS0.slice(), bills: [], goals: [], stocks: [],
            accounts: ACC0.slice(), budget: {}, set: { payDay: 1 }
        };
    }

    function normalize(d) {
        var base = fresh();
        if (!d || typeof d !== 'object') return base;
        if (Array.isArray(d.tx)) base.tx = d.tx;
        if (Array.isArray(d.cats) && d.cats.length) base.cats = d.cats;
        if (Array.isArray(d.srcs) && d.srcs.length) base.srcs = d.srcs;
        if (Array.isArray(d.bills)) base.bills = d.bills;
        if (Array.isArray(d.goals)) base.goals = d.goals;
        if (Array.isArray(d.stocks)) base.stocks = d.stocks;
        if (Array.isArray(d.accounts) && d.accounts.length) base.accounts = d.accounts;
        if (d.budget && typeof d.budget === 'object') base.budget = d.budget;
        if (d.set && typeof d.set === 'object') base.set = { payDay: Number(d.set.payDay) || 1 };
        return base;
    }

    function load() {
        try {
            var probe = '__moneyapp_probe__';
            window.localStorage.setItem(probe, '1');
            window.localStorage.removeItem(probe);
        } catch (e) {
            storageOk = false;
            return fresh();
        }
        try {
            var raw = window.localStorage.getItem(KEY);
            if (raw) return normalize(JSON.parse(raw));
        } catch (e) { /* corrupted value: start clean, do not overwrite until first save */ }
        return fresh();
    }

    function save() {
        if (!storageOk) { memoryOnly = JSON.stringify(S); return; }
        try {
            window.localStorage.setItem(KEY, JSON.stringify(S));
        } catch (e) {
            storageOk = false;
        }
    }

    var S = load();

    var ui = {
        route: '/',
        month: H.curMonth(),
        filter: 'all',
        q: '',
        confirm: '',
        addErr: '', addDone: '',
        accErr: '', billErr: '', goalErr: '', stockErr: '',
        copyMsg: '', restoreMsg: '', restoreOk: false,
        resetArm: false, resetMsg: '',
        installable: false,
        form: {
            kind: 'exp', amount: '', cat: '', note: '', date: H.todayISO(),
            accName: '', accBalance: '',
            billName: '', billAmount: '', billDay: '1', billTotal: '0',
            goalName: '', goalTarget: '',
            stockName: '', stockQty: '', stockBuy: '', stockPrice: '',
            newCat: '', newSrc: '', restore: ''
        }
    };

    var lastRoute = null;

    function routeOf() {
        var h = String(location.hash || '').replace(/^#/, '');
        if (!h || h === '/') return '/';
        return h;
    }

    function render() {
        var route = routeOf();
        ui.route = route;
        var body;
        if (route === '/add') body = V.add(S, ui);
        else if (route === '/money') body = V.money(S, ui);
        else if (route === '/bills') body = V.bills(S, ui);
        else if (route === '/goals') body = V.goals(S, ui);
        else if (route === '/stocks') body = V.stocks(S, ui);
        else if (route === '/settings') body = V.settings(S, ui);
        else body = V.home(S, ui);

        var payDay = Number(S.set.payDay) || 1;

        document.getElementById('app').innerHTML =
            '<main class="card">' +
            '<header class="hdr"><h1>فلوسك من أول الشهر لآخره</h1>' +
            '<p class="fact">' + H.esc(H.paydayFact(payDay)) + '</p>' +
            '<p class="intro">سجّل مصروفك ودخلك في ثانية، وشوف الباقي والأقساط والمدخرات والأسهم في مكان واحد.</p></header>' +
            V.nav(route, false) + body + V.nav(route, true) +
            (storageOk ? '' : '<div class="banner">المتصفح ده مش بيسمح بالحفظ على الجهاز، فالبيانات هتضيع لما تقفل الصفحة. افتح الأبلكيشن من كروم أو من الأيقونة المثبتة.</div>') +
            '<footer class="closing">بياناتك محفوظة على الموبايل ده بس، ومحدش غيرك بيشوفها.</footer>' +
            '</main>';

        if (lastRoute !== route) {
            lastRoute = route;
            window.scrollTo(0, 0);
        }
    }

    function renderList() {
        var box = document.getElementById('txlist');
        if (box) box.innerHTML = V.txRows(S, ui);
    }

    /* ---------- actions ---------- */

    function saveTx() {
        var f = ui.form;
        var a = H.parseAmount(f.amount);
        if (!a) { ui.addErr = 'اكتب المبلغ الأول'; ui.addDone = ''; render(); return; }
        if (!f.cat) { ui.addErr = f.kind === 'exp' ? 'اختار البند' : 'اختار مصدر الدخل'; ui.addDone = ''; render(); return; }
        var d = f.date || H.todayISO();
        S.tx.push({ id: H.uid(), t: f.kind, a: a, c: f.cat, n: String(f.note || '').trim(), d: d });
        save();
        f.amount = '';
        f.note = '';
        ui.addErr = '';
        ui.addDone = 'اتسجل ' + (f.kind === 'exp' ? 'مصروف ' : 'دخل ') + H.egp(a);
        ui.month = H.monthOf(d);
        ui.filter = 'all';
        ui.q = '';
        render();
    }

    function addAccount() {
        var f = ui.form;
        if (!String(f.accName || '').trim()) { ui.accErr = 'اكتب اسم الحساب'; render(); return; }
        var b = H.parseAmount(f.accBalance);
        S.accounts.push({ id: H.uid(), name: String(f.accName).trim(), balance: isFinite(b) ? b : 0 });
        save();
        f.accName = ''; f.accBalance = ''; ui.accErr = '';
        render();
    }

    function addBill() {
        var f = ui.form;
        if (!String(f.billName || '').trim()) { ui.billErr = 'اكتب اسم الالتزام'; render(); return; }
        var a = H.parseAmount(f.billAmount);
        if (!a) { ui.billErr = 'اكتب المبلغ الشهري'; render(); return; }
        var day = Math.round(H.parseAmount(f.billDay)) || 1;
        var total = Math.round(H.parseAmount(f.billTotal)) || 0;
        S.bills.push({
            id: H.uid(), name: String(f.billName).trim(), a: a,
            day: Math.min(31, Math.max(1, day)), total: Math.max(0, total), paid: []
        });
        save();
        f.billName = ''; f.billAmount = ''; f.billDay = '1'; f.billTotal = '0'; ui.billErr = '';
        render();
    }

    function addGoal() {
        var f = ui.form;
        if (!String(f.goalName || '').trim()) { ui.goalErr = 'اكتب اسم الهدف'; render(); return; }
        var t = H.parseAmount(f.goalTarget);
        S.goals.push({ id: H.uid(), name: String(f.goalName).trim(), target: isFinite(t) ? t : 0, saved: 0 });
        save();
        f.goalName = ''; f.goalTarget = ''; ui.goalErr = '';
        render();
    }

    function addStock() {
        var f = ui.form;
        if (!String(f.stockName || '').trim()) { ui.stockErr = 'اكتب اسم السهم'; render(); return; }
        var qty = Math.round(H.parseAmount(f.stockQty)) || 0;
        var buy = H.parseAmount(f.stockBuy) || 0;
        var price = H.parseAmount(f.stockPrice) || 0;
        S.stocks.push({ id: H.uid(), name: String(f.stockName).trim(), qty: qty, buy: buy, price: price });
        save();
        f.stockName = ''; f.stockQty = ''; f.stockBuy = ''; f.stockPrice = ''; ui.stockErr = '';
        render();
    }

    function addNamed(list, raw) {
        var name = String(raw || '').trim();
        if (!name) return;
        S[list].push({ id: H.uid(), name: name });
        save();
        if (list === 'cats') ui.form.newCat = ''; else ui.form.newSrc = '';
        render();
    }

    function doRestore() {
        var raw = String(ui.form.restore || '').trim();
        if (!raw) { ui.restoreMsg = 'الصق النسخة الأول'; ui.restoreOk = false; render(); return; }
        var d;
        try { d = JSON.parse(raw); } catch (e) { d = null; }
        if (!d || typeof d !== 'object' || (!Array.isArray(d.tx) && !Array.isArray(d.cats))) {
            ui.restoreMsg = 'النص ده مش نسخة احتياطية صحيحة';
            ui.restoreOk = false;
            render();
            return;
        }
        S = normalize(d);
        save();
        ui.form.restore = '';
        ui.restoreMsg = 'اتسترجع النسخة ✓';
        ui.restoreOk = true;
        render();
    }

    function doReset() {
        S = fresh();
        save();
        ui.resetArm = false;
        ui.resetMsg = 'اتصفر كله';
        ui.confirm = '';
        render();
    }

    function copyBackup() {
        var el = document.getElementById('backup');
        var text = el ? el.value : '';
        function done(ok) {
            ui.copyMsg = ok ? 'اتنسخت ✓' : 'النسخ اتمنع من المتصفح — علّم النص وانسخه بإيدك';
            render();
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else {
            try {
                el.focus();
                el.select();
                done(document.execCommand('copy'));
            } catch (e) { done(false); }
        }
    }

    function delFrom(list, id) {
        S[list] = S[list].filter(function (x) { return x.id !== id; });
        if (list === 'cats') { delete S.budget[id]; }
        save();
    }

    function togglePaid(id) {
        var month = H.curMonth();
        S.bills.forEach(function (b) {
            if (b.id !== id) return;
            b.paid = b.paid || [];
            var i = b.paid.indexOf(month);
            if (i >= 0) b.paid.splice(i, 1); else b.paid.push(month);
        });
        save();
    }

    var deferred = null;

    document.addEventListener('click', function (e) {
        var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
        if (!el) return;
        var act = el.getAttribute('data-act');
        var id = el.getAttribute('data-id');
        var listFor = {
            'del-tx': 'tx', 'del-acc': 'accounts', 'del-bill': 'bills', 'del-goal': 'goals',
            'del-stock': 'stocks', 'del-cat': 'cats', 'del-src': 'srcs'
        }[act];

        if (listFor) {
            if (ui.confirm === id) { ui.confirm = ''; delFrom(listFor, id); render(); }
            else { ui.confirm = id; render(); }
            return;
        }

        if (act === 'kind') { ui.form.kind = el.getAttribute('data-kind'); ui.form.cat = ''; ui.addErr = ''; ui.addDone = ''; render(); return; }
        if (act === 'cat') { ui.form.cat = id; ui.addErr = ''; render(); return; }
        if (act === 'save-tx') { saveTx(); return; }
        if (act === 'month') { ui.month = H.addMonths(ui.month, Number(el.getAttribute('data-delta'))); render(); return; }
        if (act === 'filter') { ui.filter = ui.filter === id ? 'all' : id; render(); return; }
        if (act === 'toggle-paid') { togglePaid(id); render(); return; }
        if (act === 'add-acc') { addAccount(); return; }
        if (act === 'add-bill') { addBill(); return; }
        if (act === 'add-goal') { addGoal(); return; }
        if (act === 'add-stock') { addStock(); return; }
        if (act === 'stock-name') { ui.form.stockName = el.getAttribute('data-name'); render(); return; }
        if (act === 'add-cat') { addNamed('cats', ui.form.newCat); return; }
        if (act === 'add-src') { addNamed('srcs', ui.form.newSrc); return; }
        if (act === 'copy-backup') { copyBackup(); return; }
        if (act === 'restore') { doRestore(); return; }
        if (act === 'reset') { if (ui.resetArm) doReset(); else { ui.resetArm = true; render(); } return; }
        if (act === 'install') {
            if (deferred) { deferred.prompt(); deferred = null; ui.installable = false; }
            render();
            return;
        }
    });

    document.addEventListener('input', function (e) {
        var t = e.target;
        if (!t || !t.getAttribute) return;
        if (t.getAttribute('data-form')) { ui.form[t.getAttribute('data-form')] = t.value; return; }
        if (t.id === 'search') { ui.q = t.value; renderList(); }
    });

    document.addEventListener('change', function (e) {
        var t = e.target;
        if (!t || !t.getAttribute) return;
        var formKey = t.getAttribute('data-form');
        if (formKey) { ui.form[formKey] = t.value; return; }

        var list = t.getAttribute('data-bind');
        if (!list) return;
        var id = t.getAttribute('data-id');
        var field = t.getAttribute('data-field');
        var raw = t.value;
        var val = raw;
        if (t.getAttribute('data-int')) {
            var n = Math.round(H.parseAmount(raw));
            val = isFinite(n) ? n : 0;
        } else if (t.getAttribute('data-num')) {
            var m = H.parseAmount(raw);
            val = isFinite(m) ? m : 0;
        }

        if (list === 'budget') {
            if (val > 0) S.budget[id] = val; else delete S.budget[id];
        } else if (list === 'set') {
            S.set.payDay = Math.min(31, Math.max(1, val || 1));
        } else {
            var arr = S[list] || [];
            for (var i = 0; i < arr.length; i++) {
                if (arr[i].id === id) { arr[i][field] = val; break; }
            }
        }
        save();
        render();
    });

    window.addEventListener('hashchange', render);

    window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferred = e;
        ui.installable = true;
        if (routeOf() === '/settings') render();
    });

    window.addEventListener('appinstalled', function () {
        deferred = null;
        ui.installable = false;
    });

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('./sw.js').catch(function () { /* offline cache unavailable */ });
        });
    }

    if (!location.hash) location.replace('#/');
    render();
})();
