// BS Garage palette: builds the "BS Garage" swatch group, then duplicates the
// current selection below the artboard and recolors the copy to the site palette.
// Hue family decides the target ramp; within a ramp the nearest-lightness swatch
// supplies hue/saturation, and lightness is blended so shading survives.
#target illustrator

(function () {
  if (!app.documents.length) { alert("Open a document first."); return; }
  var doc = app.activeDocument;

  var TOKENS = [
    ["ink", "0c0c0c"], ["pearl-050", "fcfcfc"], ["pearl-100", "e4e4f0"], ["pearl-700", "60546c"],
    ["hibiscus-200", "b4f0fc"], ["hibiscus-400", "44bffd"], ["hibiscus-800", "1a5974"],
    ["lagoon-300", "57ecd7"], ["leaf-300", "73e26c"], ["leaf-dark", "268f73"],
    ["plumeria-300", "f84da8"], ["plumeria-500", "f0058c"], ["plumeria-700", "b9006c"], ["plumeria-900", "7b164d"],
    ["stamen-400", "fde911"]
  ];
  var RAMPS = {
    pink:   ["fdb3d8", "f84da8", "f0058c", "b9006c", "7b164d"],
    purple: ["c77be0", "980fb0", "7b164d"],
    blue:   ["b4f0fc", "44bffd", "1a5974"],
    teal:   ["91fff4", "57ecd7", "2eaf91", "1a5974"],
    green:  ["c9fca0", "83fd65", "73e26c", "3eac6f", "268f73", "0f4a3a"],
    yellow: ["fef6c4", "f8fd65", "fde911", "f0a800"]
  };

  function hexRGB(h) { return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function rgbColor(a) { var c = new RGBColor(); c.red = a[0]; c.green = a[1]; c.blue = a[2]; return c; }
  function toHSL(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx == r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (mx == g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function fromHSL(h, s, l) {
    function f(n) { var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }
    return [f(0), f(8), f(4)];
  }

  // 1. Swatch group
  var groupName = "BS Garage";
  var grp = null;
  for (var i = 0; i < doc.swatchGroups.length; i++) if (doc.swatchGroups[i].name == groupName) grp = doc.swatchGroups[i];
  if (!grp) {
    grp = doc.swatchGroups.add(); grp.name = groupName;
    for (var t = 0; t < TOKENS.length; t++) {
      var sw = doc.swatches.add(); sw.name = TOKENS[t][0]; sw.color = rgbColor(hexRGB(TOKENS[t][1]));
      grp.addSwatch(sw);
    }
  }

  // No selection: fall back to the top-level object under TARGET_PT (artboard px, y down)
  var TARGET_PT = [1144.6, 352.6];
  if (!doc.selection.length) {
    app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;
    var px = TARGET_PT[0], py = -TARGET_PT[1], hit = null, hitArea = 1e15;
    for (var li = 0; li < doc.layers.length; li++) {
      var L = doc.layers[li]; if (!L.visible || L.locked) continue;
      for (var pi = 0; pi < L.pageItems.length; pi++) {
        var it = L.pageItems[pi]; if (it.hidden || it.locked || it.parent.typename != "Layer" || it.typename != "GroupItem") continue;
        var b = it.geometricBounds;
        if (px >= b[0] && px <= b[2] && py <= b[1] && py >= b[3]) {
          var area = (b[2] - b[0]) * (b[1] - b[3]);
          if (area < hitArea) { hitArea = area; hit = it; }
        }
      }
    }
    if (!hit) { alert("Swatch group '" + groupName + "' ready. Nothing found at target point; select artwork and run again."); return; }
    doc.selection = null; hit.selected = true;
  }

  // 2. Map one color
  function family(h, s, l) {
    if (l < 0.13) return "ink";
    if (s < 0.12) return null; // neutrals/white stay
    if (h >= 335 || h < 18) return "pink";
    if (h < 72) return "yellow";
    if (h < 165) return "green";
    if (h < 195) return "teal";
    if (h < 255) return "blue";
    if (h < 300) return "purple";
    return "pink";
  }
  var cache = {};
  function mapRGB(c) {
    var key = Math.round(c.red) + "," + Math.round(c.green) + "," + Math.round(c.blue);
    if (cache[key]) return cache[key];
    var hsl = toHSL(c.red, c.green, c.blue), fam = family(hsl[0], hsl[1], hsl[2]), out;
    if (fam === null) out = [c.red, c.green, c.blue];
    else if (fam == "ink") out = hexRGB("0c0c0c");
    else {
      var ramp = RAMPS[fam], best = null, bd = 9;
      for (var k = 0; k < ramp.length; k++) {
        var rc = hexRGB(ramp[k]), rh = toHSL(rc[0], rc[1], rc[2]), dd = Math.abs(rh[2] - hsl[2]);
        if (dd < bd) { bd = dd; best = rh; }
      }
      out = fromHSL(best[0], best[1], 0.4 * hsl[2] + 0.6 * best[2]);
    }
    cache[key] = out; return out;
  }
  function mapColor(col) {
    if (!col) return col;
    if (col.typename == "RGBColor") return rgbColor(mapRGB(col));
    if (col.typename == "SpotColor") { var sc = col.spot.color; if (sc.typename == "RGBColor") return rgbColor(mapRGB(sc)); return col; }
    if (col.typename == "GradientColor") {
      var g = col.gradient, stops = g.gradientStops;
      for (var s = 0; s < stops.length; s++) stops[s].color = mapColor(stops[s].color);
      return col;
    }
    return col;
  }
  var count = 0, seenGrad = {};
  function recolorPath(p) {
    try {
      if (p.filled) {
        if (p.fillColor.typename == "GradientColor") {
          var gn = p.fillColor.gradient.name;
          // gradients are document-level; recolor a fresh copy so the original art keeps its gradient
          if (!seenGrad[gn]) {
            var ng = doc.gradients.add(); ng.type = p.fillColor.gradient.type;
            var os = p.fillColor.gradient.gradientStops;
            while (ng.gradientStops.length < os.length) ng.gradientStops.add();
            for (var s = 0; s < os.length; s++) {
              ng.gradientStops[s].rampPoint = os[s].rampPoint; ng.gradientStops[s].midPoint = os[s].midPoint;
              ng.gradientStops[s].opacity = os[s].opacity;
              var oc = os[s].color; ng.gradientStops[s].color = (oc.typename == "RGBColor") ? rgbColor(mapRGB(oc)) : oc;
            }
            seenGrad[gn] = ng;
          }
          var fc = p.fillColor; fc.gradient = seenGrad[gn]; p.fillColor = fc;
        } else p.fillColor = mapColor(p.fillColor);
      }
      if (p.stroked) p.strokeColor = mapColor(p.strokeColor);
      count++;
    } catch (e) {}
  }
  function walk(it) {
    switch (it.typename) {
      case "PathItem": recolorPath(it); break;
      case "CompoundPathItem": for (var j = 0; j < it.pathItems.length; j++) recolorPath(it.pathItems[j]); break;
      case "GroupItem": for (var j2 = 0; j2 < it.pageItems.length; j2++) walk(it.pageItems[j2]); break;
    }
  }

  // 3. Duplicate selection below the artboard, recolor the copy
  var ab = doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect; // [l, t, r, b]
  var sel = []; for (var q = 0; q < doc.selection.length; q++) sel.push(doc.selection[q]);
  var top = -1e9, left = 1e9;
  for (q = 0; q < sel.length; q++) { var gb = sel[q].geometricBounds; if (gb[1] > top) top = gb[1]; if (gb[0] < left) left = gb[0]; }
  var dy = (ab[3] - 60) - top, dx = ab[0] - left;
  var copies = [];
  for (q = 0; q < sel.length; q++) { var d = sel[q].duplicate(); d.translate(dx, dy); copies.push(d); walk(d); }
  doc.selection = null; for (q = 0; q < copies.length; q++) copies[q].selected = true;
  alert("Recolored " + count + " paths on a copy placed below the artboard. Original untouched.");
})();
