/* Views: HTML strings for each tab. Depends on window.H. */
(function () {
    'use strict';
    var H = window.H;
    var esc = H.esc;

    var TABS = [
        { to: '/', label: 'الرئيسية' },
        { to: '/add', label: 'سجّل' },
        { to: '/money', label: 'الأرصدة' },
        { to: '/bills', label: 'الالتزامات' },
        { to: '/goals', label: 'المدخرات' },
        { to: '/stocks', label: 'الأسهم' },
        { to: '/settings', label: 'الإعدادات' }
    ];

    function nav(route, bottom) {
        return '<nav class="fin-nav' + (bottom ? ' fin-nav-bottom' : '') + '" aria-label="' + (bottom ? 'تبويبات تحت' : 'تبويبات') + '">' +
            TABS.map(function (t) {
                var active = route === t.to ? ' aria-current="page"' : '';
                return '<a href="#' + t.to + '"' + active + '>' + t.label + '</a>';
            }).join('') + '</nav>';
    }

    function group(label, heading, inner) {
        return '<section class="group">' +
            (label ? '<p class="group-label">' + label + '</p>' : '') +
            (heading ? '<h2 class="group-head">' + heading + '</h2>' : '') + inner + '</section>';
    }

    function facts(items) {
        return '<div class="facts">' + items.map(function (it) {
            return '<div class="fact-row"><span class="fact-label">' + esc(it.label) + '</span><span class="fact-value">' + it.value + '</span></div>';
        }).join('') + '</div>';
    }

    function rows(items) {
        return '<div class="rows">' + items.map(function (it) {
            return '<div class="row"><div class="row-main"><span class="row-name">' + esc(it.name) + '</span>' +
                (it.detail ? '<span class="row-detail">' + esc(it.detail) + '</span>' : '') +
                '</div><span class="row-value">' + it.value + '</span></div>';
        }).join('') + '</div>';
    }

    function bar(pct, over) {
        var w = Math.max(0, Math.min(100, Math.round(pct || 0)));
        return '<div class="fin-bar"><div class="fin-bar-fill' + (over ? ' over' : '') + '" style="width:' + w + '%"></div></div>';
    }

    function chart(series) {
        var w = 320, h = 130, pad = 12;
        var max = 1;
        series.forEach(function (s) { if (s.value > max) max = s.value; });
        var n = series.length;
        var pts = series.map(function (s, i) {
            var x = n === 1 ? w / 2 : pad + i * (w - 2 * pad) / (n - 1);
            var y = h - pad - (s.value / max) * (h - 2 * pad);
            return Math.round(x * 10) / 10 + ',' + Math.round(y * 10) / 10;
        }).join(' ');
        return '<div class="chart"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="منحنى المصروف الشهري">' +
            '<polyline fill="none" stroke="#73a89a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="' + pts + '"/>' +
            '</svg><div class="chart-labels"><span>' + esc(H.monthShort(series[0].label)) + '</span><span>' +
            esc(H.monthShort(series[series.length - 1].label)) + '</span></div></div>';
    }

    function monthTotals(S, month) {
        var income = H.sumFor(S.tx, 'inc', month);
        var spent = H.sumFor(S.tx, 'exp', month);
        return facts([
            { label: 'الدخل', value: H.egp(income) },
            { label: 'المصروف', value: H.egp(spent) },
            { label: 'الباقي', value: H.egp(income - spent) }
        ]) + '<div>' + bar(income > 0 ? (spent / income) * 100 : 0, income - spent < 0) + '</div>' +
            '<p class="caption">' + (income > 0 ? 'صرفت ' + Math.round((spent / income) * 100) + '% من دخل الشهر' : 'لسه مسجلتش دخل الشهر ده') + '</p>';
    }

    function home(S) {
        var month = H.curMonth();
        var income = H.sumFor(S.tx, 'inc', month);
        var spent = H.sumFor(S.tx, 'exp', month);
        var cats = H.byCat(S.tx, month, S.cats).filter(function (c) { return c.total > 0; });
        var bills = S.bills.filter(function (b) { return b.total === 0 || (b.paid || []).length < b.total; });
        var billsTotal = bills.reduce(function (t, b) { return t + H.num(b.a); }, 0);
        var billsPaid = bills.filter(function (b) { return (b.paid || []).indexOf(month) >= 0; })
            .reduce(function (t, b) { return t + H.num(b.a); }, 0);
        var accTotal = S.accounts.reduce(function (t, a) { return t + H.num(a.balance); }, 0);
        var saved = S.goals.reduce(function (t, g) { return t + H.num(g.saved); }, 0);
        var target = S.goals.reduce(function (t, g) { return t + H.num(g.target); }, 0);
        var st = H.stocksValue(S.stocks);

        var months = [];
        for (var i = 5; i >= 0; i--) months.push(H.addMonths(month, -i));
        var series = months.map(function (m) { return { label: m, value: H.sumFor(S.tx, 'exp', m) }; });
        var anyTx = S.tx.length > 0;

        var budgetRows = S.cats.map(function (c) {
            var used = 0;
            cats.forEach(function (x) { if (x.id === c.id) used = x.total; });
            return { id: c.id, name: c.name, limit: H.num(S.budget[c.id]), used: used };
        }).filter(function (r) { return r.limit > 0; });

        var out = '';

        if (!anyTx) {
            out += '<div class="callout"><p class="callout-title">ابدأ من تبويب «سجّل»</p>' +
                '<p>سجّل أول مصروف أو دخل، وكل حاجة هنا هتتحدث لوحدها. بياناتك بتتخزن على الموبايل ده بس.</p></div>';
        }

        out += group('الشهر ده', H.monthShort(month), monthTotals(S, month));

        if (budgetRows.length) {
            out += group('الميزانية', 'الميزانية', budgetRows.map(function (r) {
                var p = r.limit > 0 ? (r.used / r.limit) * 100 : 0;
                var over = r.used > r.limit;
                return '<div style="margin-bottom:12px"><div class="fin-line"><span>' + esc(r.name) + '</span>' +
                    '<span' + (over ? ' style="color:var(--ds-red);font-weight:600"' : '') + '>' + H.egp(r.used) + ' من ' + H.egp(r.limit) + '</span></div>' +
                    bar(p, over) + '</div>';
            }).join('') + '<p class="caption">تعدّل حدود الميزانية من الإعدادات.</p>');
        }

        out += group('المصروف فين', 'المصروف فين', cats.length
            ? rows(cats.slice(0, 6).map(function (c) {
                return {
                    name: c.name,
                    detail: spent > 0 ? Math.round((c.total / spent) * 100) + '% من المصروف' : '',
                    value: H.egp(c.total)
                };
            }))
            : '<p class="p">مفيش مصاريف متسجلة الشهر ده.</p>');

        out += group('التزامات الشهر', 'التزامات الشهر', bills.length
            ? rows([
                { name: 'إجمالي الالتزامات', detail: billsPaid > 0 ? 'اتدفع منهم ' + H.egp(billsPaid) : 'لسه متدفعش منهم حاجة', value: H.egp(billsTotal) },
                { name: 'فاضل عليك', detail: '', value: H.egp(billsTotal - billsPaid) }
            ])
            : '<p class="p">مفيش أقساط أو التزامات مسجلة. تضيفها من تبويب «الالتزامات».</p>');

        var quick = [
            { name: 'أرصدتك', detail: S.accounts.length + ' حساب', value: H.egp(accTotal) },
            { name: 'مدخراتك', detail: target > 0 ? 'من أصل ' + H.egp(target) : 'مفيش هدف متحدد', value: H.egp(saved) },
            { name: 'أسهمك', detail: st.cost > 0 ? 'التكلفة ' + H.egp(st.cost) : 'سجّل الكمية وسعر الشراء', value: H.egp(st.value) }
        ];
        if (st.cost > 0) quick.push({ name: 'ربح أو خسارة الأسهم', detail: '', value: H.plText(st.pl, st.cost) });
        out += group('نظرة سريعة', 'نظرة سريعة', rows(quick));

        out += group('الاتجاه الشهري', 'الاتجاه الشهري',
            (anyTx ? chart(series) : '<p class="p">الرسم بيظهر أول ما تسجل حركة.</p>') +
            rows(months.slice().reverse().map(function (m) {
                var inc = H.sumFor(S.tx, 'inc', m);
                var exp = H.sumFor(S.tx, 'exp', m);
                return {
                    name: H.monthShort(m),
                    detail: 'دخل ' + H.fmtNum(inc) + ' · مصروف ' + H.fmtNum(exp),
                    value: H.egp(inc - exp)
                };
            })));

        return out;
    }

    function addForm(S, ui) {
        var f = ui.form;
        var list = f.kind === 'exp' ? S.cats : S.srcs;
        return '<div class="fin-form">' +
            '<div class="fin-seg" role="group" aria-label="نوع الحركة">' +
            '<button type="button" class="' + (f.kind === 'exp' ? 'on' : '') + '" data-act="kind" data-kind="exp">مصروف</button>' +
            '<button type="button" class="' + (f.kind === 'inc' ? 'on' : '') + '" data-act="kind" data-kind="inc">دخل</button>' +
            '</div>' +
            '<p class="fin-label">المبلغ</p>' +
            '<div class="fin-amount"><input id="amount" class="fin-input fin-input-amount" type="text" inputmode="decimal" dir="ltr" placeholder="0" data-form="amount" value="' + esc(f.amount) + '"><span class="fin-cur">ج.م</span></div>' +
            '<p class="fin-label">' + (f.kind === 'exp' ? 'البند' : 'مصدر الدخل') + '</p>' +
            '<div class="fin-chips">' + list.map(function (c) {
                return '<button type="button" class="fin-chip' + (f.cat === c.id ? ' on' : '') + '" data-act="cat" data-id="' + esc(c.id) + '">' + esc(c.name) + '</button>';
            }).join('') + '</div>' +
            '<label class="fin-label" for="note">ملاحظة (اختياري)</label>' +
            '<input id="note" class="fin-input" type="text" placeholder="مثال: غدا مع الشباب" data-form="note" value="' + esc(f.note) + '">' +
            '<label class="fin-label" for="date">التاريخ</label>' +
            '<input id="date" class="fin-input" type="date" data-form="date" value="' + esc(f.date) + '">' +
            '<button type="button" class="fin-save" data-act="save-tx">سجّل</button>' +
            (ui.addErr ? '<p class="fin-err" role="alert">' + esc(ui.addErr) + '</p>' : '') +
            (ui.addDone ? '<p class="fin-ok" role="status">' + esc(ui.addDone) + '</p>' : '') +
            '</div>';
    }

    function txRows(S, ui) {
        var month = ui.month;
        var filter = ui.filter;
        var rows = S.tx.filter(function (x) { return H.monthOf(x.d) === month; });
        if (filter === 'exp') rows = rows.filter(function (x) { return x.t === 'exp'; });
        if (filter === 'inc') rows = rows.filter(function (x) { return x.t === 'inc'; });
        if (filter.indexOf('c:') === 0) rows = rows.filter(function (x) { return x.t === 'exp' && x.c === filter.slice(2); });
        if (filter.indexOf('s:') === 0) rows = rows.filter(function (x) { return x.t === 'inc' && x.c === filter.slice(2); });
        var needle = (ui.q || '').trim();
        if (needle) {
            rows = rows.filter(function (x) {
                var label = H.nameOf(x.t === 'exp' ? S.cats : S.srcs, x.c) + ' ' + (x.n || '') + ' ' + x.a;
                return label.indexOf(needle) >= 0;
            });
        }
        rows = rows.slice().sort(function (a, b) { return a.d === b.d ? 0 : (a.d < b.d ? 1 : -1); });

        if (!rows.length) {
            return '<p class="p">' + (S.tx.length === 0 ? 'مفيش حركات متسجلة لسه. ابدأ من الفورم فوق.' : 'مفيش حركات بالفلتر ده.') + '</p>';
        }

        var out = '', day = null;
        rows.forEach(function (x) {
            if (x.d !== day) {
                if (day !== null) out += '</div>';
                out += '<div><p class="fin-day">' + esc(H.dayLabel(x.d)) + '</p>';
                day = x.d;
            }
            var armed = ui.confirm === x.id;
            out += '<div class="fin-row"><div class="fin-row-main">' +
                '<span class="fin-row-name">' + esc(H.nameOf(x.t === 'exp' ? S.cats : S.srcs, x.c)) + '</span>' +
                (x.n ? '<span class="fin-row-note">' + esc(x.n) + '</span>' : '') +
                '</div><span class="fin-row-amt' + (x.t === 'inc' ? ' inc' : '') + '">' +
                (x.t === 'inc' ? H.egpSigned(x.a) : H.egpSigned(-x.a)) + '</span>' +
                '<button type="button" class="fin-del' + (armed ? ' confirm' : '') + '" data-act="del-tx" data-id="' + esc(x.id) + '">' +
                (armed ? 'متأكد؟' : 'احذف') + '</button></div>';
        });
        if (day !== null) out += '</div>';
        return out;
    }

    function add(S, ui) {
        var month = ui.month;
        var income = H.sumFor(S.tx, 'inc', month);
        var spent = H.sumFor(S.tx, 'exp', month);
        var cats = H.byCat(S.tx, month, S.cats).filter(function (c) { return c.total > 0; });
        var srcs = H.bySrc(S.tx, month, S.srcs).filter(function (c) { return c.total > 0; });
        var filterLabel = ui.filter === 'exp' ? 'المصروف بس' : ui.filter === 'inc' ? 'الدخل بس'
            : ui.filter.indexOf('c:') === 0 ? H.nameOf(S.cats, ui.filter.slice(2))
                : ui.filter.indexOf('s:') === 0 ? H.nameOf(S.srcs, ui.filter.slice(2)) : '';

        var out = group('إضافة سريعة', 'إضافة سريعة', addForm(S, ui));

        var log = '<div class="fin-stepper">' +
            '<button type="button" class="fin-step" data-act="month" data-delta="-1">قبل</button>' +
            '<span class="fin-step-label">' + esc(H.monthLabel(month)) + '</span>' +
            '<button type="button" class="fin-step" data-act="month" data-delta="1"' + (H.addMonths(month, 1) > H.curMonth() ? ' disabled' : '') + '>بعد</button>' +
            '</div>' + monthTotals(S, month) +
            '<div style="margin-top:12px"><div class="fin-chips">' +
            '<button type="button" class="fin-chip' + (ui.filter === 'all' ? ' on' : '') + '" data-act="filter" data-id="all">الكل</button>' +
            '<button type="button" class="fin-chip' + (ui.filter === 'exp' ? ' on' : '') + '" data-act="filter" data-id="exp">مصروف</button>' +
            '<button type="button" class="fin-chip' + (ui.filter === 'inc' ? ' on' : '') + '" data-act="filter" data-id="inc">دخل</button>' +
            '</div>' +
            '<label class="fin-label" for="search">دوّر</label>' +
            '<input id="search" class="fin-input" type="text" placeholder="اسم البند أو الملاحظة أو المبلغ" value="' + esc(ui.q) + '" data-search="1">' +
            (filterLabel ? '<div class="fin-btn-row"><button type="button" class="fin-btn-ghost" data-act="filter" data-id="all">شيل الفلتر: ' + esc(filterLabel) + '</button></div>' : '') +
            '</div>';

        if (cats.length) {
            log += '<div style="margin-top:14px"><p class="caption">المصروف على كل بند · دوس على البند تفلتر</p>' +
                cats.map(function (c) {
                    return '<button type="button" class="fin-catrow' + (ui.filter === 'c:' + c.id ? ' on' : '') + '" data-act="filter" data-id="c:' + esc(c.id) + '">' +
                        '<span class="fin-catname">' + esc(c.name) + '</span><span class="fin-catval">' + H.egp(c.total) + '</span></button>';
                }).join('') + '</div>';
        }
        if (srcs.length) {
            log += '<div style="margin-top:14px"><p class="caption">الدخل من كل مصدر · دوس على المصدر تفلتر</p>' +
                srcs.map(function (c) {
                    return '<button type="button" class="fin-catrow' + (ui.filter === 's:' + c.id ? ' on' : '') + '" data-act="filter" data-id="s:' + esc(c.id) + '">' +
                        '<span class="fin-catname">' + esc(c.name) + '</span><span class="fin-catval">' + H.egp(c.total) + '</span></button>';
                }).join('') + '</div>';
        }

        log += '<div id="txlist">' + txRows(S, ui) + '</div>';
        out += group('السجل', 'السجل', log);
        return out;
    }

    function money(S, ui) {
        var total = S.accounts.reduce(function (t, a) { return t + H.num(a.balance); }, 0);
        var cards = S.accounts.map(function (a) {
            var armed = ui.confirm === a.id;
            return '<div class="fin-card"><div class="fin-card-head">' +
                '<input class="fin-input" type="text" value="' + esc(a.name) + '" aria-label="اسم الحساب" data-bind="accounts" data-id="' + esc(a.id) + '" data-field="name">' +
                '<button type="button" class="fin-del' + (armed ? ' confirm' : '') + '" data-act="del-acc" data-id="' + esc(a.id) + '">' + (armed ? 'متأكد؟' : 'احذف') + '</button>' +
                '</div><div><label class="fin-label" for="acc-' + esc(a.id) + '">الرصيد الحالي</label>' +
                '<input id="acc-' + esc(a.id) + '" class="fin-input" type="text" inputmode="decimal" dir="ltr" value="' + esc(a.balance) + '" data-bind="accounts" data-id="' + esc(a.id) + '" data-field="balance" data-num="1"></div></div>';
        }).join('');

        return group('فلوسك فين دلوقتي', 'فلوسك فين دلوقتي',
            facts([{ label: 'إجمالي الأرصدة', value: H.egp(total) }, { label: 'عدد الحسابات', value: String(S.accounts.length) }]) +
            '<p class="p">الأرصدة دي اللي بتعدلها بإيدك: الكاش اللي معاك، محفظة الموبايل، حساب البنك. أي حاجة تانية تضيفها من تحت.</p>') +
            group('الحسابات', 'الحسابات',
                (S.accounts.length ? '<div class="fin-cards">' + cards + '</div>' : '<p class="p">مفيش حسابات. ضيف واحد من تحت.</p>') +
                '<div class="fin-form" style="margin-top:12px">' +
                '<label class="fin-label" for="acc-name">حساب جديد</label>' +
                '<input id="acc-name" class="fin-input" type="text" placeholder="مثال: ڤودافون كاش" data-form="accName" value="' + esc(ui.form.accName) + '">' +
                '<p class="fin-label">الرصيد</p>' +
                '<div class="fin-amount"><input id="acc-balance" class="fin-input fin-input-amount" type="text" inputmode="decimal" dir="ltr" placeholder="0" data-form="accBalance" value="' + esc(ui.form.accBalance) + '"><span class="fin-cur">ج.م</span></div>' +
                '<button type="button" class="fin-btn" data-act="add-acc">ضيف الحساب</button>' +
                (ui.accErr ? '<p class="fin-err" role="alert">' + esc(ui.accErr) + '</p>' : '') +
                '</div>');
    }

    function bills(S, ui) {
        var month = H.curMonth();
        var active = S.bills.filter(function (b) { return b.total === 0 || (b.paid || []).length < b.total; });
        var monthly = active.reduce(function (t, b) { return t + H.num(b.a); }, 0);
        var paid = active.filter(function (b) { return (b.paid || []).indexOf(month) >= 0; })
            .reduce(function (t, b) { return t + H.num(b.a); }, 0);

        var cards = S.bills.map(function (b) {
            var paidCount = (b.paid || []).length;
            var isPaid = (b.paid || []).indexOf(month) >= 0;
            var doneAll = b.total > 0 && paidCount >= b.total;
            var armed = ui.confirm === b.id;
            return '<div class="fin-card"><div class="fin-card-head">' +
                '<input class="fin-input" type="text" value="' + esc(b.name) + '" aria-label="اسم الالتزام" data-bind="bills" data-id="' + esc(b.id) + '" data-field="name">' +
                '<button type="button" class="fin-del' + (armed ? ' confirm' : '') + '" data-act="del-bill" data-id="' + esc(b.id) + '">' + (armed ? 'متأكد؟' : 'احذف') + '</button>' +
                '</div>' +
                '<div class="fin-fields">' +
                '<div><label class="fin-label" for="ba-' + esc(b.id) + '">المبلغ الشهري</label>' +
                '<input id="ba-' + esc(b.id) + '" class="fin-input" type="text" inputmode="decimal" dir="ltr" value="' + esc(b.a) + '" data-bind="bills" data-id="' + esc(b.id) + '" data-field="a" data-num="1"></div>' +
                '<div><label class="fin-label" for="bd-' + esc(b.id) + '">يوم الاستحقاق</label>' +
                '<input id="bd-' + esc(b.id) + '" class="fin-input" type="text" inputmode="numeric" dir="ltr" value="' + esc(b.day) + '" data-bind="bills" data-id="' + esc(b.id) + '" data-field="day" data-int="1"></div>' +
                '</div>' +
                '<div class="fin-fields">' +
                '<div><label class="fin-label" for="bt-' + esc(b.id) + '">عدد الشهور</label>' +
                '<input id="bt-' + esc(b.id) + '" class="fin-input" type="text" inputmode="numeric" dir="ltr" value="' + esc(b.total) + '" data-bind="bills" data-id="' + esc(b.id) + '" data-field="total" data-int="1"></div>' +
                '<div><p class="fin-sub">' + (b.total === 0 ? 'بيتكرر كل شهر' : 'اتدفع ' + paidCount + ' من ' + b.total + ' شهور') + '</p>' +
                '<p class="fin-sub">' + (doneAll ? 'خلص خلاص' : (b.total === 0 ? '' : 'فاضل ' + (b.total - paidCount) + ' شهر')) + '</p></div>' +
                '</div>' +
                '<button type="button" class="fin-btn-ghost' + (isPaid ? ' paid' : '') + '" data-act="toggle-paid" data-id="' + esc(b.id) + '">' +
                (isPaid ? 'مدفوع الشهر ده ✓ (دوس تلغي)' : 'علّم مدفوع الشهر ده') + '</button></div>';
        }).join('');

        return group('الشهر ده', 'الشهر ده',
            facts([
                { label: 'إجمالي الالتزامات', value: H.egp(monthly) },
                { label: 'اتدفع', value: H.egp(paid) },
                { label: 'فاضل', value: H.egp(monthly - paid) }
            ]) +
            '<p class="p">الأقساط والإيجار وأي التزام شهري. علّم الشهر لما تدفعه، والالتزام اللي شهوره خلصت بيتشال من الحسبة لوحده.</p>') +
            group('الالتزامات', 'الالتزامات',
                (S.bills.length ? '<div class="fin-cards">' + cards + '</div>' : '<p class="p">مفيش التزامات مسجلة. ضيف أول واحد من تحت.</p>') +
                '<div class="fin-form" style="margin-top:12px">' +
                '<label class="fin-label" for="bill-name">التزام جديد</label>' +
                '<input id="bill-name" class="fin-input" type="text" placeholder="مثال: قسط التلاجة" data-form="billName" value="' + esc(ui.form.billName) + '">' +
                '<p class="fin-label">المبلغ الشهري</p>' +
                '<div class="fin-amount"><input id="bill-amount" class="fin-input fin-input-amount" type="text" inputmode="decimal" dir="ltr" placeholder="0" data-form="billAmount" value="' + esc(ui.form.billAmount) + '"><span class="fin-cur">ج.م</span></div>' +
                '<div class="fin-fields">' +
                '<div><label class="fin-label" for="bill-day">يوم الاستحقاق</label><input id="bill-day" class="fin-input" type="text" inputmode="numeric" dir="ltr" value="' + esc(ui.form.billDay) + '" data-form="billDay"></div>' +
                '<div><label class="fin-label" for="bill-total">عدد الشهور</label><input id="bill-total" class="fin-input" type="text" inputmode="numeric" dir="ltr" value="' + esc(ui.form.billTotal) + '" data-form="billTotal"></div>' +
                '</div>' +
                '<button type="button" class="fin-btn" data-act="add-bill">ضيف الالتزام</button>' +
                (ui.billErr ? '<p class="fin-err" role="alert">' + esc(ui.billErr) + '</p>' : '') +
                '<p class="caption">عدد الشهور: اكتب 0 لو الالتزام مستمر من غير نهاية (زي الإيجار).</p>' +
                '</div>');
    }

    function goals(S, ui) {
        var saved = S.goals.reduce(function (t, g) { return t + H.num(g.saved); }, 0);
        var total = S.goals.reduce(function (t, g) { return t + H.num(g.target); }, 0);

        var cards = S.goals.map(function (g) {
            var pct = H.num(g.target) > 0 ? (H.num(g.saved) / H.num(g.target)) * 100 : 0;
            var doneGoal = H.num(g.target) > 0 && H.num(g.saved) >= H.num(g.target);
            var armed = ui.confirm === g.id;
            return '<div class="fin-card"><div class="fin-card-head">' +
                '<input class="fin-input" type="text" value="' + esc(g.name) + '" aria-label="اسم الهدف" data-bind="goals" data-id="' + esc(g.id) + '" data-field="name">' +
                '<button type="button" class="fin-del' + (armed ? ' confirm' : '') + '" data-act="del-goal" data-id="' + esc(g.id) + '">' + (armed ? 'متأكد؟' : 'احذف') + '</button>' +
                '</div><div class="fin-fields">' +
                '<div><label class="fin-label" for="gt-' + esc(g.id) + '">المبلغ المطلوب</label>' +
                '<input id="gt-' + esc(g.id) + '" class="fin-input" type="text" inputmode="decimal" dir="ltr" value="' + esc(g.target) + '" data-bind="goals" data-id="' + esc(g.id) + '" data-field="target" data-num="1"></div>' +
                '<div><label class="fin-label" for="gs-' + esc(g.id) + '">اللي اتدخر</label>' +
                '<input id="gs-' + esc(g.id) + '" class="fin-input" type="text" inputmode="decimal" dir="ltr" value="' + esc(g.saved) + '" data-bind="goals" data-id="' + esc(g.id) + '" data-field="saved" data-num="1"></div>' +
                '</div>' + bar(pct) +
                '<p class="fin-sub">' + (H.num(g.target) > 0
                    ? (doneGoal ? 'وصلت للهدف ✓' : Math.round(pct) + '% · فاضل ' + H.egp(H.num(g.target) - H.num(g.saved)))
                    : 'حدد المبلغ المطلوب') + '</p></div>';
        }).join('');

        return group('مدخراتك', 'مدخراتك',
            facts([
                { label: 'اللي اتوفر', value: H.egp(saved) },
                { label: 'إجمالي الأهداف', value: H.egp(total) },
                { label: 'فاضل توصل', value: H.egp(Math.max(0, total - saved)) }
            ]) +
            '<p class="p">حط هدف باسمه ومبلغه، وحدّث اللي اتدخر فيه كل ما تحوش. النسبة بتتحدث لوحدها.</p>') +
            group('الأهداف', 'الأهداف',
                (S.goals.length ? '<div class="fin-cards">' + cards + '</div>' : '<p class="p">مفيش أهداف لسه. ضيف أول هدف من تحت.</p>') +
                '<div class="fin-form" style="margin-top:12px">' +
                '<label class="fin-label" for="goal-name">هدف جديد</label>' +
                '<input id="goal-name" class="fin-input" type="text" placeholder="مثال: موبايل جديد" data-form="goalName" value="' + esc(ui.form.goalName) + '">' +
                '<p class="fin-label">المبلغ المطلوب</p>' +
                '<div class="fin-amount"><input id="goal-target" class="fin-input fin-input-amount" type="text" inputmode="decimal" dir="ltr" placeholder="0" data-form="goalTarget" value="' + esc(ui.form.goalTarget) + '"><span class="fin-cur">ج.م</span></div>' +
                '<button type="button" class="fin-btn" data-act="add-goal">ضيف الهدف</button>' +
                (ui.goalErr ? '<p class="fin-err" role="alert">' + esc(ui.goalErr) + '</p>' : '') +
                '</div>');
    }

    function stocks(S, ui) {
        var st = H.stocksValue(S.stocks);
        var cards = S.stocks.map(function (x) {
            var value = H.num(x.qty) * H.num(x.price);
            var cost = H.num(x.qty) * H.num(x.buy);
            var pl = value - cost;
            var armed = ui.confirm === x.id;
            return '<div class="fin-card"><div class="fin-card-head">' +
                '<input class="fin-input" type="text" value="' + esc(x.name) + '" aria-label="اسم السهم" data-bind="stocks" data-id="' + esc(x.id) + '" data-field="name">' +
                '<button type="button" class="fin-del' + (armed ? ' confirm' : '') + '" data-act="del-stock" data-id="' + esc(x.id) + '">' + (armed ? 'متأكد؟' : 'احذف') + '</button>' +
                '</div><div class="fin-fields-3">' +
                '<div><label class="fin-label" for="sq-' + esc(x.id) + '">الكمية</label><input id="sq-' + esc(x.id) + '" class="fin-input" type="text" inputmode="numeric" dir="ltr" value="' + esc(x.qty) + '" data-bind="stocks" data-id="' + esc(x.id) + '" data-field="qty" data-int="1"></div>' +
                '<div><label class="fin-label" for="sb-' + esc(x.id) + '">سعر الشراء</label><input id="sb-' + esc(x.id) + '" class="fin-input" type="text" inputmode="decimal" dir="ltr" value="' + esc(x.buy) + '" data-bind="stocks" data-id="' + esc(x.id) + '" data-field="buy" data-num="1"></div>' +
                '<div><label class="fin-label" for="sp-' + esc(x.id) + '">السعر الحالي</label><input id="sp-' + esc(x.id) + '" class="fin-input" type="text" inputmode="decimal" dir="ltr" value="' + esc(x.price) + '" data-bind="stocks" data-id="' + esc(x.id) + '" data-field="price" data-num="1"></div>' +
                '</div>' +
                '<div class="fin-line"><span>القيمة</span><b>' + H.egp(value) + '</b></div>' +
                '<div class="fin-line"><span>التكلفة</span><b>' + H.egp(cost) + '</b></div>' +
                '<div class="fin-line"><span>الربح أو الخسارة</span><b>' + H.plText(pl, cost) + '</b></div></div>';
        }).join('');

        return group('محفظتك', 'محفظتك',
            facts([
                { label: 'القيمة الحالية', value: H.egp(st.value) },
                { label: 'التكلفة', value: H.egp(st.cost) },
                { label: 'الربح أو الخسارة', value: H.plText(st.pl, st.cost) }
            ]) +
            '<p class="p">اكتب السعر الحالي بإيدك كل ما يتغير، والأبلكيشن يحسب القيمة والربح أو الخسارة. مفيش أسعار بتتسحب من النت.</p>') +
            group('الأسهم', 'الأسهم',
                (S.stocks.length ? '<div class="fin-cards">' + cards + '</div>' : '<p class="p">مفيش أسهم مسجلة. ضيف الفنار ومارسيليا من تحت.</p>') +
                '<div class="fin-form" style="margin-top:12px">' +
                '<label class="fin-label" for="st-name">سهم جديد</label>' +
                '<input id="st-name" class="fin-input" type="text" placeholder="مثال: الفنار (FNAR)" data-form="stockName" value="' + esc(ui.form.stockName) + '">' +
                '<div class="fin-chips">' +
                '<button type="button" class="fin-chip" data-act="stock-name" data-name="الفنار (FNAR)">الفنار</button>' +
                '<button type="button" class="fin-chip" data-act="stock-name" data-name="مارسيليا (MAAL)">مارسيليا</button>' +
                '</div>' +
                '<div class="fin-fields-3">' +
                '<div><label class="fin-label" for="st-qty">الكمية</label><input id="st-qty" class="fin-input" type="text" inputmode="numeric" dir="ltr" placeholder="0" data-form="stockQty" value="' + esc(ui.form.stockQty) + '"></div>' +
                '<div><label class="fin-label" for="st-buy">سعر الشراء</label><input id="st-buy" class="fin-input" type="text" inputmode="decimal" dir="ltr" placeholder="0" data-form="stockBuy" value="' + esc(ui.form.stockBuy) + '"></div>' +
                '<div><label class="fin-label" for="st-price">السعر الحالي</label><input id="st-price" class="fin-input" type="text" inputmode="decimal" dir="ltr" placeholder="0" data-form="stockPrice" value="' + esc(ui.form.stockPrice) + '"></div>' +
                '</div>' +
                '<button type="button" class="fin-btn" data-act="add-stock">ضيف السهم</button>' +
                (ui.stockErr ? '<p class="fin-err" role="alert">' + esc(ui.stockErr) + '</p>' : '') +
                '<p class="caption">الربح أو الخسارة بتتحسب على الكمية × الفرق بين السعرين.</p>' +
                '</div>');
    }

    function settings(S, ui) {
        var backup = JSON.stringify({
            v: 1, tx: S.tx, cats: S.cats, srcs: S.srcs, bills: S.bills, goals: S.goals,
            stocks: S.stocks, accounts: S.accounts, budget: S.budget, set: S.set
        });

        var catRows = S.cats.map(function (c) {
            var armed = ui.confirm === c.id;
            return '<div class="fin-catblock"><div class="fin-rowline">' +
                '<input class="fin-input" type="text" value="' + esc(c.name) + '" aria-label="اسم البند" data-bind="cats" data-id="' + esc(c.id) + '" data-field="name">' +
                '<button type="button" class="fin-del' + (armed ? ' confirm' : '') + '" data-act="del-cat" data-id="' + esc(c.id) + '">' + (armed ? 'متأكد؟' : 'احذف') + '</button>' +
                '</div><div class="fin-budline"><span class="fin-budlabel">ميزانية الشهر</span>' +
                '<input class="fin-input" type="text" inputmode="decimal" dir="ltr" placeholder="0" aria-label="ميزانية ' + esc(c.name) + '" value="' + esc(S.budget[c.id] || '') + '" data-bind="budget" data-id="' + esc(c.id) + '" data-num="1"></div></div>';
        }).join('');

        var srcRows = S.srcs.map(function (c) {
            var armed = ui.confirm === c.id;
            return '<div class="fin-catblock"><div class="fin-rowline">' +
                '<input class="fin-input" type="text" value="' + esc(c.name) + '" aria-label="اسم المصدر" data-bind="srcs" data-id="' + esc(c.id) + '" data-field="name">' +
                '<button type="button" class="fin-del' + (armed ? ' confirm' : '') + '" data-act="del-src" data-id="' + esc(c.id) + '">' + (armed ? 'متأكد؟' : 'احذف') + '</button>' +
                '</div></div>';
        }).join('');

        return group('المرتب', 'المرتب',
            '<label class="fin-label" for="payday">المرتب بينزل يوم كام في الشهر</label>' +
            '<input id="payday" class="fin-input" type="text" inputmode="numeric" dir="ltr" value="' + esc(S.set.payDay || 1) + '" data-bind="set" data-field="payDay" data-int="1">' +
            '<p class="p">العداد في الرئيسية بيحسب فاضل كام يوم على اليوم ده.</p>') +
            group('بنود المصاريف', 'بنود المصاريف',
                '<p class="caption">غيّر الاسم، أو حدد ميزانية الشهر (0 = من غير حد)، أو امسح البند.</p>' +
                '<div>' + catRows + '</div>' +
                '<div class="fin-form" style="margin-top:12px">' +
                '<label class="fin-label" for="new-cat">بند جديد</label>' +
                '<input id="new-cat" class="fin-input" type="text" placeholder="مثال: تعليم" data-form="newCat" value="' + esc(ui.form.newCat) + '">' +
                '<button type="button" class="fin-btn" data-act="add-cat">ضيف البند</button></div>') +
            group('مصادر الدخل', 'مصادر الدخل',
                '<div>' + srcRows + '</div>' +
                '<div class="fin-form" style="margin-top:12px">' +
                '<label class="fin-label" for="new-src">مصدر جديد</label>' +
                '<input id="new-src" class="fin-input" type="text" placeholder="مثال: بيع حاجة" data-form="newSrc" value="' + esc(ui.form.newSrc) + '">' +
                '<button type="button" class="fin-btn" data-act="add-src">ضيف المصدر</button></div>') +
            group('نسخة احتياطية', 'نسخة احتياطية',
                '<div class="callout"><p class="callout-title">خد نسخة كل فترة</p>' +
                '<p>بياناتك متخزنة على الموبايل ده بس. لو مسحت بيانات المتصفح أو غيّرت الموبايل، النسخة دي هي اللي ترجع بيها كل حاجة. انسخ النص واحفظه في ملاحظة أو ابعته لنفسك.</p></div>' +
                '<textarea class="fin-area" id="backup" readonly aria-label="نسخة احتياطية">' + esc(backup) + '</textarea>' +
                '<div class="fin-btn-row"><button type="button" class="fin-btn" data-act="copy-backup">انسخ النسخة</button></div>' +
                (ui.copyMsg ? '<p class="fin-ok" role="status">' + esc(ui.copyMsg) + '</p>' : '') +
                '<label class="fin-label" for="restore">للاسترجاع: الصق النسخة هنا</label>' +
                '<textarea class="fin-area" id="restore" data-form="restore" placeholder="الصق النص هنا">' + esc(ui.form.restore) + '</textarea>' +
                '<div class="fin-btn-row"><button type="button" class="fin-btn" data-act="restore">استرجع</button></div>' +
                (ui.restoreMsg ? '<p class="' + (ui.restoreOk ? 'fin-ok' : 'fin-err') + '" role="status">' + esc(ui.restoreMsg) + '</p>' : '')) +
            group('تصفير', 'تصفير',
                '<p class="p">يمسح كل الحركات والأهداف والأسهم والالتزامات ويرجّع البنود الأصلية. مفيش رجوع بعدها غير من نسخة احتياطية.</p>' +
                '<div class="fin-btn-row"><button type="button" class="fin-btn-ghost' + (ui.resetArm ? ' confirm' : '') + '" data-act="reset">' +
                (ui.resetArm ? 'متأكد؟ امسح كل حاجة' : 'صفّر كل حاجة') + '</button></div>' +
                (ui.resetMsg ? '<p class="fin-ok" role="status">' + esc(ui.resetMsg) + '</p>' : '')) +
            group('التثبيت على الشاشة الرئيسية', 'التثبيت على الشاشة الرئيسية',
                '<p class="p">افتح الصفحة من كروم على الأندرويد، ومن النقط التلاتة فوق اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». هتفتح بعد كده من الأيقونة زي أي أبلكيشن، وتشتغل من غير نت.</p>' +
                (ui.installable
                    ? '<div class="fin-btn-row"><button type="button" class="fin-btn" data-act="install">ثبّت التطبيق دلوقتي</button></div>'
                    : '') +
                '<p class="caption">لو الأبلكيشن مفتوح خلاص كتطبيق مثبت، الخيار ده مش بيظهر.</p>');
    }

    window.Views = {
        nav: nav,
        home: home, add: add, money: money, bills: bills, goals: goals, stocks: stocks, settings: settings,
        txRows: txRows
    };
})();
