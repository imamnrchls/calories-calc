(function (global) {
  'use strict';

  var CalorieLens = (global.CalorieLens = global.CalorieLens || {});

  var uidCounter = 0;
  function nextUid(prefix) {
    uidCounter += 1;
    return (prefix || 'cl-') + uidCounter;
  }

  function escapeXml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toNonNeg(value, fallback) {
    var num = Number(value);
    if (!isFinite(num) || num < 0) {
      return typeof fallback === 'number' ? fallback : 0;
    }
    return num;
  }

  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  function getAdherenceColor(value, target) {
    if (target <= 0) return 'var(--accent-primary, #4357F6)';
    var ratio = value / target;
    if (ratio > 1.1) return 'var(--accent-danger, #EF4D56)';
    if (ratio > 1.0) return 'var(--accent-warn, #F5A623)';
    return 'var(--accent-primary, #4357F6)';
  }

  function getAdherenceTone(value, target) {
    if (target <= 0) return 'primary';
    var ratio = value / target;
    if (ratio > 1.1) return 'danger';
    if (ratio > 1.0) return 'warn';
    return 'primary';
  }

  function buildSmoothPath(pts) {
    if (!pts || pts.length === 0) return '';
    if (pts.length === 1) {
      return 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
    }

    var parts = ['M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1)];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = i > 0 ? pts[i - 1] : pts[i];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = i + 2 < pts.length ? pts[i + 2] : p2;

      var segMinY = Math.min(p1.y, p2.y);
      var segMaxY = Math.max(p1.y, p2.y);

      var cp1x = p1.x + (p2.x - p0.x) / 6;
      var cp1y = clamp(p1.y + (p2.y - p0.y) / 6, segMinY, segMaxY);
      var cp2x = p2.x - (p3.x - p1.x) / 6;
      var cp2y = clamp(p2.y - (p3.y - p1.y) / 6, segMinY, segMaxY);

      parts.push(
        'C ' +
          cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' +
          cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' +
          p2.x.toFixed(1) + ' ' + p2.y.toFixed(1)
      );
    }
    return parts.join(' ');
  }

  function renderCalorieRing(options) {
    var opts = options || {};
    var consumed = Math.round(toNonNeg(opts.consumed, 0));
    var rawTarget = Number(opts.target);
    var target = isFinite(rawTarget) && rawTarget > 0 ? Math.round(rawTarget) : 2000;

    var pctExact = (consumed / target) * 100;
    var pctDisplay = Math.round(pctExact);
    var clampedProgress = clamp(consumed / target, 0, 1);

    var size = 220;
    var cx = size / 2;
    var cy = size / 2;
    var radius = 84;
    var strokeWidth = 16;
    var circumference = 2 * Math.PI * radius;
    var dashOffset = circumference * (1 - clampedProgress);

    var ringColor = getAdherenceColor(consumed, target);
    var diff = target - consumed;
    var isOver = diff < 0;
    var mainNumber = isOver ? '+' + Math.abs(diff) : String(diff);
    var subLabel = isOver ? 'kcal over' : 'kcal left';
    var ariaLabel = 'Calorie intake: ' + consumed + ' of ' + target + ' kcal (' + pctDisplay + '% of goal)';

    var progressArc =
      consumed > 0
        ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="' + ringColor + '" stroke-width="' + strokeWidth + '" stroke-linecap="round" stroke-dasharray="' + circumference.toFixed(2) + '" stroke-dashoffset="' + dashOffset.toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>'
        : '';

    return [
      '<svg viewBox="0 0 220 220" width="100%" height="100%" role="img" aria-label="' + escapeXml(ariaLabel) + '">',
      '  <title>' + escapeXml(ariaLabel) + '</title>',
      '  <circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="var(--ring-track, #EEF1F8)" stroke-width="' + strokeWidth + '"/>',
      '  ' + progressArc,
      '  <text x="' + cx + '" y="' + (cy - 10) + '" text-anchor="middle" dominant-baseline="central" font-size="34" font-weight="700" fill="' + (isOver ? ringColor : 'var(--text-primary, #111827)') + '">' + escapeXml(mainNumber) + '</text>',
      '  <text x="' + cx + '" y="' + (cy + 18) + '" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="500" fill="var(--text-muted, #6B7280)">' + escapeXml(subLabel) + '</text>',
      '  <text x="' + cx + '" y="' + (cy + 39) + '" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="600" fill="' + ringColor + '">' + pctDisplay + '% of goal</text>',
      '</svg>'
    ].join('\n');
  }

  function renderCalorieTrend(options) {
    var opts = options || {};
    var daysData = Array.isArray(opts.daysData) ? opts.daysData : [];
    var rawTarget = Number(opts.target);
    var target = isFinite(rawTarget) && rawTarget > 0 ? Math.round(rawTarget) : 2000;

    var width = 640;
    var height = 240;

    if (daysData.length === 0) {
      return [
        '<svg viewBox="0 0 640 240" width="100%" height="100%" role="img" aria-label="Calorie trend chart: no data">',
        '  <rect x="16" y="16" width="608" height="208" rx="14" fill="none" stroke="var(--border-subtle, #E4E8F2)" stroke-dasharray="4 4"/>',
        '  <text x="320" y="114" text-anchor="middle" font-size="14" font-weight="600" fill="var(--text-primary, #111827)">No calorie trend data yet</text>',
        '  <text x="320" y="136" text-anchor="middle" font-size="12" fill="var(--text-muted, #6B7280)">Log meals across days to see your calorie adherence chart.</text>',
        '</svg>'
      ].join('\n');
    }

    var padLeft = 52;
    var padRight = 20;
    var padTop = 24;
    var padBottom = 38;
    var plotW = width - padLeft - padRight;
    var plotH = height - padTop - padBottom;

    var maxCal = target * 1.15;
    for (var i = 0; i < daysData.length; i++) {
      var cal = toNonNeg(daysData[i] && daysData[i].calories, 0);
      if (cal > maxCal) maxCal = cal;
    }
    var yMax = Math.max(Math.ceil((maxCal * 1.1) / 250) * 250, 500);

    var gradPrimaryId = nextUid('cl-trend-primary-');
    var gradWarnId = nextUid('cl-trend-warn-');
    var gradDangerId = nextUid('cl-trend-danger-');

    var defs = [
      '<defs>',
      '  <linearGradient id="' + gradPrimaryId + '" x1="0" y1="0" x2="0" y2="1">',
      '    <stop offset="0%" stop-color="#3D52F5"/>',
      '    <stop offset="100%" stop-color="#7D8EFF"/>',
      '  </linearGradient>',
      '  <linearGradient id="' + gradWarnId + '" x1="0" y1="0" x2="0" y2="1">',
      '    <stop offset="0%" stop-color="#F5A623"/>',
      '    <stop offset="100%" stop-color="#FBBF3E"/>',
      '  </linearGradient>',
      '  <linearGradient id="' + gradDangerId + '" x1="0" y1="0" x2="0" y2="1">',
      '    <stop offset="0%" stop-color="#EF4D56"/>',
      '    <stop offset="100%" stop-color="#FB7185"/>',
      '  </linearGradient>',
      '</defs>'
    ].join('\n  ');

    var gridParts = [];
    var gridSteps = 4;
    for (var g = 0; g <= gridSteps; g++) {
      var val = Math.round((yMax / gridSteps) * g);
      var gy = padTop + plotH - (val / yMax) * plotH;
      gridParts.push(
        '<line x1="' + padLeft + '" y1="' + gy.toFixed(1) + '" x2="' + (width - padRight) + '" y2="' + gy.toFixed(1) + '" stroke="var(--border-subtle, #E4E8F2)" stroke-width="1" opacity="0.75"/>' +
        '<text x="' + (padLeft - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="var(--text-muted, #6B7280)">' + val + '</text>'
      );
    }

    var targetY = padTop + plotH - Math.min(target / yMax, 1) * plotH;
    var targetLine = [
      '<line x1="' + padLeft + '" y1="' + targetY.toFixed(1) + '" x2="' + (width - padRight) + '" y2="' + targetY.toFixed(1) + '" stroke="var(--text-muted, #6B7280)" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.8"/>',
      '<text x="' + (width - padRight - 2) + '" y="' + (targetY - 6).toFixed(1) + '" text-anchor="end" font-size="10" font-weight="600" fill="var(--text-muted, #6B7280)">Goal ' + target + '</text>'
    ].join('\n  ');

    var count = daysData.length;
    var slotW = plotW / count;
    var barW = clamp(slotW * 0.48, 12, 28);
    var rx = barW / 2;
    var labelFontSize = count > 10 ? 10 : 11;

    var toneConfig = {
      primary: { grad: gradPrimaryId, stroke: '#3D52F5' },
      warn: { grad: gradWarnId, stroke: '#F5A623' },
      danger: { grad: gradDangerId, stroke: '#EF4D56' }
    };

    var bars = [];
    for (var j = 0; j < count; j++) {
      var d = daysData[j] || {};
      var cals = Math.round(toNonNeg(d.calories, 0));
      var p = Math.round(toNonNeg(d.protein, 0));
      var c = Math.round(toNonNeg(d.carbs, 0));
      var f = Math.round(toNonNeg(d.fat, 0));
      var lbl = d.label || (d.date ? String(d.date).slice(5) : String(j + 1));

      var bx = padLeft + j * slotW + (slotW - barW) / 2;
      var centerX = bx + rx;
      var tip = lbl + ': ' + cals + ' kcal (P ' + p + 'g · C ' + c + 'g · F ' + f + 'g)';

      var track =
        '<rect x="' + bx.toFixed(2) + '" y="' + padTop.toFixed(2) + '" width="' + barW.toFixed(2) + '" height="' + plotH.toFixed(2) + '" rx="' + rx.toFixed(2) + '" fill="var(--bg-subtle, #EEF1F8)"/>';

      var filledMarkup = '';
      if (cals > 0) {
        var rawH = (cals / yMax) * plotH;
        var bh = clamp(rawH, Math.min(barW, 16), plotH);
        var by = padTop + plotH - bh;
        var tone = getAdherenceTone(cals, target);
        var cfg = toneConfig[tone];
        var capY = by + Math.min(rx, bh / 2);

        filledMarkup =
          '<rect x="' + bx.toFixed(2) + '" y="' + by.toFixed(2) + '" width="' + barW.toFixed(2) + '" height="' + bh.toFixed(2) + '" rx="' + rx.toFixed(2) + '" fill="url(#' + cfg.grad + ')"/>' +
          '<circle cx="' + centerX.toFixed(2) + '" cy="' + capY.toFixed(2) + '" r="5.5" fill="#FFFFFF" stroke="' + cfg.stroke + '" stroke-width="2.5"/>';
      }

      bars.push(
        '<g>' +
          '<title>' + escapeXml(tip) + '</title>' +
          track +
          filledMarkup +
          '<text x="' + centerX.toFixed(1) + '" y="' + (height - 14) + '" text-anchor="middle" font-size="' + labelFontSize + '" fill="var(--text-muted, #6B7280)">' + escapeXml(lbl) + '</text>' +
        '</g>'
      );
    }

    return [
      '<svg viewBox="0 0 640 240" width="100%" height="100%" role="img" aria-label="Calorie intake trend for ' + count + ' days">',
      '  <title>Calorie intake trend (' + count + ' days)</title>',
      '  ' + defs,
      '  ' + gridParts.join('\n  '),
      '  ' + bars.join('\n  '),
      '  ' + targetLine,
      '</svg>'
    ].join('\n');
  }

  function renderMacroDonut(options) {
    var opts = options || {};
    var protein = toNonNeg(opts.protein, 0);
    var carbs = toNonNeg(opts.carbs, 0);
    var fat = toNonNeg(opts.fat, 0);

    var pCal = protein * 4;
    var cCal = carbs * 4;
    var fCal = fat * 9;
    var totalCal = pCal + cCal + fCal;

    var size = 200;
    var cx = size / 2;
    var cy = size / 2;
    var radius = 72;
    var strokeWidth = 22;
    var circumference = 2 * Math.PI * radius;

    if (totalCal <= 0) {
      return [
        '<svg viewBox="0 0 200 200" width="100%" height="100%" role="img" aria-label="Macro distribution: 0 kcal">',
        '  <title>Macro distribution: 0 kcal</title>',
        '  <circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="var(--ring-track, #EEF1F8)" stroke-width="' + strokeWidth + '"/>',
        '  <text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" dominant-baseline="central" font-size="26" font-weight="700" fill="var(--text-primary, #111827)">0</text>',
        '  <text x="' + cx + '" y="' + (cy + 20) + '" text-anchor="middle" dominant-baseline="central" font-size="12" fill="var(--text-muted, #6B7280)">kcal</text>',
        '</svg>'
      ].join('\n');
    }

    var segments = [
      { key: 'Carbs', grams: carbs, cal: cCal, color: 'var(--macro-carbs, #78B833)' },
      { key: 'Protein', grams: protein, cal: pCal, color: 'var(--macro-protein, #F5A623)' },
      { key: 'Fat', grams: fat, cal: fCal, color: 'var(--macro-fat, #A78BFA)' }
    ].filter(function (s) { return s.cal > 0; });

    var isMulti = segments.length > 1;
    var gap = isMulti ? strokeWidth + 5 : 0;
    var arcCircles = [];
    var accumulated = 0;

    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      var frac = seg.cal / totalCal;
      var rawSpan = frac * circumference;
      var segLen = isMulti ? Math.max(rawSpan - gap, 1.5) : circumference;
      var dashArray = segLen.toFixed(2) + ' ' + circumference.toFixed(2);
      var dashOffset = (-(accumulated + (isMulti ? gap / 2 : 0))).toFixed(2);
      var pct = Math.round(frac * 100);
      var title = seg.key + ': ' + Math.round(seg.grams) + 'g (' + Math.round(seg.cal) + ' kcal, ' + pct + '%)';

      arcCircles.push(
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="' + seg.color + '" stroke-width="' + strokeWidth + '" stroke-linecap="round" stroke-dasharray="' + dashArray + '" stroke-dashoffset="' + dashOffset + '" transform="rotate(-90 ' + cx + ' ' + cy + ')">' +
          '<title>' + escapeXml(title) + '</title>' +
        '</circle>'
      );
      accumulated += rawSpan;
    }

    var totalRounded = Math.round(totalCal);
    var aria = 'Macro breakdown: ' + totalRounded + ' kcal total, Protein ' + Math.round(protein) + 'g, Carbs ' + Math.round(carbs) + 'g, Fat ' + Math.round(fat) + 'g';

    return [
      '<svg viewBox="0 0 200 200" width="100%" height="100%" role="img" aria-label="' + escapeXml(aria) + '">',
      '  <title>' + escapeXml(aria) + '</title>',
      '  <circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="var(--ring-track, #EEF1F8)" stroke-width="' + strokeWidth + '" opacity="0.65"/>',
      '  ' + arcCircles.join('\n  '),
      '  <text x="' + cx + '" y="' + (cy - 6) + '" text-anchor="middle" dominant-baseline="central" font-size="24" font-weight="700" fill="var(--text-primary, #111827)">' + totalRounded + '</text>',
      '  <text x="' + cx + '" y="' + (cy + 18) + '" text-anchor="middle" dominant-baseline="central" font-size="12" fill="var(--text-muted, #6B7280)">macro kcal</text>',
      '</svg>'
    ].join('\n');
  }

  function renderWeightChart(options) {
    var opts = options || {};
    var rawWeights = Array.isArray(opts.weights) ? opts.weights : [];
    var targetRaw = opts.targetWeightKg;
    var hasTarget = targetRaw !== null && targetRaw !== undefined && isFinite(Number(targetRaw)) && Number(targetRaw) > 0;
    var targetWeight = hasTarget ? Number(targetRaw) : null;

    var entries = [];
    for (var i = 0; i < rawWeights.length; i++) {
      var w = rawWeights[i];
      if (!w) continue;
      var kg = Number(w.weightKg);
      if (!isFinite(kg) || kg <= 0) continue;
      entries.push({ date: String(w.date || ''), weightKg: kg });
    }

    entries.sort(function (a, b) {
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return 0;
    });

    if (entries.length === 0) {
      return [
        '<svg viewBox="0 0 640 220" width="100%" height="100%" role="img" aria-label="Weight progress chart: no entries yet">',
        '  <rect x="16" y="16" width="608" height="188" rx="14" fill="none" stroke="var(--border-subtle, #E4E8F2)" stroke-dasharray="4 4"/>',
        '  <text x="320" y="102" text-anchor="middle" font-size="14" font-weight="600" fill="var(--text-primary, #111827)">No weight check-ins logged yet</text>',
        '  <text x="320" y="124" text-anchor="middle" font-size="12" fill="var(--text-muted, #6B7280)">Add your current weight in the Progress tab to track your trend over time.</text>',
        '</svg>'
      ].join('\n');
    }

    var width = 640;
    var height = 220;
    var padLeft = 52;
    var padRight = 24;
    var padTop = 24;
    var padBottom = 38;
    var plotW = width - padLeft - padRight;
    var plotH = height - padTop - padBottom;
    var baselineY = padTop + plotH;

    var minKg = entries[0].weightKg;
    var maxKg = entries[0].weightKg;
    for (var j = 1; j < entries.length; j++) {
      if (entries[j].weightKg < minKg) minKg = entries[j].weightKg;
      if (entries[j].weightKg > maxKg) maxKg = entries[j].weightKg;
    }
    if (hasTarget) {
      if (targetWeight < minKg) minKg = targetWeight;
      if (targetWeight > maxKg) maxKg = targetWeight;
    }

    var span = maxKg - minKg;
    var padKg = span < 1 ? 2 : Math.max(span * 0.2, 0.5);
    var yMin = Math.floor((minKg - padKg) * 2) / 2;
    var yMax = Math.ceil((maxKg + padKg) * 2) / 2;
    if (yMax <= yMin) yMax = yMin + 4;

    function mapY(kg) {
      return padTop + plotH - ((kg - yMin) / (yMax - yMin)) * plotH;
    }

    function mapX(idx) {
      if (entries.length === 1) return padLeft + plotW / 2;
      return padLeft + (idx / (entries.length - 1)) * plotW;
    }

    var areaGradId = nextUid('cl-weight-area-');
    var defs = [
      '<defs>',
      '  <linearGradient id="' + areaGradId + '" x1="0" y1="0" x2="0" y2="1">',
      '    <stop offset="0%" stop-color="var(--accent-primary, #4357F6)" stop-opacity="0.24"/>',
      '    <stop offset="100%" stop-color="var(--accent-primary, #4357F6)" stop-opacity="0"/>',
      '  </linearGradient>',
      '</defs>'
    ].join('\n  ');

    var gridParts = [];
    var ticks = 4;
    for (var g = 0; g <= ticks; g++) {
      var val = yMin + ((yMax - yMin) / ticks) * g;
      var gy = mapY(val);
      gridParts.push(
        '<line x1="' + padLeft + '" y1="' + gy.toFixed(1) + '" x2="' + (width - padRight) + '" y2="' + gy.toFixed(1) + '" stroke="var(--border-subtle, #E4E8F2)" stroke-width="1" opacity="0.75"/>' +
        '<text x="' + (padLeft - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="var(--text-muted, #6B7280)">' + val.toFixed(1) + '</text>'
      );
    }

    var rulerTicks = [];
    var rulerCount = 28;
    for (var r = 0; r <= rulerCount; r++) {
      var rxPos = padLeft + (r / rulerCount) * plotW;
      rulerTicks.push(
        '<line x1="' + rxPos.toFixed(1) + '" y1="' + (baselineY + 2).toFixed(1) + '" x2="' + rxPos.toFixed(1) + '" y2="' + (baselineY + 6).toFixed(1) + '" stroke="var(--border-strong, #D4DCF0)" stroke-width="1" opacity="0.8"/>'
      );
    }

    var targetMarkup = '';
    if (hasTarget) {
      var ty = mapY(targetWeight);
      targetMarkup = [
        '<line x1="' + padLeft + '" y1="' + ty.toFixed(1) + '" x2="' + (width - padRight) + '" y2="' + ty.toFixed(1) + '" stroke="var(--accent-primary, #4357F6)" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.75"/>',
        '<text x="' + (width - padRight - 2) + '" y="' + (ty - 6).toFixed(1) + '" text-anchor="end" font-size="10" font-weight="600" fill="var(--accent-primary, #4357F6)">Target ' + targetWeight.toFixed(1) + ' kg</text>'
      ].join('\n  ');
    }

    var pts = [];
    for (var k = 0; k < entries.length; k++) {
      pts.push({
        x: mapX(k),
        y: mapY(entries[k].weightKg),
        date: entries[k].date,
        weightKg: entries[k].weightKg
      });
    }

    var linePath = '';
    var areaPath = '';
    if (pts.length > 1) {
      var smoothD = buildSmoothPath(pts);
      linePath = '<path d="' + smoothD + '" fill="none" stroke="var(--accent-primary, #4357F6)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';

      var areaCmd = smoothD + ' L ' + pts[pts.length - 1].x.toFixed(1) + ' ' + baselineY.toFixed(1) + ' L ' + pts[0].x.toFixed(1) + ' ' + baselineY.toFixed(1) + ' Z';
      areaPath = '<path d="' + areaCmd + '" fill="url(#' + areaGradId + ')"/>';
    }

    var maxLabels = 7;
    var step = Math.max(1, Math.ceil(pts.length / maxLabels));
    var circles = [];
    var xLabels = [];

    for (var m = 0; m < pts.length; m++) {
      var pt = pts[m];
      var tip = (pt.date || 'Entry') + ': ' + pt.weightKg.toFixed(1) + ' kg';
      circles.push(
        '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="4.5" fill="var(--bg-card, #FFFFFF)" stroke="var(--accent-primary, #4357F6)" stroke-width="2.5">' +
          '<title>' + escapeXml(tip) + '</title>' +
        '</circle>'
      );

      if (m === 0 || m === pts.length - 1 || m % step === 0) {
        var shortDate = pt.date ? pt.date.slice(5) : String(m + 1);
        xLabels.push(
          '<text x="' + pt.x.toFixed(1) + '" y="' + (height - 10) + '" text-anchor="middle" font-size="11" fill="var(--text-muted, #6B7280)">' + escapeXml(shortDate) + '</text>'
        );
      }
    }

    return [
      '<svg viewBox="0 0 640 220" width="100%" height="100%" role="img" aria-label="Weight progress chart with ' + entries.length + ' entries">',
      '  <title>Weight progress (' + entries.length + ' entries)</title>',
      '  ' + defs,
      '  ' + gridParts.join('\n  '),
      '  ' + rulerTicks.join('\n  '),
      '  ' + areaPath,
      '  ' + targetMarkup,
      '  ' + linePath,
      '  ' + circles.join('\n  '),
      '  ' + xLabels.join('\n  '),
      '</svg>'
    ].join('\n');
  }

  function getMealCalories(meal) {
    if (!meal) return 0;
    if (meal.totals && isFinite(Number(meal.totals.calories))) {
      return toNonNeg(meal.totals.calories, 0);
    }
    if (Array.isArray(meal.items) && meal.items.length > 0) {
      var sum = 0;
      for (var i = 0; i < meal.items.length; i++) {
        sum += toNonNeg(meal.items[i] && meal.items[i].calories, 0);
      }
      return sum;
    }
    return toNonNeg(meal.calories, 0);
  }

  function renderGoalAreaChart(options) {
    var opts = options || {};
    var meals = Array.isArray(opts.meals) ? opts.meals.slice() : [];
    var rawTarget = Number(opts.target);
    var target = isFinite(rawTarget) && rawTarget > 0 ? Math.round(rawTarget) : 2000;

    var consumed;
    if (opts.consumed !== undefined && opts.consumed !== null) {
      consumed = Math.round(toNonNeg(opts.consumed, 0));
    } else {
      var sumCals = 0;
      for (var s = 0; s < meals.length; s++) {
        sumCals += getMealCalories(meals[s]);
      }
      consumed = Math.round(sumCals);
    }

    var remaining = Math.max(0, target - consumed);
    var diff = target - consumed;
    var isOver = diff < 0;
    var statusText = isOver ? Math.abs(diff) + ' kcal over' : diff + ' kcal left';

    var slotOrder = { breakfast: 1, lunch: 2, snack: 3, dinner: 4 };
    var orderedMeals = meals.map(function (m, idx) {
      return { meal: m, idx: idx };
    });
    orderedMeals.sort(function (a, b) {
      var aTime = a.meal && (a.meal.createdAt || a.meal.timestamp);
      var bTime = b.meal && (b.meal.createdAt || b.meal.timestamp);
      if (aTime && bTime && aTime !== bTime) {
        return aTime < bTime ? -1 : 1;
      }
      var aSlot = slotOrder[a.meal && a.meal.slot] || 5;
      var bSlot = slotOrder[b.meal && b.meal.slot] || 5;
      if (aSlot !== bSlot) return aSlot - bSlot;
      return a.idx - b.idx;
    });

    var series = [];
    if (orderedMeals.length === 0 && consumed === 0) {
      series = [
        target * 0.995,
        target * 0.985,
        target * 0.996,
        target * 0.988,
        target * 0.994,
        target
      ];
    } else if (orderedMeals.length <= 1) {
      var steps = 5;
      for (var p = 0; p < steps; p++) {
        var t = p / (steps - 1);
        var eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
        series.push(target - (target - remaining) * eased);
      }
    } else {
      series.push(target);
      var running = 0;
      for (var m = 0; m < orderedMeals.length - 1; m++) {
        running += getMealCalories(orderedMeals[m].meal);
        series.push(Math.max(0, target - running));
      }
      series.push(remaining);
    }

    var width = 420;
    var height = 140;
    var padLeft = 14;
    var plotEndX = 304;
    var plotW = plotEndX - padLeft;
    var padTop = 18;
    var baselineY = 120;
    var plotH = baselineY - padTop;

    var pts = [];
    for (var k = 0; k < series.length; k++) {
      var fracX = series.length === 1 ? 1 : k / (series.length - 1);
      var clampedVal = clamp(series[k], 0, target);
      pts.push({
        x: padLeft + fracX * plotW,
        y: padTop + plotH - (clampedVal / target) * plotH
      });
    }

    var lastPt = pts[pts.length - 1];
    var smoothD = buildSmoothPath(pts);
    var areaD =
      smoothD +
      ' L ' + lastPt.x.toFixed(1) + ' ' + baselineY.toFixed(1) +
      ' L ' + pts[0].x.toFixed(1) + ' ' + baselineY.toFixed(1) + ' Z';

    var gradId = nextUid('cl-goal-area-');
    var defs = [
      '<defs>',
      '  <linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">',
      '    <stop offset="0%" stop-color="#F59342" stop-opacity="0.32"/>',
      '    <stop offset="100%" stop-color="#F59342" stop-opacity="0"/>',
      '  </linearGradient>',
      '</defs>'
    ].join('\n  ');

    var ticks = [];
    var tickCount = 26;
    for (var i = 0; i <= tickCount; i++) {
      var tx = padLeft + (i / tickCount) * plotW;
      ticks.push(
        '<line x1="' + tx.toFixed(1) + '" y1="122" x2="' + tx.toFixed(1) + '" y2="128" stroke="var(--border-strong, #D4DCF0)" stroke-width="1.2" stroke-linecap="round"/>'
      );
    }

    var labelY = clamp(lastPt.y, 26, baselineY - 10);
    var ariaLabel = 'Remaining calorie pace: ' + statusText + ' out of ' + target + ' kcal';

    return [
      '<svg viewBox="0 0 ' + width + ' ' + height + '" width="100%" height="100%" role="img" aria-label="' + escapeXml(ariaLabel) + '">',
      '  <title>' + escapeXml(ariaLabel) + '</title>',
      '  ' + defs,
      '  ' + ticks.join('\n  '),
      '  <path d="' + areaD + '" fill="url(#' + gradId + ')"/>',
      '  <path d="' + smoothD + '" fill="none" stroke="#F59342" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
      '  <line x1="' + lastPt.x.toFixed(1) + '" y1="' + lastPt.y.toFixed(1) + '" x2="' + lastPt.x.toFixed(1) + '" y2="' + baselineY.toFixed(1) + '" stroke="#F59342" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.75"/>',
      '  <circle cx="' + lastPt.x.toFixed(1) + '" cy="' + lastPt.y.toFixed(1) + '" r="8" fill="#F59342" opacity="0.22"/>',
      '  <circle cx="' + lastPt.x.toFixed(1) + '" cy="' + lastPt.y.toFixed(1) + '" r="4.5" fill="#F59342" stroke="#FFFFFF" stroke-width="1.5"/>',
      '  <text x="' + (lastPt.x + 12).toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="start" dominant-baseline="central" font-size="12" font-weight="700" fill="#F59342">' + escapeXml(statusText) + '</text>',
      '</svg>'
    ].join('\n');
  }

  function renderMiniBarSparkline(options) {
    var opts = options || {};
    var rawValues = Array.isArray(opts.values) ? opts.values : [];
    var count = 7;
    var sourceValues = rawValues.length > count ? rawValues.slice(rawValues.length - count) : rawValues;

    var vals = [];
    for (var i = 0; i < count; i++) {
      vals.push(i < sourceValues.length ? toNonNeg(sourceValues[i], 0) : 0);
    }

    var maxVal = 0;
    var lastNonZero = -1;
    for (var j = 0; j < count; j++) {
      if (vals[j] > maxVal) maxVal = vals[j];
      if (vals[j] > 0) lastNonZero = j;
    }

    var activeIdx;
    if (typeof opts.highlightIndex === 'number' && opts.highlightIndex >= 0 && opts.highlightIndex < count) {
      activeIdx = Math.floor(opts.highlightIndex);
    } else if (lastNonZero >= 0) {
      activeIdx = lastNonZero;
    } else {
      activeIdx = count - 1;
    }

    var width = 180;
    var height = 62;
    var padX = 6;
    var padTop = 6;
    var padBottom = 6;
    var plotW = width - padX * 2;
    var plotH = height - padTop - padBottom;
    var slotW = plotW / count;
    var barW = 14;
    var rx = 5;

    var bars = [];
    for (var k = 0; k < count; k++) {
      var val = vals[k];
      var bx = padX + k * slotW + (slotW - barW) / 2;
      var bh = maxVal > 0 && val > 0 ? clamp((val / maxVal) * plotH, 10, plotH) : 10;
      var by = padTop + plotH - bh;
      var isActive = k === activeIdx;
      var fill = isActive ? 'var(--accent-primary, #4357F6)' : 'var(--bg-subtle, #EEF1F8)';
      var opacityAttr = maxVal === 0 && isActive ? ' opacity="0.45"' : '';

      bars.push(
        '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW + '" height="' + bh.toFixed(1) + '" rx="' + rx + '" fill="' + fill + '"' + opacityAttr + '>' +
          '<title>' + escapeXml(Math.round(val)) + '</title>' +
        '</rect>'
      );
    }

    return [
      '<svg viewBox="0 0 ' + width + ' ' + height + '" width="100%" height="100%" role="img" aria-label="7-day mini activity sparkline">',
      '  <title>7-day mini activity sparkline</title>',
      '  ' + bars.join('\n  '),
      '</svg>'
    ].join('\n');
  }

  CalorieLens.Charts = {
    renderCalorieRing: renderCalorieRing,
    renderCalorieTrend: renderCalorieTrend,
    renderMacroDonut: renderMacroDonut,
    renderWeightChart: renderWeightChart,
    renderGoalAreaChart: renderGoalAreaChart,
    renderMiniBarSparkline: renderMiniBarSparkline
  };
})(window);
