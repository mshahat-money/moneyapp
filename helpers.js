/* Helpers: numbers, dates, formatting. No dependencies. */
(function () {
    'use strict';

    var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

    function pad2(n) { return n < 10 ? '0' + n : String(n); }

    function curMonth(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }

    function todayISO(d) { d = d || new Date(); return curMonth(d) + '-' + pad2(d.getDate()); }

    function monthOf(iso) { return String(iso || '').slice(0, 7); }

    function addMonths(key, delta) {
        var p = String(key).split('-');
        var d = new Date(Number(p[0]), Number(p[1]) - 1 + delta, 1);
        return curMonth(d);
    }

    function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

    function fmtNum(n) {
        var v = Math.round((Number(n) || 0) * 100) / 100;
        try {
            return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v);
        } catch (e) {
            return String(v);
        }
    }

    /* LRI/PDI isolates keep the sign and the currency in the right place in RTL text. */
    function egp(n) { return '\u2066' + fmtNum(n) + ' ج.م\u2069'; }

    function egpSigned(n) {
        var sign = n > 0 ? '+' : n < 0 ? '-' : '';
        return '\u2066' + sign + fmtNum(Math.abs(n)) + ' ج.م\u2069';
    }

    function plText(pl, cost) {
        if (Math.round(pl * 100) === 0) return egp(0);
        var head = (pl > 0 ? 'ربح ' : 'خسارة ') + egp(Math.abs(pl));
        if (!(cost > 0)) return head;
        var pct = Math.round((Math.abs(pl) / cost) * 10000) / 100;
        return head + ' · \u2066' + fmtNum(pct) + '%\u2069';
    }

    function monthLabel(key) {
        var p = String(key).split('-');
        try {
            return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' })
                .format(new Date(Number(p[0]), Number(p[1]) - 1, 1));
        } catch (e) { return key; }
    }

    function monthShort(key) {
        var p = String(key).split('-');
        try {
            return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'short' })
                .format(new Date(Number(p[0]), Number(p[1]) - 1, 1));
        } catch (e) { return key; }
    }

    function dayLabel(iso) {
        try {
            return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' })
                .format(new Date(String(iso) + 'T12:00:00'));
        } catch (e) { return String(iso); }
    }

    function parseAmount(raw) {
        var s = String(raw == null ? '' : raw)
            .replace(/[٠-٩]/g, function (d) { return String(AR_DIGITS.indexOf(d)); })
            .replace(/[،,\s]/g, '')
            .replace(/٫/g, '.');
        if (!s) return NaN;
        var n = Number(s);
        return isFinite(n) && n > 0 ? n : NaN;
    }

    function uid() {
        return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
    }

    function paydayFact(payDay) {
        var now = new Date();
        var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (today.getDate() === payDay) return 'المرتب نزل النهاردة';
        var next = new Date(today.getFullYear(), today.getMonth(), payDay);
        if (next.getTime() <= today.getTime()) next = new Date(today.getFullYear(), today.getMonth() + 1, payDay);
        var days = Math.round((next.getTime() - today.getTime()) / 86400000);
        if (days === 1) return 'فاضل يوم على المرتب';
        if (days === 2) return 'فاضل يومين على المرتب';
        if (days <= 10) return 'فاضل ' + days + ' أيام على المرتب';
        return 'فاضل ' + days + ' يوم على المرتب';
    }

    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sumFor(list, type, month) {
        return list.reduce(function (t, x) {
            return x.t === type && monthOf(x.d) === month ? t + num(x.a) : t;
        }, 0);
    }

    function byCat(list, month, cats) {
        var rows = cats.map(function (c) { return { id: c.id, name: c.name, total: 0 }; });
        list.forEach(function (x) {
            if (x.t !== 'exp' || monthOf(x.d) !== month) return;
            for (var i = 0; i < rows.length; i++) {
                if (rows[i].id === x.c) { rows[i].total += num(x.a); return; }
            }
        });
        return rows.sort(function (a, b) { return b.total - a.total; });
    }

    function bySrc(list, month, srcs) {
        var rows = srcs.map(function (c) { return { id: c.id, name: c.name, total: 0 }; });
        list.forEach(function (x) {
            if (x.t !== 'inc' || monthOf(x.d) !== month) return;
            for (var i = 0; i < rows.length; i++) {
                if (rows[i].id === x.c) { rows[i].total += num(x.a); return; }
            }
        });
        return rows.sort(function (a, b) { return b.total - a.total; });
    }

    function nameOf(list, id) {
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].name;
        return 'بند محذوف';
    }

    function stocksValue(stocks) {
        var value = 0, cost = 0;
        stocks.forEach(function (x) {
            value += num(x.qty) * num(x.price);
            cost += num(x.qty) * num(x.buy);
        });
        return { value: value, cost: cost, pl: value - cost };
    }

    window.H = {
        pad2: pad2, curMonth: curMonth, todayISO: todayISO, monthOf: monthOf, addMonths: addMonths,
        num: num, fmtNum: fmtNum, egp: egp, egpSigned: egpSigned, plText: plText,
        monthLabel: monthLabel, monthShort: monthShort, dayLabel: dayLabel,
        parseAmount: parseAmount, uid: uid, paydayFact: paydayFact, esc: esc,
        sumFor: sumFor, byCat: byCat, bySrc: bySrc, nameOf: nameOf, stocksValue: stocksValue
    };
})();
