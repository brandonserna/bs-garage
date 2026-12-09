// Recolors muted mauve/pink/purple fills (the background ti-leaf fronds) in the
// current selection to a deep green-teal ramp. Saturated pinks (hibiscus) are left alone.
#target illustrator
(function () {
  var doc = app.activeDocument;
  if (!doc.selection.length) { alert("Select the recolored border first."); return; }
  var RAMP = ["8fd9b0", "4fb38a", "2e8f6f", "1f6b55", "124637"];
  function hex(h) { return [parseInt(h.substr(0,2),16), parseInt(h.substr(2,2),16), parseInt(h.substr(4,2),16)]; }
  function hsl(r,g,b){r/=255;g/=255;b/=255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),h=0,s=0,l=(mx+mn)/2,d=mx-mn;
    if(d){s=l>0.5?d/(2-mx-mn):d/(mx+mn);if(mx==r)h=((g-b)/d+(g<b?6:0));else if(mx==g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;}return[h,s,l];}
  function rgb(h,s,l){function f(n){var k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));}return[f(0),f(8),f(4)];}
  function col(a){var c=new RGBColor();c.red=a[0];c.green=a[1];c.blue=a[2];return c;}
  var RH = []; for (var i = 0; i < RAMP.length; i++) { var x = hex(RAMP[i]); RH.push(hsl(x[0],x[1],x[2])); }
  function isFrond(c) {
    var v = hsl(c.red, c.green, c.blue), h = v[0], s = v[1], l = v[2];
    if (l < 0.13 || l > 0.93 || s < 0.04) return null;
    var mauve = (h >= 240 || h < 40) && s < 0.45; // muted purple / dusty pink / brown
    var pink = (h >= 290 || h < 20) && OUTSIDE; // saturated pink away from the center hibiscus
    return (mauve || pink) ? v : null;
  }
  function map(c) {
    var v = isFrond(c); if (!v) return null;
    var best = RH[0], bd = 9;
    for (var k = 0; k < RH.length; k++) { var d = Math.abs(RH[k][2] - v[2]); if (d < bd) { bd = d; best = RH[k]; } }
    return col(rgb(best[0], best[1], 0.3 * v[2] + 0.7 * best[2]));
  }
  var n = 0;
  function doColor(c) {
    if (!c) return null;
    if (c.typename == "RGBColor") return map(c);
    if (c.typename == "GradientColor") {
      var st = c.gradient.gradientStops, ch = false;
      for (var s = 0; s < st.length; s++) if (st[s].color.typename == "RGBColor") { var m = map(st[s].color); if (m) { st[s].color = m; ch = true; } }
      return ch ? c : null;
    }
    return null;
  }
  var OUTSIDE = false, SB = null;
  function path(p) {
    try {
      var b = p.geometricBounds, cx = ((b[0] + b[2]) / 2 - SB[0]) / (SB[2] - SB[0]);
      OUTSIDE = (cx < 0.38 || cx > 0.62) || ((b[1] + b[3]) / 2 > SB[1] - 0.12 * (SB[1] - SB[3]));
      if (p.filled) { var f = doColor(p.fillColor); if (f) { p.fillColor = f; n++; } }
      if (p.stroked) { var s = doColor(p.strokeColor); if (s) { p.strokeColor = s; n++; } }
    } catch (e) {}
  }
  function walk(it) {
    if (it.typename == "PathItem") path(it);
    else if (it.typename == "CompoundPathItem") for (var j = 0; j < it.pathItems.length; j++) path(it.pathItems[j]);
    else if (it.typename == "GroupItem") for (var j2 = 0; j2 < it.pageItems.length; j2++) walk(it.pageItems[j2]);
  }
  SB = doc.selection[0].geometricBounds;
  for (var q = 0; q < doc.selection.length; q++) walk(doc.selection[q]);
  app.redraw();
  alert("Recolored " + n + " frond fills/strokes.");
})();
