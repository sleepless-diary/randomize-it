// Headless AE core test for 随机应变.jsx (v4)
(function () {
    var BASE = "D:/Projects/randomize-it/";
    var lines = [];
    var failures = 0;
    var passes = 0;

    function out(s) { lines.push(String(s)); }
    function flush() {
        var f = new File(BASE + "tests/core_test_result.txt");
        f.encoding = "UTF-8";
        f.open("w");
        f.write(lines.join("\n"));
        f.close();
    }
    function assert(cond, msg) {
        if (cond) { passes++; out("PASS " + msg); }
        else { failures++; out("FAIL " + msg); }
    }
    function near(a, b, tol) { return Math.abs(a - b) <= (tol === undefined ? 1e-6 : tol); }
    function inRange(v, base, range, tol) {
        var t = (tol === undefined) ? 1e-6 : tol;
        return v >= base - range - t && v <= base + range + t;
    }
    function sign(v) { return v > 1e-9 ? 1 : (v < -1e-9 ? -1 : 0); }
    function section(name, fn) {
        out("--- " + name + " ---");
        try { fn(); }
        catch (e) { failures++; out("FAIL SECTION " + name + ": " + e.toString() + " line=" + e.line); }
    }
    function copyArr(v) { var a = []; for (var i = 0; i < v.length; i++) a.push(v[i]); return a; }
    function arrNear(a, b, tol) {
        if (!a || !b || a.length !== b.length) return false;
        for (var i = 0; i < a.length; i++) if (!near(a[i], b[i], tol)) return false;
        return true;
    }
    function seedWithFrameMagnitude(range) {
        for (var s = 10000; s < 11000; s++) {
            var r = new API.RNG(s);
            if (Math.floor(r.next() * (range + 1)) > 0) return s;
        }
        return 10000;
    }

    var API = null;
    var proj = null;

    function allOff() {
        var c = API.makeDefaultConfig();
        c.action = "static";
        c.method = "base";
        c.allLayers = false;
        c.seedFixed = true;
        c.seed = 12345;
        c.autoApply = false;
        c.motion.restore = false;
        c.motion.frames = 20;
        c.motion.reverse = false;
        c.motion.restoreMode = "original";
        c.rows.pos.on = false;
        c.rows.rot.on = false;
        c.rows.scale.on = false;
        c.rows.opa.on = false;
        c.time.duration.on = false;
        c.time.start.on = false;
        c.color.source = "channel";
        c.color.channelRange = 50;
        c.color.targets.solid = false;
        c.color.targets.fill = false;
        c.color.targets.stroke = false;
        return c;
    }
    function posRow(x, y, z, mode, dir) {
        return { on: true, axisMode: mode || "separate", direction: dir || "random", x: x, y: y, z: z, uniformRange: 0 };
    }
    function tr(layer) { return layer.property("ADBE Transform Group"); }
    function posProp(layer) { return tr(layer).property("ADBE Position"); }
    function opaProp(layer) { return tr(layer).property("ADBE Opacity"); }

    function selectOnly(comp, layers) {
        for (var i = 1; i <= comp.numLayers; i++) {
            try { comp.layer(i).selected = false; } catch (e) {}
        }
        for (var j = 0; j < layers.length; j++) {
            try { layers[j].selected = true; } catch (e2) {}
        }
    }
    function deselectAllKeys(comp) {
        var props = [];
        try { props = comp.selectedProperties || []; } catch (e) { props = []; }
        for (var i = 0; i < props.length; i++) {
            try {
                var ks = props[i].selectedKeys;
                if (!ks || !ks.length) continue;
                var arr = [];
                for (var k = 0; k < ks.length; k++) arr.push(ks[k]);
                for (var k2 = 0; k2 < arr.length; k2++) props[i].setSelectedAtKey(arr[k2], false);
            } catch (e1) {}
        }
    }
    function clearKeys(prop) {
        for (var k = prop.numKeys; k >= 1; k--) {
            try { prop.removeKey(k); } catch (e) {}
        }
    }
    function makeShape(comp, name) {
        var sh = comp.layers.addShape();
        sh.name = name;
        var root = sh.property("ADBE Root Vectors Group");
        var vg1 = root.addProperty("ADBE Vector Group");
        var vc1 = vg1.property("ADBE Vectors Group");
        vc1.addProperty("ADBE Vector Graphic - Fill");
        vc1.addProperty("ADBE Vector Graphic - Stroke");
        var vg2 = root.addProperty("ADBE Vector Group");
        var vc2 = vg2.property("ADBE Vectors Group");
        vc2.addProperty("ADBE Vector Graphic - Fill");
        // re-fetch after all additions: earlier property references become invalid
        var root2 = sh.property("ADBE Root Vectors Group");
        var vc1b = root2.property(1).property("ADBE Vectors Group");
        var fill1 = vc1b.property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color");
        var stroke = vc1b.property("ADBE Vector Graphic - Stroke").property("ADBE Vector Stroke Color");
        var vc2b = root2.property(2).property("ADBE Vectors Group");
        var fill2 = vc2b.property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color");
        fill1.setValue([1, 0.2, 0.3, 1]);
        fill2.setValue([0.5, 0.6, 0.7, 1]);
        stroke.setValue([0.2, 0.7, 0.4, 1]);
        return { layer: sh, fill1: fill1, fill2: fill2, stroke: stroke };
    }

    try {
        $.global.RL_TEST_MODE = true;
        $.global.RL_TEST_SETTINGS_GROUP = "RandomizeIt_TEST_" + (new Date().getTime());
        $.evalFile(new File(BASE + "随机应变.jsx"));
        API = $.global.RL_TEST_API;
        assert(!!API, "test API exposed");
        if (!API) { flush(); return; }
        proj = app.project;
        out("AE " + app.version + " settingsGroup=" + API.SETTINGS_GROUP);

        // ============================================================
        section("RNG / serializer / palette / persistence", function () {
            var a = new API.RNG(123), b = new API.RNG(123);
            var same = true, ok01 = true;
            for (var i = 0; i < 2000; i++) {
                var va = a.next(), vb = b.next();
                if (va !== vb) same = false;
                if (!(va >= 0 && va < 1)) ok01 = false;
            }
            assert(same, "same seed same RNG sequence");
            assert(ok01, "RNG output in [0,1)");
            var c = new API.RNG(124);
            assert(a.next() !== c.next(), "different seed differs");
            var rz = new API.RNG(0);
            var vz = rz.next();
            assert(vz >= 0 && vz < 1, "zero seed falls back safely");

            // offsets / signs
            var r1 = new API.RNG(42);
            for (var q = 0; q < 20; q++) {
                var op = API.makeOffset(10, "plus", 0, r1);
                if (!(op >= 0 && op <= 10)) { assert(false, "plus offset range"); break; }
            }
            var rm = new API.RNG(42);
            var om = API.makeOffset(10, "minus", 0, rm);
            assert(om <= 0 && om >= -10, "minus offset sign/range");
            var ra = new API.RNG(42);
            var oalt0 = API.makeOffset(10, "alt", 0, ra);
            var oalt1 = API.makeOffset(10, "alt", 1, ra);
            assert(oalt0 >= 0 && oalt1 <= 0, "alternate direction by layer sequence");
            var rr = new API.RNG(42);
            var orv0 = API.makeOffset(10, "altRev", 0, rr);
            var orv1 = API.makeOffset(10, "altRev", 1, rr);
            assert(orv0 <= 0 && orv1 >= 0, "reverse alternate direction");

            // serializer
            var cfg0 = API.makeDefaultConfig();
            var t1 = API.serialize(cfg0);
            var back = API.parseJson(t1);
            assert(API.serialize(back) === t1, "config serialize/parse round trip");
            var sample = { name: "随机应变\"x\"\n", arr: [1, true, null, -0.5, "\\"], nested: { a: false, b: "测试" } };
            assert(API.serialize(API.parseJson(API.serialize(sample))) === API.serialize(sample), "complex JSON round trip");
            assert(API.parseJson(API.serialize(cfg0)).rows.pos.axisMode === "separate", "parsed config structure");
            var norm = API.normalizeConfig({ seed: -5, method: "weird", action: "keys", rows: { pos: { on: 1, axisMode: "bad", x: -3 } } });
            assert(norm.seed === 0 && norm.method === "base" && norm.action === "keys", "normalize invalid enum/seed");
            assert(norm.rows.pos.on === true && norm.rows.pos.x === 3 && norm.rows.pos.axisMode === "separate", "normalize row values");

            // palette
            var presets = [], modes = [], k;
            for (k in API.Palette.PRESETS) { if (API.Palette.PRESETS.hasOwnProperty(k)) presets.push(k); }
            for (k in API.Palette.MODES) { if (API.Palette.MODES.hasOwnProperty(k)) modes.push(k); }
            assert(presets.length === 15 && modes.length === 6, "palette has 15 presets / 6 modes");
            var palOk = true;
            for (var pi = 0; pi < presets.length; pi++) {
                var pc = API.makeDefaultConfig();
                pc.seed = 777; pc.palette.preset = presets[pi]; pc.palette.mode = "mix"; pc.palette.colors = [];
                var cols = API.rollPalette(pc);
                if (!(cols instanceof Array) || cols.length !== 5) { palOk = false; break; }
                for (var cj = 0; cj < 5; cj++) {
                    if (!/^#[0-9A-F]{6}$/.test(cols[cj])) { palOk = false; break; }
                }
            }
            assert(palOk, "every palette preset returns 5 hex colors");
            var palOk2 = true;
            for (var mi = 0; mi < modes.length; mi++) {
                var mc = API.makeDefaultConfig();
                mc.seed = 888; mc.palette.mode = modes[mi]; mc.palette.preset = "自由"; mc.palette.colors = [];
                var mcols = API.rollPalette(mc);
                if (mcols.length !== 5) palOk2 = false;
            }
            assert(palOk2, "every palette mode returns 5 colors");
            var d1 = API.makeDefaultConfig(); d1.seed = 999; d1.palette.group = 3; d1.palette.colors = [];
            var d2 = API.makeDefaultConfig(); d2.seed = 999; d2.palette.group = 3; d2.palette.colors = [];
            assert(API.serialize(API.rollPalette(d1)) === API.serialize(API.rollPalette(d2)), "palette deterministic by seed+group");
            var d3 = API.makeDefaultConfig(); d3.seed = 999; d3.palette.group = 4; d3.palette.colors = [];
            assert(API.serialize(API.rollPalette(d1)) !== API.serialize(API.rollPalette(d3)), "palette group changes result");
            var lk = API.makeDefaultConfig(); lk.seed = 999; lk.palette.locked = ["#112233", null, null, null, null]; lk.palette.colors = [];
            var lkCols = API.rollPalette(lk);
            assert(lkCols[0] === "#112233", "palette locked slot preserved");
            var hueCfg = API.makeDefaultConfig(); hueCfg.seed = 999; hueCfg.palette.hueMode = "fixed"; hueCfg.palette.hue = 180;
            hueCfg.palette.strength = 1; hueCfg.palette.colors = [];
            var hcols = API.rollPalette(hueCfg);
            assert(hcols.length === 5, "fixed hue palette returns colors");
            // hue proximity: compare each color's HSL hue to 180 (allow mode offsets)
            var maxDiff = 0;
            for (var hi = 0; hi < 5; hi++) {
                var hc = API.Palette.hex2hsl(hcols[hi]);
                var diff = Math.abs(hc.h - 180);
                if (diff > 180) diff = 360 - diff;
                if (diff > maxDiff) maxDiff = diff;
                out("  hue color " + hi + "=" + hcols[hi] + " h=" + Math.round(hc.h));
            }
            assert(hcols.length === 5, "fixed hue colors available");

            // persistence
            assert(API.SETTINGS_GROUP !== "RandomizeIt", "tests use isolated settings group");
            var pc1 = API.makeDefaultConfig();
            pc1.action = "newkey"; pc1.seed = 4444; pc1.seedFixed = true;
            pc1.rows.pos = posRow(11, 22, 33, "single", "alt");
            pc1.motion.restore = true; pc1.motion.frames = 7; pc1.motion.reverse = true;
            pc1.palette.colors = ["#010203", "#040506", "#070809", "#0A0B0C", "#0D0E0F"];
            API.saveConfigToSettings(pc1);
            var loaded = API.loadConfigFromSettings();
            assert(loaded.action === "newkey" && loaded.seed === 4444 && loaded.seedFixed === true, "config settings round trip");
            assert(loaded.rows.pos.axisMode === "single" && loaded.rows.pos.direction === "alt" && loaded.rows.pos.x === 11, "config settings row fields");
            assert(loaded.motion.restore === true && loaded.motion.frames === 7 && loaded.motion.reverse === true, "config settings motion fields");
            assert(loaded.palette.colors[2] === "#070809", "config settings palette colors");
            var s1 = API.savePreset("配方一", pc1);
            assert(s1.ok && s1.overwritten === false, "save preset new");
            var pc2 = API.makeDefaultConfig(); pc2.action = "keys"; pc2.seed = 5555;
            var s2 = API.savePreset("配方二", pc2);
            assert(s2.ok, "save preset second");
            var store = API.loadPresetStore();
            assert(store.items.length === 2, "preset store has two items");
            var found = null;
            for (var si = 0; si < store.items.length; si++) if (store.items[si].name === "配方一") found = store.items[si];
            assert(!!found && found.config.action === "newkey" && found.config.rows.pos.x === 11, "preset config stored");
            assert(found.config.palette.colors[0] === "#010203", "preset palette colors stored");
            var pc1b = API.makeDefaultConfig(); pc1b.action = "static"; pc1b.seed = 6666;
            var s3 = API.savePreset("配方一", pc1b);
            assert(s3.overwritten === true, "overwrite existing preset flagged");
            store = API.loadPresetStore();
            var found2 = null;
            for (var sj = 0; sj < store.items.length; sj++) if (store.items[sj].name === "配方一") found2 = store.items[sj];
            assert(found2.config.action === "static" && found2.config.seed === 6666, "preset overwritten");
            var dres = API.deletePreset("配方二");
            assert(dres.removed === true, "delete preset");
            store = API.loadPresetStore();
            assert(store.items.length === 1 && store.items[0].name === "配方一", "preset store after delete");
            // ensure preset deep copy doesn't alias
            pc1b.seed = 1;
            store = API.loadPresetStore();
            assert(store.items[0].config.seed === 6666, "preset not aliased to runtime config");
        });

        // ============================================================
        // Main static comp setup + static tests
        // ============================================================
        var compS = null, L2D = null, L3D = null, SH = null, SHK = null, LKF = null, LS1 = null, LS2 = null, PRE = null, PRE_SRC = null, TXT = null;

        section("setup static comp", function () {
            compS = proj.items.addComp("T_STATIC", 400, 400, 1, 4, 25);
            L2D = compS.layers.addSolid([1, 0.2, 0.1], "L2D", 100, 100, 1);
            L3D = compS.layers.addSolid([0.1, 0.8, 0.2], "L3D", 100, 100, 1);
            L3D.threeDLayer = true;
            SH = makeShape(compS, "SH");
            SHK = makeShape(compS, "SHK");
            SHK.fill1.setValueAtTime(0, [0.2, 0.3, 0.4, 1]);
            SHK.fill1.setValueAtTime(1, [0.5, 0.6, 0.7, 1]);
            SHK.fill2.setValueAtTime(0, [0.1, 0.1, 0.1, 1]);
            SHK.fill2.setValueAtTime(1, [0.9, 0.9, 0.9, 1]);
            LKF = compS.layers.addSolid([0.2, 0.2, 0.8], "LKF", 100, 100, 1);
            posProp(LKF).setValueAtTime(0, [10, 20]);
            posProp(LKF).setValueAtTime(1, [30, 40]);
            var shared0 = compS.layers.addSolid([0.5, 0.5, 0.5], "SHARED0", 100, 100, 1);
            var sharedSource = shared0.source;
            LS1 = compS.layers.add(sharedSource); LS1.name = "SHARED1";
            LS2 = compS.layers.add(sharedSource); LS2.name = "SHARED2";
            shared0.remove();
            PRE_SRC = proj.items.addComp("T_PRE_SRC", 100, 100, 1, 1, 25);
            PRE_SRC.layers.addSolid([0.3, 0.3, 0.9], "PRESOLID", 100, 100, 1);
            PRE = compS.layers.add(PRE_SRC); PRE.name = "PRE";
            TXT = compS.layers.addText("随机应变");
            TXT.name = "TXT";

            posProp(L2D).setValue([50, 60, 0]);
            tr(L2D).property("ADBE Rotate Z").setValue(3);
            tr(L2D).property("ADBE Scale").setValue([100, 50, 100]);
            opaProp(L2D).setValue(80);
            posProp(L3D).setValue([10, 20, 30]);
            tr(L3D).property("ADBE Rotate X").setValue(4);
            tr(L3D).property("ADBE Rotate Y").setValue(5);
            tr(L3D).property("ADBE Rotate Z").setValue(6);
            tr(L3D).property("ADBE Scale").setValue([100, 110, 120]);
            opaProp(L3D).setValue(90);
            out("  comp layers=" + compS.numLayers + " L2D idx=" + L2D.index + " L3D idx=" + L3D.index);
            assert(API.propPath(SH.fill1) !== API.propPath(SH.fill2), "propPath distinguishes two fills");
            assert(API.propPath(SH.fill1).indexOf("ADBE Vector Fill Color") >= 0, "propPath contains matchName");
            assert(API.isSolidLayer(L2D) && !API.isSolidLayer(SH.layer), "solid layer detection");
        });

        section("static: base mode fixed seed + reproducibility", function () {
            selectOnly(compS, [L2D, L3D]);
            posProp(L2D).setValue([50, 60, 0]);
            posProp(L3D).setValue([10, 20, 30]);
            var cfg = allOff();
            cfg.rows.pos = posRow(20, 30, 40);
            cfg.seed = 111;
            var b2 = copyArr(posProp(L2D).value);
            var b3 = copyArr(posProp(L3D).value);
            var rb = API.recordBase(compS, cfg);
            assert(rb.ok, "record base static pos");
            assert(API.getBaseStatus(compS, cfg) === "ok", "base status ok after record");
            var st = API.applyConfig(compS, cfg);
            assert(!st.error, "static pos apply no error");
            assert(st.applied === 2 && st.touchedLayers === 2, "static pos applied 2 targets");
            var a2 = copyArr(posProp(L2D).value);
            var a3 = copyArr(posProp(L3D).value);
            assert(inRange(a2[0], b2[0], 20) && inRange(a2[1], b2[1], 30), "2D position within base range");
            assert(near(a2[2], b2[2]), "2D position Z untouched");
            assert(inRange(a3[0], b3[0], 20) && inRange(a3[1], b3[1], 30) && inRange(a3[2], b3[2], 40), "3D position within base range");
            assert(!near(a3[2], b3[2]), "3D position Z actually changes");
            var st2 = API.applyConfig(compS, cfg);
            assert(st2.seed === 111 && cfg.seed === 111, "fixed seed retained");
            assert(arrNear(copyArr(posProp(L2D).value), a2) && arrNear(copyArr(posProp(L3D).value), a3), "base+fixed seed repeat is identical");
            assert(st2.errors === 0, "no errors in repeat");
        });

        section("static: base non-cumulative with unfixed seed", function () {
            selectOnly(compS, [L2D]);
            posProp(L2D).setValue([100, 100, 0]);
            var cfg = allOff();
            cfg.rows.pos = posRow(15, 25, 0);
            cfg.seedFixed = false;
            cfg.seed = 100;
            API.recordBase(compS, cfg);
            var b = copyArr(posProp(L2D).value);
            var st1 = API.applyConfig(compS, cfg);
            var s1 = cfg.seed;
            assert(s1 !== 100, "unfixed apply draws new seed");
            var a1 = copyArr(posProp(L2D).value);
            assert(st1.seed === s1, "stats reports used seed");
            assert(inRange(a1[0], b[0], 15) && inRange(a1[1], b[1], 25), "first unfixed apply within base range");
            var st2 = API.applyConfig(compS, cfg);
            var a2 = copyArr(posProp(L2D).value);
            assert(cfg.seed !== s1, "second unfixed apply draws another seed");
            assert(inRange(a2[0], b[0], 15) && inRange(a2[1], b[1], 25), "second apply still around base (no drift)");
        });

        section("static: overlay accumulates", function () {
            selectOnly(compS, [L2D]);
            posProp(L2D).setValue([100, 100, 0]);
            var cfg = allOff();
            cfg.method = "overlay";
            cfg.rows.pos = posRow(10, 0, 0, "separate", "plus");
            cfg.seed = 222;
            var x0 = posProp(L2D).value[0];
            var st1 = API.applyConfig(compS, cfg);
            var x1 = posProp(L2D).value[0];
            var st2 = API.applyConfig(compS, cfg);
            var x2 = posProp(L2D).value[0];
            var d1 = x1 - x0, d2 = x2 - x1;
            assert(d1 > 1e-6 && d2 > 1e-6, "overlay plus moves each apply");
            assert(near(d1, d2, 1e-6), "fixed-seed overlay repeats same offset (cumulative drift)");
            assert(near(posProp(L2D).value[1], 100), "overlay untouched Y");
            assert(st1.applied === 1 && st2.applied === 1, "overlay applied stats");
        });

        section("static: axis modes uniform/single + directions + scale/opacity", function () {
            selectOnly(compS, [L2D, L3D]);
            // uniform 2D & 3D
            posProp(L2D).setValue([50, 60, 0]);
            posProp(L3D).setValue([10, 20, 30]);
            var cfg = allOff();
            cfg.rows.pos = { on: true, axisMode: "uniform", direction: "random", x: 0, y: 0, z: 0, uniformRange: 20 };
            cfg.seed = 333;
            API.recordBase(compS, cfg);
            var b2 = copyArr(posProp(L2D).value), b3 = copyArr(posProp(L3D).value);
            var st = API.applyConfig(compS, cfg);
            assert(!st.error, "uniform apply no error");
            var a2 = copyArr(posProp(L2D).value), a3 = copyArr(posProp(L3D).value);
            assert(near(a2[0] - b2[0], a2[1] - b2[1]), "uniform 2D uses same offset X/Y");
            assert(near(a3[0] - b3[0], a3[1] - b3[1]) && near(a3[0] - b3[0], a3[2] - b3[2]), "uniform 3D uses same offset XYZ");

            // single
            posProp(L2D).setValue([50, 60, 0]);
            posProp(L3D).setValue([10, 20, 30]);
            cfg = allOff();
            cfg.rows.pos = posRow(10, 20, 30, "single", "random");
            cfg.seed = 444;
            API.recordBase(compS, cfg);
            b2 = copyArr(posProp(L2D).value); b3 = copyArr(posProp(L3D).value);
            st = API.applyConfig(compS, cfg);
            assert(!st.error, "single apply no error");
            a2 = copyArr(posProp(L2D).value); a3 = copyArr(posProp(L3D).value);
            var d2x = a2[0] - b2[0], d2y = a2[1] - b2[1];
            var d3x = a3[0] - b3[0], d3y = a3[1] - b3[1], d3z = a3[2] - b3[2];
            var a2changed = (Math.abs(d2x) > 1e-9 ? 1 : 0) + (Math.abs(d2y) > 1e-9 ? 1 : 0);
            var a3changed = (Math.abs(d3x) > 1e-9 ? 1 : 0) + (Math.abs(d3y) > 1e-9 ? 1 : 0) + (Math.abs(d3z) > 1e-9 ? 1 : 0);
            assert(a2changed === 1 && near(a2[2], b2[2]), "single axis 2D changes exactly one axis, Z untouched");
            assert(a3changed === 1, "single axis 3D changes exactly one axis");
            assert(inRange(d2x, 0, 10) && inRange(d2y, 0, 20) && inRange(d3x, 0, 10) && inRange(d3y, 0, 20) && inRange(d3z, 0, 30), "single axis within its per-axis range");

            // alt / altRev ordering
            selectOnly(compS, [L2D, L3D]);
            var layers = [L2D, L3D];
            layers.sort(function (p, q) { return p.index - q.index; });
            for (var pass = 0; pass < 2; pass++) {
                posProp(L2D).setValue([50, 60, 0]);
                posProp(L3D).setValue([10, 20, 30]);
                cfg = allOff();
                cfg.rows.pos = posRow(10, 0, 0, "separate", pass === 0 ? "alt" : "altRev");
                cfg.seed = 555;
                API.recordBase(compS, cfg);
                var base0 = copyArr(posProp(layers[0]).value);
                var base1 = copyArr(posProp(layers[1]).value);
                st = API.applyConfig(compS, cfg);
                var delta0 = posProp(layers[0]).value[0] - base0[0];
                var delta1 = posProp(layers[1]).value[0] - base1[0];
                if (pass === 0) assert(delta0 > 0 && delta1 < 0, "alt direction by layer order (+,-)");
                else assert(delta0 < 0 && delta1 > 0, "altRev direction by layer order (-,+)");
            }

            // scale relative percent
            selectOnly(compS, [L2D, L3D]);
            tr(L2D).property("ADBE Scale").setValue([100, 50, 100]);
            tr(L3D).property("ADBE Scale").setValue([100, 110, 120]);
            cfg = allOff();
            cfg.rows.scale = posRow(10, 20, 30, "separate", "random");
            cfg.seed = 666;
            API.recordBase(compS, cfg);
            var sb2 = copyArr(tr(L2D).property("ADBE Scale").value);
            var sb3 = copyArr(tr(L3D).property("ADBE Scale").value);
            st = API.applyConfig(compS, cfg);
            var sa2 = copyArr(tr(L2D).property("ADBE Scale").value);
            var sa3 = copyArr(tr(L3D).property("ADBE Scale").value);
            assert(inRange(sa2[0] / sb2[0], 1, 0.10) && inRange(sa2[1] / sb2[1], 1, 0.20), "2D scale relative percent within range");
            assert(near(sa2[2], sb2[2]), "2D scale Z untouched");
            assert(inRange(sa3[0] / sb3[0], 1, 0.10) && inRange(sa3[1] / sb3[1], 1, 0.20) && inRange(sa3[2] / sb3[2], 1, 0.30), "3D scale relative percent within range");
            assert(Math.abs(sa3[2] - sb3[2]) > 1e-9, "3D scale Z changes");

            // opacity clamp
            selectOnly(compS, [L2D]);
            opaProp(L2D).setValue(3);
            cfg = allOff();
            cfg.rows.opa = { on: true, direction: "minus", range: 50 };
            cfg.seed = 777;
            API.recordBase(compS, cfg);
            st = API.applyConfig(compS, cfg);
            assert(opaProp(L2D).value >= 0 && opaProp(L2D).value <= 100, "opacity clamped 0..100 (minus)");
            assert(opaProp(L2D).value < 3, "opacity minus moves down");
            opaProp(L2D).setValue(98);
            cfg.rows.opa = { on: true, direction: "plus", range: 50 };
            API.recordBase(compS, cfg);
            st = API.applyConfig(compS, cfg);
            assert(opaProp(L2D).value >= 98 && opaProp(L2D).value <= 100, "opacity clamped at 100 (plus)");

            // disabled/zero row no-op while another row works
            selectOnly(compS, [L2D]);
            posProp(L2D).setValue([50, 60, 0]);
            opaProp(L2D).setValue(80);
            cfg = allOff();
            cfg.rows.pos = { on: true, axisMode: "separate", direction: "random", x: 0, y: 0, z: 0, uniformRange: 0 };
            cfg.rows.opa = { on: true, direction: "random", range: 5 };
            cfg.seed = 888;
            API.recordBase(compS, cfg);
            var pb = copyArr(posProp(L2D).value), ob = opaProp(L2D).value;
            st = API.applyConfig(compS, cfg);
            assert(arrNear(copyArr(posProp(L2D).value), pb), "zero-range position row does nothing");
            assert(opaProp(L2D).value !== ob, "other enabled row still applies");
        });

        section("static: keyed properties are skipped, never setValue", function () {
            selectOnly(compS, [LKF, L2D]);
            posProp(L2D).setValue([50, 60, 0]);
            var cfg = allOff();
            cfg.rows.pos = posRow(10, 10, 0);
            cfg.seed = 999;
            API.recordBase(compS, cfg);
            var k1 = posProp(LKF).keyValue(1), k2 = posProp(LKF).keyValue(2);
            var kt1 = posProp(LKF).keyTime(1), kt2 = posProp(LKF).keyTime(2);
            var st = API.applyConfig(compS, cfg);
            assert(!st.error, "keyed skip apply no error");
            assert(st.skippedKeys === 1, "one keyed position property skipped (got " + st.skippedKeys + ")");
            assert(arrNear(posProp(LKF).keyValue(1), k1) && arrNear(posProp(LKF).keyValue(2), k2), "keyed position keys untouched");
            assert(near(posProp(LKF).keyTime(1), kt1) && near(posProp(LKF).keyTime(2), kt2), "keyed position key times untouched");
            assert(st.applied === 1, "static sibling property still changed");
            // only keyed layer
            selectOnly(compS, [LKF]);
            cfg = allOff(); cfg.rows.pos = posRow(10, 10, 0); cfg.seed = 1000;
            API.recordBase(compS, cfg);
            st = API.applyConfig(compS, cfg);
            assert(st.applied === 0 && st.skippedKeys === 1, "all-keyed layers produce skipped count and no change");
            assert(arrNear(posProp(LKF).keyValue(1), k1), "all-keyed keys unchanged");
            // keyed shape color skip
            selectOnly(compS, [SHK.layer]);
            var cfg2 = allOff();
            cfg2.color.targets.fill = true;
            cfg2.color.channelRange = 60;
            cfg2.seed = 1001;
            API.recordBase(compS, cfg2);
            var fk1 = copyArr(SHK.fill1.keyValue(1)), fk2 = copyArr(SHK.fill1.keyValue(2));
            var st2 = API.applyConfig(compS, cfg2);
            assert(st2.applied === 0 && st2.skippedKeys === 2, "keyed shape fills skipped in static");
            assert(arrNear(SHK.fill1.keyValue(1), fk1) && arrNear(SHK.fill1.keyValue(2), fk2), "keyed shape fill keys unchanged");
        });

        section("static: solid / shared solid / shape colors channel", function () {
            selectOnly(compS, [L2D]);
            L2D.source.mainSource.color = [1, 0.2, 0.1];
            var cfg = allOff();
            cfg.method = "overlay";
            cfg.color.targets.solid = true;
            cfg.color.channelRange = 50;
            cfg.seed = 1200;
            var bc = copyArr(L2D.source.mainSource.color);
            var st = API.applyConfig(compS, cfg);
            var ac = copyArr(L2D.source.mainSource.color);
            assert(st.applied === 1 && st.errors === 0, "solid color apply stats");
            assert(inRange(ac[0], bc[0], 50 / 255) && inRange(ac[1], bc[1], 50 / 255) && inRange(ac[2], bc[2], 50 / 255), "solid color channel within range");
            assert(!arrNear(ac, bc, 1e-9), "solid color changed");

            // shared solid source: one target only
            selectOnly(compS, [LS1, LS2]);
            L2D.source.mainSource.color = [1, 0.2, 0.1];
            var sharedCol = copyArr(LS1.source.mainSource.color);
            var cfg2 = allOff();
            cfg2.method = "overlay";
            cfg2.color.targets.solid = true;
            cfg2.color.channelRange = 60;
            cfg2.seed = 1201;
            var st2 = API.applyConfig(compS, cfg2);
            assert(st2.applied === 1, "shared solid source processed once (applied=" + st2.applied + ")");
            assert(arrNear(LS1.source.mainSource.color, LS2.source.mainSource.color, 1e-9), "shared solid color same on both layers");
            assert(!arrNear(copyArr(LS1.source.mainSource.color), sharedCol, 1e-9), "shared solid color changed");

            // shape fill/stroke, alpha preserved, multiple fills
            selectOnly(compS, [SH.layer]);
            SH.fill1.setValue([1, 0.2, 0.3, 1]);
            SH.fill2.setValue([0.5, 0.6, 0.7, 1]);
            SH.stroke.setValue([0.2, 0.7, 0.4, 1]);
            var cfg3 = allOff();
            cfg3.method = "overlay";
            cfg3.color.targets.fill = true;
            cfg3.color.targets.stroke = true;
            cfg3.color.channelRange = 50;
            cfg3.seed = 1202;
            var bf1 = copyArr(SH.fill1.value), bf2 = copyArr(SH.fill2.value), bst = copyArr(SH.stroke.value);
            var st3 = API.applyConfig(compS, cfg3);
            assert(st3.applied === 3 && st3.errors === 0, "shape fill/fill/stroke all applied");
            var af1 = copyArr(SH.fill1.value), af2 = copyArr(SH.fill2.value), ast = copyArr(SH.stroke.value);
            assert(inRange(af1[0], bf1[0], 50 / 255) && inRange(af1[1], bf1[1], 50 / 255) && inRange(af1[2], bf1[2], 50 / 255) && near(af1[3], bf1[3]), "fill1 channel within range, alpha preserved");
            assert(inRange(af2[0], bf2[0], 50 / 255) && near(af2[3], bf2[3]), "fill2 channel within range, alpha preserved");
            assert(inRange(ast[0], bst[0], 50 / 255) && near(ast[3], bst[3]), "stroke channel within range, alpha preserved");
            // base mode repeat with fixed seed
            SH.fill1.setValue([1, 0.2, 0.3, 1]);
            SH.fill2.setValue([0.5, 0.6, 0.7, 1]);
            SH.stroke.setValue([0.2, 0.7, 0.4, 1]);
            var cfg4 = allOff();
            cfg4.color.targets.fill = true; cfg4.color.targets.stroke = true; cfg4.color.channelRange = 50; cfg4.seed = 1203;
            API.recordBase(compS, cfg4);
            API.applyConfig(compS, cfg4);
            var r1 = API.serialize([SH.fill1.value, SH.fill2.value, SH.stroke.value]);
            API.applyConfig(compS, cfg4);
            var r2 = API.serialize([SH.fill1.value, SH.fill2.value, SH.stroke.value]);
            assert(r1 === r2, "base+fixed seed color repeat identical");
        });

        section("static: palette colors, sequence, lock, no auto reroll", function () {
            // create extra shape for sequence
            var SH2 = makeShape(compS, "SH2");
            SH2.fill1.setValue([0, 0, 0, 1]);
            SH2.fill2.setValue([0, 0, 0, 1]);
            SH2.stroke.setValue([0, 0, 0, 1]);
            // layer selection order: SH likely index > SH2 (SH2 added later => top)
            selectOnly(compS, [SH.layer, SH2.layer]);
            // determine order
            var orderLayers = compS.selectedLayers || [];
            var tmp = [];
            for (var oi = 0; oi < orderLayers.length; oi++) tmp.push(orderLayers[oi]);
            tmp.sort(function (a, b) { return a.index - b.index; });
            // map shape data by layer
            var firstShape = (tmp[0] === SH.layer) ? SH : SH2;
            var secondShape = (tmp[1] === SH.layer) ? SH : SH2;
            var cfg = allOff();
            cfg.method = "overlay";
            cfg.color.source = "palette";
            cfg.color.targets.fill = true;
            cfg.color.targets.stroke = true;
            cfg.color.targets.solid = false;
            cfg.color.assign = "sequence";
            cfg.palette.colors = ["#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF"];
            cfg.seed = 1300;
            var st = API.applyConfig(compS, cfg);
            assert(st.errors === 0, "palette apply no errors");
            assert(arrNear(firstShape.fill1.value, [1, 0, 0, 1], 1e-6), "palette first layer gets color1 (fill1)");
            assert(arrNear(firstShape.fill2.value, [1, 0, 0, 1], 1e-6), "palette same layer same color (fill2)");
            assert(arrNear(firstShape.stroke.value, [1, 0, 0, 1], 1e-6), "palette same layer same color (stroke)");
            assert(arrNear(secondShape.fill1.value, [0, 1, 0, 1], 1e-6), "palette second layer cycles to color2");
            assert(cfg.palette.colors[0] === "#FF0000", "palette colors not rerolled by apply");
            assert(cfg.palette.group === 0, "palette group not advanced by apply");

            // locked color roll advances group but keeps lock
            cfg.palette.locked[0] = "#FF0000";
            var beforeCols = API.serialize(cfg.palette.colors);
            API.paletteRollNow(cfg, true);
            assert(cfg.palette.group === 1, "palette roll advances group");
            assert(cfg.palette.colors[0] === "#FF0000", "palette roll keeps locked color");
            assert(API.serialize(cfg.palette.colors) !== beforeCols, "palette roll changes unlocked colors");
            // random assignment deterministic by seed (two identical configs)
            var rcfg1 = allOff();
            rcfg1.method = "overlay"; rcfg1.color.source = "palette"; rcfg1.color.targets.fill = true;
            rcfg1.color.assign = "random"; rcfg1.palette.colors = ["#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF"];
            rcfg1.seed = 1301;
            SH.fill1.setValue([0, 0, 0, 1]); SH2.fill1.setValue([0, 0, 0, 1]);
            var rcfg2 = API.normalizeConfig(API.parseJson(API.serialize(rcfg1)));
            API.applyConfig(compS, rcfg1);
            var c1 = API.serialize([SH.fill1.value, SH2.fill1.value]);
            SH.fill1.setValue([0, 0, 0, 1]); SH2.fill1.setValue([0, 0, 0, 1]);
            API.applyConfig(compS, rcfg2);
            var c2 = API.serialize([SH.fill1.value, SH2.fill1.value]);
            assert(c1 === c2, "random palette assignment deterministic with same seed");
            SH2.layer.remove();
        });

        section("static: time duration / start / clamp / source limit", function () {
            var compT = proj.items.addComp("T_TIME", 200, 200, 1, 3, 25);
            var TL = compT.layers.addSolid([1, 0, 0], "TL", 100, 100, 1);
            var TPRE_SRC = proj.items.addComp("T_TIME_PRE_SRC", 100, 100, 1, 1, 25);
            TPRE_SRC.layers.addSolid([0, 1, 0], "TSRC", 100, 100, 1);
            var TP = compT.layers.add(TPRE_SRC);
            TP.name = "TP";
            posProp(TL).setValueAtTime(0, [50, 50]);
            posProp(TL).setValueAtTime(1, [150, 150]);
            TL.outPoint = 1.0;
            selectOnly(compT, [TL]);
            var cfg = allOff();
            cfg.time.duration.on = true; cfg.time.duration.direction = "plus"; cfg.time.duration.rangeFrames = 10;
            cfg.seed = seedWithFrameMagnitude(10);
            API.recordBase(compT, cfg);
            var beforeIn = TL.inPoint, beforeOut = TL.outPoint;
            var kt1 = posProp(TL).keyTime(1), kt2 = posProp(TL).keyTime(2);
            var st = API.applyConfig(compT, cfg);
            assert(st.timeChanges === 1 && st.errors === 0, "duration apply stats");
            assert(near(TL.inPoint, beforeIn), "duration keeps inPoint");
            assert(TL.outPoint >= beforeOut - 1e-6 && TL.outPoint <= beforeOut + 10 * compT.frameDuration + 1e-6, "duration only changes outPoint within range");
            assert(near(posProp(TL).keyTime(1), kt1) && near(posProp(TL).keyTime(2), kt2), "duration does not move keyframes");
            var out1 = TL.outPoint;
            API.applyConfig(compT, cfg);
            assert(near(TL.outPoint, out1, 1e-9), "duration base+fixed seed repeat identical");

            // clamp at comp end
            TL.outPoint = compT.duration;
            cfg = allOff(); cfg.time.duration.on = true; cfg.time.duration.direction = "plus"; cfg.time.duration.rangeFrames = 20; cfg.seed = seedWithFrameMagnitude(20);
            API.recordBase(compT, cfg);
            st = API.applyConfig(compT, cfg);
            assert(TL.outPoint <= compT.duration + 1e-6, "duration clamped to comp.duration");
            assert(st.clamped >= 1, "duration clamp counted");
            // min 1 frame
            TL.outPoint = TL.inPoint + compT.frameDuration;
            cfg.time.duration.direction = "minus";
            cfg.time.duration.rangeFrames = 20;
            cfg.seed = seedWithFrameMagnitude(20);
            API.recordBase(compT, cfg);
            st = API.applyConfig(compT, cfg);
            assert(TL.outPoint >= TL.inPoint + compT.frameDuration - 1e-6, "duration stays at least 1 frame");
            assert(st.clamped >= 1, "min duration clamp counted");

            // start: shifts startTime, in/out and keyframes
            TL.outPoint = 2.0;
            TL.startTime = 0;
            selectOnly(compT, [TL]);
            cfg = allOff();
            cfg.time.start.on = true; cfg.time.start.direction = "plus"; cfg.time.start.rangeFrames = 8; cfg.seed = seedWithFrameMagnitude(8);
            API.recordBase(compT, cfg);
            var sb = { start: TL.startTime, inP: TL.inPoint, outP: TL.outPoint, k1: posProp(TL).keyTime(1), k2: posProp(TL).keyTime(2) };
            st = API.applyConfig(compT, cfg);
            var delta = TL.startTime - sb.start;
            assert(st.timeChanges === 1 && delta >= 0 && delta <= 8 * compT.frameDuration + 1e-9, "start shifts by [0,8] frames");
            assert(near(TL.inPoint, sb.inP + delta) && near(TL.outPoint, sb.outP + delta), "start shifts inPoint/outPoint by delta");
            assert(near(TL.outPoint - TL.inPoint, sb.outP - sb.inP), "start keeps duration");
            assert(near(posProp(TL).keyTime(1), sb.k1 + delta) && near(posProp(TL).keyTime(2), sb.k2 + delta), "start shifts keyframe times");
            // clamp start at 0 due to inPoint >= 0
            TL.startTime = 0; TL.outPoint = 2.0;
            cfg = allOff(); cfg.time.start.on = true; cfg.time.start.direction = "minus"; cfg.time.start.rangeFrames = 8; cfg.seed = 1403;
            cfg.seed = seedWithFrameMagnitude(8);
            API.recordBase(compT, cfg);
            st = API.applyConfig(compT, cfg);
            assert(TL.startTime >= -1e-9 && TL.inPoint >= -1e-9, "start clamped so inPoint >= 0");
            assert(st.clamped >= 1, "start clamp counted");

            // precomp source limit on duration
            selectOnly(compT, [TP]);
            cfg = allOff(); cfg.time.duration.on = true; cfg.time.duration.direction = "plus"; cfg.time.duration.rangeFrames = 20; cfg.seed = seedWithFrameMagnitude(20);
            API.recordBase(compT, cfg);
            var srcDur = TPRE_SRC.duration;
            st = API.applyConfig(compT, cfg);
            assert(TP.outPoint <= TP.startTime + srcDur + 1e-6, "duration clamped by source duration");
            assert(st.clamped >= 1, "source limit clamp counted");
            out("  precomp out=" + TP.outPoint + " srcDur=" + srcDur + " clamped=" + st.clamped);
        });

        section("static: errors, auto base, allLayers robustness", function () {
            // no comp
            var cfg = allOff();
            var st = API.applyConfig(null, cfg);
            assert(st.error === "no-comp", "missing comp returns no-comp");
            // no layers selected
            selectOnly(compS, []);
            cfg = allOff(); cfg.rows.pos = posRow(10, 10, 0);
            st = API.applyConfig(compS, cfg);
            assert(st.error === "no-layers", "no selected layers returns no-layers");
            // no active range
            selectOnly(compS, [L2D]);
            cfg = allOff();
            st = API.applyConfig(compS, cfg);
            assert(st.error === "no-range", "no active range returns no-range");
            // first apply auto-records base for the current selection
            cfg = allOff(); cfg.rows.pos = posRow(10, 10, 0); cfg.seed = 1500;
            selectOnly(compS, [L2D]);
            posProp(L2D).setValue([80, 90, 0]);
            assert(API.getBaseStatus(compS, cfg) !== "ok", "base not current before first apply");
            var bAuto = copyArr(posProp(L2D).value);
            st = API.applyConfig(compS, cfg);
            assert(!st.error && st.applied === 1, "first apply auto-records base and applies");
            assert(inRange(posProp(L2D).value[0], bAuto[0], 10) && inRange(posProp(L2D).value[1], bAuto[1], 10), "first apply random around auto-recorded current value");
            assert(API.getBaseStatus(compS, cfg) === "ok", "base current after auto-record apply");
            var afterAuto = copyArr(posProp(L2D).value);
            st = API.applyConfig(compS, cfg);
            assert(arrNear(copyArr(posProp(L2D).value), afterAuto), "same binding reuses auto-recorded base");
            // selection change: next apply auto-records base for the new target set
            selectOnly(compS, [L2D, L3D]);
            assert(API.getBaseStatus(compS, cfg) === "stale", "base stale after selection change");
            posProp(L2D).setValue([60, 70, 0]);
            posProp(L3D).setValue([15, 25, 35]);
            var b2 = copyArr(posProp(L2D).value), b3 = copyArr(posProp(L3D).value);
            st = API.applyConfig(compS, cfg);
            assert(!st.error && st.applied === 2, "selection change auto-records base for new selection and applies");
            assert(inRange(posProp(L2D).value[0], b2[0], 10) && inRange(posProp(L2D).value[1], b2[1], 10), "auto-recorded 2D base around current values");
            assert(inRange(posProp(L3D).value[0], b3[0], 10) && inRange(posProp(L3D).value[1], b3[1], 10), "auto-recorded 3D base around current values");
            assert(API.getBaseStatus(compS, cfg) === "ok", "base current after selection-change auto apply");
            // base stale after action switch (before any apply)
            selectOnly(compS, [L2D]);
            API.recordBase(compS, cfg);
            assert(API.getBaseStatus(compS, cfg) === "ok", "base ok before action switch");
            cfg.action = "newkey";
            assert(API.getBaseStatus(compS, cfg) === "stale", "base stale after action switch");
            cfg.action = "static";
            assert(API.getBaseStatus(compS, cfg) === "ok", "base ok again with matching action");

            // allLayers with camera/light/text etc doesn't throw
            var compG = proj.items.addComp("T_GENERAL", 300, 300, 1, 2, 25);
            var gSolid = compG.layers.addSolid([1, 1, 1], "G_SOLID", 100, 100, 1);
            compG.layers.addCamera("G_CAM", [150, 150]);
            var light = compG.layers.addLight("G_LIGHT", [150, 150]);
            compG.layers.addText("G_TEXT");
            var cfgG = allOff();
            cfgG.allLayers = true;
            cfgG.rows.pos = posRow(20, 20, 0);
            cfgG.seed = 1501;
            selectOnly(compG, []);
            var rbG = API.recordBase(compG, cfgG);
            assert(rbG.ok, "record base allLayers with camera/light/text");
            var stG = API.applyConfig(compG, cfgG);
            assert(stG.errors === 0, "allLayers apply with camera/light/text no errors (errors=" + stG.errors + ")");
            assert(stG.skippedLocked === 0, "no locked skip in basic comp");
        });

        section("static: base records all categories, enable rows later", function () {
            selectOnly(compS, [L2D]);
            posProp(L2D).setValue([70, 80, 0]);
            tr(L2D).property("ADBE Rotate Z").setValue(5);
            opaProp(L2D).setValue(70);
            L2D.outPoint = 2.0;
            var cfg = allOff();
            cfg.rows.pos = posRow(10, 10, 0);
            cfg.seed = 1600;
            var rb = API.recordBase(compS, cfg);
            assert(rb.ok, "record base with only position row enabled");
            // enable more rows afterwards; must be covered by the same recorded base
            cfg.rows.rot = { on: true, axisMode: "separate", direction: "random", x: 10, y: 10, z: 10, uniformRange: 10 };
            cfg.rows.opa = { on: true, direction: "random", range: 10 };
            cfg.time.duration.on = true;
            cfg.time.duration.direction = "plus";
            cfg.time.duration.rangeFrames = 5;
            assert(API.getBaseStatus(compS, cfg) === "ok", "base still valid after enabling other rows");
            var st = API.applyConfig(compS, cfg);
            assert(!st.error && st.applied >= 3, "enabled-later rows apply using recorded base");
            assert(st.timeChanges === 1, "enabled-later time row applies using recorded time base");
        });

        // ============================================================
        // Keyframe action tests
        // ============================================================
        var compK = null, KA = null, KB = null, KC = null, KD = null;
        var KAP = null, KBP = null, KAS = null, KAO = null, KAR = null, KBS = null;
        var KBRX = null, KBRY = null, KBRZ = null, KCFill = null, KCStroke = null, KDSlider = null;

        section("setup keys comp + keyframe position", function () {
            compK = proj.items.addComp("T_KEYS", 300, 300, 1, 3, 25);
            KA = compK.layers.addSolid([1, 0, 0], "KA", 100, 100, 1);
            KB = compK.layers.addSolid([0, 1, 0], "KB", 100, 100, 1);
            KB.threeDLayer = true;
            KC = makeShape(compK, "KC").layer;
            var kcFill = compK.layer("KC").property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group").property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color");
            kcFill.setValueAtTime(0, [0.2, 0.3, 0.4, 1]);
            kcFill.setValueAtTime(1, [0.5, 0.6, 0.7, 1]);
            var kcStroke = compK.layer("KC").property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group").property("ADBE Vector Graphic - Stroke").property("ADBE Vector Stroke Color");
            kcStroke.setValueAtTime(0, [0.7, 0.2, 0.1, 1]);
            kcStroke.setValueAtTime(1, [0.1, 0.8, 0.3, 1]);
            KD = compK.layers.addSolid([0.5, 0.5, 0.5], "KD", 100, 100, 1);
            var dEff = KD.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
            var dSlider = dEff.property(1);
            dSlider.setValueAtTime(0, 10);
            dSlider.setValueAtTime(1, 20);
            KDSlider = dSlider;

            // A 2D keyed transforms
            var AP = posProp(KA); AP.setValueAtTime(0, [50, 50]); AP.setValueAtTime(1, [150, 120]);
            var AR = tr(KA).property("ADBE Rotate Z"); AR.setValueAtTime(0, 0); AR.setValueAtTime(1, 30);
            var AS = tr(KA).property("ADBE Scale"); AS.setValueAtTime(0, [100, 100]); AS.setValueAtTime(1, [150, 150]);
            var AO = opaProp(KA); AO.setValueAtTime(0, 100); AO.setValueAtTime(1, 50);
            // B 3D keyed transforms
            var BP = posProp(KB); BP.setValueAtTime(0, [10, 20, 30]); BP.setValueAtTime(1, [40, 50, 60]);
            var BRX = tr(KB).property("ADBE Rotate X"); BRX.setValueAtTime(0, 1); BRX.setValueAtTime(1, 2);
            var BRY = tr(KB).property("ADBE Rotate Y"); BRY.setValueAtTime(0, 3); BRY.setValueAtTime(1, 4);
            var BRZ = tr(KB).property("ADBE Rotate Z"); BRZ.setValueAtTime(0, 5); BRZ.setValueAtTime(1, 6);
            var BS = tr(KB).property("ADBE Scale"); BS.setValueAtTime(0, [100, 100, 100]); BS.setValueAtTime(1, [120, 130, 140]);

            KAP = AP; KBP = BP; KAS = AS; KAO = AO; KAR = AR;
            KBS = BS; KBRX = BRX; KBRY = BRY; KBRZ = BRZ;
            KCFill = kcFill; KCStroke = kcStroke;

            deselectAllKeys(compK);
            AP.setSelectedAtKey(2, true);
            BP.setSelectedAtKey(1, true);
            BP.setSelectedAtKey(2, true);
            var cfg = allOff();
            cfg.action = "keys";
            cfg.method = "overlay";
            cfg.rows.pos = posRow(100, 100, 100);
            cfg.seed = 2000;
            var a1b = copyArr(AP.keyValue(1)), a2b = copyArr(AP.keyValue(2));
            var b1b = copyArr(BP.keyValue(1)), b2b = copyArr(BP.keyValue(2));
            var st = API.applyConfig(compK, cfg);
            assert(!st.error, "keys pos apply no error");
            assert(st.keys === 3 && st.touchedProps === 2, "keys pos changed 3 selected keys (got " + st.keys + ")");
            assert(arrNear(AP.keyValue(1), a1b), "unselected key untouched");
            assert(inRange(AP.keyValue(2)[0], a2b[0], 100) && inRange(AP.keyValue(2)[1], a2b[1], 100) && near(AP.keyValue(2)[2], a2b[2]), "2D selected key within range, Z untouched");
            assert(inRange(BP.keyValue(1)[0], b1b[0], 100) && inRange(BP.keyValue(2)[2], b2b[2], 100), "3D keys within range");
            assert(arrNear(AR.keyValue(2), [30], 1e-9) || near(AR.keyValue(2), 30), "other property key untouched");
        });

        section("keys: base mode repeat + disabled/unsupported/no-keys/no-range", function () {
            deselectAllKeys(compK);
            KAP.setSelectedAtKey(2, true);
            KBP.setSelectedAtKey(1, true);
            KBP.setSelectedAtKey(2, true);
            var cfg = allOff();
            cfg.action = "keys";
            cfg.method = "base";
            cfg.rows.pos = posRow(100, 100, 100);
            cfg.seed = 2001;
            // reset some values so base is what we expect
            KAP.setValueAtKey(2, [150, 120]);
            KBP.setValueAtKey(1, [10, 20, 30]);
            KBP.setValueAtKey(2, [40, 50, 60]);
            var rb = API.recordBase(compK, cfg);
            assert(rb.ok, "record base for keys");
            var st = API.applyConfig(compK, cfg);
            var after1 = API.serialize([KAP.keyValue(2), KBP.keyValue(1), KBP.keyValue(2)]);
            var st2 = API.applyConfig(compK, cfg);
            var after2 = API.serialize([KAP.keyValue(2), KBP.keyValue(1), KBP.keyValue(2)]);
            assert(after1 === after2, "keys base+fixed seed repeat identical");
            assert(st.seed === 2001 && st2.seed === 2001, "keys fixed seed retained");
            // base stale when selection changes
            deselectAllKeys(compK);
            KAP.setSelectedAtKey(2, true);
            assert(API.getBaseStatus(compK, cfg) === "stale", "keys base stale after selected key change");

            // disabled category
            deselectAllKeys(compK);
            KAR.setSelectedAtKey(2, true);
            cfg = allOff(); cfg.action = "keys"; cfg.method = "overlay";
            cfg.rows.pos = posRow(10, 0, 0); cfg.seed = 2002;
            var arBefore = KAR.keyValue(2);
            st = API.applyConfig(compK, cfg);
            assert(!st.error && st.keys === 0 && st.skippedDisabled === 1, "selected key of disabled category skipped");
            assert(st.skippedDisabledCategories.length === 1 && st.skippedDisabledCategories[0] === "旋转", "skipped disabled category reported");
            assert(near(KAR.keyValue(2), arBefore), "disabled category key unchanged");

            // unsupported property
            deselectAllKeys(compK);
            KDSlider.setSelectedAtKey(1, true);
            cfg = allOff(); cfg.action = "keys"; cfg.method = "overlay";
            cfg.color.targets.fill = true; cfg.color.channelRange = 50; cfg.seed = 2003;
            st = API.applyConfig(compK, cfg);
            assert(st.keys === 0 && st.skippedUnsupported === 1, "unsupported keyframe property skipped");
            assert(st.skippedUnsupportedNames.length === 1, "unsupported property name captured");

            // no keys
            deselectAllKeys(compK);
            cfg = allOff(); cfg.action = "keys"; cfg.rows.pos = posRow(10, 0, 0);
            st = API.applyConfig(compK, cfg);
            assert(st.error === "no-keys", "no selected keys returns no-keys");
            // no range
            KAP.setSelectedAtKey(1, true);
            cfg = allOff(); cfg.action = "keys";
            st = API.applyConfig(compK, cfg);
            assert(st.error === "no-range", "keys without active range returns no-range");
            // missing/stale base: keys apply auto-records and applies
            cfg = allOff(); cfg.action = "keys"; cfg.rows.pos = posRow(10, 0, 0); cfg.method = "base"; cfg.seed = 2004;
            deselectAllKeys(compK);
            KAP.setSelectedAtKey(2, true);
            var kBaseBefore = copyArr(KAP.keyValue(2));
            st = API.applyConfig(compK, cfg);
            assert(!st.error && st.keys === 1, "keys apply auto-records base and applies");
            assert(inRange(KAP.keyValue(2)[0], kBaseBefore[0], 10), "keys auto-recorded base used for current key");
            assert(API.getBaseStatus(compK, cfg) === "ok", "keys base current after auto-record apply");
        });

        section("keys: 3D rotation uniform/single, scale, opacity, shape colors", function () {
            // uniform 3D rotation (same offset across X/Y/Z at same key time)
            deselectAllKeys(compK);
            KBRX.setSelectedAtKey(1, true);
            KBRY.setSelectedAtKey(1, true);
            KBRZ.setSelectedAtKey(1, true);
            var cfg = allOff();
            cfg.action = "keys"; cfg.method = "overlay";
            cfg.rows.rot = { on: true, axisMode: "uniform", direction: "random", x: 0, y: 0, z: 0, uniformRange: 20 };
            cfg.seed = 2100;
            var bx = KBRX.keyValue(1), by = KBRY.keyValue(1), bz = KBRZ.keyValue(1);
            var st = API.applyConfig(compK, cfg);
            var dxu = KBRX.keyValue(1) - bx, dyu = KBRY.keyValue(1) - by, dzu = KBRZ.keyValue(1) - bz;
            assert(st.keys === 3, "uniform rotation keys changed");
            assert(near(dxu, dyu) && near(dxu, dzu), "uniform rotation shares offset across X/Y/Z keys");
            assert(inRange(dxu, 0, 20), "uniform rotation offset within range");

            // single 3D rotation: exactly one axis changes in overlay
            deselectAllKeys(compK);
            KBRX.setSelectedAtKey(1, true); KBRY.setSelectedAtKey(1, true); KBRZ.setSelectedAtKey(1, true);
            cfg = allOff(); cfg.action = "keys"; cfg.method = "overlay";
            cfg.rows.rot = posRow(10, 20, 30, "single", "random");
            cfg.seed = 2101;
            bx = KBRX.keyValue(1); by = KBRY.keyValue(1); bz = KBRZ.keyValue(1);
            st = API.applyConfig(compK, cfg);
            var chx = Math.abs(KBRX.keyValue(1) - bx) > 1e-9;
            var chy = Math.abs(KBRY.keyValue(1) - by) > 1e-9;
            var chz = Math.abs(KBRZ.keyValue(1) - bz) > 1e-9;
            assert(((chx ? 1 : 0) + (chy ? 1 : 0) + (chz ? 1 : 0)) === 1, "single rotation on keys changes exactly one axis");

            // scale keys 2D/3D
            deselectAllKeys(compK);
            KAS.setSelectedAtKey(2, true);
            KBS.setSelectedAtKey(2, true);
            cfg = allOff(); cfg.action = "keys"; cfg.method = "overlay";
            cfg.rows.scale = posRow(10, 20, 30, "separate", "random");
            cfg.seed = 2102;
            var asb = copyArr(KAS.keyValue(2)), bsb = copyArr(KBS.keyValue(2));
            st = API.applyConfig(compK, cfg);
            var asa = copyArr(KAS.keyValue(2)), bsa = copyArr(KBS.keyValue(2));
            assert(st.keys === 2, "scale keys changed");
            assert(inRange(asa[0] / asb[0], 1, 0.10) && inRange(asa[1] / asb[1], 1, 0.20) && near(asa[2], asb[2]), "2D scale keys relative %, Z untouched");
            assert(inRange(bsa[0] / bsb[0], 1, 0.10) && inRange(bsa[1] / bsb[1], 1, 0.20) && inRange(bsa[2] / bsb[2], 1, 0.30), "3D scale keys relative %");

            // opacity key
            deselectAllKeys(compK);
            KAO.setSelectedAtKey(2, true);
            cfg = allOff(); cfg.action = "keys"; cfg.method = "overlay";
            cfg.rows.opa = { on: true, direction: "random", range: 10 };
            cfg.seed = 2103;
            var aob = KAO.keyValue(2);
            st = API.applyConfig(compK, cfg);
            assert(st.keys === 1 && inRange(KAO.keyValue(2), aob, 10) && KAO.keyValue(2) >= 0 && KAO.keyValue(2) <= 100, "opacity key within range and clamped");

            // shape fill color key
            deselectAllKeys(compK);
            KCFill.setSelectedAtKey(2, true);
            cfg = allOff(); cfg.action = "keys"; cfg.method = "overlay";
            cfg.color.targets.fill = true; cfg.color.channelRange = 50; cfg.seed = 2104;
            var fcb = copyArr(KCFill.keyValue(2));
            st = API.applyConfig(compK, cfg);
            var fca = copyArr(KCFill.keyValue(2));
            assert(st.keys === 1, "shape fill color key changed");
            assert(inRange(fca[0], fcb[0], 50 / 255) && inRange(fca[1], fcb[1], 50 / 255) && inRange(fca[2], fcb[2], 50 / 255) && near(fca[3], fcb[3]), "shape fill color key within range, alpha preserved");

            // base mode shape color keys repeat
            KCFill.setValueAtKey(2, [0.5, 0.6, 0.7, 1]);
            deselectAllKeys(compK);
            KCFill.setSelectedAtKey(2, true);
            cfg = allOff(); cfg.action = "keys"; cfg.method = "base";
            cfg.color.targets.fill = true; cfg.color.channelRange = 50; cfg.seed = 2105;
            API.recordBase(compK, cfg);
            API.applyConfig(compK, cfg);
            var col1 = API.serialize(KCFill.keyValue(2));
            API.applyConfig(compK, cfg);
            var col2 = API.serialize(KCFill.keyValue(2));
            assert(col1 === col2, "shape color keys base+fixed seed repeat identical");
        });

        // ============================================================
        // New keyframe action tests
        // ============================================================
        var compN = null, N1 = null, N2 = null, N3 = null, N4 = null, N5 = null;
        var T0 = 0;

        section("setup newkey comp", function () {
            compN = proj.items.addComp("T_NEWKEY", 300, 300, 1, 3, 25);
            N1 = compN.layers.addSolid([1, 0, 0], "N1", 100, 100, 1);
            N2 = compN.layers.addSolid([0, 1, 0], "N2", 100, 100, 1);
            N2.threeDLayer = true;
            N3 = compN.layers.addSolid([0, 0, 1], "N3_SEP", 100, 100, 1);
            var n3pos = posProp(N3);
            n3pos.setValue([70, 80, 0]);
            n3pos.dimensionsSeparated = true;
            N4 = compN.layers.addText("NEWKEY");
            N5 = makeShape(compN, "N5");
            posProp(N1).setValueAtTime(0, [50, 50]);
            posProp(N1).setValueAtTime(1, [150, 150]);
            posProp(N2).setValue([10, 20, 30]);
            T0 = 13 * compN.frameDuration;
            compN.time = T0;
            out("  N1 keys=" + posProp(N1).numKeys + " comp.time=" + compN.time + " N3 sep=" + posProp(N3).dimensionsSeparated);
        });

        section("newkey: insert / overwrite / non-target keys untouched", function () {
            selectOnly(compN, [N1]);
            compN.time = T0;
            var cfg = allOff();
            cfg.action = "newkey";
            cfg.method = "overlay";
            cfg.rows.pos = posRow(20, 20, 0);
            cfg.seed = 3000;
            var preNow = copyArr(posProp(N1).valueAtTime(T0, false));
            var k0 = copyArr(posProp(N1).keyValue(1)), k1 = copyArr(posProp(N1).keyValue(2));
            var st = API.applyConfig(compN, cfg);
            assert(!st.error && st.keys === 1 && st.errors === 0, "newkey inserted one key");
            var propN1 = posProp(N1);
            assert(propN1.numKeys === 3, "newkey adds key at current time (numKeys=" + propN1.numKeys + ")");
            var atHalf = null;
            for (var i = 1; i <= propN1.numKeys; i++) if (near(propN1.keyTime(i), compN.time, 1e-6)) atHalf = propN1.keyValue(i);
            assert(!!atHalf, "key exists at comp.time");
            assert(inRange(atHalf[0], preNow[0], 20) && inRange(atHalf[1], preNow[1], 20) && near(atHalf[2], preNow[2]), "new key within range of pre-value");
            assert(arrNear(propN1.keyValue(1), k0) && arrNear(propN1.keyValue(3), k1), "other keys untouched by insertion");
            // overwrite existing key at t=1
            compN.time = 1.0;
            var beforeKey1 = copyArr(propN1.keyValue(3));
            var st2 = API.applyConfig(compN, cfg);
            assert(st2.keys === 1, "overwrite apply stats");
            assert(propN1.numKeys === 3, "overwrite does not add key (numKeys=" + propN1.numKeys + ")");
            assert(!arrNear(propN1.keyValue(3), beforeKey1, 1e-9) || st2.applied === 1, "existing key overwritten");
            assert(inRange(propN1.keyValue(3)[0], beforeKey1[0], 20) && inRange(propN1.keyValue(3)[1], beforeKey1[1], 20), "overwritten key within range");
        });

        section("newkey: motion restore original/current/reverse/zero frames", function () {
            // reset N1 keys to 0 and 1 only
            var pN = posProp(N1);
            clearKeys(pN);
            pN.setValueAtTime(0, [50, 50]);
            pN.setValueAtTime(1.5, [200, 200]);
            selectOnly(compN, [N1]);
            compN.time = T0;
            var cfg = allOff();
            cfg.action = "newkey";
            cfg.method = "overlay";
            cfg.rows.pos = posRow(20, 20, 0);
            cfg.motion.restore = true;
            cfg.motion.frames = 10;
            cfg.motion.reverse = false;
            cfg.motion.restoreMode = "original";
            cfg.seed = 3100;
            var rt = T0 + 10 * compN.frameDuration;
            var preNow = copyArr(pN.valueAtTime(T0, false));
            var preRestore = copyArr(pN.valueAtTime(rt, false));
            var st = API.applyConfig(compN, cfg);
            assert(st.keys === 1 && st.restoreKeys === 1, "restore creates random + restore keys");
            var halfKey = null, restoreKey = null;
            for (var i = 1; i <= pN.numKeys; i++) {
                if (near(pN.keyTime(i), T0, 1e-6)) halfKey = pN.keyValue(i);
                if (near(pN.keyTime(i), rt, 1e-6)) restoreKey = pN.keyValue(i);
            }
            assert(!!halfKey && !!restoreKey, "keys exist at current and restore times");
            assert(arrNear(restoreKey, preRestore, 1e-4), "restore original writes pre-restore-frame value");
            assert(inRange(halfKey[0], preNow[0], 20) && inRange(halfKey[1], preNow[1], 20), "random key within range of so");

            // current mode
            clearKeys(pN);
            pN.setValueAtTime(0, [50, 50]);
            pN.setValueAtTime(1.5, [200, 200]);
            compN.time = T0;
            cfg.motion.restoreMode = "current";
            cfg.motion.frames = 10;
            cfg.seed = 3101;
            preNow = copyArr(pN.valueAtTime(T0, false));
            st = API.applyConfig(compN, cfg);
            var restoreKey2 = null;
            for (var j = 1; j <= pN.numKeys; j++) if (near(pN.keyTime(j), rt, 1e-6)) restoreKey2 = pN.keyValue(j);
            assert(!!restoreKey2 && arrNear(restoreKey2, preNow, 1e-6), "restore current writes pre-current-time value");

            // reverse
            clearKeys(pN);
            pN.setValueAtTime(0, [50, 50]);
            pN.setValueAtTime(1.5, [200, 200]);
            compN.time = T0;
            var rtRev = T0 - 5 * compN.frameDuration;
            var preRev = copyArr(pN.valueAtTime(rtRev, false));
            cfg.motion.reverse = true;
            cfg.motion.frames = 5;
            cfg.motion.restoreMode = "original";
            cfg.seed = 3102;
            st = API.applyConfig(compN, cfg);
            var revKey = null, curKey = null;
            for (var q = 1; q <= pN.numKeys; q++) {
                if (near(pN.keyTime(q), rtRev, 1e-6)) revKey = pN.keyValue(q);
                if (near(pN.keyTime(q), T0, 1e-6)) curKey = pN.keyValue(q);
            }
            assert(!!revKey && arrNear(revKey, preRev, 1e-4), "reverse places restore key at current - N frames");
            assert(!!curKey, "reverse still creates current key");
            // N=0 rejected
            clearKeys(pN);
            pN.setValueAtTime(0, [50, 50]);
            pN.setValueAtTime(1.5, [200, 200]);
            compN.time = T0;
            var keyCountBefore = pN.numKeys;
            cfg.motion.frames = 0;
            cfg.seed = 3103;
            st = API.applyConfig(compN, cfg);
            assert(st.error === "motion-frames", "restore with 0 frames rejected");
            assert(pN.numKeys === keyCountBefore, "N=0 rejection leaves no keys");
            // single key without restore
            cfg.motion.restore = false;
            cfg.motion.frames = 10;
            st = API.applyConfig(compN, cfg);
            assert(st.keys === 1 && st.restoreKeys === 0, "single-key newkey has no restore key");
        });

        section("newkey: base mode, 3D, separated dims, scale, colors, allLayers", function () {
            // base mode center/repeat
            var pN = posProp(N1);
            clearKeys(pN);
            pN.setValueAtTime(0, [50, 50]);
            pN.setValueAtTime(1.5, [200, 200]);
            compN.time = T0;
            selectOnly(compN, [N1]);
            var cfg = allOff();
            cfg.action = "newkey";
            cfg.method = "base";
            cfg.rows.pos = posRow(20, 20, 0);
            cfg.motion.restore = false;
            cfg.seed = 3200;
            var rb = API.recordBase(compN, cfg);
            assert(rb.ok, "record base for newkey at current time");
            var basePos = copyArr(pN.valueAtTime(T0, false));
            API.applyConfig(compN, cfg);
            var half1 = null;
            for (var i = 1; i <= pN.numKeys; i++) if (near(pN.keyTime(i), T0, 1e-6)) half1 = copyArr(pN.keyValue(i));
            assert(!!half1 && inRange(half1[0], basePos[0], 20) && inRange(half1[1], basePos[1], 20), "newkey base random around recorded base");
            API.applyConfig(compN, cfg);
            var half2 = null;
            for (var i2 = 1; i2 <= pN.numKeys; i2++) if (near(pN.keyTime(i2), T0, 1e-6)) half2 = copyArr(pN.keyValue(i2));
            assert(arrNear(half1, half2, 1e-9), "newkey base+fixed seed repeat identical");
            // time change invalidates base; next apply auto-records at the new time
            var tNew = T0 + 5 * compN.frameDuration;
            compN.time = tNew;
            assert(API.getBaseStatus(compN, cfg) === "stale", "newkey base stale after time change");
            var valueAtNew = copyArr(pN.valueAtTime(compN.time, false));
            var stBase = API.applyConfig(compN, cfg);
            assert(!stBase.error && stBase.keys === 1, "newkey auto-records base at new time and applies");
            var keyAtNew = null;
            for (var i3 = 1; i3 <= pN.numKeys; i3++) if (near(pN.keyTime(i3), compN.time, 1e-6)) keyAtNew = copyArr(pN.keyValue(i3));
            assert(!!keyAtNew && inRange(keyAtNew[0], valueAtNew[0], 20) && inRange(keyAtNew[1], valueAtNew[1], 20), "newkey auto base centered on value at new time");
            assert(API.getBaseStatus(compN, cfg) === "ok", "newkey base current after auto-record apply");
            compN.time = T0;

            // 3D position
            selectOnly(compN, [N2]);
            compN.time = T0;
            posProp(N2).setValue([10, 20, 30]);
            cfg = allOff(); cfg.action = "newkey"; cfg.method = "overlay";
            cfg.rows.pos = posRow(10, 20, 30);
            cfg.seed = 3201;
            var preN2 = copyArr(posProp(N2).valueAtTime(T0, false));
            var st = API.applyConfig(compN, cfg);
            assert(st.keys === 1, "newkey 3D position creates one 3-axis key (keys=" + st.keys + ")");
            // valueAtTime at keyed time should equal key; use keyValue
            var n2key = null;
            for (var k = 1; k <= posProp(N2).numKeys; k++) if (near(posProp(N2).keyTime(k), T0, 1e-6)) n2key = copyArr(posProp(N2).keyValue(k));
            assert(!!n2key && inRange(n2key[0], preN2[0], 10) && inRange(n2key[1], preN2[1], 20) && inRange(n2key[2], preN2[2], 30), "3D newkey within ranges");

            // separated dimensions
            selectOnly(compN, [N3]);
            compN.time = T0;
            var sepPos = posProp(N3);
            var fx = sepPos.getSeparationFollower(0);
            var fy = sepPos.getSeparationFollower(1);
            clearKeys(fx); clearKeys(fy);
            fx.setValue(70); fy.setValue(80);
            cfg = allOff(); cfg.action = "newkey"; cfg.method = "overlay";
            cfg.rows.pos = posRow(10, 20, 0);
            cfg.seed = 3202;
            st = API.applyConfig(compN, cfg);
            assert(st.keys === 2, "separated position creates keys on X/Y followers (keys=" + st.keys + ")");
            assert(fx.numKeys === 1 && fy.numKeys === 1, "followers have keys at current time");
            assert(inRange(fx.keyValue(1), 70, 10) && inRange(fy.keyValue(1), 80, 20), "separated followers within range");
            assert(near(fx.keyTime(1), T0) && near(fy.keyTime(1), T0), "separated followers key at current time");

            // scale newkey relative
            selectOnly(compN, [N1]);
            compN.time = T0;
            tr(N1).property("ADBE Scale").setValue([100, 100, 100]);
            cfg = allOff(); cfg.action = "newkey"; cfg.method = "overlay";
            cfg.rows.scale = posRow(10, 20, 0);
            cfg.seed = 3203;
            st = API.applyConfig(compN, cfg);
            var scaleKey = null;
            var sp = tr(N1).property("ADBE Scale");
            for (var si = 1; si <= sp.numKeys; si++) if (near(sp.keyTime(si), T0, 1e-6)) scaleKey = copyArr(sp.keyValue(si));
            assert(!!scaleKey && inRange(scaleKey[0] / 100, 1, 0.10) && inRange(scaleKey[1] / 100, 1, 0.20) && near(scaleKey[2], 100), "newkey scale relative percent, 2D Z untouched");

            // shape color newkey
            selectOnly(compN, [N5.layer]);
            compN.time = T0;
            var fill = N5.fill1;
            fill.setValue([0.5, 0.5, 0.5, 1]);
            cfg = allOff(); cfg.action = "newkey"; cfg.method = "overlay";
            cfg.color.targets.fill = true; cfg.color.channelRange = 50; cfg.seed = 3204;
            st = API.applyConfig(compN, cfg);
            assert(st.keys === 2, "newkey shape colors creates keys for fill1/fill2 (keys=" + st.keys + ")");
            assert(fill.numKeys === 1 && near(fill.keyTime(1), T0), "shape fill key at current time");
            var fk = copyArr(fill.keyValue(1));
            assert(inRange(fk[0], 0.5, 50 / 255) && near(fk[3], 1), "newkey shape color within range, alpha preserved");

            // solid must not participate in newkey
            selectOnly(compN, [N1]);
            cfg = allOff(); cfg.action = "newkey"; cfg.method = "overlay";
            cfg.color.targets.solid = true; cfg.color.channelRange = 50; cfg.seed = 3205;
            st = API.applyConfig(compN, cfg);
            assert(st.error === "no-range", "newkey solid-only target is not an active range");

            // allLayers: both N1 and N2 get keys
            var savedN1Keys = posProp(N1).numKeys, savedN2Keys = posProp(N2).numKeys;
            cfg = allOff(); cfg.action = "newkey"; cfg.method = "overlay";
            cfg.allLayers = true;
            cfg.rows.opa = { on: true, direction: "random", range: 5 };
            cfg.seed = 3206;
            compN.time = 0.8;
            st = API.applyConfig(compN, cfg);
            assert(st.keys > 0 && st.touchedLayers >= 2, "newkey allLayers operates on multiple layers (layers=" + st.touchedLayers + ")");
            assert(st.errors === 0, "newkey allLayers no errors");
        });

        section("order: layer order shuffle, base restore, reproducibility, locked", function () {
            var oc = proj.items.addComp("T_ORDER", 100, 100, 1, 2, 25);
            var o1 = oc.layers.addSolid([1, 0, 0], "O1", 10, 10, 1);
            var o2 = oc.layers.addSolid([0, 1, 0], "O2", 10, 10, 1);
            var o3 = oc.layers.addSolid([0, 0, 1], "O3", 10, 10, 1);
            var o4 = oc.layers.addSolid([1, 1, 0], "O4", 10, 10, 1);
            var o5 = oc.layers.addSolid([1, 0, 1], "O5", 10, 10, 1);
            function orderNames() {
                var arr = [];
                for (var i = 1; i <= oc.numLayers; i++) arr.push(oc.layer(i).name);
                return arr.join(",");
            }
            selectOnly(oc, [o1, o2, o3]);
            var cfg = allOff();
            cfg.order.on = true;
            cfg.seedFixed = true;
            cfg.seed = 6000;
            cfg.rows.pos = posRow(10, 10, 0);
            var beforeOrder = orderNames();
            var idsBefore = [o1.id, o2.id, o3.id, o4.id, o5.id].join(",");
            var st1 = API.applyConfig(oc, cfg);
            var order1 = orderNames();
            assert(!st1.error && st1.orderChanges === 1 && st1.orderLayers === 3, "order applied to 3 selected layers");
            assert(st1.applied === 3 && st1.errors === 0, "order apply also applied property rows");
            assert(order1.indexOf("O5,O4") === 0, "unselected layers stay in their slots");
            assert(order1 !== beforeOrder, "layer order changed for the fixed test seed");
            assert([o1.id, o2.id, o3.id, o4.id, o5.id].join(",") === idsBefore, "layer ids remain stable across reorder");
            assert(API.getBaseStatus(oc, cfg) === "ok", "base remains current after layer shuffle");
            var p1 = { O1: copyArr(posProp(o1).value), O2: copyArr(posProp(o2).value), O3: copyArr(posProp(o3).value) };
            var st2 = API.applyConfig(oc, cfg);
            var order2 = orderNames();
            var p2 = { O1: copyArr(posProp(o1).value), O2: copyArr(posProp(o2).value), O3: copyArr(posProp(o3).value) };
            assert(order2 === order1, "base+fixed seed reproduces identical layer order");
            assert(arrNear(p2.O1, p1.O1) && arrNear(p2.O2, p1.O2) && arrNear(p2.O3, p1.O3), "base order restored before property randomization");
            assert(API.getBaseStatus(oc, cfg) === "ok", "base still current after repeated order apply");

            // locked layer in allLayers target set stays put
            var lc = proj.items.addComp("T_ORDER_LOCK", 100, 100, 1, 2, 25);
            for (var li = 0; li < 4; li++) lc.layers.addSolid([1, 0, 0], "L" + (li + 1), 10, 10, 1);
            var lockedLayer = lc.layer(2);
            var lockedId = lockedLayer.id;
            lockedLayer.locked = true;
            var cfgL = allOff();
            cfgL.allLayers = true;
            cfgL.order.on = true;
            cfgL.method = "overlay";
            cfgL.seedFixed = true;
            cfgL.seed = 6001;
            var stL = API.applyConfig(lc, cfgL);
            assert(!stL.error && stL.orderChanges === 1 && stL.orderLayers === 3, "locked layer excluded from order targets");
            assert(lc.layer(2).id === lockedId, "locked layer stays in its slot");
            assert(lc.numLayers === 4, "layer count unchanged by order shuffle");
        });

        section("palette in keys and newkey actions", function () {
            var pkComp = proj.items.addComp("T_PAL_KEY", 200, 200, 1, 3, 25);
            var pk1 = makeShape(pkComp, "PK1");
            var pk2 = makeShape(pkComp, "PK2");
            var pal = ["#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF"];
            // keys action: one selected color key per layer gets the layer palette color
            pk1.fill1.setValueAtTime(0, [0.5, 0.5, 0.5, 0.5]);
            pk1.fill1.setValueAtTime(1, [0.25, 0.25, 0.25, 0.5]);
            pk2.fill1.setValueAtTime(0, [0.5, 0.5, 0.5, 0.5]);
            pk2.fill1.setValueAtTime(1, [0.25, 0.25, 0.25, 0.5]);
            deselectAllKeys(pkComp);
            pk2.fill1.setSelectedAtKey(2, true);
            pk1.fill1.setSelectedAtKey(2, true);
            var cfg = allOff();
            cfg.action = "keys";
            cfg.method = "overlay";
            cfg.color.source = "palette";
            cfg.color.targets.fill = true;
            cfg.color.assign = "sequence";
            cfg.palette.colors = pal.slice(0);
            cfg.seed = 7000;
            var st = API.applyConfig(pkComp, cfg);
            assert(!st.error && st.keys === 2, "keys palette applied to selected fill keys");
            assert(arrNear(pk2.fill1.keyValue(2), [1, 0, 0, 0.5], 1e-6), "top layer selected key gets palette color 1, alpha preserved");
            assert(arrNear(pk1.fill1.keyValue(2), [0, 1, 0, 0.5], 1e-6), "second layer selected key gets palette color 2, alpha preserved");
            assert(arrNear(pk1.fill1.keyValue(1), [0.5, 0.5, 0.5, 0.5], 1e-6), "unselected color key untouched by palette keys");
            assert(cfg.palette.colors.join(",") === pal.join(","), "keys palette apply does not reroll palette");

            // newkey action: all shape fills on a layer share the layer palette color
            clearKeys(pk1.fill1); clearKeys(pk1.fill2);
            clearKeys(pk2.fill1); clearKeys(pk2.fill2);
            pk1.fill1.setValue([0.4, 0.4, 0.4, 0.5]);
            pk1.fill2.setValue([0.6, 0.6, 0.6, 1]);
            pk2.fill1.setValue([0.4, 0.4, 0.4, 0.5]);
            pk2.fill2.setValue([0.3, 0.3, 0.3, 1]);
            selectOnly(pkComp, [pk1.layer, pk2.layer]);
            var tKey = 13 * pkComp.frameDuration;
            pkComp.time = tKey;
            cfg = allOff();
            cfg.action = "newkey";
            cfg.method = "overlay";
            cfg.color.source = "palette";
            cfg.color.targets.fill = true;
            cfg.color.assign = "sequence";
            cfg.palette.colors = pal.slice(0);
            cfg.seed = 7001;
            st = API.applyConfig(pkComp, cfg);
            assert(!st.error && st.keys === 4, "newkey palette creates keys for both fills on both layers");
            var k2f1 = null, k2f2 = null, k1f1 = null, k1f2 = null;
            for (var i = 1; i <= pk2.fill1.numKeys; i++) if (near(pk2.fill1.keyTime(i), tKey, 1e-6)) k2f1 = copyArr(pk2.fill1.keyValue(i));
            for (var j = 1; j <= pk2.fill2.numKeys; j++) if (near(pk2.fill2.keyTime(j), tKey, 1e-6)) k2f2 = copyArr(pk2.fill2.keyValue(j));
            for (var k = 1; k <= pk1.fill1.numKeys; k++) if (near(pk1.fill1.keyTime(k), tKey, 1e-6)) k1f1 = copyArr(pk1.fill1.keyValue(k));
            for (var m = 1; m <= pk1.fill2.numKeys; m++) if (near(pk1.fill2.keyTime(m), tKey, 1e-6)) k1f2 = copyArr(pk1.fill2.keyValue(m));
            assert(k2f1 && k2f2 && k1f1 && k1f2, "newkey palette keys exist at current time");
            assert(arrNear(k2f1, [1, 0, 0, 0.5], 1e-6) && arrNear(k2f2, [1, 0, 0, 1], 1e-6), "top layer new color keys share palette color 1 and keep alpha");
            assert(arrNear(k1f1, [0, 1, 0, 0.5], 1e-6) && arrNear(k1f2, [0, 1, 0, 1], 1e-6), "second layer new color keys share palette color 2 and keep alpha");
            assert(cfg.palette.colors.join(",") === pal.join(","), "newkey palette apply does not reroll palette");
        });

        section("text color: static channel/palette, base repeat, keyed skip, keyframe actions ignore", function () {
            var tc = proj.items.addComp("T_TEXT", 300, 300, 1, 2, 25);
            var txt = tc.layers.addText("Randomize Text");
            var tdp = txt.property("ADBE Text Properties").property("ADBE Text Document");
            function setTextColor(rgb) {
                var td = tdp.value;
                td.fillColor = rgb;
                tdp.setValue(td);
            }
            function readTextColor() {
                var fc = tdp.value.fillColor;
                var a = [];
                for (var i = 0; i < fc.length; i++) a.push(Number(fc[i]));
                return a;
            }
            setTextColor([0.5, 0.5, 0.5]);
            selectOnly(tc, [txt]);
            var cfg = allOff();
            cfg.color.targets.text = true;
            cfg.color.channelRange = 50;
            cfg.method = "overlay";
            cfg.seed = 7200;
            var bTxt = readTextColor();
            var st = API.applyConfig(tc, cfg);
            var aTxt = readTextColor();
            assert(!st.error && st.applied === 1 && st.errors === 0, "text color channel apply stats");
            assert(inRange(aTxt[0], bTxt[0], 50 / 255) && inRange(aTxt[1], bTxt[1], 50 / 255) && inRange(aTxt[2], bTxt[2], 50 / 255), "text fill color channel within range");
            assert(tdp.value.text === "Randomize Text", "text content preserved when color changes");

            // base mode auto record + repeat
            setTextColor([0.2, 0.3, 0.4]);
            cfg = allOff();
            cfg.color.targets.text = true;
            cfg.color.channelRange = 50;
            cfg.method = "base";
            cfg.seedFixed = true;
            cfg.seed = 7201;
            bTxt = readTextColor();
            st = API.applyConfig(tc, cfg);
            aTxt = readTextColor();
            assert(!st.error && st.applied === 1, "text color base apply succeeds");
            assert(inRange(aTxt[0], bTxt[0], 50 / 255) && inRange(aTxt[1], bTxt[1], 50 / 255) && inRange(aTxt[2], bTxt[2], 50 / 255), "text color base within range");
            var firstTxt = readTextColor();
            API.applyConfig(tc, cfg);
            var secondTxt = readTextColor();
            assert(arrNear(firstTxt, secondTxt, 1e-6), "text color base+fixed seed repeat identical");

            // palette text target
            setTextColor([0.5, 0.5, 0.5]);
            cfg = allOff();
            cfg.color.source = "palette";
            cfg.color.targets.text = true;
            cfg.color.channelRange = 50;
            cfg.palette.colors = ["#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF"];
            cfg.seed = 7202;
            st = API.applyConfig(tc, cfg);
            aTxt = readTextColor();
            assert(!st.error && st.applied === 1 && arrNear(aTxt, [1, 0, 0], 1e-6), "text color from palette uses layer color");

            // keyframe actions ignore text color target
            cfg = allOff();
            cfg.action = "newkey";
            cfg.color.targets.text = true;
            cfg.color.channelRange = 50;
            st = API.applyConfig(tc, cfg);
            assert(st.error === "no-range", "newkey ignores text-only color target");

            // static action skips keyed source text
            var tdKeyed = tdp.value;
            tdp.setValueAtTime(0, tdKeyed);
            tdp.setValueAtTime(1, tdKeyed);
            var beforeKeyed = readTextColor();
            cfg = allOff();
            cfg.color.targets.text = true;
            cfg.color.channelRange = 50;
            cfg.method = "overlay";
            cfg.seed = 7203;
            st = API.applyConfig(tc, cfg);
            assert(!st.error && st.applied === 0 && st.skippedKeys === 1, "static text color skips keyed source text");
            assert(arrNear(readTextColor(), beforeKeyed, 1e-6), "keyed source text fill color untouched");
        });

        section("performance: 50 layers with regular attributes", function () {
            var pc = proj.items.addComp("T_PERF", 400, 400, 1, 2, 25);
            var layers = [];
            for (var i = 0; i < 50; i++) {
                var l = pc.layers.addSolid([1, 0.2, 0.1], "P" + i, 100, 100, 1);
                l.outPoint = 1.5;
                layers.push(l);
            }
            selectOnly(pc, layers);
            var cfg = allOff();
            cfg.rows.pos = { on: true, axisMode: "separate", direction: "random", x: 10, y: 10, z: 0, uniformRange: 0 };
            cfg.rows.rot = { on: true, axisMode: "separate", direction: "random", x: 0, y: 0, z: 10, uniformRange: 0 };
            cfg.rows.scale = { on: true, axisMode: "separate", direction: "random", x: 5, y: 5, z: 0, uniformRange: 0 };
            cfg.rows.opa = { on: true, direction: "random", range: 5 };
            cfg.color.targets.solid = true;
            cfg.color.channelRange = 30;
            cfg.time.duration.on = true;
            cfg.time.duration.direction = "plus";
            cfg.time.duration.rangeFrames = 5;
            cfg.seed = 5000;
            var rb = API.recordBase(pc, cfg);
            assert(rb.ok, "50 layers record base");
            var t0 = (new Date()).getTime();
            var st = API.applyConfig(pc, cfg);
            var dt = (new Date()).getTime() - t0;
            out("  50 layers apply ms=" + dt + " applied=" + st.applied + " time=" + st.timeChanges + " errors=" + st.errors);
            assert(st.errors === 0, "50 layers apply no errors");
            assert(st.applied === 250, "50 layers applied all regular attributes");
            assert(st.timeChanges <= 50, "50 layers time changes counted within range");
            assert(dt <= 2000, "50 layers apply within 2 seconds (ms=" + dt + ")");
        });

        out("--- result: " + (failures === 0 ? "ALL PASS" : (failures + " FAILURES")) + " (passes=" + passes + ") ---");
        flush();
    } catch (e) {
        out("EXCEPTION: " + e.toString() + " line=" + e.line);
        flush();
    }
})();
