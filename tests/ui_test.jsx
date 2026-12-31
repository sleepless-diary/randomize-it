// Visible-AE UI smoke test for 随机应变.jsx (run with AfterFX.exe -m -s)
(function () {
    var BASE = "D:/Projects/randomize-it/";
    var lines = [];
    var failures = 0;
    var passes = 0;
    var A = null;
    var testProjectSafe = false;

    function out(s) { lines.push(String(s)); }
    function flush() {
        var f = new File(BASE + "tests/ui_test_result.txt");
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
    function clearMsgs() { while (A && A.messages && A.messages.length) A.messages.pop(); }
    function hasMsg(sub) {
        if (!A || !A.messages) return false;
        for (var i = 0; i < A.messages.length; i++) {
            if (String(A.messages[i]).indexOf(sub) >= 0) return true;
        }
        return false;
    }
    function selectOnly(comp, layers) {
        for (var i = 1; i <= comp.numLayers; i++) { try { comp.layer(i).selected = false; } catch (e) {} }
        for (var j = 0; j < layers.length; j++) { try { layers[j].selected = true; } catch (e2) {} }
    }
    function tr(layer) { return layer.property("ADBE Transform Group"); }
    function posProp(layer) { return tr(layer).property("ADBE Position"); }
    function copyArr(v) { var a = []; for (var i = 0; i < v.length; i++) a.push(v[i]); return a; }
    function dropIndexOf(drop, text) {
        for (var i = 0; i < drop.items.length; i++) {
            if (drop.items[i].text === text) return i;
        }
        return -1;
    }

    try {
        out("ui test start");
        flush();
        $.global.RL_TEST_MODE = false;
        $.global.RL_TEST_UI = true;
        $.global.RL_TEST_UI_PROMPT = "UI测试配方";
        $.global.RL_TEST_SETTINGS_GROUP = "RandomizeIt_UITEST_" + (new Date().getTime());
        out("eval engine...");
        flush();
        $.evalFile(new File(BASE + "随机应变.jsx"));
        A = $.global.RL_TEST_UI_API;
        assert(!!A, "UI API exposed");
        if (!A || A.buildError) {
            out("BUILD ERROR: " + (A ? A.buildError : "no API"));
            flush();
            return;
        }
        out("AE " + app.version);
        flush();
        if (app.project.numItems !== 0) {
            out("SKIP: AE opened an existing project (" + app.project.numItems + " items); not running UI test to avoid touching it.");
            flush();
            return;
        }
        testProjectSafe = true;
        try {
            out("showing window...");
            flush();
            A.win.show();
            A.win.center();
            out("window shown, bounds=" + A.win.bounds);
            flush();
        } catch (eShow) {
            out("window show error: " + eShow.toString() + " line=" + eShow.line);
        }
        assert(String(A.win.text).indexOf("随机应变") >= 0, "window title");
        assert(A.helpText && A.helpText.length > 200, "help text present");
        assert(A.messages.length === 0, "no messages on load");

        // ---- setup comp ----
        var proj = app.project;
        var comp = proj.items.addComp("UI_TEST", 400, 400, 1, 4, 25);
        var L1 = comp.layers.addSolid([1, 0, 0], "L1", 100, 100, 1);
        var L2 = comp.layers.addSolid([0, 1, 0], "L2", 100, 100, 1);
        L2.threeDLayer = true;
        posProp(L1).setValue([50, 60, 0]);
        posProp(L2).setValue([10, 20, 30]);
        tr(L1).property("ADBE Scale").setValue([100, 100, 100]);
        tr(L2).property("ADBE Scale").setValue([100, 110, 120]);
        comp.openInViewer();
        selectOnly(comp, [L1, L2]);
        out("activeItem=" + (app.project.activeItem ? app.project.activeItem.name : "null") + " selectedLayers=" + (comp.selectedLayers ? comp.selectedLayers.length : -1));
        flush();

        // ---- static UI + apply ----
        var c = A.getConfig();
        c.action = "static";
        c.method = "base";
        c.allLayers = false;
        c.seedFixed = true;
        c.seed = 1111;
        c.autoApply = false;
        c.rows.pos = { on: true, axisMode: "separate", direction: "random", x: 10, y: 20, z: 0, uniformRange: 10 };
        c.rows.rot.on = false;
        c.rows.scale.on = false;
        c.rows.opa.on = false;
        c.time.duration.on = false;
        c.time.start.on = false;
        c.color.source = "channel";
        c.color.targets.solid = false;
        c.color.targets.fill = false;
        c.color.targets.stroke = false;
        A.setConfig(c);
        A.sync();
        A.updateSelection();
        assert(A.ui.selText.text.indexOf("2 图层") >= 0, "selection count text shows 2 layers: " + A.ui.selText.text);
        assert(A.ui.applyBtn.text === "应用静态值", "apply button label static");
        assert(A.ui.hintText.text.indexOf("静态值") >= 0, "static hint");
        assert(A.ui.motionGroup.visible === false, "motion group hidden for static");
        assert(A.ui.timeDuration.onCb.enabled === true, "time enabled for static");
        assert(A.ui.color.solidCb.enabled === true, "solid target enabled for static");
        assert(A.ui.color.textCb.enabled === true, "text target enabled for static");
        assert(A.ui.color.paletteRb.enabled === true, "palette source enabled for static");
        assert(A.ui.autoApplyCb.enabled === true, "auto apply enabled for static+base");
        assert(A.ui.rows.pos.onCb.value === true, "pos row checkbox synced");
        assert(A.ui.rows.pos.axes.x.edit.text === "10" && A.ui.rows.pos.uniEdit.text === "10", "range edits synced");
        assert(!A.ui.baseBtn, "record-base button removed");
        assert(A.ui.baseStatusText.text.indexOf("自动") >= 0, "base status says it will auto-record before first apply");
        assert(A.ui.orderOnCb && A.ui.orderContent.visible === false, "order section starts collapsed");
        A.onOrderHeader();
        assert(A.ui.orderContent.visible === true, "order section toggles open");
        A.onOrderHeader();
        assert(A.ui.orderContent.visible === false, "order section toggles closed");
        A.setSyncing(true);
        A.ui.orderOnCb.value = true;
        A.setSyncing(false);
        A.onSimpleChange();
        assert(A.getConfig().order.on === true, "order checkbox writes config");
        A.setSyncing(true);
        A.ui.orderOnCb.value = false;
        A.setSyncing(false);
        A.onSimpleChange();
        assert(A.getConfig().order.on === false, "order checkbox back to off");

        clearMsgs();
        var b1 = copyArr(posProp(L1).value), b2 = copyArr(posProp(L2).value);
        A.doApply();
        assert(A.messages.length === 0, "static apply no alerts");
        var a1 = copyArr(posProp(L1).value), a2 = copyArr(posProp(L2).value);
        assert(inRange(a1[0], b1[0], 10) && inRange(a1[1], b1[1], 20), "UI apply changed L1 within range");
        assert(inRange(a2[0], b2[0], 10) && inRange(a2[1], b2[1], 20) && inRange(a2[2], b2[2], 0, 1e-9), "UI apply changed L2 within range, 2D Z untouched");
        assert(A.ui.resultText.text.indexOf("已修改") >= 0, "result text after static apply: " + A.ui.resultText.text);
        assert(A.ui.seedEdit.text === "1111", "fixed seed remains 1111");
        assert(A.ui.baseStatusText.text.indexOf("已记录") >= 0, "first apply auto-recorded base status");
        out("static apply section done");
        flush();

        // ---- action switching ----
        A.setSyncing(true);
        A.ui.actionRadios[1].value = true;
        A.setSyncing(false);
        A.onActionChange();
        assert(A.getConfig().action === "keys", "action radio switches to keys");
        assert(A.ui.allLayersCb.enabled === false, "allLayers disabled for keys");
        assert(A.ui.timeDuration.onCb.enabled === false, "time disabled for keys");
        assert(A.ui.color.solidCb.enabled === false, "solid disabled for keys");
        assert(A.ui.color.textCb.enabled === false, "text target disabled for keys");
        assert(A.ui.color.paletteRb.enabled === true, "palette source enabled for keys");
        assert(A.ui.motionGroup.visible === false, "motion group hidden for keys");
        assert(A.ui.applyBtn.text === "随机选中关键帧", "apply button label keys");
        assert(A.ui.hintText.text.indexOf("只改选中的键") >= 0, "keys hint");
        assert(A.ui.autoApplyCb.enabled === false, "auto apply disabled for keys");
        A.setSyncing(true);
        A.ui.actionRadios[2].value = true;
        A.setSyncing(false);
        A.onActionChange();
        assert(A.getConfig().action === "newkey", "action radio switches to newkey");
        assert(A.ui.motionGroup.visible === true, "motion group visible for newkey");
        assert(A.ui.allLayersCb.enabled === true, "allLayers enabled for newkey");
        assert(A.ui.color.solidCb.enabled === false, "solid disabled for newkey");
        assert(A.ui.color.textCb.enabled === false, "text target disabled for newkey");
        assert(A.ui.color.paletteRb.enabled === true, "palette source enabled for newkey");
        assert(A.ui.applyBtn.text === "新建关键帧", "apply button label newkey");
        assert(A.ui.motionRestoreCb.enabled === true, "motion restore checkbox enabled for newkey");
        A.setSyncing(true);
        A.ui.actionRadios[0].value = true;
        A.setSyncing(false);
        A.onActionChange();
        assert(A.getConfig().action === "static", "action radio back to static");
        assert(A.ui.timeDuration.onCb.enabled === true && A.ui.color.solidCb.enabled === true, "static re-enables time/solid");
        assert(A.ui.autoApplyCb.enabled === true, "auto apply re-enabled for static+base");
        A.setSyncing(true);
        A.ui.methodRadios[0].value = true; // 叠加
        A.setSyncing(false);
        A.onMethodChange();
        assert(A.getConfig().method === "overlay", "method radio switches to overlay");
        assert(A.ui.autoApplyCb.enabled === false, "auto apply disabled for overlay");
        assert(A.ui.baseStatusText.text.indexOf("叠加") >= 0, "base status shows overlay unused");
        A.setSyncing(true);
        A.ui.methodRadios[1].value = true; // 基准+抖动
        A.setSyncing(false);
        A.onMethodChange();
        assert(A.getConfig().method === "base", "method radio back to base");
        assert(A.ui.autoApplyCb.enabled === true, "auto apply re-enabled for base");
        out("action switching section done");
        flush();

        // ---- axis mode uniform + quick adjust ----
        A.setSyncing(true);
        A.ui.rows.pos.axisDrop.selection = 1; // 统一
        A.setSyncing(false);
        A.onSimpleChange();
        assert(A.getConfig().rows.pos.axisMode === "uniform", "axis mode uniform via UI");
        assert(A.ui.rows.pos.axisGroup.visible === false && A.ui.rows.pos.uniGroup.visible === true, "uniform hides axis fields, shows one range");
        A.setQuickProp("pos");
        assert(A.ui.quickMultiGroup.visible === false && A.ui.quickSingleGroup.visible === true, "quick adjust uniform shows single slider");
        assert(A.ui.quickSingle.edit.text === "10", "quick single value synced");
        out("axis mode section done");
        flush();
        A.setSyncing(true);
        A.ui.rows.pos.axisDrop.selection = 0; // 分别
        A.setSyncing(false);
        A.onSimpleChange();
        assert(A.ui.rows.pos.axisGroup.visible === true && A.ui.rows.pos.uniGroup.visible === false, "separate shows axis fields");
        assert(A.ui.quickMultiGroup.visible === true && A.ui.quickSingleGroup.visible === false, "quick adjust separate shows axis sliders");

        // ---- quick slider release apply ----
        selectOnly(comp, [L1]);
        A.setSyncing(true);
        A.ui.rows.pos.onCb.value = true;
        A.setSyncing(false);
        c = A.getConfig();
        c.rows.pos = { on: true, axisMode: "separate", direction: "random", x: 10, y: 10, z: 0, uniformRange: 10 };
        c.rows.rot.on = false;
        c.rows.scale.on = false;
        c.rows.opa.on = false;
        c.color.targets.solid = false;
        c.color.targets.fill = false;
        c.color.targets.stroke = false;
        c.time.duration.on = false;
        c.time.start.on = false;
        c.autoApply = true;
        c.method = "base";
        c.action = "static";
        c.seedFixed = true;
        c.seed = 2222;
        A.setConfig(c);
        A.sync();
        assert(A.ui.baseStatusText.text.indexOf("自动") >= 0, "quick test starts with stale/pending base after selection change");
        clearMsgs();
        var qb = copyArr(posProp(L1).value);
        var qrotBefore = tr(L1).property("ADBE Rotate Z").value;
        A.setQuickProp("pos");
        A.setSyncing(true);
        A.ui.quickAxes.x.slider.value = 25;
        A.setSyncing(false);
        clearMsgs();
        A.quickSliderEvent("x", true);
        assert(A.getConfig().rows.pos.x === 25, "quick slider written to config x=25");
        assert(A.ui.rows.pos.axes.x.edit.text === "25", "quick slider mirrors to main edit");
        var qa = copyArr(posProp(L1).value);
        assert(inRange(qa[0], qb[0], 25) && !near(qa[0], qb[0]), "quick release changed X within new range");
        assert(near(tr(L1).property("ADBE Rotate Z").value, qrotBefore), "quick release only touched position");
        assert(A.ui.resultText.text.indexOf("快速调节·位置") >= 0, "quick report text: " + A.ui.resultText.text);
        assert(A.messages.length === 0, "quick release no alerts");
        assert(A.getConfig().seed === 2222, "quick release fixed seed unchanged");
        assert(A.ui.baseStatusText.text.indexOf("已记录") >= 0, "quick release auto-recorded base");
        // quick edit does not auto apply
        var qbefore = copyArr(posProp(L1).value);
        A.setSyncing(true);
        A.ui.quickAxes.y.edit.text = "30";
        A.setSyncing(false);
        A.quickEditEvent("y");
        assert(A.getConfig().rows.pos.y === 30, "quick edit updates config y=30");
        assert(A.getConfig().rows.pos.x === 25, "quick edit keeps other rows");
        assert(A.ui.resultText.text.indexOf("快速调节·位置") >= 0, "quick edit leaves report text unchanged");
        var qafter = copyArr(posProp(L1).value);
        assert(near(qafter[0], qbefore[0]) && near(qafter[1], qbefore[1]), "quick edit does not apply");
        out("quick adjust section done");
        flush();

        // ---- palette UI ----
        clearMsgs();
        A.setSyncing(true);
        A.ui.color.paletteRb.value = true;
        A.setSyncing(false);
        A.onSourceChange();
        assert(A.getConfig().color.source === "palette", "source palette selected");
        assert(A.ui.color.paletteGroup.visible === true, "palette group visible when source palette");
        assert(A.getConfig().palette.colors.length === 5, "palette has 5 colors");
        var swatchOk = true;
        for (var si = 0; si < 5; si++) {
            if (!/^#[0-9A-F]{6}$/.test(A.ui.color.swatches[si].text)) swatchOk = false;
            if (A.ui.color.swatches[si].text !== A.getConfig().palette.colors[si]) swatchOk = false;
        }
        assert(swatchOk, "swatch texts match palette colors");
        var col0 = A.getConfig().palette.colors[0];
        A.toggleLock(0);
        assert(A.getConfig().palette.locked[0] === col0 && A.ui.color.locks[0].value === true, "lock toggle locks color");
        A.toggleLock(0);
        assert(A.getConfig().palette.locked[0] === null && A.ui.color.locks[0].value === false, "lock toggle unlocks color");
        var oldGroup = A.getConfig().palette.group;
        var oldColors = A.getConfig().palette.colors.join(",");
        A.onPaletteReroll();
        assert(A.getConfig().palette.group === oldGroup + 1, "reroll advances palette group");
        assert(A.getConfig().palette.colors.join(",") !== oldColors, "reroll changes colors");
        assert(A.ui.color.swatches[0].text === A.getConfig().palette.colors[0], "swatch refresh after reroll");
        A.setSyncing(true);
        A.ui.color.modeDrop.selection = 1; // 邻近 analog
        A.setSyncing(false);
        A.onPaletteSettingsChange();
        assert(A.getConfig().palette.mode === "analog", "palette mode via UI");
        A.setSyncing(true);
        A.ui.color.strengthSlider.value = 50;
        A.ui.color.hueCb.value = true;
        A.ui.color.hueSlider.value = 180;
        A.setSyncing(false);
        A.onPaletteSettingsChange();
        assert(near(A.getConfig().palette.strength, 0.5), "palette strength slider -> 0.5");
        assert(A.getConfig().palette.hueMode === "fixed" && near(A.getConfig().palette.hue, 180), "palette hue fixed 180");
        assert(A.ui.color.hueSlider.enabled === true, "hue slider enabled when fixed");
        A.setSyncing(true);
        A.ui.color.channelRb.value = true;
        A.setSyncing(false);
        A.onSourceChange();
        assert(A.getConfig().color.source === "channel" && A.ui.color.paletteGroup.visible === false, "source channel hides palette group");
        out("palette section done");
        flush();

        // ---- seed ----
        var oldSeed = A.getConfig().seed;
        A.onSeedButton();
        assert(A.getConfig().seed !== oldSeed, "seed button changes seed");
        assert(A.ui.seedEdit.text === String(A.getConfig().seed), "seed edit shows new seed");
        A.setSyncing(true);
        A.ui.seedEdit.text = "123456";
        A.setSyncing(false);
        A.onSeedEdit();
        assert(A.getConfig().seed === 123456, "manual seed edit applies");
        assert(A.ui.seedEdit.text === "123456", "manual seed normalized in edit");
        out("seed section done");
        flush();

        // ---- time fold ----
        var wasOpen = A.getTimeOpen();
        A.onTimeHeader();
        assert(A.getTimeOpen() !== wasOpen, "time header toggles state");
        assert(A.ui.timeContent.visible === A.getTimeOpen(), "time content visibility follows state");
        assert(A.ui.timeHeaderBtn.text.indexOf(A.getTimeOpen() ? "▾" : "▸") >= 0, "time header arrow text");
        A.onTimeHeader();
        assert(A.getTimeOpen() === wasOpen, "time header toggles back");
        out("time fold section done");
        flush();

        // ---- presets ----
        A.setConfig(c);
        A.sync();
        clearMsgs();
        A.onSavePreset();
        assert(hasMsg("PROMPT"), "save preset opens prompt");
        var found = -1;
        for (var pi = 0; pi < A.ui.presetDrop.items.length; pi++) {
            if (A.ui.presetDrop.items[pi].text === "UI测试配方") found = pi;
        }
        assert(found > 0, "saved preset appears in dropdown");
        assert(A.ui.resultText.text.indexOf("已保存配方") >= 0, "save preset result text");
        // modify and load back
        var c2 = A.getConfig();
        c2.action = "newkey";
        c2.seed = 999;
        A.setConfig(c2);
        A.sync();
        A.setSyncing(true);
        A.ui.presetDrop.selection = found;
        A.setSyncing(false);
        A.onPresetSelect();
        assert(A.getConfig().action === "static" && A.getConfig().seed === 2222, "loading preset restores action and seed");
        assert(A.ui.resultText.text.indexOf("已载入配方") >= 0, "load preset report");
        clearMsgs();
        A.onDeletePreset();
        assert(hasMsg("CONFIRM"), "delete preset asks confirmation");
        var stillFound = false;
        for (var pj = 0; pj < A.ui.presetDrop.items.length; pj++) {
            if (A.ui.presetDrop.items[pj].text === "UI测试配方") stillFound = true;
        }
        assert(!stillFound, "deleted preset removed from dropdown");
        out("preset section done");
        flush();

        // ---- error feedback: no layers ----
        A.setConfig(c);
        A.sync();
        selectOnly(comp, []);
        clearMsgs();
        A.updateSelection();
        A.doApply();
        assert(hasMsg("请先选中图层"), "no-layers alert captured");
        assert(A.ui.resultText.text.indexOf("未修改") >= 0, "no-layers leaves not-modified status");
        selectOnly(comp, [L1, L2]);

        // ---- swatch brush / window size ----
        assert(A.ui.color.swatches[0].fillBrush !== null && A.ui.color.swatches[0].fillBrush !== undefined, "swatch brush created");

        out("--- result: " + (failures === 0 ? "ALL PASS" : (failures + " FAILURES")) + " (passes=" + passes + ") ---");
        flush();
    } catch (e) {
        out("EXCEPTION: " + e.toString() + " line=" + e.line);
        flush();
    } finally {
        try { if (A && A.win) A.win.close(); } catch (eClose) {}
        try {
            if (testProjectSafe && app.project) app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
        } catch (eCloseProject) {}
        try {
            if ($.global.RL_TEST_UI_QUIT === true && typeof app.quit === "function") {
                $.global.RL_TEST_UI_QUIT = false;
                app.quit();
            }
        } catch (eQuit) {}
    }
})();
