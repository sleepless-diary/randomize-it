// ============================================================
// 随机应变 / Randomize It v4 — AE 统一随机工具（随机图层 / 随机运动 / 色盘）
// 单文件 / ScriptUI Panel / ExtendScript ES3
// ============================================================
(function (thisObj) {
    var TEST_MODE = ($.global.RL_TEST_MODE === true);
    var TEST_UI = ($.global.RL_TEST_UI === true);
    var SETTINGS_GROUP = "RandomizeIt";
    if ((TEST_MODE || TEST_UI) && $.global.RL_TEST_SETTINGS_GROUP) {
        SETTINGS_GROUP = String($.global.RL_TEST_SETTINGS_GROUP);
    }
    var VERSION = "4.2.0";

    var DIR_ITEMS = ["随机±", "只加", "只减", "交替", "反交替"];
    var DIR_VALUES = ["random", "plus", "minus", "alt", "altRev"];
    var AXIS_ITEMS = ["分别", "统一", "单轴"];
    var AXIS_VALUES = ["separate", "uniform", "single"];
    var ACTION_VALUES = ["static", "keys", "newkey"];
    var ACTION_ITEMS = ["静态值", "选中关键帧", "新建关键帧"];
    var CAT_ORDER = ["pos", "rot", "scale", "opa", "fill", "stroke"];
    var PAL_MODE_VALUES = ["mono", "analog", "comp", "split", "triad", "mix"];
    var PAL_MODE_LABELS = ["单色", "邻近", "互补", "分裂", "三角", "混合"];
    var PAL_PRESET_NAMES = ["自由", "日系软涂", "莫兰迪", "赛博霓虹", "复古胶片", "水彩", "暗夜", "森系", "大地色", "黑白灰", "暖阳", "冷雾", "奶油粉彩", "高饱和POP", "厚涂油画"];
    var METHOD_VALUES = ["overlay", "base"];
    var METHOD_ITEMS = ["叠加", "基准+抖动"];
    var QUICK_VALUES = ["pos", "rot", "scale", "opa", "color"];
    var QUICK_ITEMS = ["位置", "旋转", "缩放", "不透明度", "颜色通道"];

    // ============================================================
    // 基础工具
    // ============================================================

    function clamp(v, lo, hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    function isFiniteNum(v) {
        return typeof v === "number" && !isNaN(v) && isFinite(v);
    }

    function numOrZero(s) {
        var v = parseFloat(s);
        if (isNaN(v)) return 0;
        return Math.abs(v);
    }

    function numNonNeg(v, def) {
        var n = parseFloat(v);
        if (isNaN(n)) return def;
        return Math.abs(n);
    }

    function intNonNeg(v, def) {
        var n = parseInt(v, 10);
        if (isNaN(n)) return def;
        return Math.abs(n);
    }

    function trimStr(s) {
        s = String(s);
        var a = 0, b = s.length;
        while (a < b && (s.charAt(a) === " " || s.charAt(a) === "\t" || s.charAt(a) === "\r" || s.charAt(a) === "\n")) a++;
        while (b > a && (s.charAt(b - 1) === " " || s.charAt(b - 1) === "\t" || s.charAt(b - 1) === "\r" || s.charAt(b - 1) === "\n")) b--;
        return s.substring(a, b);
    }

    function addUnique(arr, value) {
        for (var i = 0; i < arr.length; i++) {
            if (arr[i] === value) return;
        }
        arr.push(value);
    }

    function arrContains(arr, value) {
        for (var i = 0; i < arr.length; i++) {
            if (arr[i] === value) return true;
        }
        return false;
    }

    function copyValue(v) {
        if (v && v instanceof Array) return v.slice();
        return v;
    }

    function deepCopy(v) {
        if (v === null || typeof v !== "object") return v;
        if (v instanceof Array) {
            var a = [];
            for (var i = 0; i < v.length; i++) a.push(deepCopy(v[i]));
            return a;
        }
        var o = {};
        for (var k in v) {
            if (v.hasOwnProperty(k)) o[k] = deepCopy(v[k]);
        }
        return o;
    }

    function isHexColor(s) {
        return typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s);
    }

    function normalizeHex(s) {
        if (!isHexColor(s)) return null;
        return s.toUpperCase();
    }

    // ============================================================
    // 设置存储
    // ============================================================

    function getSettingRaw(key) {
        try {
            if (app.settings.haveSetting(SETTINGS_GROUP, key)) {
                var v = app.settings.getSetting(SETTINGS_GROUP, key);
                if (v !== undefined && v !== null) return String(v);
            }
        } catch (e) {}
        return null;
    }

    function saveSetting(key, val) {
        try {
            app.settings.saveSetting(SETTINGS_GROUP, key, String(val));
        } catch (e) {}
    }

    // ============================================================
    // 自写序列化（不依赖宿主 JSON）
    // ============================================================

    function jsonEscape(s) {
        s = String(s);
        var out = "\"";
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            var code = s.charCodeAt(i);
            if (c === "\"") out += "\\\"";
            else if (c === "\\") out += "\\\\";
            else if (c === "\n") out += "\\n";
            else if (c === "\r") out += "\\r";
            else if (c === "\t") out += "\\t";
            else if (c === "\b") out += "\\b";
            else if (c === "\f") out += "\\f";
            else if (code < 32) {
                var h = code.toString(16);
                while (h.length < 4) h = "0" + h;
                out += "\\u" + h;
            } else {
                out += c;
            }
        }
        return out + "\"";
    }

    function serialize(v) {
        if (v === null || typeof v === "undefined") return "null";
        var t = typeof v;
        if (t === "number") {
            if (!isFinite(v)) return "null";
            return String(v);
        }
        if (t === "boolean") return v ? "true" : "false";
        if (t === "string") return jsonEscape(v);
        if (v instanceof Array) {
            var a = [];
            for (var i = 0; i < v.length; i++) a.push(serialize(v[i]));
            return "[" + a.join(",") + "]";
        }
        if (t === "object") {
            var parts = [];
            for (var k in v) {
                if (!v.hasOwnProperty(k)) continue;
                if (typeof v[k] === "undefined" || typeof v[k] === "function") continue;
                parts.push(jsonEscape(k) + ":" + serialize(v[k]));
            }
            return "{" + parts.join(",") + "}";
        }
        return "null";
    }

    function parseJson(text) {
        var s = String(text);
        var i = 0;
        var n = s.length;

        function fail(msg) {
            throw new Error("JSON 解析失败: " + msg + " @" + i);
        }
        function skipWs() {
            while (i < n) {
                var c = s.charAt(i);
                if (c === " " || c === "\t" || c === "\n" || c === "\r") i++;
                else break;
            }
        }
        function parseString() {
            if (s.charAt(i) !== "\"") fail("字符串应以引号开始");
            i++;
            var out = "";
            while (i < n) {
                var c = s.charAt(i);
                if (c === "\"") { i++; return out; }
                if (c === "\\") {
                    i++;
                    if (i >= n) fail("转义不完整");
                    var e = s.charAt(i);
                    if (e === "\"") out += "\"";
                    else if (e === "\\") out += "\\";
                    else if (e === "/") out += "/";
                    else if (e === "n") out += "\n";
                    else if (e === "r") out += "\r";
                    else if (e === "t") out += "\t";
                    else if (e === "b") out += "\b";
                    else if (e === "f") out += "\f";
                    else if (e === "u") {
                        var hex = s.substring(i + 1, i + 5);
                        if (hex.length < 4) fail("unicode 转义不完整");
                        out += String.fromCharCode(parseInt(hex, 16));
                        i += 4;
                    } else {
                        fail("未知转义 " + e);
                    }
                    i++;
                } else {
                    out += c;
                    i++;
                }
            }
            fail("字符串未结束");
            return out;
        }
        function parseNumber() {
            var start = i;
            while (i < n) {
                var c = s.charAt(i);
                if ("0123456789+-.eE".indexOf(c) >= 0) i++;
                else break;
            }
            if (i === start) fail("数字为空");
            var num = parseFloat(s.substring(start, i));
            if (isNaN(num) || !isFinite(num)) fail("无效数字");
            return num;
        }
        function parseValue() {
            skipWs();
            if (i >= n) fail("意外结束");
            var c = s.charAt(i);
            if (c === "\"") return parseString();
            if (c === "[") {
                i++;
                var arr = [];
                skipWs();
                if (s.charAt(i) === "]") { i++; return arr; }
                while (true) {
                    arr.push(parseValue());
                    skipWs();
                    if (s.charAt(i) === ",") { i++; continue; }
                    if (s.charAt(i) === "]") { i++; return arr; }
                    fail("数组缺少 ]");
                }
            }
            if (c === "{") {
                i++;
                var obj = {};
                skipWs();
                if (s.charAt(i) === "}") { i++; return obj; }
                while (true) {
                    skipWs();
                    var key = parseString();
                    skipWs();
                    if (s.charAt(i) !== ":") fail("对象缺少 :");
                    i++;
                    obj[key] = parseValue();
                    skipWs();
                    if (s.charAt(i) === ",") { i++; continue; }
                    if (s.charAt(i) === "}") { i++; return obj; }
                    fail("对象缺少 }");
                }
            }
            if (s.substring(i, i + 4) === "true") { i += 4; return true; }
            if (s.substring(i, i + 5) === "false") { i += 5; return false; }
            if (s.substring(i, i + 4) === "null") { i += 4; return null; }
            return parseNumber();
        }

        var result = parseValue();
        skipWs();
        if (i < n) fail("末尾有多余内容");
        return result;
    }

    // ============================================================
    // 随机引擎（xorshift32）
    // ============================================================

    function RNG(seed) {
        var s = (seed >>> 0);
        if (s === 0) s = 0x9E3779B9;
        this.state = s;
    }

    RNG.prototype.next = function () {
        var x = this.state;
        x ^= x << 13;
        x >>>= 0;
        x ^= x >>> 17;
        x ^= x << 5;
        x >>>= 0;
        this.state = x;
        return x / 4294967296;
    };

    function newSeed() {
        var r = Math.floor(Math.random() * 4294967294) + 1;
        r = r % 4294967295;
        if (r === 0) r = 2468135;
        return r >>> 0;
    }

    function mixSeed(seed, salt) {
        var x = ((seed >>> 0) ^ (salt >>> 0)) >>> 0;
        if (x === 0) x = 0x9E3779B9;
        for (var i = 0; i < 6; i++) {
            x ^= x << 13; x >>>= 0;
            x ^= x >>> 17; x >>>= 0;
            x ^= x << 5; x >>>= 0;
        }
        return x >>> 0;
    }

    function signFor(direction, seq, rng) {
        if (direction === "plus") return 1;
        if (direction === "minus") return -1;
        if (direction === "alt") return (seq % 2 === 0) ? 1 : -1;
        if (direction === "altRev") return (seq % 2 === 0) ? -1 : 1;
        return (rng.next() < 0.5) ? -1 : 1;
    }

    function makeOffset(range, direction, seq, rng) {
        if (!(range > 0)) return 0;
        var sign = signFor(direction, seq, rng);
        return sign * rng.next() * range;
    }

    function nextFrameOffset(direction, rangeFrames, seq, rng) {
        if (!(rangeFrames > 0)) return 0;
        var sign = signFor(direction, seq, rng);
        var mag = Math.floor(rng.next() * (rangeFrames + 1));
        return sign * mag;
    }

    // ============================================================
    // 色盘引擎（从远控台 palette.js v1.2.0 移植，使用注入的 RNG）
    // ============================================================

    var Palette = (function () {
        function pClamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
        function mod360(h) { return ((h % 360) + 360) % 360; }
        function tri(rng) { return rng() + rng() - 1; }

        function hsl2hex(h, s, l) {
            h = mod360(h); s = pClamp(s, 0, 100); l = pClamp(l, 0, 100);
            var c = (1 - Math.abs(2 * l / 100 - 1)) * s / 100;
            var x = c * (1 - Math.abs((h / 60) % 2 - 1));
            var m = l / 100 - c / 2, r = 0, g = 0, b = 0;
            if (h < 60) { r = c; g = x; }
            else if (h < 120) { r = x; g = c; }
            else if (h < 180) { g = c; b = x; }
            else if (h < 240) { g = x; b = c; }
            else if (h < 300) { r = x; b = c; }
            else { r = c; b = x; }
            function f(v) {
                var n = Math.round((v + m) * 255);
                n = pClamp(n, 0, 255);
                return ("0" + n.toString(16)).slice(-2);
            }
            return ("#" + f(r) + f(g) + f(b)).toUpperCase();
        }

        function toRgb(hex) {
            var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
            return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0];
        }

        function hex2hsl(hex) {
            var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
            if (!m) return null;
            var r = parseInt(m[1], 16) / 255, g = parseInt(m[2], 16) / 255, b = parseInt(m[3], 16) / 255;
            var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
            var l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
            if (d > 1e-9) {
                s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
                if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
                else if (mx === g) h = (b - r) / d + 2;
                else h = (r - g) / d + 4;
                h *= 60;
            }
            return { h: mod360(h), s: s * 100, l: l * 100 };
        }

        function srgb2lab(rgb) {
            function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
            var r = lin(rgb[0]), g = lin(rgb[1]), b = lin(rgb[2]);
            var x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
            var y = (r * 0.2126 + g * 0.7152 + b * 0.0722);
            var z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
            function f(t) { return t > 0.008856 ? Math.pow(t, 1 / 3) : (7.787 * t + 16 / 116); }
            var fx = f(x), fy = f(y), fz = f(z);
            return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
        }

        function deltaE(h1, h2) {
            var a = srgb2lab(toRgb(h1)), b = srgb2lab(toRgb(h2));
            var dl = a[0] - b[0], da = a[1] - b[1], db = a[2] - b[2];
            return Math.sqrt(dl * dl + da * da + db * db);
        }

        var NAMES = ["红", "朱红", "橙", "橙黄", "黄", "黄绿", "青绿", "绿", "碧绿", "青", "天青", "蓝", "靛", "紫", "品红", "玫红"];
        function hueName(h) { return NAMES[Math.round(mod360(h) / 22.5) % 16]; }

        var MODES = {
            mono:   [0, 0, 0, 0, 0],
            analog: [-40, -20, 0, 20, 40],
            comp:   [0, 0, 180, 180, 0],
            split:  [0, 150, 210, 165, 195],
            triad:  [0, 120, 240, 60, 180],
            mix:    [0, 28, 56, 180, 208]
        };

        var PRESETS = {
            "自由":     { s: [55, 85], l: [32, 76], lStep: 11, lJitter: 0 },
            "日系软涂": { s: [26, 46], l: [64, 92], lStep: 5,  lJitter: 8 },
            "莫兰迪":   { s: [10, 25], l: [55, 75] },
            "赛博霓虹": { s: [70, 100], l: [45, 65] },
            "复古胶片": { s: [30, 50], l: [40, 60] },
            "水彩":     { s: [15, 35], l: [80, 93] },
            "暗夜":     { s: [40, 60], l: [20, 40] },
            "森系":     { s: [35, 55], l: [45, 65], h: [70, 150] },
            "大地色":   { s: [25, 45], l: [35, 60], h: [15, 50] },
            "黑白灰":   { s: [0, 8], l: [15, 85], lStep: 14, lJitter: 8 },
            "暖阳":     { s: [35, 60], l: [60, 85], h: [25, 60] },
            "冷雾":     { s: [15, 35], l: [55, 80], h: [170, 230] },
            "奶油粉彩": { s: [20, 40], l: [80, 93] },
            "高饱和POP": { s: [85, 100], l: [50, 70] },
            "厚涂油画": { s: [45, 70], l: [30, 60] }
        };

        function pick(lo, hi, bias, strength, rng) {
            var r = (hi <= lo) ? lo : (lo + rng() * (hi - lo));
            if (!bias) return r;
            var spread = (bias.spread == null) ? Math.max(1, (hi - lo) / 2) : bias.spread;
            var c = (bias.c == null) ? (lo + hi) / 2 : bias.c;
            var v = pClamp(c + tri(rng) * spread / 2, lo, hi);
            return r + (v - r) * pClamp(strength, 0, 1);
        }

        function IMP(lo, hi) { return { c: (lo + hi) / 2, spread: Math.max(1, hi - lo) }; }

        function roll(opts, rng) {
            opts = opts || {};
            if (typeof rng !== "function") {
                rng = function () { return Math.random(); };
            }
            var mode = MODES[opts.mode] ? opts.mode : "mix";
            var preset = PRESETS[opts.preset] || PRESETS["自由"];
            var strength = (opts.strength == null) ? 0 : opts.strength;
            var minDE = (opts.minDeltaE == null) ? (mode === "mono" ? 0 : 3) : opts.minDeltaE;
            var bias = opts.bias || {};
            var locked = opts.locked || [];
            var offs = MODES[mode];

            var hBias = bias.h || null;
            if (preset.h && !hBias) hBias = { c: (preset.h[0] + preset.h[1]) / 2, spread: preset.h[1] - preset.h[0] };
            var baseH = hBias
                ? pick(preset.h ? preset.h[0] : 0, preset.h ? preset.h[1] : 360, hBias, strength, rng)
                : rng() * 360;

            var boost = (preset.boost == null) ? 1 : preset.boost;
            var lLo = preset.l[0], lHi = preset.l[1];
            var step = (preset.lStep == null) ? (lHi - lLo) / 5 : preset.lStep;
            var jit = (preset.lJitter == null) ? step : preset.lJitter;
            var out = [];

            for (var i = 0; i < 5; i++) {
                var lk = locked[i];
                if (lk && typeof lk === "object") lk = lk.hex;
                if (lk) {
                    out.push(isHexColor(lk) ? lk.toUpperCase() : (PresetsFallback(preset).hex || "#000000"));
                    continue;
                }
                var h = mod360(baseH + offs[i]);
                var base = lLo + i * step;
                var lo2 = base, hi2 = Math.min(base + jit, lHi);
                var hex = null, tries = 0;
                while (tries < 12) {
                    tries++;
                    var s = pClamp(pick(preset.s[0], preset.s[1], bias.s || IMP(preset.s[0], preset.s[1]), strength, rng) * boost, 0, 100);
                    var l = pClamp(pick(lo2, hi2, bias.l || IMP(lo2, hi2), strength, rng), 0, 93);
                    hex = hsl2hex(h, s, l);
                    var ok = true;
                    if (minDE > 0) {
                        for (var j = 0; j < out.length; j++) {
                            if (deltaE(hex, out[j]) < minDE) { ok = false; break; }
                        }
                    }
                    if (ok) break;
                }
                out.push(hex);
            }

            var result = [];
            for (var q = 0; q < out.length; q++) {
                var hx = out[q];
                var c = hex2hsl(hx) || { h: 0, s: 0, l: 0 };
                result.push({ hex: hx, h: Math.round(c.h), s: Math.round(c.s), l: Math.round(c.l), name: hueName(c.h), mode: mode });
            }
            return result;
        }

        function PresetsFallback() {
            return { hex: hsl2hex(0, 0, 0) };
        }

        return {
            version: "1.2.0",
            hsl2hex: hsl2hex,
            hex2hsl: hex2hsl,
            toRgb: toRgb,
            deltaE: deltaE,
            hueName: hueName,
            MODES: MODES,
            PRESETS: PRESETS,
            roll: roll
        };
    })();

    function rollPalette(cfg) {
        var pal = cfg.palette;
        var group = pal.group >>> 0;
        var derived = mixSeed(cfg.seed, (group * 40503 + 17) >>> 0);
        var rng = new RNG(derived);
        var bias = null;
        if (pal.hueMode === "fixed") bias = { h: { c: pal.hue, spread: 24 } };
        var opts = {
            mode: pal.mode,
            preset: pal.preset,
            strength: pal.strength,
            locked: pal.locked,
            bias: bias
        };
        var cols = Palette.roll(opts, function () { return rng.next(); });
        var hexes = [];
        for (var i = 0; i < cols.length; i++) hexes.push(cols[i].hex);
        return hexes;
    }

    function ensurePaletteColors(cfg) {
        var cols = cfg.palette.colors;
        var ok = (cols instanceof Array && cols.length === 5);
        if (ok) {
            for (var i = 0; i < 5; i++) {
                if (!isHexColor(cols[i])) { ok = false; break; }
            }
        }
        if (!ok) {
            cfg.palette.colors = rollPalette(cfg);
        }
        return cfg.palette.colors;
    }

    function paletteRollNow(cfg, advance) {
        if (advance) {
            var g = cfg.palette.group + 1;
            if (g > 2000000000 || g < 0) g = 0;
            cfg.palette.group = g;
        }
        cfg.palette.colors = rollPalette(cfg);
        return cfg.palette.colors;
    }

    // ============================================================
    // 配置与配方预设持久化
    // ============================================================

    function loadConfigFromSettings() {
        var raw = getSettingRaw("v4_config");
        if (raw) {
            try { return normalizeConfig(parseJson(raw)); } catch (e) {}
        }
        return makeDefaultConfig();
    }

    function saveConfigToSettings(cfg) {
        saveSetting("v4_config", serialize(cfg));
    }

    function emptyPresetStore() {
        return { version: 1, items: [] };
    }

    function loadPresetStore() {
        var raw = getSettingRaw("v4_presets");
        if (raw) {
            try {
                var o = parseJson(raw);
                if (o && o.items instanceof Array) {
                    var store = emptyPresetStore();
                    for (var i = 0; i < o.items.length; i++) {
                        var it = o.items[i];
                        if (!it || typeof it.name !== "string") continue;
                        store.items.push({ name: it.name, config: normalizeConfig(it.config) });
                    }
                    return store;
                }
            } catch (e) {}
        }
        return emptyPresetStore();
    }

    function writePresetStore(store) {
        saveSetting("v4_presets", serialize(store));
    }

    function savePreset(name, cfg) {
        name = trimStr(name || "");
        if (!name) return { error: "no-name" };
        var store = loadPresetStore();
        var exists = false;
        for (var i = 0; i < store.items.length; i++) {
            if (store.items[i].name === name) {
                store.items[i].config = normalizeConfig(deepCopy(cfg));
                exists = true;
                break;
            }
        }
        if (!exists) {
            store.items.push({ name: name, config: normalizeConfig(deepCopy(cfg)) });
        }
        writePresetStore(store);
        return { ok: true, overwritten: exists, store: store };
    }

    function deletePreset(name) {
        var store = loadPresetStore();
        var removed = false;
        var out = [];
        for (var i = 0; i < store.items.length; i++) {
            if (store.items[i].name === name) removed = true;
            else out.push(store.items[i]);
        }
        if (removed) {
            store.items = out;
            writePresetStore(store);
        }
        return { ok: true, removed: removed, store: store };
    }

    // ============================================================
    // 配置
    // ============================================================

    function makeDefaultConfig() {
        return {
            action: "static",
            method: "base",
            allLayers: false,
            seed: 2468135,
            seedFixed: false,
            autoApply: false,
            order: { on: false },
            motion: { restore: false, frames: 20, reverse: false, restoreMode: "original" },
            rows: {
                pos: { on: false, axisMode: "separate", direction: "random", x: 100, y: 100, z: 0, uniformRange: 100 },
                rot: { on: false, axisMode: "separate", direction: "random", x: 15, y: 15, z: 15, uniformRange: 15 },
                scale: { on: false, axisMode: "uniform", direction: "random", x: 10, y: 10, z: 0, uniformRange: 10 },
                opa: { on: false, direction: "random", range: 20 }
            },
            time: {
                duration: { on: false, direction: "random", rangeFrames: 12 },
                start: { on: false, direction: "random", rangeFrames: 8 }
            },
            color: {
                source: "channel",
                channelRange: 50,
                targets: { solid: false, fill: false, stroke: false, text: false },
                assign: "sequence"
            },
            palette: {
                mode: "analog",
                preset: "自由",
                strength: 0,
                hueMode: "auto",
                hue: 200,
                group: 0,
                locked: [null, null, null, null, null],
                colors: []
            }
        };
    }

    function pickEnum(v, values, def) {
        if (typeof v === "string") {
            for (var i = 0; i < values.length; i++) {
                if (values[i] === v) return v;
            }
        }
        return def;
    }

    function normalizeRow(row, s, isOpa) {
        if (!s || typeof s !== "object") return;
        row.on = !!s.on;
        if (isOpa) {
            row.direction = pickEnum(s.direction, DIR_VALUES, "random");
            row.range = numNonNeg(s.range, 20);
            return;
        }
        row.axisMode = pickEnum(s.axisMode, AXIS_VALUES, row.axisMode || "separate");
        row.direction = pickEnum(s.direction, DIR_VALUES, row.direction || "random");
        row.x = numNonNeg(s.x, row.x || 0);
        row.y = numNonNeg(s.y, row.y || 0);
        row.z = numNonNeg(s.z, row.z || 0);
        row.uniformRange = numNonNeg(s.uniformRange, row.uniformRange || 0);
    }

    function normalizeSeed(v, def) {
        var n;
        if (typeof v === "number") n = v;
        else n = parseFloat(v);
        if (isNaN(n) || !isFinite(n)) n = def;
        n = Math.floor(n);
        if (n < 0) n = 0;
        if (n > 4294967295) n = 4294967295;
        return n;
    }

    function normalizeConfig(src) {
        var d = makeDefaultConfig();
        if (!src || typeof src !== "object") return d;
        d.action = pickEnum(src.action, ACTION_VALUES, d.action);
        d.method = (src.method === "overlay") ? "overlay" : "base";
        d.allLayers = !!src.allLayers;
        d.seed = normalizeSeed(src.seed, d.seed);
        d.seedFixed = !!src.seedFixed;
        d.autoApply = !!src.autoApply;
        if (src.order && typeof src.order === "object") d.order.on = !!src.order.on;

        if (src.motion && typeof src.motion === "object") {
            d.motion.restore = !!src.motion.restore;
            d.motion.frames = intNonNeg(src.motion.frames, 20);
            d.motion.reverse = !!src.motion.reverse;
            d.motion.restoreMode = (src.motion.restoreMode === "current") ? "current" : "original";
        }
        if (src.rows && typeof src.rows === "object") {
            normalizeRow(d.rows.pos, src.rows.pos, false);
            normalizeRow(d.rows.rot, src.rows.rot, false);
            normalizeRow(d.rows.scale, src.rows.scale, false);
            normalizeRow(d.rows.opa, src.rows.opa, true);
        }
        if (src.time && typeof src.time === "object") {
            if (src.time.duration && typeof src.time.duration === "object") {
                d.time.duration.on = !!src.time.duration.on;
                d.time.duration.direction = pickEnum(src.time.duration.direction, DIR_VALUES, "random");
                d.time.duration.rangeFrames = intNonNeg(src.time.duration.rangeFrames, 12);
            }
            if (src.time.start && typeof src.time.start === "object") {
                d.time.start.on = !!src.time.start.on;
                d.time.start.direction = pickEnum(src.time.start.direction, DIR_VALUES, "random");
                d.time.start.rangeFrames = intNonNeg(src.time.start.rangeFrames, 8);
            }
        }
        if (src.color && typeof src.color === "object") {
            d.color.source = (src.color.source === "palette") ? "palette" : "channel";
            d.color.channelRange = clamp(numNonNeg(src.color.channelRange, 50), 0, 255);
            if (src.color.targets && typeof src.color.targets === "object") {
                d.color.targets.solid = !!src.color.targets.solid;
                d.color.targets.fill = !!src.color.targets.fill;
                d.color.targets.stroke = !!src.color.targets.stroke;
                d.color.targets.text = !!src.color.targets.text;
            }
            d.color.assign = (src.color.assign === "random") ? "random" : "sequence";
        }
        if (src.palette && typeof src.palette === "object") {
            var p = src.palette;
            d.palette.mode = (Palette.MODES[p.mode]) ? p.mode : "analog";
            d.palette.preset = (Palette.PRESETS[p.preset]) ? p.preset : "自由";
            d.palette.strength = clamp(numNonNeg(p.strength, 0), 0, 1);
            d.palette.hueMode = (p.hueMode === "fixed") ? "fixed" : "auto";
            d.palette.hue = clamp(numNonNeg(p.hue, 200), 0, 360);
            d.palette.group = intNonNeg(p.group, 0);
            if (p.locked instanceof Array) {
                for (var i = 0; i < 5; i++) {
                    var lk = p.locked[i];
                    if (lk && typeof lk === "object") lk = lk.hex;
                    d.palette.locked[i] = isHexColor(lk) ? lk.toUpperCase() : null;
                }
            }
            if (p.colors instanceof Array && p.colors.length === 5) {
                var okc = true;
                var cols = [];
                for (var c = 0; c < 5; c++) {
                    if (!isHexColor(p.colors[c])) { okc = false; break; }
                    cols.push(p.colors[c].toUpperCase());
                }
                if (okc) d.palette.colors = cols;
            }
        }
        return d;
    }

    // ============================================================
    // AE 属性访问与分类
    // ============================================================

    function propPath(prop) {
        var parts = [];
        var cur = prop;
        var guard = 0;
        while (cur && guard < 40) {
            var d = -1;
            try { d = cur.propertyDepth; } catch (e) { break; }
            if (d <= 0) break;
            var nm = "?";
            var idx = "?";
            try { nm = cur.matchName || cur.name || "?"; } catch (e1) {}
            try { idx = String(cur.propertyIndex); } catch (e2) {}
            parts.unshift(nm + "#" + idx);
            try { cur = cur.propertyGroup(1); } catch (e3) { break; }
            guard++;
        }
        return parts.join("/");
    }

    function getPropertyLayer(prop) {
        try {
            var d = prop.propertyDepth;
            return prop.propertyGroup(d);
        } catch (e) {
            return null;
        }
    }

    function classifyPropFull(prop) {
        var mn = "";
        try { mn = prop.matchName || ""; } catch (e) { return null; }
        if (!mn) return null;
        if (mn === "ADBE Position") return { cat: "pos", isArray: true, axis: null };
        if (mn === "ADBE Scale") return { cat: "scale", isArray: true, axis: null };
        if (mn.indexOf("ADBE Position_") === 0) {
            var a = mn.charAt(mn.length - 1);
            if (a === "0") return { cat: "pos", isArray: false, axis: "x" };
            if (a === "1") return { cat: "pos", isArray: false, axis: "y" };
            if (a === "2") return { cat: "pos", isArray: false, axis: "z" };
        }
        if (mn.indexOf("ADBE Scale_") === 0) {
            var b = mn.charAt(mn.length - 1);
            if (b === "0") return { cat: "scale", isArray: false, axis: "x" };
            if (b === "1") return { cat: "scale", isArray: false, axis: "y" };
            if (b === "2") return { cat: "scale", isArray: false, axis: "z" };
        }
        if (mn === "ADBE Rotate X") return { cat: "rot", isArray: false, axis: "x" };
        if (mn === "ADBE Rotate Y") return { cat: "rot", isArray: false, axis: "y" };
        if (mn === "ADBE Rotate Z") return { cat: "rot", isArray: false, axis: "z" };
        if (mn === "ADBE Opacity") return { cat: "opa", isArray: false, axis: "v" };
        if (mn === "ADBE Vector Fill Color") return { cat: "fill", isArray: false, axis: null };
        if (mn === "ADBE Vector Stroke Color") return { cat: "stroke", isArray: false, axis: null };
        return null;
    }

    function categoryLabel(cat) {
        if (cat === "pos") return "位置";
        if (cat === "rot") return "旋转";
        if (cat === "scale") return "缩放";
        if (cat === "opa") return "不透明度";
        if (cat === "fill") return "形状填充";
        if (cat === "stroke") return "形状描边";
        return String(cat);
    }

    function safePropName(prop) {
        try { return prop.name; } catch (e) {}
        try { return prop.matchName; } catch (e2) {}
        return "未命名属性";
    }

    function getTransformProp(layer, matchName) {
        try {
            var tr = layer.property("ADBE Transform Group");
            if (!tr) return null;
            return tr.property(matchName);
        } catch (e) {
            return null;
        }
    }

    function findPropsByMatchName(group, matchName, out) {
        if (!group) return;
        var n = 0;
        try { n = group.numProperties; } catch (e) { return; }
        for (var i = 1; i <= n; i++) {
            var p = null;
            try { p = group.property(i); } catch (e2) { continue; }
            if (!p) continue;
            if (p.matchName === matchName) {
                out.push(p);
                continue;
            }
            if (typeof p.numProperties === "number" && p.numProperties > 0) {
                findPropsByMatchName(p, matchName, out);
            }
        }
    }

    function getShapeColorProps(layer, kind) {
        var out = [];
        try {
            if (layer.matchName !== "ADBE Vector Layer") return out;
            var contents = layer.property("ADBE Root Vectors Group");
            if (!contents) return out;
            findPropsByMatchName(contents, kind === "fill" ? "ADBE Vector Fill Color" : "ADBE Vector Stroke Color", out);
        } catch (e) {}
        return out;
    }

    function isSolidLayer(layer) {
        try {
            var s = layer.source;
            return !!(s && s.mainSource && s.mainSource instanceof SolidSource);
        } catch (e) {
            return false;
        }
    }

    function getTextDocProp(layer) {
        try {
            if (layer.matchName !== "ADBE Text Layer") return null;
            var tp = layer.property("ADBE Text Properties");
            if (!tp) return null;
            return tp.property("ADBE Text Document");
        } catch (e) { return null; }
    }

    function toNumberArray(v) {
        var out = [];
        if (!v) return out;
        var n = 0;
        try { n = v.length; } catch (e) { return out; }
        for (var i = 0; i < n; i++) {
            try { out.push(Number(v[i])); } catch (e2) { out.push(0); }
        }
        return out;
    }

    function readTextFillColor(textProp) {
        try {
            var td = textProp.value;
            if (!td || !td.applyFill) return null;
            return toNumberArray(td.fillColor);
        } catch (e) { return null; }
    }

    function sourceAvailableDuration(layer, comp) {
        try {
            var s = layer.source;
            if (!s) return 0;
            if (s.mainSource instanceof SolidSource) return 0;
            if (s instanceof FootageItem || s instanceof CompItem) {
                var d = s.duration;
                if (d > 0) return d;
            }
        } catch (e) {}
        return 0;
    }

    function axisIndex(axis) {
        if (axis === "x" || axis === "v") return 0;
        if (axis === "y") return 1;
        if (axis === "z") return 2;
        return -1;
    }

    // 返回某行的变换目标：[{prop, isArray, axes:[...]}]
    function rowTargets(layer, kind) {
        var out = [];
        if (kind === "opa") {
            var op = getTransformProp(layer, "ADBE Opacity");
            if (op) out.push({ prop: op, isArray: false, axes: ["v"] });
            return out;
        }
        var is3D = !!layer.threeDLayer;
        if (kind === "rot") {
            if (is3D) {
                var axs = [["x", "ADBE Rotate X"], ["y", "ADBE Rotate Y"], ["z", "ADBE Rotate Z"]];
                for (var a = 0; a < axs.length; a++) {
                    var rp = getTransformProp(layer, axs[a][1]);
                    if (rp) out.push({ prop: rp, isArray: false, axes: [axs[a][0]] });
                }
            } else {
                var rz = getTransformProp(layer, "ADBE Rotate Z");
                if (rz) out.push({ prop: rz, isArray: false, axes: ["z"] });
            }
            return out;
        }
        var mn = (kind === "pos") ? "ADBE Position" : "ADBE Scale";
        var p = getTransformProp(layer, mn);
        if (!p) return out;
        var valid = is3D ? ["x", "y", "z"] : ["x", "y"];
        var sep = false;
        try { sep = p.dimensionsSeparated; } catch (e) {}
        if (sep) {
            for (var j = 0; j < valid.length; j++) {
                var f = null;
                try { f = p.getSeparationFollower(j); } catch (e2) {}
                if (f) out.push({ prop: f, isArray: false, axes: [valid[j]] });
            }
        } else {
            out.push({ prop: p, isArray: true, axes: valid });
        }
        return out;
    }

    // ============================================================
    // 目标层 / 选中关键帧
    // ============================================================

    function getTargetLayers(comp, cfg) {
        var arr = [];
        if (cfg.allLayers) {
            for (var i = 1; i <= comp.numLayers; i++) {
                var l = null;
                try { l = comp.layer(i); } catch (e) {}
                if (l) arr.push(l);
            }
        } else {
            try {
                var sel = comp.selectedLayers || [];
                for (var j = 0; j < sel.length; j++) arr.push(sel[j]);
            } catch (e2) {}
        }
        arr.sort(function (a, b) { return a.index - b.index; });
        return arr;
    }

    function getOrderTargetLayers(comp, cfg) {
        var arr = [];
        if (cfg.action === "keys") {
            try {
                var sel = comp.selectedLayers || [];
                for (var i = 0; i < sel.length; i++) arr.push(sel[i]);
            } catch (e) {}
        } else {
            arr = getTargetLayers(comp, cfg);
        }
        arr.sort(function (a, b) { return a.index - b.index; });
        return arr;
    }

    function getSelectedKeyTargets(comp) {
        var props = [];
        try { props = comp.selectedProperties || []; } catch (e) { props = []; }
        var items = [];
        for (var i = 0; i < props.length; i++) {
            var p = props[i];
            var sk = null;
            try {
                if (typeof p.selectedKeys === "undefined") continue;
                sk = p.selectedKeys;
            } catch (e1) { continue; }
            if (!sk || sk.length === 0) continue;
            var keys = [];
            for (var k = 0; k < sk.length; k++) keys.push(sk[k]);
            keys.sort(function (a, b) { return a - b; });

            var info = classifyPropFull(p);
            var layer = null;
            try { layer = getPropertyLayer(p); } catch (e2) {}
            if (!layer) info = null;
            var is3D = layer ? !!layer.threeDLayer : true;
            if (info) {
                if (info.cat === "rot" && !is3D && info.axis !== "z") info = null;
                if ((info.cat === "pos" || info.cat === "scale") && !info.isArray && info.axis === "z" && !is3D) info = null;
            }
            var axes = null;
            if (info) {
                if (info.cat === "pos" || info.cat === "scale") {
                    if (info.isArray) axes = is3D ? ["x", "y", "z"] : ["x", "y"];
                    else axes = [info.axis];
                } else if (info.cat === "rot") {
                    axes = [info.axis];
                } else if (info.cat === "opa") {
                    axes = ["v"];
                }
            }
            items.push({
                prop: p,
                keys: keys,
                cat: info ? info.cat : null,
                isArray: info ? !!info.isArray : false,
                axis: info ? info.axis : null,
                axes: axes,
                layer: layer,
                propPath: propPath(p)
            });
        }
        return items;
    }

    // ============================================================
    // 基准存储（仅面板会话内）
    // ============================================================

    var baseStore = { sig: "", values: {}, order: [] };

    function compKey(comp) {
        var nm = "";
        try { nm = comp.name; } catch (e) {}
        return String(comp.id) + "|" + nm;
    }

    function layerId(layer) {
        try {
            var id = layer.id;
            if (id !== null && typeof id !== "undefined") return String(id);
        } catch (e) {}
        try { return "i" + layer.index + ":" + layer.name; } catch (e2) { return "?"; }
    }

    function layerKey(layer) {
        return "L" + layerId(layer);
    }

    function roundTime(t) {
        return String(Math.round(t * 1000000) / 1000000);
    }

    function staticAxisKey(comp, layer, kind, prop, axis) {
        return "s|" + compKey(comp) + "|" + layerKey(layer) + "|" + kind + "|" + propPath(prop) + "|" + axis;
    }

    function newkeyAxisKey(comp, layer, kind, prop, axis, t) {
        return "n|" + compKey(comp) + "|t" + roundTime(t) + "|" + layerKey(layer) + "|" + kind + "|" + propPath(prop) + "|" + axis;
    }

    function staticColorKey(comp, layer, cat, prop) {
        return "sc|" + compKey(comp) + "|" + layerKey(layer) + "|" + cat + "|" + propPath(prop);
    }

    function newkeyColorKey(comp, layer, cat, prop, t) {
        return "nc|" + compKey(comp) + "|t" + roundTime(t) + "|" + layerKey(layer) + "|" + cat + "|" + propPath(prop);
    }

    function solidBaseKey(comp, source) {
        return "ss|" + compKey(comp) + "|" + String(source.id);
    }

    function timeBaseKey(comp, layer, field) {
        return "st|" + compKey(comp) + "|" + layerKey(layer) + "|" + field;
    }

    function textBaseKey(comp, layer) {
        return "tx|" + compKey(comp) + "|" + layerKey(layer);
    }

    function keyBaseKey(comp, layer, prop, cat, keyIndex, keyTime) {
        return "k|" + compKey(comp) + "|" + layerKey(layer) + "|" + propPath(prop) + "|" + cat + "|k" + keyIndex + "@" + roundTime(keyTime);
    }

    function baseAxisValue(comp, layer, kind, prop, axis, action, t) {
        var key = (action === "static") ? staticAxisKey(comp, layer, kind, prop, axis) : newkeyAxisKey(comp, layer, kind, prop, axis, t);
        return baseStore.values[key];
    }

    function buildSignature(comp, cfg) {
        var action = cfg.action;
        var parts = ["v1", compKey(comp), action];
        if (action === "keys") {
            var items = getSelectedKeyTargets(comp);
            var list = [];
            for (var i = 0; i < items.length; i++) {
                var it = items[i];
                var lk = it.layer ? layerKey(it.layer) : "no-layer";
                for (var k = 0; k < it.keys.length; k++) {
                    var kt = "";
                    try { kt = roundTime(it.prop.keyTime(it.keys[k])); } catch (e) {}
                    list.push(lk + "|" + it.propPath + "|" + (it.cat || "?") + "|k" + it.keys[k] + "@" + kt);
                }
            }
            list.sort();
            parts.push(list.join(";"));
            if (cfg.order && cfg.order.on) {
                var olayers = getOrderTargetLayers(comp, cfg);
                var oids = [];
                for (var oi = 0; oi < olayers.length; oi++) oids.push(layerId(olayers[oi]));
                oids.sort();
                parts.push("order=" + oids.join(","));
            }
        } else {
            var layers = getTargetLayers(comp, cfg);
            var ll = [];
            for (var j = 0; j < layers.length; j++) ll.push(layerId(layers[j]));
            ll.sort();
            parts.push(ll.join(","));
            if (action === "newkey") parts.push("t=" + roundTime(comp.time));
        }
        return parts.join("||");
    }

    function recordBase(comp, cfg) {
        if (!comp || !(comp instanceof CompItem)) return { error: "no-comp" };
        var action = cfg.action;
        var values = {};
        if (action === "static" || action === "newkey") {
            var layers = getTargetLayers(comp, cfg);
            if (!layers.length) return { error: "no-layers" };
            var t = comp.time;
            for (var i = 0; i < layers.length; i++) {
                var layer = layers[i];
                var kinds = ["pos", "rot", "scale"];
                for (var k = 0; k < kinds.length; k++) {
                    var kind = kinds[k];
                    var targets = rowTargets(layer, kind);
                    for (var a = 0; a < targets.length; a++) {
                        var tg = targets[a];
                        var v = null;
                        try { v = (action === "newkey") ? tg.prop.valueAtTime(t, false) : tg.prop.value; } catch (e) {}
                        if (v === null || typeof v === "undefined") continue;
                        if (tg.isArray) {
                            for (var ai = 0; ai < tg.axes.length; ai++) {
                                var axis = tg.axes[ai];
                                var aiIdx = axisIndex(axis);
                                if (aiIdx >= 0 && aiIdx < v.length) {
                                    var key = (action === "static") ? staticAxisKey(comp, layer, kind, tg.prop, axis) : newkeyAxisKey(comp, layer, kind, tg.prop, axis, t);
                                    values[key] = v[aiIdx];
                                }
                            }
                        } else {
                            var key2 = (action === "static") ? staticAxisKey(comp, layer, kind, tg.prop, tg.axes[0]) : newkeyAxisKey(comp, layer, kind, tg.prop, tg.axes[0], t);
                            values[key2] = v;
                        }
                    }
                }
                // 不透明度
                var opas = rowTargets(layer, "opa");
                for (var o = 0; o < opas.length; o++) {
                    try {
                        var ov = (action === "newkey") ? opas[o].prop.valueAtTime(t, false) : opas[o].prop.value;
                        if (ov !== null && typeof ov !== "undefined") {
                            var okey = (action === "static") ? staticAxisKey(comp, layer, "opa", opas[o].prop, "v") : newkeyAxisKey(comp, layer, "opa", opas[o].prop, "v", t);
                            values[okey] = ov;
                        }
                    } catch (e3) {}
                }
                // 形状颜色
                var cats = ["fill", "stroke"];
                for (var c = 0; c < cats.length; c++) {
                    var props = getShapeColorProps(layer, cats[c]);
                    for (var p = 0; p < props.length; p++) {
                        try {
                            var cv = (action === "newkey") ? props[p].valueAtTime(t, false) : props[p].value;
                            if (cv === null || typeof cv === "undefined") continue;
                            var ckey = (action === "static") ? staticColorKey(comp, layer, cats[c], props[p]) : newkeyColorKey(comp, layer, cats[c], props[p], t);
                            values[ckey] = copyValue(cv);
                        } catch (e4) {}
                    }
                }
                if (action === "static") {
                    // 纯色源（仅一份）
                    if (isSolidLayer(layer)) {
                        try {
                            var src = layer.source;
                            var skey = solidBaseKey(comp, src);
                            if (typeof values[skey] === "undefined") values[skey] = copyValue(src.mainSource.color);
                        } catch (e5) {}
                    }
                    // 时间
                    try {
                        values[timeBaseKey(comp, layer, "start")] = layer.startTime;
                        values[timeBaseKey(comp, layer, "in")] = layer.inPoint;
                        values[timeBaseKey(comp, layer, "out")] = layer.outPoint;
                    } catch (e6) {}
                    try {
                        var txtProp = getTextDocProp(layer);
                        if (txtProp) {
                            var txtColor = readTextFillColor(txtProp);
                            if (txtColor) values[textBaseKey(comp, layer)] = txtColor;
                        }
                    } catch (e6b) {}
                }
            }
        } else if (action === "keys") {
            var keys = getSelectedKeyTargets(comp);
            var any = false;
            for (var q = 0; q < keys.length; q++) {
                var item = keys[q];
                if (!item.cat || !item.layer) continue;
                any = true;
                for (var kk = 0; kk < item.keys.length; kk++) {
                    var ki = item.keys[kk];
                    try {
                        var kt = item.prop.keyTime(ki);
                        var kv = item.prop.keyValue(ki);
                        values[keyBaseKey(comp, item.layer, item.prop, item.cat, ki, kt)] = copyValue(kv);
                    } catch (e7) {}
                }
            }
            if (!any) return { error: "no-keys" };
        } else {
            return { error: "bad-action" };
        }
        var orderLayers = getOrderTargetLayers(comp, cfg);
        var orderIds = [];
        for (var oi = 0; oi < orderLayers.length; oi++) orderIds.push(layerId(orderLayers[oi]));
        baseStore.order = orderIds;
        baseStore.sig = buildSignature(comp, cfg);
        baseStore.values = values;
        return { ok: true };
    }

    function baseCovers(comp, cfg) {
        if (cfg.method !== "base") return true;
        var action = cfg.action;
        var t = comp.time;
        if (action === "static" || action === "newkey") {
            var layers = getTargetLayers(comp, cfg);
            for (var i = 0; i < layers.length; i++) {
                var layer = layers[i];
                var kinds = ["pos", "rot", "scale"];
                for (var k = 0; k < kinds.length; k++) {
                    var targets = rowTargets(layer, kinds[k]);
                    for (var a = 0; a < targets.length; a++) {
                        var tg = targets[a];
                        for (var ax = 0; ax < tg.axes.length; ax++) {
                            if (typeof baseAxisValue(comp, layer, kinds[k], tg.prop, tg.axes[ax], action, t) === "undefined") return false;
                        }
                    }
                }
                var opas = rowTargets(layer, "opa");
                for (var o = 0; o < opas.length; o++) {
                    if (typeof baseAxisValue(comp, layer, "opa", opas[o].prop, "v", action, t) === "undefined") return false;
                }
                var cats = ["fill", "stroke"];
                for (var c = 0; c < cats.length; c++) {
                    var props = getShapeColorProps(layer, cats[c]);
                    for (var p = 0; p < props.length; p++) {
                        var ckey = (action === "static") ? staticColorKey(comp, layer, cats[c], props[p]) : newkeyColorKey(comp, layer, cats[c], props[p], t);
                        if (typeof baseStore.values[ckey] === "undefined") return false;
                    }
                }
                if (action === "static") {
                    if (isSolidLayer(layer)) {
                        try {
                            var src = layer.source;
                            if (typeof baseStore.values[solidBaseKey(comp, src)] === "undefined") return false;
                        } catch (e) {}
                    }
                    if (typeof baseStore.values[timeBaseKey(comp, layer, "start")] === "undefined" ||
                        typeof baseStore.values[timeBaseKey(comp, layer, "in")] === "undefined" ||
                        typeof baseStore.values[timeBaseKey(comp, layer, "out")] === "undefined") return false;
                    var tdpCov = getTextDocProp(layer);
                    if (tdpCov) {
                        var tcCov = readTextFillColor(tdpCov);
                        if (tcCov && typeof baseStore.values[textBaseKey(comp, layer)] === "undefined") return false;
                    }
                }
            }
        } else if (action === "keys") {
            var items = getSelectedKeyTargets(comp);
            for (var q = 0; q < items.length; q++) {
                var item = items[q];
                if (!item.cat || !item.layer) continue;
                for (var kk = 0; kk < item.keys.length; kk++) {
                    var ki = item.keys[kk];
                    try {
                        var kt = item.prop.keyTime(ki);
                        if (typeof baseStore.values[keyBaseKey(comp, item.layer, item.prop, item.cat, ki, kt)] === "undefined") return false;
                    } catch (e2) { return false; }
                }
            }
        }
        if (cfg.order && cfg.order.on) {
            if (!(baseStore.order instanceof Array)) return false;
            var curOrder = getOrderTargetLayers(comp, cfg);
            var bIds = [], cIds = [];
            for (var bi = 0; bi < baseStore.order.length; bi++) bIds.push(String(baseStore.order[bi]));
            for (var ci = 0; ci < curOrder.length; ci++) cIds.push(layerId(curOrder[ci]));
            bIds.sort();
            cIds.sort();
            if (bIds.length !== cIds.length || bIds.join(",") !== cIds.join(",")) return false;
        }
        return true;
    }

    function getBaseStatus(comp, cfg) {
        if (!comp || !(comp instanceof CompItem)) return "none";
        if (cfg.method === "overlay") return "unused";
        if (!baseStore.sig) return "none";
        if (baseStore.sig !== buildSignature(comp, cfg)) return "stale";
        if (!baseCovers(comp, cfg)) return "stale";
        return "ok";
    }

    // ============================================================
    // 统计
    // ============================================================

    function newStats() {
        return {
            error: "",
            applied: 0,
            keys: 0,
            restoreKeys: 0,
            timeChanges: 0,
            orderChanges: 0,
            orderLayers: 0,
            touchedLayers: 0,
            touchedProps: 0,
            skippedKeys: 0,
            skippedDisabled: 0,
            skippedUnsupported: 0,
            skippedLocked: 0,
            clamped: 0,
            errors: 0,
            skippedDisabledCategories: [],
            skippedUnsupportedNames: []
        };
    }

    // ============================================================
    // 行随机化（静态值 / 新建关键帧）
    // ============================================================

    function applyOffsetToItem(item, kind, axis, offset) {
        if (item.isArray) {
            var idx = axisIndex(axis);
            if (idx < 0 || idx >= item.value.length) return;
            if (kind === "scale") item.value[idx] = item.value[idx] * (1 + offset / 100);
            else item.value[idx] = item.value[idx] + offset;
        } else {
            if (kind === "scale") item.value = item.value * (1 + offset / 100);
            else item.value = item.value + offset;
        }
    }

    function computeRowValues(comp, layer, kind, row, cfg, seq, rng, action, t, stats) {
        if (!row || !row.on) return null;
        if (kind === "opa") {
            if (!(row.range > 0)) return null;
        } else {
            var preMode = row.axisMode || "separate";
            if (preMode === "uniform") {
                if (!(row.uniformRange > 0)) return null;
            } else {
                if (!(row.x > 0 || row.y > 0 || row.z > 0)) return null;
            }
        }
        var targets = rowTargets(layer, kind);
        if (!targets.length) return null;
        var baseMode = (cfg.method === "base");
        var items = [];
        var i, a;
        for (i = 0; i < targets.length; i++) {
            var tg = targets[i];
            if (action === "static") {
                var nk = 0;
                try { nk = tg.prop.numKeys; } catch (e0) { nk = 0; }
                if (nk > 0) {
                    if (stats) stats.skippedKeys++;
                    continue;
                }
            }
            var raw = null;
            try {
                raw = (action === "newkey") ? tg.prop.valueAtTime(t, false) : tg.prop.value;
            } catch (e) { raw = null; }
            if (raw === null || typeof raw === "undefined") return { error: "prop" };
            var val;
            if (baseMode) {
                if (tg.isArray) {
                    if (!(raw instanceof Array)) return { error: "prop" };
                    val = raw.slice();
                    for (a = 0; a < tg.axes.length; a++) {
                        var bv = baseAxisValue(comp, layer, kind, tg.prop, tg.axes[a], action, t);
                        if (typeof bv === "undefined") return { missingBase: true };
                        var idx = axisIndex(tg.axes[a]);
                        if (idx >= 0 && idx < val.length) val[idx] = bv;
                    }
                } else {
                    var bv2 = baseAxisValue(comp, layer, kind, tg.prop, tg.axes[0], action, t);
                    if (typeof bv2 === "undefined") return { missingBase: true };
                    val = bv2;
                }
            } else {
                val = (raw instanceof Array) ? raw.slice() : raw;
            }
            items.push({
                prop: tg.prop,
                isArray: tg.isArray,
                axes: tg.axes,
                value: val,
                raw: raw
            });
        }
        if (items.length === 0) return null;

        if (kind === "opa") {
            var r = row.range * 1;
            for (i = 0; i < items.length; i++) {
                var off = makeOffset(r, row.direction, seq, rng);
                items[i].value = clamp(items[i].value + off, 0, 100);
            }
            return { items: items };
        }
        var mode = row.axisMode || "separate";
        if (mode === "uniform") {
            var ur = row.uniformRange * 1;
            var offU = makeOffset(ur, row.direction, seq, rng);
            for (i = 0; i < items.length; i++) {
                for (a = 0; a < items[i].axes.length; a++) {
                    applyOffsetToItem(items[i], kind, items[i].axes[a], offU);
                }
            }
            return { items: items };
        }
        var active = [];
        for (i = 0; i < items.length; i++) {
            for (a = 0; a < items[i].axes.length; a++) {
                var ax = items[i].axes[a];
                if (row[ax] > 0) active.push({ item: items[i], axis: ax });
            }
        }
        if (!active.length) return null;
        if (mode === "single") {
            var pick = Math.floor(rng.next() * active.length);
            if (pick >= active.length) pick = active.length - 1;
            var chosen = active[pick];
            var offS = makeOffset(row[chosen.axis], row.direction, seq, rng);
            applyOffsetToItem(chosen.item, kind, chosen.axis, offS);
            return { items: items };
        }
        for (i = 0; i < active.length; i++) {
            var ac = active[i];
            var off2 = makeOffset(row[ac.axis], row.direction, seq, rng);
            applyOffsetToItem(ac.item, kind, ac.axis, off2);
        }
        return { items: items };
    }

    function applyRowStatic(comp, layer, kind, cfg, seq, rng, stats) {
        var res = computeRowValues(comp, layer, kind, cfg.rows[kind], cfg, seq, rng, "static", 0, stats);
        if (!res) return;
        if (res.missingBase) { stats.errors++; return; }
        if (res.error) { stats.errors++; return; }
        var items = res.items;
        for (var i = 0; i < items.length; i++) {
            try {
                items[i].prop.setValue(items[i].value);
                stats.applied++;
            } catch (e) { stats.errors++; }
        }
    }

    function applyRowNewKey(comp, layer, kind, cfg, seq, rng, stats, t, rt, restore, restoreMode) {
        var res = computeRowValues(comp, layer, kind, cfg.rows[kind], cfg, seq, rng, "newkey", t, stats);
        if (!res) return;
        if (res.missingBase) { stats.errors++; return; }
        if (res.error) { stats.errors++; return; }
        var items = res.items;
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            try {
                var preNow = item.raw;
                if (restore) {
                    var preRestore = item.prop.valueAtTime(rt, false);
                    var rv = (restoreMode === "current") ? copyValue(preNow) : copyValue(preRestore);
                    item.prop.setValueAtTime(rt, rv);
                    stats.restoreKeys++;
                }
                item.prop.setValueAtTime(t, item.value);
                stats.keys++;
                stats.applied++;
            } catch (e) { stats.errors++; }
        }
    }

    // ============================================================
    // 颜色
    // ============================================================

    function randomizeColorValue(v, range, rng) {
        var out = copyValue(v);
        if (!(out instanceof Array)) out = [out, out, out, 1];
        for (var i = 0; i < 3 && i < out.length; i++) {
            out[i] = clamp(out[i] + (rng.next() * 2 - 1) * range / 255, 0, 1);
        }
        return out;
    }

    function applyPaletteToColor(src, rgb) {
        var out = copyValue(src);
        if (!(out instanceof Array)) out = [rgb[0], rgb[1], rgb[2], 1];
        out[0] = rgb[0];
        out[1] = rgb[1];
        out[2] = rgb[2];
        if (out.length > 3) {
            if (typeof out[3] !== "number") out[3] = 1;
        }
        return out;
    }

    function makePaletteContext(cfg) {
        return {
            doneSolid: {},
            seq: 0,
            assignRng: new RNG(mixSeed(cfg.seed, 0xA5A5A5A5)),
            layerColors: {}
        };
    }

    function paletteLayerRgb(cfg, pctx, layer) {
        var key = layerId(layer);
        if (pctx.layerColors[key]) return pctx.layerColors[key];
        var cols = ensurePaletteColors(cfg);
        var idx;
        if (cfg.color.assign === "random") {
            idx = Math.floor(pctx.assignRng.next() * 5);
            if (idx > 4) idx = 4;
        } else {
            idx = pctx.seq % 5;
            pctx.seq++;
        }
        var rgb = Palette.toRgb(cols[idx]);
        var out = [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];
        pctx.layerColors[key] = out;
        return out;
    }

    function applyLayerColorsStatic(comp, layer, cfg, pctx, rng, stats) {
        var c = cfg.color;
        var targets = c.targets || {};
        var usePalette = (c.source === "palette");
        var baseMode = (cfg.method === "base");
        var range = c.channelRange * 1;
        if (!usePalette && !(range > 0)) return;

        var solidSrc = null;
        var solidWork = false;
        if (targets.solid && isSolidLayer(layer)) {
            try {
                solidSrc = layer.source;
                if (!pctx.doneSolid[String(solidSrc.id)]) solidWork = true;
            } catch (e) {}
        }
        var fillProps = targets.fill ? getShapeColorProps(layer, "fill") : [];
        var strokeProps = targets.stroke ? getShapeColorProps(layer, "stroke") : [];
        var workFills = [], workStrokes = [];
        var skippedKeyed = 0;
        var i;
        for (i = 0; i < fillProps.length; i++) {
            try {
                if (fillProps[i].numKeys > 0) { skippedKeyed++; continue; }
            } catch (e1) { continue; }
            workFills.push(fillProps[i]);
        }
        for (i = 0; i < strokeProps.length; i++) {
            try {
                if (strokeProps[i].numKeys > 0) { skippedKeyed++; continue; }
            } catch (e2) { continue; }
            workStrokes.push(strokeProps[i]);
        }
        var textProp = null;
        if (targets.text) {
            var tdp = getTextDocProp(layer);
            if (tdp) {
                var tkeys = 0;
                try { tkeys = tdp.numKeys; } catch (etk) {}
                if (tkeys > 0) skippedKeyed++;
                else if (readTextFillColor(tdp)) textProp = tdp;
            }
        }
        if (skippedKeyed > 0) stats.skippedKeys += skippedKeyed;
        if (!solidWork && workFills.length === 0 && workStrokes.length === 0 && !textProp) return;

        var palRgb = usePalette ? paletteLayerRgb(cfg, pctx, layer) : null;

        if (solidWork && solidSrc) {
            try {
                var sid = String(solidSrc.id);
                var oldS = baseMode ? baseStore.values[solidBaseKey(comp, solidSrc)] : copyValue(solidSrc.mainSource.color);
                if (baseMode && typeof oldS === "undefined") {
                    stats.errors++;
                } else {
                    var newS;
                    if (usePalette) newS = applyPaletteToColor(oldS, palRgb);
                    else newS = randomizeColorValue(oldS, range, rng);
                    solidSrc.mainSource.color = newS;
                    pctx.doneSolid[sid] = true;
                    stats.applied++;
                }
            } catch (e3) { stats.errors++; }
        }

        var cats = [["fill", workFills], ["stroke", workStrokes]];
        for (var ci = 0; ci < cats.length; ci++) {
            var cat = cats[ci][0];
            var list = cats[ci][1];
            for (var q = 0; q < list.length; q++) {
                var prop = list[q];
                try {
                    var oldC;
                    if (baseMode) {
                        oldC = baseStore.values[staticColorKey(comp, layer, cat, prop)];
                        if (typeof oldC === "undefined") { stats.errors++; continue; }
                    } else {
                        oldC = copyValue(prop.value);
                    }
                    var newC;
                    if (usePalette) newC = applyPaletteToColor(oldC, palRgb);
                    else newC = randomizeColorValue(oldC, range, rng);
                    prop.setValue(newC);
                    stats.applied++;
                } catch (e4) { stats.errors++; }
            }
        }

        if (textProp) {
            try {
                var tdoc = textProp.value;
                var curTxt = readTextFillColor(textProp);
                if (!tdoc || !curTxt) {
                    // text has no readable fill; treat as no-op
                } else {
                    var oldTxt = baseMode ? baseStore.values[textBaseKey(comp, layer)] : curTxt;
                    if (baseMode && typeof oldTxt === "undefined") {
                        stats.errors++;
                    } else {
                        var newTxt;
                        if (usePalette) newTxt = applyPaletteToColor(oldTxt, palRgb);
                        else newTxt = randomizeColorValue(oldTxt, range, rng);
                        tdoc.fillColor = [newTxt[0], newTxt[1], newTxt[2]];
                        textProp.setValue(tdoc);
                        stats.applied++;
                    }
                }
            } catch (e5) { stats.errors++; }
        }
    }

    function applyLayerColorsNewkey(comp, layer, cfg, pctx, t, rt, restore, restoreMode, rng, stats) {
        var c = cfg.color;
        var targets = c.targets || {};
        var range = c.channelRange * 1;
        var usePalette = (c.source === "palette");
        if (!usePalette && !(range > 0)) return;
        var baseMode = (cfg.method === "base");
        var palRgb = null;
        var cats = ["fill", "stroke"];
        for (var ci = 0; ci < cats.length; ci++) {
            var cat = cats[ci];
            if (!targets[cat]) continue;
            var props = getShapeColorProps(layer, cat);
            for (var i = 0; i < props.length; i++) {
                var prop = props[i];
                try {
                    var preNow = prop.valueAtTime(t, false);
                    var srcVal;
                    if (baseMode) {
                        srcVal = baseStore.values[newkeyColorKey(comp, layer, cat, prop, t)];
                        if (typeof srcVal === "undefined") { stats.errors++; continue; }
                    } else {
                        srcVal = preNow;
                    }
                    var newVal;
                    if (usePalette) {
                        if (!palRgb) palRgb = paletteLayerRgb(cfg, pctx, layer);
                        newVal = applyPaletteToColor(srcVal, palRgb);
                    } else {
                        newVal = randomizeColorValue(srcVal, range, rng);
                    }
                    if (restore) {
                        var preRestore = prop.valueAtTime(rt, false);
                        var rv = (restoreMode === "current") ? copyValue(preNow) : copyValue(preRestore);
                        prop.setValueAtTime(rt, rv);
                        stats.restoreKeys++;
                    }
                    prop.setValueAtTime(t, newVal);
                    stats.keys++;
                    stats.applied++;
                } catch (e) { stats.errors++; }
            }
        }
    }

    // ============================================================
    // 时间模块
    // ============================================================

    function applyLayerTime(comp, layer, cfg, seq, rng, stats) {
        var tc = cfg.time;
        var durFrames = Math.floor(Math.abs(parseFloat(tc.duration.rangeFrames)));
        var startFrames = Math.floor(Math.abs(parseFloat(tc.start.rangeFrames)));
        var durOn = !!tc.duration.on && durFrames > 0;
        var startOn = !!tc.start.on && startFrames > 0;
        if (!durOn && !startOn) return;
        var F = comp.frameDuration;
        if (!(F > 0)) return;
        var baseMode = (cfg.method === "base");
        var baseStart, baseIn, baseOut;
        if (baseMode) {
            baseStart = baseStore.values[timeBaseKey(comp, layer, "start")];
            baseIn = baseStore.values[timeBaseKey(comp, layer, "in")];
            baseOut = baseStore.values[timeBaseKey(comp, layer, "out")];
            if (typeof baseStart === "undefined" || typeof baseIn === "undefined" || typeof baseOut === "undefined") {
                stats.errors++;
                return;
            }
        } else {
            baseStart = layer.startTime;
            baseIn = layer.inPoint;
            baseOut = layer.outPoint;
        }
        // RNG 顺序：时长 -> 起点
        var dDur = durOn ? nextFrameOffset(tc.duration.direction, durFrames, seq, rng) : 0;
        var dStart = startOn ? nextFrameOffset(tc.start.direction, startFrames, seq, rng) : 0;
        var changed = false;

        if (startOn) {
            var curInOff = layer.inPoint - layer.startTime;
            var curOutOff = layer.outPoint - layer.startTime;
            var minStart = -curInOff;
            var maxStart = comp.duration - curOutOff;
            if (maxStart < minStart) maxStart = minStart;
            var wantStart = baseStart + dStart * F;
            var newStart = clamp(wantStart, minStart, maxStart);
            if (Math.abs(newStart - wantStart) > 1e-9) stats.clamped++;
            try {
                if (Math.abs(newStart - layer.startTime) > 1e-12) {
                    layer.startTime = newStart;
                    changed = true;
                }
            } catch (eStart) { stats.errors++; }
        }

        if (durOn) {
            var baseDur = baseOut - baseIn;
            var wantDur = baseDur + dDur * F;
            if (wantDur < F) { wantDur = F; stats.clamped++; }
            var maxOut = comp.duration;
            var avail = sourceAvailableDuration(layer, comp);
            if (avail > 0) {
                var srcMax = layer.startTime + avail;
                if (srcMax < maxOut) maxOut = srcMax;
            }
            var maxDur = maxOut - layer.inPoint;
            if (maxDur < F) {
                stats.clamped++;
            } else {
                var newDur = wantDur;
                if (newDur > maxDur) { newDur = maxDur; stats.clamped++; }
                if (newDur < F) newDur = F;
                var wantOut = layer.inPoint + newDur;
                if (Math.abs(wantOut - layer.outPoint) > 1e-9) {
                    try {
                        layer.outPoint = wantOut;
                        changed = true;
                    } catch (eDur) { stats.errors++; }
                }
            }
        }
        if (changed) stats.timeChanges++;
    }

    // ============================================================
    // 选中关键帧动作
    // ============================================================

    function applyKeyOffset(val, item, cat, axis, offset) {
        if (item.isArray) {
            var idx = axisIndex(axis);
            if (idx >= 0 && idx < val.length) {
                if (cat === "scale") val[idx] = val[idx] * (1 + offset / 100);
                else val[idx] = val[idx] + offset;
            }
            return val;
        }
        if (cat === "scale") return val * (1 + offset / 100);
        return val + offset;
    }

    function markKeyItemsSkipped(items, cat, stats) {
        for (var i = 0; i < items.length; i++) {
            stats.skippedDisabled++;
        }
        addUnique(stats.skippedDisabledCategories, categoryLabel(cat));
    }

    function keyBaseOf(comp, item, keyIndex) {
        var kt = null;
        try { kt = item.prop.keyTime(keyIndex); } catch (e) { return { missing: true }; }
        return { value: baseStore.values[keyBaseKey(comp, item.layer, item.prop, item.cat, keyIndex, kt)], time: kt };
    }

    function applyKeyTransform(comp, layer, cat, items, cfg, seq, rng, stats) {
        var row = cfg.rows[cat];
        if (!row || !row.on) { markKeyItemsSkipped(items, cat, stats); return; }
        var mode = row.axisMode || "separate";
        var baseMode = (cfg.method === "base");
        var hasAxis = { x: false, y: false, z: false };
        var i, k;
        for (i = 0; i < items.length; i++) {
            for (k = 0; k < items[i].axes.length; k++) {
                var ax0 = items[i].axes[k];
                if (ax0 === "x" || ax0 === "y" || ax0 === "z") hasAxis[ax0] = true;
            }
        }
        var chosen = null;
        if (mode === "uniform") {
            if (!(row.uniformRange > 0)) { markKeyItemsSkipped(items, cat, stats); return; }
        } else if (mode === "single") {
            var cand = [];
            if (hasAxis.x && row.x > 0) cand.push("x");
            if (hasAxis.y && row.y > 0) cand.push("y");
            if (hasAxis.z && row.z > 0) cand.push("z");
            if (!cand.length) { markKeyItemsSkipped(items, cat, stats); return; }
            chosen = cand[Math.floor(rng.next() * cand.length)];
            if (chosen === undefined) chosen = cand[cand.length - 1];
        } else {
            var anyActive = (hasAxis.x && row.x > 0) || (hasAxis.y && row.y > 0) || (hasAxis.z && row.z > 0);
            if (!anyActive) { markKeyItemsSkipped(items, cat, stats); return; }
        }
        var uniformCache = {};

        for (i = 0; i < items.length; i++) {
            var item = items[i];
            var prop = item.prop;
            var axes = item.axes;
            var itemHasActive = false;
            if (mode === "uniform") itemHasActive = true;
            else if (mode === "single") itemHasActive = arrContains(axes, chosen);
            else {
                for (k = 0; k < axes.length; k++) {
                    if (row[axes[k]] > 0) { itemHasActive = true; break; }
                }
            }
            var changed = false;
            for (var ki = 0; ki < item.keys.length; ki++) {
                var keyIndex = item.keys[ki];
                var curVal, keyTimeVal;
                try {
                    curVal = prop.keyValue(keyIndex);
                    keyTimeVal = prop.keyTime(keyIndex);
                } catch (e1) { stats.errors++; continue; }
                var sourceVal;
                if (baseMode) {
                    var kb = keyBaseOf(comp, item, keyIndex);
                    if (kb.missing || typeof kb.value === "undefined") { stats.errors++; continue; }
                    sourceVal = copyValue(kb.value);
                } else {
                    if (!itemHasActive) continue;
                    sourceVal = copyValue(curVal);
                }
                var newVal = copyValue(sourceVal);
                var touched = false;
                if (mode === "uniform") {
                    var tk = roundTime(keyTimeVal);
                    if (typeof uniformCache[tk] === "undefined") {
                        uniformCache[tk] = makeOffset(row.uniformRange, row.direction, seq, rng);
                    }
                    var offU = uniformCache[tk];
                    for (var ai = 0; ai < axes.length; ai++) {
                        newVal = applyKeyOffset(newVal, item, cat, axes[ai], offU);
                    }
                    touched = true;
                } else if (mode === "single") {
                    if (arrContains(axes, chosen)) {
                        var offS = makeOffset(row[chosen], row.direction, seq, rng);
                        newVal = applyKeyOffset(newVal, item, cat, chosen, offS);
                        touched = true;
                    } else if (baseMode) {
                        touched = true;
                    }
                } else {
                    if (baseMode) {
                        for (var ai2 = 0; ai2 < axes.length; ai2++) {
                            if (row[axes[ai2]] > 0) {
                                var off2 = makeOffset(row[axes[ai2]], row.direction, seq, rng);
                                newVal = applyKeyOffset(newVal, item, cat, axes[ai2], off2);
                            }
                        }
                        touched = true;
                    } else {
                        for (var ai3 = 0; ai3 < axes.length; ai3++) {
                            if (row[axes[ai3]] > 0) {
                                var off3 = makeOffset(row[axes[ai3]], row.direction, seq, rng);
                                newVal = applyKeyOffset(newVal, item, cat, axes[ai3], off3);
                                touched = true;
                            }
                        }
                    }
                }
                if (touched) {
                    try {
                        prop.setValueAtKey(keyIndex, newVal);
                        stats.keys++;
                        changed = true;
                    } catch (e2) { stats.errors++; }
                }
            }
            if (changed) stats.touchedProps++;
            else {
                stats.skippedDisabled++;
                addUnique(stats.skippedDisabledCategories, categoryLabel(cat));
            }
        }
    }

    function applyKeyOpacity(comp, layer, cat, items, cfg, seq, rng, stats) {
        var row = cfg.rows.opa;
        if (!row || !row.on || !(row.range > 0)) { markKeyItemsSkipped(items, cat, stats); return; }
        var baseMode = (cfg.method === "base");
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            var prop = item.prop;
            var changed = false;
            for (var ki = 0; ki < item.keys.length; ki++) {
                var keyIndex = item.keys[ki];
                var sourceVal;
                if (baseMode) {
                    var kb = keyBaseOf(comp, item, keyIndex);
                    if (kb.missing || typeof kb.value === "undefined") { stats.errors++; continue; }
                    sourceVal = kb.value;
                } else {
                    try { sourceVal = prop.keyValue(keyIndex); } catch (e1) { stats.errors++; continue; }
                }
                var off = makeOffset(row.range, row.direction, seq, rng);
                var newVal = clamp(sourceVal + off, 0, 100);
                try {
                    prop.setValueAtKey(keyIndex, newVal);
                    stats.keys++;
                    changed = true;
                } catch (e2) { stats.errors++; }
            }
            if (changed) stats.touchedProps++;
            else {
                stats.skippedDisabled++;
                addUnique(stats.skippedDisabledCategories, categoryLabel(cat));
            }
        }
    }

    function applyKeyColors(comp, layer, cat, items, cfg, pctx, rng, stats) {
        var c = cfg.color;
        var range = c.channelRange * 1;
        var usePalette = (c.source === "palette");
        if (!c.targets[cat] || (!usePalette && !(range > 0))) { markKeyItemsSkipped(items, cat, stats); return; }
        var baseMode = (cfg.method === "base");
        var palRgb = null;
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            var prop = item.prop;
            var changed = false;
            for (var ki = 0; ki < item.keys.length; ki++) {
                var keyIndex = item.keys[ki];
                var sourceVal;
                if (baseMode) {
                    var kb = keyBaseOf(comp, item, keyIndex);
                    if (kb.missing || typeof kb.value === "undefined") { stats.errors++; continue; }
                    sourceVal = copyValue(kb.value);
                } else {
                    try { sourceVal = copyValue(prop.keyValue(keyIndex)); } catch (e1) { stats.errors++; continue; }
                }
                var newVal;
                if (usePalette) {
                    if (!palRgb) palRgb = paletteLayerRgb(cfg, pctx, layer);
                    newVal = applyPaletteToColor(sourceVal, palRgb);
                } else {
                    newVal = randomizeColorValue(sourceVal, range, rng);
                }
                try {
                    prop.setValueAtKey(keyIndex, newVal);
                    stats.keys++;
                    changed = true;
                } catch (e2) { stats.errors++; }
            }
            if (changed) stats.touchedProps++;
            else {
                stats.skippedDisabled++;
                addUnique(stats.skippedDisabledCategories, categoryLabel(cat));
            }
        }
    }

    function applyKeys(comp, cfg, stats, rng) {
        var items = getSelectedKeyTargets(comp);
        var layerMap = {};
        var layerList = [];
        var pctx = makePaletteContext(cfg);
        var i;
        for (i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it.cat || !it.layer) {
                stats.skippedUnsupported++;
                addUnique(stats.skippedUnsupportedNames, safePropName(it.prop));
                continue;
            }
            var li = it.layer.index;
            if (!layerMap[li]) {
                layerMap[li] = { layer: it.layer, items: {} };
                layerList.push(li);
            }
            if (!layerMap[li].items[it.cat]) layerMap[li].items[it.cat] = [];
            layerMap[li].items[it.cat].push(it);
        }
        layerList.sort(function (a, b) { return a - b; });
        for (var l = 0; l < layerList.length; l++) {
            var info = layerMap[layerList[l]];
            var layer = info.layer;
            if (layer.locked) {
                stats.skippedLocked++;
                continue;
            }
            var seq = l;
            var before = stats.keys;
            for (var ci = 0; ci < CAT_ORDER.length; ci++) {
                var cat = CAT_ORDER[ci];
                var list = info.items[cat];
                if (!list || !list.length) continue;
                list.sort(function (a, b) {
                    if (a.propPath < b.propPath) return -1;
                    if (a.propPath > b.propPath) return 1;
                    return 0;
                });
                if (cat === "fill" || cat === "stroke") applyKeyColors(comp, layer, cat, list, cfg, pctx, rng, stats);
                else if (cat === "opa") applyKeyOpacity(comp, layer, cat, list, cfg, seq, rng, stats);
                else applyKeyTransform(comp, layer, cat, list, cfg, seq, rng, stats);
            }
            if (stats.keys > before) stats.touchedLayers++;
        }
    }

    // ============================================================
    // 动作调度
    // ============================================================

    function effectiveColorSource(cfg) {
        return (cfg.color.source === "palette") ? "palette" : "channel";
    }

    function rowActive(row, kind) {
        if (!row || !row.on) return false;
        if (kind === "opa") return row.range > 0;
        if (row.axisMode === "uniform") return row.uniformRange > 0;
        return row.x > 0 || row.y > 0 || row.z > 0;
    }

    function colorActive(cfg, action) {
        var c = cfg.color;
        var any = !!(c.targets.fill || c.targets.stroke || (action === "static" && (c.targets.solid || c.targets.text)));
        if (!any) return false;
        if (c.source === "palette") return true;
        return c.channelRange > 0;
    }

    function timeActive(cfg) {
        var tc = cfg.time;
        return (tc.duration.on && Math.floor(Math.abs(parseFloat(tc.duration.rangeFrames))) > 0) ||
               (tc.start.on && Math.floor(Math.abs(parseFloat(tc.start.rangeFrames))) > 0);
    }

    function hasActiveRange(cfg, only) {
        var action = cfg.action;
        if (only) {
            if (only === "color") return colorActive(cfg, action);
            if (only === "opa") return rowActive(cfg.rows.opa, "opa");
            if (only === "pos" || only === "rot" || only === "scale") return rowActive(cfg.rows[only], only);
            return false;
        }
        if (action === "static") {
            if (rowActive(cfg.rows.pos, "pos") || rowActive(cfg.rows.rot, "rot") ||
                rowActive(cfg.rows.scale, "scale") || rowActive(cfg.rows.opa, "opa")) return true;
            if (colorActive(cfg, "static")) return true;
            if (timeActive(cfg)) return true;
            if (cfg.order && cfg.order.on) return true;
            return false;
        }
        if (action === "keys" || action === "newkey") {
            if (rowActive(cfg.rows.pos, "pos") || rowActive(cfg.rows.rot, "rot") ||
                rowActive(cfg.rows.scale, "scale") || rowActive(cfg.rows.opa, "opa")) return true;
            if (colorActive(cfg, action)) return true;
            if (cfg.order && cfg.order.on) return true;
            return false;
        }
        return false;
    }

    function preflightApply(comp, cfg, only) {
        if (!comp || !(comp instanceof CompItem)) return "no-comp";
        if (cfg.action === "keys") {
            var items = getSelectedKeyTargets(comp);
            if (!items.length) return "no-keys";
        } else {
            var layers = getTargetLayers(comp, cfg);
            if (!layers.length) return "no-layers";
            if (cfg.action === "newkey" && cfg.motion.restore) {
                var fr = Math.floor(Math.abs(parseFloat(cfg.motion.frames)));
                if (!(fr > 0)) return "motion-frames";
            }
        }
        if (!hasActiveRange(cfg, only)) return "no-range";
        if (cfg.method === "base") {
            var needRecord = (baseStore.sig !== buildSignature(comp, cfg));
            if (!needRecord) {
                try { if (!baseCovers(comp, cfg)) needRecord = true; } catch (eCov) { needRecord = true; }
            }
            if (needRecord) {
                var rb = recordBase(comp, cfg);
                if (rb && rb.error) return rb.error;
                if (!baseCovers(comp, cfg)) return "base";
            }
        }
        return "";
    }

    function applyStatic(comp, cfg, stats, rng, only) {
        var layers = getTargetLayers(comp, cfg);
        var pctx = makePaletteContext(cfg);
        for (var i = 0; i < layers.length; i++) {
            var layer = layers[i];
            if (layer.locked) { stats.skippedLocked++; continue; }
            var seq = i;
            var beforeApplied = stats.applied;
            var beforeTime = stats.timeChanges;
            if (!only || only === "pos") applyRowStatic(comp, layer, "pos", cfg, seq, rng, stats);
            if (!only || only === "rot") applyRowStatic(comp, layer, "rot", cfg, seq, rng, stats);
            if (!only || only === "scale") applyRowStatic(comp, layer, "scale", cfg, seq, rng, stats);
            if (!only || only === "opa") applyRowStatic(comp, layer, "opa", cfg, seq, rng, stats);
            if (!only || only === "color") applyLayerColorsStatic(comp, layer, cfg, pctx, rng, stats);
            if (!only) applyLayerTime(comp, layer, cfg, seq, rng, stats);
            if (stats.applied > beforeApplied || stats.timeChanges > beforeTime) stats.touchedLayers++;
        }
    }

    function applyNewKey(comp, cfg, stats, rng) {
        var t = comp.time;
        var F = comp.frameDuration;
        var frames = Math.floor(Math.abs(parseFloat(cfg.motion.frames)));
        if (isNaN(frames)) frames = 0;
        var restore = !!cfg.motion.restore;
        var reverse = !!cfg.motion.reverse;
        var rt = restore ? (t + (reverse ? -frames : frames) * F) : null;
        var restoreMode = (cfg.motion.restoreMode === "current") ? "current" : "original";
        var layers = getTargetLayers(comp, cfg);
        var pctx = makePaletteContext(cfg);
        for (var i = 0; i < layers.length; i++) {
            var layer = layers[i];
            if (layer.locked) { stats.skippedLocked++; continue; }
            var seq = i;
            var before = stats.applied;
            applyRowNewKey(comp, layer, "pos", cfg, seq, rng, stats, t, rt, restore, restoreMode);
            applyRowNewKey(comp, layer, "rot", cfg, seq, rng, stats, t, rt, restore, restoreMode);
            applyRowNewKey(comp, layer, "scale", cfg, seq, rng, stats, t, rt, restore, restoreMode);
            applyRowNewKey(comp, layer, "opa", cfg, seq, rng, stats, t, rt, restore, restoreMode);
            applyLayerColorsNewkey(comp, layer, cfg, pctx, t, rt, restore, restoreMode, rng, stats);
            if (stats.applied > before) stats.touchedLayers++;
        }
    }

    function swapLayersInPlace(comp, upper, lower) {
        if (!upper || !lower) return;
        var iu = upper.index;
        var il = lower.index;
        if (iu === il) return;
        if (iu > il) {
            var tmp = upper;
            upper = lower;
            lower = tmp;
            iu = upper.index;
            il = lower.index;
        }
        if (il === iu + 1) {
            lower.moveBefore(upper);
            return;
        }
        var lastGap = comp.layer(il - 1);
        lower.moveBefore(upper);
        upper.moveAfter(lastGap);
    }

    function applyLayerOrder(comp, curMov, desiredOrder, stats) {
        var cur = curMov.slice();
        for (var pos = 0; pos < desiredOrder.length; pos++) {
            var want = desiredOrder[pos];
            var at = -1;
            for (var j = pos; j < cur.length; j++) {
                if (cur[j] === want) { at = j; break; }
            }
            if (at < 0) continue;
            if (at !== pos) {
                var upper = cur[pos];
                var lower = cur[at];
                try {
                    swapLayersInPlace(comp, upper, lower);
                } catch (e) {
                    if (stats) stats.errors++;
                    return false;
                }
                cur[pos] = lower;
                cur[at] = upper;
            }
        }
        return true;
    }

    function restoreBaseOrder(comp, cfg, stats) {
        if (!cfg.order || !cfg.order.on) return null;
        if (!(baseStore.order instanceof Array)) return null;
        var curAll = getOrderTargetLayers(comp, cfg);
        var byId = {};
        for (var i = 0; i < curAll.length; i++) byId[layerId(curAll[i])] = curAll[i];
        var desiredAll = [];
        for (var j = 0; j < baseStore.order.length; j++) {
            var l = byId[String(baseStore.order[j])];
            if (l) desiredAll.push(l);
        }
        if (desiredAll.length !== curAll.length) return null;
        var curMov = [], desiredMov = [];
        for (var a = 0; a < curAll.length; a++) if (!curAll[a].locked) curMov.push(curAll[a]);
        for (var b = 0; b < desiredAll.length; b++) if (!desiredAll[b].locked) desiredMov.push(desiredAll[b]);
        curMov.sort(function (x, y) { return x.index - y.index; });
        if (curMov.length !== desiredMov.length) return null;
        if (!applyLayerOrder(comp, curMov, desiredMov, stats)) return null;
        return { movable: desiredMov };
    }

    function shuffleLayerOrder(comp, cfg, rng, stats, orderState) {
        if (!cfg.order || !cfg.order.on) return;
        var movable;
        if (orderState && orderState.movable instanceof Array) {
            movable = orderState.movable.slice();
        } else {
            var curAll = getOrderTargetLayers(comp, cfg);
            movable = [];
            for (var i = 0; i < curAll.length; i++) if (!curAll[i].locked) movable.push(curAll[i]);
        }
        movable.sort(function (a, b) { return a.index - b.index; });
        if (movable.length < 2) return;
        var desired = movable.slice();
        for (var k = desired.length - 1; k > 0; k--) {
            var j = Math.floor(rng.next() * (k + 1));
            if (j > k) j = k;
            var tmp = desired[k];
            desired[k] = desired[j];
            desired[j] = tmp;
        }
        if (applyLayerOrder(comp, movable, desired, stats)) {
            stats.orderChanges = 1;
            stats.orderLayers = movable.length;
        }
    }

    function applyConfig(comp, cfg, opts) {
        opts = opts || {};
        var only = (opts.only && cfg.action === "static") ? opts.only : null;
        var stats = newStats();
        var err = preflightApply(comp, cfg, only);
        if (err) {
            stats.error = err;
            return stats;
        }
        var oldSeed = cfg.seed;
        if (!cfg.seedFixed) cfg.seed = newSeed();
        var rng = new RNG(cfg.seed);
        var opName = "随机应变";
        if (cfg.action === "keys") opName = "随机应变（选中关键帧）";
        else if (cfg.action === "newkey") opName = "随机应变（新建关键帧）";
        var applyOrderEffect = (!only && cfg.order && cfg.order.on);
        app.beginUndoGroup(opName);
        try {
            var orderState = null;
            if (applyOrderEffect && cfg.method === "base") orderState = restoreBaseOrder(comp, cfg, stats);
            if (cfg.action === "static") applyStatic(comp, cfg, stats, rng, only);
            else if (cfg.action === "keys") applyKeys(comp, cfg, stats, rng);
            else applyNewKey(comp, cfg, stats, rng);
            if (applyOrderEffect) shuffleLayerOrder(comp, cfg, rng, stats, orderState);
        } catch (e) {
            stats.errors++;
        } finally {
            app.endUndoGroup();
        }
        if (!cfg.seedFixed) {
            var didSomething = (stats.applied > 0 || stats.keys > 0 || stats.timeChanges > 0 || stats.orderChanges > 0);
            if (!didSomething) cfg.seed = oldSeed;
        }
        stats.seed = cfg.seed;
        return stats;
    }

    // ============================================================
    // 测试钩子
    // ============================================================

    if (TEST_MODE) {
        $.global.RL_TEST_API = {
            VERSION: VERSION,
            makeDefaultConfig: makeDefaultConfig,
            normalizeConfig: normalizeConfig,
            applyConfig: applyConfig,
            recordBase: recordBase,
            getBaseStatus: getBaseStatus,
            buildSignature: buildSignature,
            baseCovers: baseCovers,
            hasActiveRange: hasActiveRange,
            rowTargets: rowTargets,
            getSelectedKeyTargets: getSelectedKeyTargets,
            classifyPropFull: classifyPropFull,
            propPath: propPath,
            getPropertyLayer: getPropertyLayer,
            getShapeColorProps: getShapeColorProps,
            isSolidLayer: isSolidLayer,
            RNG: RNG,
            mixSeed: mixSeed,
            newSeed: newSeed,
            makeOffset: makeOffset,
            Palette: Palette,
            rollPalette: rollPalette,
            ensurePaletteColors: ensurePaletteColors,
            paletteRollNow: paletteRollNow,
            serialize: serialize,
            parseJson: parseJson,
            getSettingRaw: getSettingRaw,
            saveSetting: saveSetting,
            SETTINGS_GROUP: SETTINGS_GROUP,
            sourceAvailableDuration: sourceAvailableDuration,
            loadConfigFromSettings: loadConfigFromSettings,
            saveConfigToSettings: saveConfigToSettings,
            loadPresetStore: loadPresetStore,
            savePreset: savePreset,
            deletePreset: deletePreset
        };
        return;
    }

    // ============================================================
    // 帮助文本
    // ============================================================

    var HELP_TEXT =
        "随机应变 / Randomize It " + VERSION + "\n\n" +
        "【基本流程】\n" +
        "1. 在时间轴选中图层（或勾「全部图层」）。\n" +
        "2. 选择动作：静态值 / 选中关键帧 / 新建关键帧。\n" +
        "3. 勾选属性并填写范围（基准不用手动记录，应用时会自动处理）。\n" +
        "4. 点应用；每次应用一个撤销步骤（Ctrl+Z）。\n\n" +
        "【动作】\n" +
        "· 静态值：改整条时间线的静态值。有关键帧的属性一定会跳过（计入状态），不会整体覆盖。\n" +
        "· 选中关键帧：只改时间轴中选中的键；需要先在时间轴里选中关键帧。全部图层不可用。\n" +
        "· 新建关键帧：在当前合成时间插入/覆盖一个键。勾「生成运动」时在 N 帧后（勾「反向」则前）插入恢复键：\n" +
        "  - 恢复帧原值：取恢复帧应用前的值（默认，有动画时更安全）\n" +
        "  - 当前值：取当前时间应用前的值（旧随机运动行为）\n" +
        "  基准只决定随机键的中心，不决定恢复值。\n" +
        "· 时间调整只在静态值动作里：时长改出点；起点改 startTime，会带着关键帧一起平移。\n\n" +
        "【基准与种子】\n" +
        "· 基准+抖动：应用时自动记录——首次应用，或当前绑定（动作+选区；新建关键帧还含当前时间）与上次基准不同时，\n" +
        "  先自动把当前值记为基准，再从基准+随机偏移；同一绑定下重复应用沿用基准，不累积。\n" +
        "· 换选区/动作/时间后的第一次应用会自动重录基准；基准不跨面板保存，重开面板后首次应用自动重新记录。\n" +
        "· 叠加：在当前值上继续叠加，会累积；固定种子也不能阻止叠加累积。\n" +
        "· 种子：不固定时每次应用取新种子；固定后用当前种子；\n" +
        "  同种子+同选区+同参数+同基准/起始值=同结果；改变启用项/顺序会改变随机数消耗序列。\n\n" +
        "【属性与方向】\n" +
        "· 轴模式：分别（各轴独立）/ 统一（各轴共用一个偏移，只填一个范围）/ 单轴（每个图层从非 0 范围的轴里随机挑一个）。\n" +
        "· 缩放是相对百分比：±10% = 乘 0.9~1.1。\n" +
        "· 2D 图层不处理不存在的轴（位置/缩放 X/Y，旋转 Z）；3D 用 X/Y/Z。\n" +
        "· 方向：随机± / 只加 / 只减 / 交替 / 反交替（交替按图层顺序）。\n" +
        "· 范围为 0 表示该轴不随机。\n\n" +
        "【时间】\n" +
        "· 单位帧，按整帧随机；最短 1 帧；结果限制在合成范围和源可用范围内（超限钳制）。\n" +
        "· 时长只改 outPoint，键不移动（可能把后面的键裁到可见区外，不删除）。\n" +
        "· 起点改 startTime，入/出点与关键帧一起平移。\n" +
        "· 时间不与关键帧动作联动，需要分两次应用。\n\n" +
        "【颜色】\n" +
        "· 通道±：RGB 各通道独立 ±，夹在 0~1，保留 alpha。\n" +
        "· 纯色改的是素材本身：共享同一纯色源的图层都会变。\n" +
        "· 形状填充/描边会递归处理多个颜色目标。\n" +
        "· 文字颜色：改文本框的 Fill（只支持静态值动作；源文本有关键帧时跳过）。\n" +
        "· 色盘可用于静态值 / 选中关键帧 / 新建关键帧；关键帧动作只作用于形状填充/描边（纯色不能打帧）。\n" +
        "  色盘由主种子+组号派生；「换一组」推进组号并重算；\n" +
        "  锁定色在换一组时保持；应用不会自动重掷色盘；同一图层多个颜色目标用同一个层色。\n\n" +
        "【图层顺序】\n" +
        "· 勾「打乱图层顺序」后，在属性/时间/颜色动作完成后，打乱目标图层在时间轴里的上下顺序。\n" +
        "· 默认只打乱选中图层当前占据的槽位，未选中图层不动；勾「全部图层」时打乱全部；锁定图层保持位置。\n" +
        "· 基准模式每次先恢复基准顺序，再按种子打乱；固定种子可复现。叠加模式每次打乱当前顺序。\n" +
        "· 风险：表达式里的 index / thisComp.layer(index)、轨道遮罩、3D 排序可能受影响；\n" +
        "  顺序改变只能靠撤销恢复，操作与本次应用在同一个撤销组里。\n\n" +
        "【快速调节 / 松手应用】\n" +
        "· 快速调节滑块与输入框联动；松手应用只在「静态值+基准模式」可用。\n" +
        "· 松手只重掷快速调节当前选中的属性，不重掷整份配方；每次松手一条撤销记录。\n" +
        "· 松手应用遇到基准缺失/失效时，同样会在修改前自动记录基准。\n" +
        "· 色盘取色、时间不接松手应用。\n\n" +
        "【配方预设】\n" +
        "· 保存动作、随机方式、种子/固定、属性、时间、颜色、色盘与当前 5 色等；不保存选区与基准。\n" +
        "· 读取配方后不自动应用。\n\n" +
        "【已知限制】\n" +
        "· 静态值可能被表达式或父级动画覆盖/影响；不专门处理。\n" +
        "· 相机/灯光/空形状等不支持的类型会跳过；锁定图层跳过。\n" +
        "· 动作链、色盘自定义风格/复制 HEX·CSS 等 P2 可选功能尚未实现。\n" +
        "· 旧版 v3 的「随机图层.jsx」保持原样可用；Program Files 里的旧 RandomizeLayers.jsxbin 请勿使用。";

    // ============================================================
    // UI 状态
    // ============================================================

    var win = null;
    var isPanel = false;
    var syncing = false;
    var cfg = loadConfigFromSettings();
    var quickProp = "pos";
    var timeOpen = false;
    var orderOpen = false;
    var presetStore = emptyPresetStore();
    var ui = {};
    var uiTestMessages = [];

    function alertFn(msg) {
        if (TEST_UI) { uiTestMessages.push("ALERT: " + String(msg)); return; }
        try { alert(msg); } catch (e) {}
    }
    function confirmFn(msg) {
        if (TEST_UI) { uiTestMessages.push("CONFIRM: " + String(msg)); return true; }
        try { return confirm(msg); } catch (e) { return false; }
    }
    function promptFn(msg, def) {
        if (TEST_UI) {
            var v = $.global.RL_TEST_UI_PROMPT;
            if (v === undefined || v === null) v = "测试配方";
            uiTestMessages.push("PROMPT: " + String(msg) + " => " + String(v));
            return String(v);
        }
        try { return prompt(msg, def); } catch (e) { return null; }
    }

    // ============================================================
    // UI 工具
    // ============================================================

    function indexOfStr(arr, s) {
        for (var i = 0; i < arr.length; i++) if (arr[i] === s) return i;
        return -1;
    }

    function getActiveComp() {
        try {
            var item = app.project.activeItem;
            return (item && item instanceof CompItem) ? item : null;
        } catch (e) { return null; }
    }

    function formatNum(v) {
        if (typeof v !== "number" || isNaN(v)) return "0";
        if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
        return String(Math.round(v * 10000) / 10000);
    }

    function addEdit(parent, text, width) {
        var e = parent.add("edittext", undefined, String(text));
        e.preferredSize.width = width;
        try { e.characters = Math.max(3, Math.round(width / 8)); } catch (e1) {}
        return e;
    }

    function makeDrop(parent, items, width) {
        var d = parent.add("dropdownlist", undefined, undefined);
        for (var i = 0; i < items.length; i++) d.add("item", items[i]);
        if (width) d.preferredSize.width = width;
        return d;
    }

    function makeSlider(parent, value, minv, maxv) {
        var s = parent.add("slider", undefined, value, minv, maxv);
        s.minvalue = minv;
        s.maxvalue = maxv;
        s.value = value;
        s.preferredSize.width = 70;
        return s;
    }

    function setRadio(list, values, val) {
        for (var i = 0; i < list.length; i++) list[i].value = (values[i] === val);
    }
    function getRadio(list, values, def) {
        for (var i = 0; i < list.length; i++) if (list[i].value) return values[i];
        return def;
    }
    function setDrop(drop, values, val) {
        if (!drop) return;
        var idx = indexOfStr(values, val);
        if (idx < 0) idx = 0;
        try { drop.selection = idx; } catch (e) {}
    }
    function getDrop(drop, values, def) {
        if (!drop || !drop.selection) return def;
        var idx = drop.selection.index;
        if (idx >= 0 && idx < values.length) return values[idx];
        return def;
    }

    function layoutAll() {
        try { win.layout.layout(true); } catch (e) {}
        try { win.layout.resize(); } catch (e2) {}
    }

    function quickMaxFor(prop) {
        if (prop === "pos") return 1000;
        if (prop === "rot") return 360;
        if (prop === "scale") return 200;
        if (prop === "opa") return 100;
        return 255;
    }

    function quickLabel(prop) {
        var i = indexOfStr(QUICK_VALUES, prop);
        return (i >= 0) ? QUICK_ITEMS[i] : prop;
    }

    function drawSwatch() {
        try {
            var g = this.graphics;
            if (!g) return;
            try { g.drawOSControl(); } catch (e0) {}
            try {
                g.rectPath(0, 0, this.size[0], this.size[1]);
                if (this.fillBrush) g.fillPath(this.fillBrush);
            } catch (e1) {}
            try {
                if (this.text) g.drawString(String(this.text), this.textPen, 4, 4, g.font);
            } catch (e2) {}
        } catch (e3) {}
    }

    // ============================================================
    // 读取 UI 配置 / 同步 UI
    // ============================================================

    function readConfig() {
        var c = deepCopy(cfg);
        c.action = getRadio(ui.actionRadios, ACTION_VALUES, c.action);
        c.method = getRadio(ui.methodRadios, METHOD_VALUES, c.method);
        c.allLayers = !!ui.allLayersCb.value;
        c.seed = normalizeSeed(ui.seedEdit.text, c.seed);
        c.seedFixed = !!ui.seedFixedCb.value;
        c.autoApply = !!ui.autoApplyCb.value;
        c.order.on = !!ui.orderOnCb.value;

        c.motion.restore = !!ui.motionRestoreCb.value;
        c.motion.frames = Math.floor(numOrZero(ui.motionFramesEdit.text));
        c.motion.reverse = !!ui.motionReverseCb.value;
        c.motion.restoreMode = (ui.restoreModeDrop.selection && ui.restoreModeDrop.selection.index === 1) ? "current" : "original";

        var kinds = ["pos", "rot", "scale"];
        for (var i = 0; i < kinds.length; i++) {
            var k = kinds[i];
            var r = ui.rows[k];
            var d = c.rows[k];
            d.on = !!r.onCb.value;
            d.axisMode = getDrop(r.axisDrop, AXIS_VALUES, d.axisMode);
            d.direction = getDrop(r.dirDrop, DIR_VALUES, d.direction);
            d.x = numOrZero(r.axes.x.edit.text);
            d.y = numOrZero(r.axes.y.edit.text);
            d.z = numOrZero(r.axes.z.edit.text);
            d.uniformRange = numOrZero(r.uniEdit.text);
        }
        var orow = ui.rows.opa;
        c.rows.opa.on = !!orow.onCb.value;
        c.rows.opa.direction = getDrop(orow.dirDrop, DIR_VALUES, c.rows.opa.direction);
        c.rows.opa.range = numOrZero(orow.rangeEdit.text);

        c.time.duration.on = !!ui.timeDuration.onCb.value;
        c.time.duration.direction = getDrop(ui.timeDuration.drop, DIR_VALUES, c.time.duration.direction);
        c.time.duration.rangeFrames = Math.floor(numOrZero(ui.timeDuration.edit.text));
        c.time.start.on = !!ui.timeStart.onCb.value;
        c.time.start.direction = getDrop(ui.timeStart.drop, DIR_VALUES, c.time.start.direction);
        c.time.start.rangeFrames = Math.floor(numOrZero(ui.timeStart.edit.text));

        c.color.source = ui.color.paletteRb.value ? "palette" : "channel";
        c.color.channelRange = clamp(numOrZero(ui.color.channelEdit.text), 0, 255);
        c.color.targets.solid = !!ui.color.solidCb.value;
        c.color.targets.fill = !!ui.color.fillCb.value;
        c.color.targets.stroke = !!ui.color.strokeCb.value;
        c.color.targets.text = !!ui.color.textCb.value;
        c.color.assign = getDrop(ui.color.assignDrop, ["sequence", "random"], c.color.assign);

        c.palette.mode = getDrop(ui.color.modeDrop, PAL_MODE_VALUES, c.palette.mode);
        c.palette.preset = getDrop(ui.color.presetDrop, PAL_PRESET_NAMES, c.palette.preset);
        c.palette.strength = clamp(ui.color.strengthSlider.value / 100, 0, 1);
        c.palette.hueMode = ui.color.hueCb.value ? "fixed" : "auto";
        c.palette.hue = clamp(ui.color.hueSlider.value, 0, 360);
        return normalizeConfig(c);
    }

    function syncRowControls() {
        var was = syncing;
        syncing = true;
        try {
            var kinds = ["pos", "rot", "scale"];
            for (var i = 0; i < kinds.length; i++) {
                var k = kinds[i];
                var r = ui.rows[k];
                var d = cfg.rows[k];
                r.onCb.value = !!d.on;
                setDrop(r.axisDrop, AXIS_VALUES, d.axisMode);
                setDrop(r.dirDrop, DIR_VALUES, d.direction);
                r.axes.x.edit.text = formatNum(d.x);
                r.axes.y.edit.text = formatNum(d.y);
                r.axes.z.edit.text = formatNum(d.z);
                r.uniEdit.text = formatNum(d.uniformRange);
                var uni = (d.axisMode === "uniform");
                r.axisGroup.visible = !uni;
                r.uniGroup.visible = uni;
            }
            var o = ui.rows.opa;
            o.onCb.value = !!cfg.rows.opa.on;
            setDrop(o.dirDrop, DIR_VALUES, cfg.rows.opa.direction);
            o.rangeEdit.text = formatNum(cfg.rows.opa.range);
        } catch (e) {}
        syncing = was;
    }

    function syncTimeControls() {
        var was = syncing;
        syncing = true;
        try {
            ui.timeDuration.onCb.value = !!cfg.time.duration.on;
            ui.timeDuration.edit.text = formatNum(cfg.time.duration.rangeFrames);
            setDrop(ui.timeDuration.drop, DIR_VALUES, cfg.time.duration.direction);
            ui.timeStart.onCb.value = !!cfg.time.start.on;
            ui.timeStart.edit.text = formatNum(cfg.time.start.rangeFrames);
            setDrop(ui.timeStart.drop, DIR_VALUES, cfg.time.start.direction);
        } catch (e) {}
        syncing = was;
    }

    function syncSwatches() {
        var cols = cfg.palette.colors;
        if (!(cols instanceof Array) || cols.length !== 5) return;
        var was = syncing;
        syncing = true;
        for (var i = 0; i < 5; i++) {
            var hex = cols[i];
            var sw = ui.color.swatches[i];
            sw.text = hex;
            ui.color.locks[i].value = !!cfg.palette.locked[i];
            try {
                var rgb = Palette.toRgb(hex);
                var r = rgb[0] / 255, g2 = rgb[1] / 255, b = rgb[2] / 255;
                var gfx = sw.graphics;
                if (gfx) {
                    sw.fillBrush = gfx.newBrush(gfx.BrushType.SOLID_COLOR, [r, g2, b, 1]);
                    var lum = 0.299 * r + 0.587 * g2 + 0.114 * b;
                    if (lum < 0.55) sw.textPen = gfx.newPen(gfx.PenType.SOLID_COLOR, [1, 1, 1], 1);
                    else sw.textPen = gfx.newPen(gfx.PenType.SOLID_COLOR, [0, 0, 0], 1);
                    sw.notify("onDraw");
                }
            } catch (e) {}
        }
        syncing = was;
    }

    function syncColorControls() {
        var was = syncing;
        syncing = true;
        try {
            ui.color.solidCb.value = !!cfg.color.targets.solid;
            ui.color.fillCb.value = !!cfg.color.targets.fill;
            ui.color.strokeCb.value = !!cfg.color.targets.stroke;
            ui.color.textCb.value = !!cfg.color.targets.text;
            ui.color.channelRb.value = (cfg.color.source === "channel");
            ui.color.paletteRb.value = (cfg.color.source === "palette");
            ui.color.channelEdit.text = formatNum(cfg.color.channelRange);
            ui.color.channelEdit.enabled = (cfg.color.source === "channel");
            setDrop(ui.color.assignDrop, ["sequence", "random"], cfg.color.assign);
            setDrop(ui.color.modeDrop, PAL_MODE_VALUES, cfg.palette.mode);
            setDrop(ui.color.presetDrop, PAL_PRESET_NAMES, cfg.palette.preset);
            ui.color.strengthSlider.value = Math.round(cfg.palette.strength * 100);
            ui.color.strengthLabel.text = Math.round(cfg.palette.strength * 100) + "%";
            ui.color.hueCb.value = (cfg.palette.hueMode === "fixed");
            ui.color.hueSlider.value = Math.round(cfg.palette.hue);
            ui.color.hueLabel.text = Math.round(cfg.palette.hue) + "°";
            ui.color.hueSlider.enabled = (cfg.action === "static" && cfg.palette.hueMode === "fixed");
        } catch (e) {}
        syncing = was;
        syncSwatches();
    }

    function syncQuickControls() {
        var was = syncing;
        syncing = true;
        try {
            var idx = indexOfStr(QUICK_VALUES, quickProp);
            if (idx < 0) { idx = 0; quickProp = "pos"; }
            ui.quickDrop.selection = idx;
            var multi = false;
            var row = null;
            if (quickProp === "pos" || quickProp === "rot" || quickProp === "scale") {
                row = cfg.rows[quickProp];
                multi = (row.axisMode !== "uniform");
            }
            ui.quickMultiGroup.visible = multi;
            ui.quickSingleGroup.visible = !multi;
            var baseMax = quickMaxFor(quickProp);
            if (multi) {
                var axes = ["x", "y", "z"];
                for (var a = 0; a < 3; a++) {
                    var q = ui.quickAxes[axes[a]];
                    var val = row[axes[a]] || 0;
                    q.slider.minvalue = 0;
                    q.slider.maxvalue = Math.max(baseMax, Math.ceil(val));
                    q.slider.value = val;
                    q.edit.text = formatNum(val);
                }
            } else {
                var val2, suffix = "";
                if (quickProp === "color") val2 = cfg.color.channelRange;
                else if (quickProp === "opa") val2 = cfg.rows.opa.range;
                else {
                    val2 = row.uniformRange;
                    if (quickProp === "scale") suffix = "%";
                }
                var qs = ui.quickSingle;
                qs.label.text = "±";
                qs.slider.minvalue = 0;
                qs.slider.maxvalue = Math.max(baseMax, Math.ceil(val2));
                qs.slider.value = val2;
                qs.edit.text = formatNum(val2);
                qs.suffix.text = suffix;
                qs.suffix.visible = (suffix !== "");
            }
        } catch (e) {}
        syncing = was;
    }

    function syncActionUI() {
        var isStatic = (cfg.action === "static");
        var isKeys = (cfg.action === "keys");
        var isNew = (cfg.action === "newkey");
        ui.allLayersCb.enabled = !isKeys;
        ui.motionGroup.visible = isNew;
        ui.color.solidCb.enabled = isStatic;
        ui.color.textCb.enabled = isStatic;
        ui.color.solidHint.visible = (isStatic && !!cfg.color.targets.solid);
        ui.color.paletteRb.enabled = true;
        ui.color.channelRb.enabled = true;
        ui.color.paletteGroup.visible = (cfg.color.source === "palette");
        ui.color.channelEdit.enabled = (cfg.color.source === "channel");
        ui.autoApplyCb.enabled = (isStatic && cfg.method === "base");
        ui.applyBtn.text = isStatic ? "应用静态值" : (isKeys ? "随机选中关键帧" : "新建关键帧");
        if (isStatic) ui.hintText.text = "静态值：改整条时间线；有关键帧的属性会自动跳过";
        else if (isKeys) ui.hintText.text = "选中关键帧：只改选中的键；全部图层不可用";
        else ui.hintText.text = "新建关键帧：在当前时间插入随机键；可勾选生成运动";
        ui.timeHeaderBtn.text = timeOpen ? "时间 ▾（仅静态值）" : "时间 ▸（仅静态值）";
    }

    function syncMotionUI() {
        var restore = !!cfg.motion.restore;
        ui.motionFramesEdit.enabled = restore;
        ui.motionReverseCb.enabled = restore;
        ui.restoreModeDrop.enabled = restore;
        ui.motionRestoreCb.enabled = (cfg.action === "newkey");
    }

    function syncTimeUI() {
        var isStatic = (cfg.action === "static");
        ui.timeContent.visible = timeOpen;
        ui.timeDuration.onCb.enabled = isStatic;
        ui.timeDuration.edit.enabled = isStatic;
        ui.timeDuration.drop.enabled = isStatic;
        ui.timeStart.onCb.enabled = isStatic;
        ui.timeStart.edit.enabled = isStatic;
        ui.timeStart.drop.enabled = isStatic;
    }

    function syncOrderUI() {
        ui.orderContent.visible = orderOpen;
        ui.orderOnCb.value = !!(cfg.order && cfg.order.on);
        ui.orderHeaderBtn.text = orderOpen ? "顺序 ▾" : "顺序 ▸";
        if (cfg.action === "keys") {
            ui.orderHint.text = "只打乱选中图层；锁定层保持位置";
        } else {
            ui.orderHint.text = "只打乱选中图层；勾「全部图层」时打乱全部（锁定层跳过）";
        }
    }

    function syncUIFromConfig() {
        ensurePaletteColors(cfg);
        var was = syncing;
        syncing = true;
        try {
            setRadio(ui.actionRadios, ACTION_VALUES, cfg.action);
            setRadio(ui.methodRadios, METHOD_VALUES, cfg.method);
            ui.allLayersCb.value = !!cfg.allLayers;
            ui.seedEdit.text = String(cfg.seed);
            ui.seedFixedCb.value = !!cfg.seedFixed;
            ui.autoApplyCb.value = !!cfg.autoApply;
            ui.motionRestoreCb.value = !!cfg.motion.restore;
            ui.motionFramesEdit.text = formatNum(cfg.motion.frames);
            ui.motionReverseCb.value = !!cfg.motion.reverse;
            ui.restoreModeDrop.selection = (cfg.motion.restoreMode === "current") ? 1 : 0;
            ui.orderOnCb.value = !!(cfg.order && cfg.order.on);
            syncRowControls();
            syncTimeControls();
            syncColorControls();
            syncQuickControls();
            syncActionUI();
            syncMotionUI();
            syncTimeUI();
            syncOrderUI();
        } catch (e) {}
        syncing = was;
        updateSelection();
        updateBaseStatus();
        layoutAll();
    }

    // ============================================================
    // 状态 / 结果
    // ============================================================

    function updateSelection() {
        var comp = getActiveComp();
        if (!comp) { ui.selText.text = "选区：未打开合成"; return; }
        var layers = [];
        try { layers = comp.selectedLayers || []; } catch (e) { layers = []; }
        var n = layers.length;
        if (cfg && (cfg.action === "static" || cfg.action === "newkey") && cfg.allLayers) n = comp.numLayers;
        var props = [];
        try { props = comp.selectedProperties || []; } catch (e2) { props = []; }
        var pCount = 0, kCount = 0;
        for (var i = 0; i < props.length; i++) {
            try {
                if (typeof props[i].selectedKeys === "undefined") continue;
                pCount++;
                var ks = props[i].selectedKeys;
                if (ks) kCount += ks.length;
            } catch (e3) {}
        }
        ui.selText.text = "选区：" + n + " 图层 / " + pCount + " 属性 / " + kCount + " 关键帧";
    }

    function updateBaseStatus() {
        var comp = getActiveComp();
        if (cfg.method === "overlay") {
            ui.baseStatusText.text = "基准：叠加不使用";
            return;
        }
        if (!comp) {
            ui.baseStatusText.text = "基准：—";
            return;
        }
        var st = getBaseStatus(comp, cfg);
        if (st === "ok") ui.baseStatusText.text = "基准：已记录";
        else ui.baseStatusText.text = "基准：应用时自动记录";
    }

    function errorMessage(code) {
        if (code === "no-comp") return "请先打开一个合成。";
        if (code === "no-layers") return "请先选中图层，或勾选「全部图层」。";
        if (code === "no-keys") return "没有选中的关键帧。\n请先在时间轴中选中要随机的关键帧。";
        if (code === "no-range") {
            if (cfg.action === "keys") return "选中的关键帧对应属性未启用或范围为 0。\n请勾选位置/旋转/缩放/不透明度/形状填充或描边，并填写大于 0 的范围。";
            if (cfg.action === "newkey") return "请至少勾选一个属性或形状颜色（填充/描边），并填写大于 0 的范围。\n（纯色源不能打关键帧）";
            return "请至少勾选一个属性或颜色，并填写大于 0 的范围。";
        }
        if (code === "base") return "自动记录基准失败。\n请检查图层/关键帧选择与当前时间后重试。";
        if (code === "motion-frames") return "生成运动的恢复帧数 N 必须是大于 0 的整数。";
        return "操作失败：" + code;
    }

    function shortError(code) {
        if (code === "no-comp") return "未打开合成";
        if (code === "no-layers") return "未选图层";
        if (code === "no-keys") return "未选关键帧";
        if (code === "no-range") return "未启用范围";
        if (code === "base") return "基准自动记录失败";
        if (code === "motion-frames") return "恢复帧数须非 0";
        return code;
    }

    function reportResult(stats) {
        var action = cfg.action;
        var parts = [];
        ui.resultText.text = "";
        if (stats.error) {
            alertFn(errorMessage(stats.error));
            ui.resultText.text = "未修改（" + shortError(stats.error) + "）";
            return;
        }
        if (action === "static") {
            if (stats.applied === 0 && stats.timeChanges === 0 && stats.orderChanges === 0) {
                if (stats.skippedKeys > 0) {
                    alertFn("勾选的属性全部因有关键帧被跳过。\n静态值不会修改有关键帧的属性。\n请改用「选中关键帧」或「新建关键帧」。");
                    ui.resultText.text = "未修改：全部目标都有关键帧";
                } else if (stats.skippedLocked > 0) {
                    alertFn("选中的图层已锁定，未修改。");
                    ui.resultText.text = "未修改：图层锁定";
                } else if (stats.errors > 0) {
                    alertFn("没有成功修改任何属性（" + stats.errors + " 个目标失败）。\n请检查图层类型、属性勾选与范围。");
                    ui.resultText.text = "未修改：目标写入失败";
                } else {
                    if (cfg.order && cfg.order.on) {
                        alertFn("没有可修改的属性，也没有可打乱的图层顺序。\n请检查属性勾选、范围、图层类型；图层顺序至少需要 2 个未锁定目标图层。");
                    } else {
                        alertFn("没有找到可修改的属性。\n请检查属性勾选、范围与图层类型（形状颜色只对形状图层生效）。");
                    }
                    ui.resultText.text = "未修改：没有可用目标";
                }
                return;
            }
            if (stats.applied > 0) parts.push("已修改 " + stats.applied + " 处" + (stats.touchedLayers > 0 ? "（" + stats.touchedLayers + " 图层）" : ""));
            if (stats.timeChanges > 0) parts.push("时间已调整 " + stats.timeChanges + " 层");
            if (stats.orderChanges > 0) parts.push("图层顺序已打乱（" + stats.orderLayers + " 层）");
            if (stats.skippedKeys > 0) parts.push("跳过 " + stats.skippedKeys + " 个有关键帧的属性");
            if (stats.skippedLocked > 0) parts.push("跳过 " + stats.skippedLocked + " 个锁定图层");
            if (stats.clamped > 0) parts.push("时间钳制 " + stats.clamped + " 次");
            if (stats.errors > 0) parts.push(stats.errors + " 个目标失败");
            ui.resultText.text = parts.join(" · ");
            if (stats.errors > 0) alertFn("有 " + stats.errors + " 个目标未能修改；其余修改已完成，可用 Ctrl+Z 撤销。");
            return;
        }
        if (action === "keys") {
            if (stats.keys === 0 && stats.orderChanges === 0) {
                var msgs = [];
                if (stats.skippedDisabled > 0) {
                    var cats = stats.skippedDisabledCategories.join("、");
                    msgs.push("选中的关键帧对应属性未启用或范围为 0" + (cats ? "（" + cats + "）" : "") + "。\n请勾选对应属性并填写大于 0 的范围。");
                }
                if (stats.skippedUnsupported > 0) {
                    var names = stats.skippedUnsupportedNames.join("、");
                    msgs.push("有 " + stats.skippedUnsupported + " 个属性暂不支持" + (names ? "（" + names + "）" : "") + "。\n目前支持：位置、旋转、缩放、不透明度、形状填充/描边颜色。");
                }
                if (stats.skippedLocked > 0) msgs.push("有 " + stats.skippedLocked + " 个锁定图层被跳过。");
                if (stats.errors > 0) msgs.push("有 " + stats.errors + " 个目标写入失败。");
                if (!msgs.length) msgs.push("没有可修改的关键帧。");
                alertFn(msgs.join("\n\n"));
                ui.resultText.text = "未修改：没有关键帧被修改";
                return;
            }
            if (stats.keys > 0) parts.push("已随机 " + stats.keys + " 个关键帧");
            if (stats.orderChanges > 0) parts.push("图层顺序已打乱（" + stats.orderLayers + " 层）");
            if (stats.touchedLayers > 0) parts.push(stats.touchedLayers + " 图层");
            if (stats.skippedDisabled > 0) parts.push("跳过 " + stats.skippedDisabled + " 个未启用属性");
            if (stats.skippedUnsupported > 0) parts.push("跳过 " + stats.skippedUnsupported + " 个不支持属性");
            if (stats.skippedLocked > 0) parts.push("跳过 " + stats.skippedLocked + " 个锁定图层");
            if (stats.errors > 0) parts.push(stats.errors + " 个目标失败");
            ui.resultText.text = parts.join(" · ");
            if (stats.errors > 0) alertFn("有 " + stats.errors + " 个目标未能修改；其余修改已完成，可用 Ctrl+Z 撤销。");
            return;
        }
        if (action === "newkey") {
            if (stats.keys === 0 && stats.orderChanges === 0) {
                if (stats.skippedLocked > 0 && stats.errors === 0) alertFn("目标图层已锁定，未修改。");
                else if (stats.errors > 0) alertFn("没有成功新建关键帧（" + stats.errors + " 个目标失败）。\n请检查属性勾选、范围与图层类型。");
                else alertFn("没有可新建的关键帧。\n请检查属性勾选、范围与图层（纯色源不能打关键帧）。");
                ui.resultText.text = "未修改：没有新键";
                return;
            }
            if (stats.keys > 0) parts.push("已新建 " + stats.keys + " 个关键帧");
            if (stats.orderChanges > 0) parts.push("图层顺序已打乱（" + stats.orderLayers + " 层）");
            if (stats.restoreKeys > 0) parts.push("含恢复键 " + stats.restoreKeys + " 个");
            if (stats.touchedLayers > 0) parts.push(stats.touchedLayers + " 图层");
            if (stats.skippedLocked > 0) parts.push("跳过 " + stats.skippedLocked + " 个锁定图层");
            if (stats.errors > 0) parts.push(stats.errors + " 个目标失败");
            ui.resultText.text = parts.join(" · ");
            if (stats.errors > 0) alertFn("有 " + stats.errors + " 个目标未能修改；其余修改已完成，可用 Ctrl+Z 撤销。");
        }
    }

    function quickReport(prop, stats) {
        var label = quickLabel(prop);
        if (stats.error) { ui.resultText.text = "快速调节·" + label + "：" + shortError(stats.error); return; }
        if (stats.applied === 0) {
            if (stats.skippedKeys > 0) ui.resultText.text = "快速调节·" + label + "：有关键帧的属性已跳过";
            else if (stats.skippedLocked > 0) ui.resultText.text = "快速调节·" + label + "：图层已锁定";
            else if (stats.errors > 0) ui.resultText.text = "快速调节·" + label + "：写入失败";
            else ui.resultText.text = "快速调节·" + label + "：没有可用属性";
            return;
        }
        var s = "快速调节·" + label + "：已修改 " + stats.applied + " 处";
        if (stats.skippedKeys > 0) s += "，跳过 " + stats.skippedKeys + " 个有关键帧的属性";
        if (stats.skippedLocked > 0) s += "，跳过 " + stats.skippedLocked + " 个锁定图层";
        if (stats.errors > 0) s += "，" + stats.errors + " 个失败";
        ui.resultText.text = s;
    }

    // ============================================================
    // 事件处理
    // ============================================================

    function onSimpleChange() {
        if (syncing) return;
        cfg = readConfig();
        ensurePaletteColors(cfg);
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function onActionChange() {
        if (syncing) return;
        cfg = readConfig();
        if (cfg.color.source === "palette") ensurePaletteColors(cfg);
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function onMethodChange() {
        if (syncing) return;
        cfg = readConfig();
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function onSourceChange() {
        if (syncing) return;
        cfg = readConfig();
        if (cfg.color.source === "palette") ensurePaletteColors(cfg);
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function onSeedEdit() {
        if (syncing) return;
        cfg = readConfig();
        paletteRollNow(cfg, false);
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function onSeedButton() {
        if (syncing) return;
        cfg = readConfig();
        cfg.seed = newSeed();
        paletteRollNow(cfg, false);
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function onTimeHeader() {
        if (syncing) return;
        timeOpen = !timeOpen;
        saveSetting("v4_timeOpen", timeOpen ? "1" : "0");
        syncUIFromConfig();
    }

    function onOrderHeader() {
        if (syncing) return;
        orderOpen = !orderOpen;
        saveSetting("v4_orderOpen", orderOpen ? "1" : "0");
        syncUIFromConfig();
    }

    function onPaletteSettingsChange() {
        if (syncing) return;
        cfg = readConfig();
        paletteRollNow(cfg, false);
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function onPaletteStrengthChanging() {
        if (syncing) return;
        ui.color.strengthLabel.text = Math.round(ui.color.strengthSlider.value) + "%";
    }

    function onPaletteHueChanging() {
        if (syncing) return;
        ui.color.hueLabel.text = Math.round(ui.color.hueSlider.value) + "°";
    }

    function onPaletteReroll() {
        if (syncing) return;
        cfg = readConfig();
        paletteRollNow(cfg, true);
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function toggleLock(i) {
        if (syncing) return;
        cfg = readConfig();
        if (!cfg.palette.colors || cfg.palette.colors.length !== 5) return;
        if (cfg.palette.locked[i]) cfg.palette.locked[i] = null;
        else cfg.palette.locked[i] = cfg.palette.colors[i];
        saveConfigToSettings(cfg);
        syncUIFromConfig();
    }

    function onQuickPropChanged() {
        if (syncing) return;
        var idx = ui.quickDrop.selection ? ui.quickDrop.selection.index : 0;
        quickProp = QUICK_VALUES[idx] || "pos";
        saveSetting("v4_quickProp", quickProp);
        syncQuickControls();
        layoutAll();
    }

    function setMainRangeFromQuick(prop, axis, val) {
        if (prop === "color") { ui.color.channelEdit.text = formatNum(val); return; }
        if (prop === "opa") { ui.rows.opa.rangeEdit.text = formatNum(val); return; }
        var r = ui.rows[prop];
        if (!r) return;
        if (axis) {
            r.axes[axis].edit.text = formatNum(val);
        } else if (cfg.rows[prop].axisMode === "uniform") {
            r.uniEdit.text = formatNum(val);
        }
    }

    function quickSliderEvent(axis, release) {
        if (syncing) return;
        var prop = quickProp;
        var ctl = axis ? ui.quickAxes[axis] : ui.quickSingle;
        if (!ctl) return;
        var val = Math.round(ctl.slider.value);
        var was = syncing;
        syncing = true;
        ctl.edit.text = formatNum(val);
        setMainRangeFromQuick(prop, axis, val);
        syncing = was;
        if (release) {
            cfg = readConfig();
            saveConfigToSettings(cfg);
            syncQuickControls();
            if (cfg.autoApply && cfg.action === "static" && cfg.method === "base") {
                doQuickApply(prop);
            }
        }
    }

    function quickEditEvent(axis) {
        if (syncing) return;
        var prop = quickProp;
        var ctl = axis ? ui.quickAxes[axis] : ui.quickSingle;
        if (!ctl) return;
        var val = numOrZero(ctl.edit.text);
        var was = syncing;
        syncing = true;
        ctl.edit.text = formatNum(val);
        var baseMax = quickMaxFor(prop);
        if (val > ctl.slider.maxvalue) ctl.slider.maxvalue = Math.max(baseMax, Math.ceil(val));
        ctl.slider.value = val;
        setMainRangeFromQuick(prop, axis, val);
        syncing = was;
        cfg = readConfig();
        saveConfigToSettings(cfg);
        syncQuickControls();
    }

    function doQuickApply(prop) {
        if (syncing) return;
        var comp = getActiveComp();
        if (!comp) { ui.resultText.text = "快速调节：未打开合成"; return; }
        cfg = readConfig();
        saveConfigToSettings(cfg);
        if (cfg.action !== "static" || cfg.method !== "base") return;
        if (prop === "color" && cfg.color.source !== "channel") {
            ui.resultText.text = "快速调节：色盘取色不接松手应用";
            return;
        }
        var enabled;
        if (prop === "color") enabled = !!(cfg.color.targets.solid || cfg.color.targets.fill || cfg.color.targets.stroke);
        else enabled = !!(cfg.rows[prop] && cfg.rows[prop].on);
        if (!enabled) {
            ui.resultText.text = "快速调节：" + quickLabel(prop) + "未启用，未应用";
            return;
        }
        var stats = applyConfig(comp, cfg, { only: prop });
        if (!cfg.seedFixed) ui.seedEdit.text = String(cfg.seed);
        saveConfigToSettings(cfg);
        quickReport(prop, stats);
        updateBaseStatus();
    }

    function doApply() {
        if (syncing) return;
        cfg = readConfig();
        ensurePaletteColors(cfg);
        saveConfigToSettings(cfg);
        var comp = getActiveComp();
        updateSelection();
        updateBaseStatus();
        if (!comp) { alertFn(errorMessage("no-comp")); ui.resultText.text = "未修改"; return; }
        var stats = applyConfig(comp, cfg);
        if (!cfg.seedFixed) ui.seedEdit.text = String(cfg.seed);
        saveConfigToSettings(cfg);
        syncSwatches();
        reportResult(stats);
        updateSelection();
        updateBaseStatus();
    }

    function refreshPresetDropdown(selectName) {
        var was = syncing;
        syncing = true;
        try {
            ui.presetDrop.removeAll();
            ui.presetDrop.add("item", "（选择配方）");
            var sel = 0;
            for (var i = 0; i < presetStore.items.length; i++) {
                ui.presetDrop.add("item", presetStore.items[i].name);
                if (selectName && presetStore.items[i].name === selectName) sel = i + 1;
            }
            ui.presetDrop.selection = sel;
        } catch (e) {}
        syncing = was;
    }

    function onPresetSelect() {
        if (syncing) return;
        var idx = ui.presetDrop.selection ? ui.presetDrop.selection.index : -1;
        if (idx <= 0) return;
        var item = presetStore.items[idx - 1];
        if (!item) return;
        cfg = normalizeConfig(deepCopy(item.config));
        ensurePaletteColors(cfg);
        saveConfigToSettings(cfg);
        syncUIFromConfig();
        ui.resultText.text = "已载入配方：" + item.name + "（未应用）";
    }

    function onSavePreset() {
        if (syncing) return;
        cfg = readConfig();
        var def = "配方" + (presetStore.items.length + 1);
        var curIdx = ui.presetDrop.selection ? ui.presetDrop.selection.index : 0;
        if (curIdx > 0 && presetStore.items[curIdx - 1]) def = presetStore.items[curIdx - 1].name;
        var name = promptFn("配方名称：", def);
        if (name === null || name === undefined) return;
        name = trimStr(String(name));
        if (!name) { alertFn("配方名称不能为空。"); return; }
        var exists = false;
        for (var i = 0; i < presetStore.items.length; i++) {
            if (presetStore.items[i].name === name) { exists = true; break; }
        }
        if (exists && !confirmFn("配方「" + name + "」已存在，是否覆盖？")) return;
        var res = savePreset(name, cfg);
        if (res.error) { alertFn("保存配方失败：" + res.error); return; }
        presetStore = loadPresetStore();
        refreshPresetDropdown(name);
        saveConfigToSettings(cfg);
        ui.resultText.text = (exists ? "已覆盖配方：" : "已保存配方：") + name;
    }

    function onDeletePreset() {
        if (syncing) return;
        var idx = ui.presetDrop.selection ? ui.presetDrop.selection.index : -1;
        if (idx <= 0) { alertFn("请先在下拉中选择要删除的配方。"); return; }
        var name = presetStore.items[idx - 1].name;
        if (!confirmFn("确定删除配方「" + name + "」？")) return;
        deletePreset(name);
        presetStore = loadPresetStore();
        refreshPresetDropdown("");
        ui.resultText.text = "已删除配方：" + name;
    }

    // ============================================================
    // UI 构建
    // ============================================================

    function buildRow(parent, key, label, isOpa) {
        var row = parent.add("group");
        row.orientation = "row";
        row.alignChildren = ["left", "center"];
        row.spacing = 3;
        var ctl = {};
        ctl.onCb = row.add("checkbox", undefined, label);
        ctl.onCb.preferredSize.width = 74;
        if (!isOpa) {
            ctl.axisDrop = makeDrop(row, AXIS_ITEMS, 58);
        } else {
            var sp = row.add("statictext", undefined, " ");
            sp.preferredSize.width = 58;
        }
        ctl.dirDrop = makeDrop(row, DIR_ITEMS, 72);
        if (isOpa) {
            row.add("statictext", undefined, "±");
            ctl.rangeEdit = addEdit(row, "20", 44);
        } else {
            ctl.axisGroup = row.add("group");
            ctl.axisGroup.orientation = "row";
            ctl.axisGroup.spacing = 2;
            ctl.axisGroup.alignChildren = ["left", "center"];
            ctl.axes = {};
            var axNames = ["X", "Y", "Z"];
            var axVals = ["x", "y", "z"];
            for (var i = 0; i < 3; i++) {
                var al = ctl.axisGroup.add("statictext", undefined, axNames[i]);
                al.preferredSize.width = 10;
                var ae = addEdit(ctl.axisGroup, "0", 42);
                ctl.axes[axVals[i]] = { label: al, edit: ae };
            }
            ctl.uniGroup = row.add("group");
            ctl.uniGroup.orientation = "row";
            ctl.uniGroup.spacing = 2;
            ctl.uniGroup.alignChildren = ["left", "center"];
            ctl.uniGroup.add("statictext", undefined, "±");
            ctl.uniEdit = addEdit(ctl.uniGroup, "0", 44);
            if (key === "scale") ctl.uniGroup.add("statictext", undefined, "%");
        }
        (function (k, c) {
            c.onCb.onClick = function () { if (!syncing) onSimpleChange(); };
            if (c.axisDrop) c.axisDrop.onChange = function () { if (!syncing) onSimpleChange(); };
            c.dirDrop.onChange = function () { if (!syncing) onSimpleChange(); };
            if (c.rangeEdit) c.rangeEdit.onChange = function () { if (!syncing) onSimpleChange(); };
            if (c.uniEdit) c.uniEdit.onChange = function () { if (!syncing) onSimpleChange(); };
            if (c.axes) {
                var names = ["x", "y", "z"];
                for (var j = 0; j < 3; j++) {
                    c.axes[names[j]].edit.onChange = function () { if (!syncing) onSimpleChange(); };
                }
            }
        })(key, ctl);
        return ctl;
    }

    function buildUI() {
        isPanel = (typeof Panel !== "undefined" && thisObj instanceof Panel);
        if (isPanel) win = thisObj;
        else win = new Window("palette", "随机应变 / Randomize It", undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 5;
        win.margins = [8, 6, 8, 6];

        // 顶栏
        var topRow = win.add("group");
        topRow.orientation = "row";
        topRow.alignChildren = ["left", "center"];
        topRow.spacing = 4;
        ui.selText = topRow.add("statictext", undefined, "选区：—");
        ui.selText.preferredSize.width = 285;
        ui.refreshBtn = topRow.add("button", undefined, "刷新");
        ui.refreshBtn.preferredSize.width = 46;
        ui.helpBtn = topRow.add("button", undefined, "?");
        ui.helpBtn.preferredSize.width = 24;
        ui.refreshBtn.onClick = function () { updateSelection(); updateBaseStatus(); };
        ui.helpBtn.onClick = function () { alertFn(HELP_TEXT); };

        // 动作
        var actionPanel = win.add("panel", undefined, "动作");
        actionPanel.orientation = "column";
        actionPanel.alignChildren = ["fill", "top"];
        actionPanel.spacing = 4;

        var actRow = actionPanel.add("group");
        actRow.orientation = "row";
        actRow.alignChildren = ["left", "center"];
        actRow.spacing = 4;
        actRow.add("statictext", undefined, "动作");
        var actionGroup = actRow.add("group");
        actionGroup.orientation = "row";
        actionGroup.spacing = 4;
        ui.actionRadios = [];
        for (var ar = 0; ar < ACTION_ITEMS.length; ar++) {
            var rb = actionGroup.add("radiobutton", undefined, ACTION_ITEMS[ar]);
            (function (r) { r.onClick = function () { if (!syncing) onActionChange(); }; })(rb);
            ui.actionRadios.push(rb);
        }
        ui.allLayersCb = actRow.add("checkbox", undefined, "全部图层");
        ui.allLayersCb.onClick = function () { if (!syncing) onSimpleChange(); };

        ui.hintText = actionPanel.add("statictext", undefined, "");
        ui.hintText.preferredSize.width = 350;

        ui.motionGroup = actionPanel.add("group");
        ui.motionGroup.orientation = "row";
        ui.motionGroup.alignChildren = ["left", "center"];
        ui.motionGroup.spacing = 4;
        ui.motionRestoreCb = ui.motionGroup.add("checkbox", undefined, "生成运动");
        ui.motionFramesEdit = addEdit(ui.motionGroup, formatNum(cfg.motion.frames), 34);
        ui.motionGroup.add("statictext", undefined, "帧后恢复");
        ui.motionReverseCb = ui.motionGroup.add("checkbox", undefined, "反向");
        ui.restoreModeDrop = makeDrop(ui.motionGroup, ["恢复帧原值", "当前值"], 100);
        ui.motionRestoreCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.motionFramesEdit.onChange = function () { if (!syncing) onSimpleChange(); };
        ui.motionReverseCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.restoreModeDrop.onChange = function () { if (!syncing) onSimpleChange(); };

        var methodRow = actionPanel.add("group");
        methodRow.orientation = "row";
        methodRow.alignChildren = ["left", "center"];
        methodRow.spacing = 4;
        methodRow.add("statictext", undefined, "随机方式");
        var methodGroup = methodRow.add("group");
        methodGroup.orientation = "row";
        methodGroup.spacing = 4;
        ui.methodRadios = [];
        for (var mr = 0; mr < METHOD_ITEMS.length; mr++) {
            var mrb = methodGroup.add("radiobutton", undefined, METHOD_ITEMS[mr]);
            (function (r) { r.onClick = function () { if (!syncing) onMethodChange(); }; })(mrb);
            ui.methodRadios.push(mrb);
        }
        ui.baseStatusText = methodRow.add("statictext", undefined, "基准：应用时自动记录");
        ui.baseStatusText.preferredSize.width = 140;

        var seedRow = actionPanel.add("group");
        seedRow.orientation = "row";
        seedRow.alignChildren = ["left", "center"];
        seedRow.spacing = 4;
        seedRow.add("statictext", undefined, "种子");
        ui.seedEdit = addEdit(seedRow, String(cfg.seed), 80);
        ui.seedBtn = seedRow.add("button", undefined, "换种子");
        ui.seedBtn.preferredSize.width = 56;
        ui.seedFixedCb = seedRow.add("checkbox", undefined, "固定");
        ui.autoApplyCb = seedRow.add("checkbox", undefined, "松手应用");
        ui.seedEdit.onChange = onSeedEdit;
        ui.seedBtn.onClick = onSeedButton;
        ui.seedFixedCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.autoApplyCb.onClick = function () { if (!syncing) onSimpleChange(); };

        // 属性
        var attrPanel = win.add("panel", undefined, "属性");
        attrPanel.orientation = "column";
        attrPanel.alignChildren = ["fill", "top"];
        attrPanel.spacing = 3;
        var headRow = attrPanel.add("group");
        headRow.orientation = "row";
        headRow.alignChildren = ["left", "center"];
        headRow.spacing = 3;
        var h1 = headRow.add("statictext", undefined, "属性");
        h1.preferredSize.width = 74;
        var h2 = headRow.add("statictext", undefined, "轴");
        h2.preferredSize.width = 58;
        var h3 = headRow.add("statictext", undefined, "方向");
        h3.preferredSize.width = 72;
        headRow.add("statictext", undefined, "范围");

        ui.rows = {};
        ui.rows.pos = buildRow(attrPanel, "pos", "位置", false);
        ui.rows.rot = buildRow(attrPanel, "rot", "旋转", false);
        ui.rows.scale = buildRow(attrPanel, "scale", "缩放", false);
        ui.rows.opa = buildRow(attrPanel, "opa", "不透明度", true);

        var quickRow = attrPanel.add("group");
        quickRow.orientation = "row";
        quickRow.alignChildren = ["left", "center"];
        quickRow.spacing = 4;
        quickRow.add("statictext", undefined, "快速调节");
        ui.quickDrop = makeDrop(quickRow, QUICK_ITEMS, 90);
        ui.quickDrop.onChange = onQuickPropChanged;

        ui.quickMultiGroup = attrPanel.add("group");
        ui.quickMultiGroup.orientation = "row";
        ui.quickMultiGroup.alignChildren = ["left", "center"];
        ui.quickMultiGroup.spacing = 6;
        ui.quickAxes = {};
        var qNames = ["X", "Y", "Z"];
        var qVals = ["x", "y", "z"];
        for (var qi = 0; qi < 3; qi++) {
            var qg = ui.quickMultiGroup.add("group");
            qg.orientation = "row";
            qg.alignChildren = ["left", "center"];
            qg.spacing = 2;
            var ql = qg.add("statictext", undefined, qNames[qi]);
            ql.preferredSize.width = 10;
            var qs = makeSlider(qg, 0, 0, 100);
            var qe = addEdit(qg, "0", 42);
            ui.quickAxes[qVals[qi]] = { label: ql, slider: qs, edit: qe };
            (function (ax) {
                var c = ui.quickAxes[ax];
                c.slider.onChanging = function () { quickSliderEvent(ax, false); };
                c.slider.onChange = function () { quickSliderEvent(ax, true); };
                c.edit.onChange = function () { quickEditEvent(ax); };
            })(qVals[qi]);
        }
        ui.quickSingleGroup = attrPanel.add("group");
        ui.quickSingleGroup.orientation = "row";
        ui.quickSingleGroup.alignChildren = ["left", "center"];
        ui.quickSingleGroup.spacing = 3;
        var qsl = ui.quickSingleGroup.add("statictext", undefined, "±");
        qsl.preferredSize.width = 12;
        var qss = makeSlider(ui.quickSingleGroup, 0, 0, 100);
        var qse = addEdit(ui.quickSingleGroup, "0", 44);
        var qsuf = ui.quickSingleGroup.add("statictext", undefined, "");
        ui.quickSingle = { label: qsl, slider: qss, edit: qse, suffix: qsuf };
        ui.quickSingle.slider.onChanging = function () { quickSliderEvent(null, false); };
        ui.quickSingle.slider.onChange = function () { quickSliderEvent(null, true); };
        ui.quickSingle.edit.onChange = function () { quickEditEvent(null); };

        // 时间
        ui.timeHeaderBtn = win.add("button", undefined, "时间 ▾（仅静态值）");
        ui.timeHeaderBtn.alignment = ["fill", "top"];
        ui.timeHeaderBtn.onClick = onTimeHeader;
        ui.timeContent = win.add("group");
        ui.timeContent.orientation = "column";
        ui.timeContent.alignChildren = ["fill", "top"];
        ui.timeContent.spacing = 3;
        var tDurRow = ui.timeContent.add("group");
        tDurRow.orientation = "row";
        tDurRow.alignChildren = ["left", "center"];
        tDurRow.spacing = 4;
        ui.timeDuration = {};
        ui.timeDuration.onCb = tDurRow.add("checkbox", undefined, "时长 ±");
        ui.timeDuration.edit = addEdit(tDurRow, formatNum(cfg.time.duration.rangeFrames), 36);
        tDurRow.add("statictext", undefined, "帧");
        ui.timeDuration.drop = makeDrop(tDurRow, DIR_ITEMS, 78);
        var tStartRow = ui.timeContent.add("group");
        tStartRow.orientation = "row";
        tStartRow.alignChildren = ["left", "center"];
        tStartRow.spacing = 4;
        ui.timeStart = {};
        ui.timeStart.onCb = tStartRow.add("checkbox", undefined, "起点 ±");
        ui.timeStart.edit = addEdit(tStartRow, formatNum(cfg.time.start.rangeFrames), 36);
        tStartRow.add("statictext", undefined, "帧");
        ui.timeStart.drop = makeDrop(tStartRow, DIR_ITEMS, 78);
        ui.timeDuration.onCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.timeDuration.edit.onChange = function () { if (!syncing) onSimpleChange(); };
        ui.timeDuration.drop.onChange = function () { if (!syncing) onSimpleChange(); };
        ui.timeStart.onCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.timeStart.edit.onChange = function () { if (!syncing) onSimpleChange(); };
        ui.timeStart.drop.onChange = function () { if (!syncing) onSimpleChange(); };

        // 颜色
        var colorPanel = win.add("panel", undefined, "颜色");
        colorPanel.orientation = "column";
        colorPanel.alignChildren = ["fill", "top"];
        colorPanel.spacing = 4;
        ui.color = {};
        var targetsRow = colorPanel.add("group");
        targetsRow.orientation = "row";
        targetsRow.alignChildren = ["left", "center"];
        targetsRow.spacing = 10;
        ui.color.solidCb = targetsRow.add("checkbox", undefined, "纯色");
        ui.color.fillCb = targetsRow.add("checkbox", undefined, "填充");
        ui.color.strokeCb = targetsRow.add("checkbox", undefined, "描边");
        ui.color.textCb = targetsRow.add("checkbox", undefined, "文字");
        ui.color.solidCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.color.fillCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.color.strokeCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.color.textCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.color.solidHint = colorPanel.add("statictext", undefined, "纯色改的是素材本身；共享同一纯色源的图层会一起变");
        ui.color.solidHint.preferredSize.width = 400;

        var srcRow = colorPanel.add("group");
        srcRow.orientation = "row";
        srcRow.alignChildren = ["left", "center"];
        srcRow.spacing = 4;
        srcRow.add("statictext", undefined, "来源");
        var srcRadios = srcRow.add("group");
        srcRadios.orientation = "row";
        srcRadios.spacing = 4;
        ui.color.channelRb = srcRadios.add("radiobutton", undefined, "通道±");
        ui.color.paletteRb = srcRadios.add("radiobutton", undefined, "色盘");
        srcRow.add("statictext", undefined, "通道范围");
        ui.color.channelEdit = addEdit(srcRow, formatNum(cfg.color.channelRange), 36);
        ui.color.channelRb.onClick = onSourceChange;
        ui.color.paletteRb.onClick = onSourceChange;
        ui.color.channelEdit.onChange = function () { if (!syncing) onSimpleChange(); };

        ui.color.paletteGroup = colorPanel.add("group");
        ui.color.paletteGroup.orientation = "column";
        ui.color.paletteGroup.alignChildren = ["fill", "top"];
        ui.color.paletteGroup.spacing = 4;
        var assignRow = ui.color.paletteGroup.add("group");
        assignRow.orientation = "row";
        assignRow.alignChildren = ["left", "center"];
        assignRow.spacing = 4;
        assignRow.add("statictext", undefined, "分配");
        ui.color.assignDrop = makeDrop(assignRow, ["顺序循环", "随机"], 88);
        ui.color.rerollBtn = assignRow.add("button", undefined, "换一组");
        ui.color.rerollBtn.preferredSize.width = 62;
        ui.color.assignDrop.onChange = function () { if (!syncing) onSimpleChange(); };
        ui.color.rerollBtn.onClick = onPaletteReroll;

        var swatchRow = ui.color.paletteGroup.add("group");
        swatchRow.orientation = "row";
        swatchRow.alignChildren = ["left", "top"];
        swatchRow.spacing = 4;
        ui.color.swatches = [];
        ui.color.locks = [];
        for (var si = 0; si < 5; si++) {
            var sg = swatchRow.add("group");
            sg.orientation = "column";
            sg.alignChildren = ["center", "top"];
            sg.spacing = 2;
            var sw = sg.add("iconbutton", undefined, undefined, { style: "toolbutton" });
            sw.preferredSize = [56, 22];
            sw.text = "#000000";
            sw.onDraw = drawSwatch;
            var lk = sg.add("checkbox", undefined, "锁");
            (function (idx, swCtl, lkCtl) {
                swCtl.onClick = function () { toggleLock(idx); };
                lkCtl.onClick = function () { toggleLock(idx); };
            })(si, sw, lk);
            ui.color.swatches.push(sw);
            ui.color.locks.push(lk);
        }

        var pmRow = ui.color.paletteGroup.add("group");
        pmRow.orientation = "row";
        pmRow.alignChildren = ["left", "center"];
        pmRow.spacing = 4;
        pmRow.add("statictext", undefined, "预设");
        ui.color.presetDrop = makeDrop(pmRow, PAL_PRESET_NAMES, 112);
        pmRow.add("statictext", undefined, "模式");
        ui.color.modeDrop = makeDrop(pmRow, PAL_MODE_LABELS, 68);
        ui.color.presetDrop.onChange = onPaletteSettingsChange;
        ui.color.modeDrop.onChange = onPaletteSettingsChange;

        var biasRow = ui.color.paletteGroup.add("group");
        biasRow.orientation = "row";
        biasRow.alignChildren = ["left", "center"];
        biasRow.spacing = 4;
        biasRow.add("statictext", undefined, "偏向");
        ui.color.strengthSlider = makeSlider(biasRow, 0, 0, 100);
        ui.color.strengthSlider.preferredSize.width = 120;
        ui.color.strengthLabel = biasRow.add("statictext", undefined, "0%");
        ui.color.strengthLabel.preferredSize.width = 36;
        ui.color.strengthSlider.onChanging = onPaletteStrengthChanging;
        ui.color.strengthSlider.onChange = onPaletteSettingsChange;

        var hueRow = ui.color.paletteGroup.add("group");
        hueRow.orientation = "row";
        hueRow.alignChildren = ["left", "center"];
        hueRow.spacing = 4;
        ui.color.hueCb = hueRow.add("checkbox", undefined, "色相限定");
        ui.color.hueSlider = makeSlider(hueRow, 0, 0, 360);
        ui.color.hueSlider.preferredSize.width = 100;
        ui.color.hueLabel = hueRow.add("statictext", undefined, "200°");
        ui.color.hueLabel.preferredSize.width = 40;
        ui.color.hueCb.onClick = onPaletteSettingsChange;
        ui.color.hueSlider.onChanging = onPaletteHueChanging;
        ui.color.hueSlider.onChange = onPaletteSettingsChange;

        // 顺序
        ui.orderHeaderBtn = win.add("button", undefined, "顺序 ▸");
        ui.orderHeaderBtn.alignment = ["fill", "top"];
        ui.orderHeaderBtn.onClick = onOrderHeader;
        ui.orderContent = win.add("group");
        ui.orderContent.orientation = "column";
        ui.orderContent.alignChildren = ["fill", "top"];
        ui.orderContent.spacing = 3;
        ui.orderOnCb = ui.orderContent.add("checkbox", undefined, "打乱图层顺序");
        ui.orderOnCb.onClick = function () { if (!syncing) onSimpleChange(); };
        ui.orderHint = ui.orderContent.add("statictext", undefined, "只打乱选中图层；勾「全部图层」时打乱全部（锁定层跳过）");
        ui.orderHint.preferredSize.width = 400;

        // 配方 / 应用
        var presetPanel = win.add("panel", undefined, "配方 / 应用");
        presetPanel.orientation = "column";
        presetPanel.alignChildren = ["fill", "top"];
        presetPanel.spacing = 4;
        var presetRow = presetPanel.add("group");
        presetRow.orientation = "row";
        presetRow.alignChildren = ["left", "center"];
        presetRow.spacing = 4;
        presetRow.add("statictext", undefined, "配方");
        ui.presetDrop = makeDrop(presetRow, ["（选择配方）"], 140);
        ui.savePresetBtn = presetRow.add("button", undefined, "保存");
        ui.savePresetBtn.preferredSize.width = 46;
        ui.deletePresetBtn = presetRow.add("button", undefined, "删除");
        ui.deletePresetBtn.preferredSize.width = 46;
        ui.presetDrop.onChange = onPresetSelect;
        ui.savePresetBtn.onClick = onSavePreset;
        ui.deletePresetBtn.onClick = onDeletePreset;

        ui.applyBtn = presetPanel.add("button", undefined, "应用静态值");
        ui.applyBtn.preferredSize.height = 28;
        ui.applyBtn.alignment = ["fill", "top"];
        ui.applyBtn.onClick = doApply;
        ui.resultText = presetPanel.add("statictext", undefined, "就绪");
        ui.resultText.preferredSize.width = 340;
    }

    // ============================================================
    // 启动
    // ============================================================

    try {
        var qp = getSettingRaw("v4_quickProp");
        if (qp && indexOfStr(QUICK_VALUES, qp) >= 0) quickProp = qp;
    } catch (eQp) {}
    try {
        var to = getSettingRaw("v4_timeOpen");
        if (to === "1") timeOpen = true;
        else if (to === "0") timeOpen = false;
    } catch (eTo) {}
    try {
        var oo = getSettingRaw("v4_orderOpen");
        if (oo === "1") orderOpen = true;
        else if (oo === "0") orderOpen = false;
    } catch (eOo) {}
    try {
        buildUI();
        presetStore = loadPresetStore();
        refreshPresetDropdown("");
        syncUIFromConfig();
        saveConfigToSettings(cfg);
    } catch (eBuild) {
        if (TEST_UI) {
            $.global.RL_TEST_UI_API = { buildError: String(eBuild) + " line=" + eBuild.line };
            return;
        }
        try { alert("随机应变面板初始化失败：" + eBuild.toString() + "\n行：" + eBuild.line); } catch (eAlert) {}
        return;
    }

    if (TEST_UI) {
        $.global.RL_TEST_UI_API = {
            win: win,
            ui: ui,
            readConfig: readConfig,
            getConfig: function () { return cfg; },
            setConfig: function (c) { cfg = normalizeConfig(c); },
            sync: syncUIFromConfig,
            updateSelection: updateSelection,
            updateBaseStatus: updateBaseStatus,
            doApply: doApply,
            doQuickApply: doQuickApply,
            quickSliderEvent: quickSliderEvent,
            quickEditEvent: quickEditEvent,
            toggleLock: toggleLock,
            onPaletteReroll: onPaletteReroll,
            onSeedButton: onSeedButton,
            onSeedEdit: onSeedEdit,
            onPresetSelect: onPresetSelect,
            onSavePreset: onSavePreset,
            onDeletePreset: onDeletePreset,
            onActionChange: onActionChange,
            onMethodChange: onMethodChange,
            onSimpleChange: onSimpleChange,
            onSourceChange: onSourceChange,
            onPaletteSettingsChange: onPaletteSettingsChange,
            onTimeHeader: onTimeHeader,
            onOrderHeader: onOrderHeader,
            onQuickPropChanged: onQuickPropChanged,
            refreshPresetDropdown: refreshPresetDropdown,
            setSyncing: function (v) { syncing = !!v; },
            getQuickProp: function () { return quickProp; },
            setQuickProp: function (p) { quickProp = p; saveSetting("v4_quickProp", p); syncQuickControls(); layoutAll(); },
            getTimeOpen: function () { return timeOpen; },
            getOrderOpen: function () { return orderOpen; },
            messages: uiTestMessages,
            helpText: HELP_TEXT
        };
        return;
    }

    win.onResizing = win.onResize = function () {
        try { win.layout.resize(); } catch (eR) {}
    };
    if (isPanel) {
        try { win.layout.resize(); } catch (ePanel) {}
    } else {
        try { win.center(); } catch (eCenter) {}
        try { win.show(); } catch (eShow) {}
    }

})(this);
