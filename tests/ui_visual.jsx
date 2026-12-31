// Visual inspection helper: shows the panel for a screenshot, then closes.
(function () {
    var BASE = "D:/Projects/randomize-it/";
    var log = [];
    function out(s) { log.push(String(s)); }
    function flush(name) {
        var f = new File(BASE + "tests/" + name);
        f.encoding = "UTF-8"; f.open("w"); f.write(log.join("\n")); f.close();
    }
    try {
        $.global.RL_TEST_MODE = false;
        $.global.RL_TEST_UI = true;
        $.global.RL_TEST_SETTINGS_GROUP = "RandomizeIt_VISUAL_" + (new Date().getTime());
        $.evalFile(new File(BASE + "随机应变.jsx"));
        var A = $.global.RL_TEST_UI_API;
        if (!A || A.buildError) { out("BUILD ERROR: " + (A ? A.buildError : "no API")); flush("ui_visual.txt"); return; }
        if (app.project.numItems !== 0) { out("SKIP: existing project"); flush("ui_visual.txt"); return; }

        var comp = app.project.items.addComp("VISUAL", 400, 400, 1, 4, 25);
        var l1 = comp.layers.addSolid([1, 0.2, 0.1], "L1", 100, 100, 1);
        var l2 = comp.layers.addSolid([0.1, 0.8, 0.2], "L2", 100, 100, 1);
        l2.threeDLayer = true;
        comp.openInViewer();
        for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = true;

        var c = A.getConfig();
        c.action = "static";
        c.method = "base";
        c.seedFixed = true;
        c.seed = 2468135;
        c.rows.pos = { on: true, axisMode: "single", direction: "random", x: 100, y: 100, z: 0, uniformRange: 100 };
        c.rows.rot = { on: true, axisMode: "separate", direction: "alt", x: 15, y: 15, z: 15, uniformRange: 15 };
        c.rows.scale = { on: false, axisMode: "uniform", direction: "random", x: 10, y: 10, z: 0, uniformRange: 10 };
        c.rows.opa = { on: true, direction: "random", range: 20 };
        c.time.duration = { on: true, direction: "random", rangeFrames: 12 };
        c.time.start = { on: true, direction: "random", rangeFrames: 8 };
        c.color.source = "palette";
        c.color.channelRange = 50;
        c.color.targets = { solid: false, fill: true, stroke: true };
        c.color.assign = "sequence";
        c.palette.mode = "analog";
        c.palette.preset = "莫兰迪";
        c.palette.colors = [];
        c.palette.group = 0;
        A.setConfig(c);
        A.sync();
        A.updateSelection();
        if (!A.getTimeOpen()) A.onTimeHeader();
        A.win.show();
        try { A.win.location = [420, 60]; } catch (eLoc) {}
        try {
            out("bounds=" + A.win.bounds[0] + "," + A.win.bounds[1] + "," + A.win.bounds[2] + "," + A.win.bounds[3]);
        } catch (eB) {}
        try { out("sizeWH=" + A.win.size.width + "x" + A.win.size.height); } catch (eS) {}
        out("READY");
        flush("ui_visual_ready.txt");
        $.sleep(18000);
        A.win.close();
        try { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); } catch (e1) {}
        out("DONE");
        flush("ui_visual.txt");
    } catch (e) {
        out("EXCEPTION " + e.toString() + " line=" + e.line);
        flush("ui_visual.txt");
        try { $.global.RL_TEST_UI_API.win.close(); } catch (e2) {}
    }
})();
