(function (global) {
  'use strict';

  var CalorieLens = (global.CalorieLens = global.CalorieLens || {});

  var SLOT_ORDER = ['breakfast', 'lunch', 'snack', 'dinner'];

  var SLOT_META = {
    breakfast: {
      label: 'Breakfast',
      icon: 'sun',
      minPct: 0.20,
      maxPct: 0.30,
      bg: 'var(--accent-warn-soft)',
      color: 'var(--accent-warn)'
    },
    lunch: {
      label: 'Lunch',
      icon: 'bowl',
      minPct: 0.30,
      maxPct: 0.40,
      bg: 'var(--macro-carbs-soft)',
      color: 'var(--macro-carbs)'
    },
    snack: {
      label: 'Snack',
      icon: 'apple',
      minPct: 0.05,
      maxPct: 0.15,
      bg: 'var(--accent-coral-soft)',
      color: 'var(--accent-coral)'
    },
    dinner: {
      label: 'Dinner',
      icon: 'moon',
      minPct: 0.25,
      maxPct: 0.35,
      bg: 'var(--macro-fat-soft)',
      color: 'var(--macro-fat)'
    }
  };

  var GOAL_OPTIONS = [
    { id: 'lose_mild', title: 'Mild Fat Loss', desc: '-250 kcal/day (~0.23 kg/wk)' },
    { id: 'lose_moderate', title: 'Moderate Fat Loss', desc: '-500 kcal/day (~0.45 kg/wk)' },
    { id: 'lose_aggressive', title: 'Aggressive Cut', desc: '-750 kcal/day (floor protected)' },
    { id: 'maintain', title: 'Maintain Weight', desc: 'Match daily TDEE' },
    { id: 'gain_mild', title: 'Lean Gain', desc: '+250 kcal/day (~0.23 kg/wk)' },
    { id: 'gain_moderate', title: 'Muscle Bulk', desc: '+450 kcal/day (~0.41 kg/wk)' }
  ];

  var ACTIVITY_OPTIONS = [
    { id: 'sedentary', label: 'Sedentary (Desk job, minimal exercise) · 1.2x' },
    { id: 'light', label: 'Lightly Active (1–3 workouts/wk) · 1.375x' },
    { id: 'moderate', label: 'Moderately Active (3–5 workouts/wk) · 1.55x' },
    { id: 'active', label: 'Very Active (6–7 workouts/wk) · 1.725x' },
    { id: 'very_active', label: 'Athlete / Physical Job · 1.9x' }
  ];

  var MACRO_PRESET_OPTIONS = [
    { id: 'balanced', label: 'Balanced (30% P / 40% C / 30% F)' },
    { id: 'high_protein', label: 'High Protein (35% P / 35% C / 30% F)' },
    { id: 'low_carb', label: 'Low Carb (35% P / 20% C / 45% F)' },
    { id: 'athletic', label: 'Athletic Fuel (30% P / 50% C / 20% F)' },
    { id: 'custom', label: 'Custom Macro Split (%)' }
  ];

  var MULTIPLIER_PRESETS = [0.5, 0.75, 1, 1.25, 1.5];

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var WEEK_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeImageUrl(url) {
    if (typeof url !== 'string') return false;
    var trimmed = url.trim();
    return /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);/i.test(trimmed);
  }

  function round1(val) {
    var num = Number(val);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Number(num.toFixed(1));
  }

  function nonNegInt(val) {
    var num = Number(val);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.round(num);
  }

  function formatGrams(val) {
    var num = round1(val);
    return Number.isInteger(num) ? String(num) : num.toFixed(1);
  }

  function formatMultiplierLabel(val) {
    var num = Number(val);
    if (!Number.isFinite(num) || num < 0) return '1';
    return String(Number(num.toFixed(2)));
  }

  function parseDateKeyLocal(dateKey) {
    if (typeof dateKey === 'string') {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
      if (m) {
        return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
      }
    }
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  }

  function formatDateDisplay(dateKey) {
    var Nutrition = CalorieLens.Nutrition;
    var todayKey = Nutrition ? Nutrition.getDateKey() : '';
    var yesterdayKey = Nutrition ? Nutrition.shiftDateKey(todayKey, -1) : '';
    var tomorrowKey = Nutrition ? Nutrition.shiftDateKey(todayKey, 1) : '';

    var d = parseDateKeyLocal(dateKey);
    var pretty = WEEKDAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate();

    if (dateKey === todayKey) return 'Today · ' + pretty;
    if (dateKey === yesterdayKey) return 'Yesterday · ' + pretty;
    if (dateKey === tomorrowKey) return 'Tomorrow · ' + pretty;
    return pretty + ', ' + d.getFullYear();
  }

  function formatKickerDate(dateKey) {
    var d = parseDateKeyLocal(dateKey);
    return WEEKDAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }

  function getGreetingPrefix() {
    var hr = new Date().getHours();
    if (hr < 12) return 'Good Morning';
    if (hr < 18) return 'Good Afternoon';
    return 'Good Evening';
  }

  function getInitials(name) {
    var cleaned = String(name || '').trim();
    if (!cleaned) return 'CL';
    var parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  function getWaterGlassSvg(isFilled) {
    return (
      '<svg width="20" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
        '<polygon points="4,3 20,3 17,22 7,22" fill="' + (isFilled ? 'var(--water-blue)' : 'none') + '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
      '</svg>'
    );
  }

  function getSlotLabel(slot) {
    return (SLOT_META[slot] && SLOT_META[slot].label) || 'Meal';
  }

  function getSlotIconSvg(slot) {
    if (slot === 'breakfast') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
    }
    if (slot === 'lunch') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18a9 9 0 0 1-18 0Z"/><path d="M7 20h10"/><path d="M9 7c0-1.5 1-2 1-3.5"/><path d="M14 7c0-1.5 1-2 1-3.5"/></svg>';
    }
    if (slot === 'snack') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"/><path d="M10 2c1 .5 2 2 2 5"/></svg>';
    }
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  }

  function renderSourceBadge(source) {
    if (source === 'ai') {
      return '<span class="badge badge-ai">AI</span>';
    }
    if (source === 'demo') {
      return '<span class="badge badge-demo">Demo</span>';
    }
    if (source === 'sample') {
      return '<span class="badge badge-high">Sample</span>';
    }
    return '<span class="badge badge-neutral">Manual</span>';
  }

  function renderConfidenceBadge(confidence) {
    var c = String(confidence || 'medium').toLowerCase();
    if (c === 'high') {
      return '<span class="badge badge-high">High confidence</span>';
    }
    if (c === 'low') {
      return '<span class="badge badge-low">Low confidence</span>';
    }
    return '<span class="badge badge-medium">Medium confidence</span>';
  }

  function getMealTotals(meal) {
    var Nutrition = CalorieLens.Nutrition;
    if (meal && Array.isArray(meal.items) && meal.items.length > 0 && Nutrition) {
      return Nutrition.sumItems(meal.items);
    }
    var t = (meal && meal.totals) || {};
    return {
      calories: nonNegInt(t.calories),
      protein: round1(t.protein),
      carbs: round1(t.carbs),
      fat: round1(t.fat),
      fiber: round1(t.fiber)
    };
  }

  function showToast(message, type) {
    var container = global.document.getElementById('toast-container');
    if (!container) return;

    var kind = type === 'success' || type === 'error' || type === 'warn' ? type : 'info';
    var toast = global.document.createElement('div');
    toast.className = 'toast toast-' + kind;
    toast.setAttribute('role', 'status');

    var msgSpan = global.document.createElement('span');
    msgSpan.textContent = String(message || '');

    var closeSpan = global.document.createElement('span');
    closeSpan.textContent = '×';
    closeSpan.setAttribute('aria-hidden', 'true');
    closeSpan.style.fontSize = '1.1rem';
    closeSpan.style.fontWeight = '700';
    closeSpan.style.opacity = '0.7';
    closeSpan.style.marginLeft = '8px';
    closeSpan.style.cursor = 'pointer';

    toast.appendChild(msgSpan);
    toast.appendChild(closeSpan);
    container.appendChild(toast);

    var dismissed = false;
    var timerId = global.setTimeout(dismiss, 3500);

    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      global.clearTimeout(timerId);
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }

    toast.addEventListener('click', dismiss);
  }

  function updateHeaderStatus(opts) {
    var cfg = opts && typeof opts === 'object' ? opts : {};
    var theme = cfg.theme === 'dark' ? 'dark' : 'light';
    global.document.documentElement.setAttribute('data-theme', theme);

    var apiBtn = global.document.getElementById('btn-api-status');
    if (apiBtn) {
      var labelEl = apiBtn.querySelector('.api-status-label');
      if (cfg.hasApiKey) {
        apiBtn.classList.remove('is-demo');
        apiBtn.classList.add('is-live');
        if (labelEl) labelEl.textContent = 'AI Ready';
        var providerLabel = cfg.provider === 'openai' ? 'OpenAI' : (cfg.provider === 'custom' ? 'Custom AI' : 'Gemini');
        apiBtn.setAttribute('title', 'AI Ready (' + providerLabel + (cfg.model ? ': ' + cfg.model : '') + ')');
      } else {
        apiBtn.classList.remove('is-live');
        apiBtn.classList.add('is-demo');
        if (labelEl) labelEl.textContent = 'Demo Mode';
        apiBtn.setAttribute('title', 'Demo Mode — Click to add an AI Vision API key');
      }
    }

    var themeBtn = global.document.getElementById('btn-theme-toggle');
    if (themeBtn) {
      if (theme === 'dark') {
        themeBtn.setAttribute('aria-label', 'Switch to light theme');
        themeBtn.setAttribute('title', 'Switch to light theme');
        themeBtn.innerHTML =
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<circle cx="12" cy="12" r="4"/>' +
            '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>' +
          '</svg>';
      } else {
        themeBtn.setAttribute('aria-label', 'Switch to dark theme');
        themeBtn.setAttribute('title', 'Switch to dark theme');
        themeBtn.innerHTML =
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>' +
          '</svg>';
      }
    }
  }

  function setActiveView(viewName) {
    var valid = viewName === 'scan' || viewName === 'progress' || viewName === 'plan' ? viewName : 'dashboard';

    var desktopTabs = global.document.querySelectorAll('#nav-tabs [data-view]');
    for (var i = 0; i < desktopTabs.length; i++) {
      var dt = desktopTabs[i];
      var isDesktopMatch = dt.getAttribute('data-view') === valid;
      dt.classList.toggle('is-active', isDesktopMatch);
      if (isDesktopMatch) {
        dt.setAttribute('aria-current', 'page');
      } else {
        dt.removeAttribute('aria-current');
      }
    }

    var mobileBtns = global.document.querySelectorAll('#mobile-nav [data-view]');
    for (var j = 0; j < mobileBtns.length; j++) {
      var mb = mobileBtns[j];
      if (mb.getAttribute('data-action') === 'open-settings') continue;
      var isMobileMatch = mb.getAttribute('data-view') === valid;
      mb.classList.toggle('is-active', isMobileMatch);
      if (isMobileMatch) {
        mb.setAttribute('aria-current', 'page');
      } else {
        mb.removeAttribute('aria-current');
      }
    }

    var panels = global.document.querySelectorAll('[data-view-panel]');
    for (var k = 0; k < panels.length; k++) {
      var panel = panels[k];
      panel.classList.toggle('is-active', panel.getAttribute('data-view-panel') === valid);
    }
  }

  function renderMacroBar(opts) {
    var consumed = round1(opts.consumed);
    var target = Math.max(1, round1(opts.target));
    var pct = Math.min(100, Math.round((consumed / target) * 100));
    var diff = round1(target - consumed);
    var isOver = consumed > target;

    var statusText = isOver
      ? formatGrams(round1(consumed - target)) + 'g over'
      : formatGrams(diff) + 'g left';

    var dotClass = opts.macroClass ? 'macro-dot ' + opts.macroClass : 'macro-dot';
    var dotStyle = opts.customColor ? ' style="background:' + opts.customColor + ';"' : '';

    var fillClass = opts.macroClass ? 'macro-bar-fill ' + opts.macroClass : 'macro-bar-fill';
    if (isOver && opts.highlightOver !== false) {
      fillClass += ' is-over';
    }
    var fillBgStyle = opts.customColor && !(isOver && opts.highlightOver !== false)
      ? 'background:' + opts.customColor + ';'
      : '';

    return (
      '<div class="macro-row">' +
        '<div class="macro-row-top">' +
          '<span class="macro-name"><span class="' + dotClass + '"' + dotStyle + '></span>' + escapeHtml(opts.label) + '</span>' +
          '<span class="macro-amounts tabular-nums"><strong>' + formatGrams(consumed) + 'g</strong> / ' + formatGrams(target) + 'g · ' + escapeHtml(statusText) + '</span>' +
        '</div>' +
        '<div class="macro-bar-track" role="progressbar" aria-label="' + escapeHtml(opts.label) + '" aria-valuenow="' + consumed + '" aria-valuemin="0" aria-valuemax="' + target + '">' +
          '<div class="' + fillClass + '" style="width:' + pct + '%;' + fillBgStyle + '"></div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderMealCardHtml(meal) {
    var totals = getMealTotals(meal);
    var thumbUrl = meal.thumbnailDataUrl || meal.previewDataUrl || '';
    var thumbHtml = isSafeImageUrl(thumbUrl)
      ? '<div class="meal-thumb"><img src="' + escapeHtml(thumbUrl) + '" alt="' + escapeHtml(meal.mealName) + '"></div>'
      : '<div class="meal-thumb" aria-hidden="true">' +
          '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>' +
          '</svg>' +
        '</div>';

    var itemsPreview = '';
    if (Array.isArray(meal.items) && meal.items.length > 0) {
      itemsPreview = meal.items.map(function (it) {
        return it.name + (it.multiplier && Math.abs(it.multiplier - 1) > 0.01 ? ' (' + formatMultiplierLabel(it.multiplier) + '×)' : '');
      }).join(', ');
    } else {
      itemsPreview = 'Manual nutrition entry';
    }

    return (
      '<article class="meal-entry-card" data-meal-id="' + escapeHtml(meal.id) + '">' +
        thumbHtml +
        '<div class="meal-entry-body">' +
          '<div class="meal-entry-top">' +
            '<div style="display:flex;align-items:center;gap:8px;min-width:0;">' +
              '<h4 class="meal-entry-name">' + escapeHtml(meal.mealName) + '</h4>' +
              renderSourceBadge(meal.source) +
            '</div>' +
            '<span class="meal-entry-kcal tabular-nums">' + totals.calories + ' kcal</span>' +
          '</div>' +
          '<p class="meal-items-preview">' + escapeHtml(itemsPreview) + '</p>' +
          '<div class="meal-entry-macros tabular-nums">' +
            '<span>P <strong>' + formatGrams(totals.protein) + 'g</strong></span>' +
            '<span>C <strong>' + formatGrams(totals.carbs) + 'g</strong></span>' +
            '<span>F <strong>' + formatGrams(totals.fat) + 'g</strong></span>' +
            '<span>Fiber <strong>' + formatGrams(totals.fiber) + 'g</strong></span>' +
          '</div>' +
        '</div>' +
        '<div class="meal-entry-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="edit-meal" data-meal-id="' + escapeHtml(meal.id) + '" title="Edit meal">Edit</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="duplicate-meal" data-meal-id="' + escapeHtml(meal.id) + '" title="Duplicate to Today">Duplicate to Today</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="delete-meal" data-meal-id="' + escapeHtml(meal.id) + '" title="Delete meal" aria-label="Delete ' + escapeHtml(meal.mealName) + '" style="color:var(--accent-danger);">Delete</button>' +
        '</div>' +
      '</article>'
    );
  }

  function renderDashboardSearchResults(query) {
    var dropdown = global.document.getElementById('dash-search-results');
    if (!dropdown || !CalorieLens.FoodDB) return;

    var trimmed = String(query || '').trim();
    if (!trimmed) {
      dropdown.innerHTML = '';
      dropdown.classList.add('hidden');
      return;
    }

    var items = CalorieLens.FoodDB.search(trimmed, 12);
    if (!Array.isArray(items) || items.length === 0) {
      dropdown.innerHTML =
        '<div style="padding:12px 14px;font-size:0.84rem;color:var(--text-muted);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
          '<span>No matching foods found for "' + escapeHtml(trimmed) + '".</span>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="open-quick-add">Custom Food</button>' +
        '</div>';
      dropdown.classList.remove('hidden');
      return;
    }

    var html = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      html +=
        '<button type="button" class="dash-search-item" role="option" data-action="dash-quick-log" data-food-id="' + escapeHtml(it.id) + '">' +
          '<div style="min-width:0;">' +
            '<div class="food-search-option-name">' + escapeHtml(it.name) + '</div>' +
            '<div class="food-search-option-meta">' + escapeHtml(it.portion) + ' · P ' + formatGrams(it.protein) + 'g · C ' + formatGrams(it.carbs) + 'g · F ' + formatGrams(it.fat) + 'g</div>' +
          '</div>' +
          '<span class="btn btn-primary btn-sm tabular-nums" style="flex-shrink:0;">+ ' + nonNegInt(it.calories) + ' kcal</span>' +
        '</button>';
    }
    dropdown.innerHTML = html;
    dropdown.classList.remove('hidden');
  }

  function renderMacroMiniCard(opts) {
    var consumed = round1(opts.consumed);
    var target = Math.max(1, round1(opts.target));
    var pct = Math.min(100, Math.round((consumed / target) * 100));

    return (
      '<div class="macro-mini-card">' +
        '<div class="macro-mini-title">' +
          '<span class="macro-dot ' + escapeHtml(opts.macroClass) + '"></span>' +
          '<span>' + escapeHtml(opts.label) + '</span>' +
        '</div>' +
        '<div class="macro-mini-val tabular-nums">' +
          '<strong>' + formatGrams(consumed) + '</strong>' +
          '<span class="macro-mini-target text-muted" style="font-size:0.78rem;font-weight:600;"> / ' + formatGrams(target) + ' g</span>' +
        '</div>' +
        '<div class="macro-mini-track" role="progressbar" aria-label="' + escapeHtml(opts.label) + '" aria-valuenow="' + consumed + '" aria-valuemin="0" aria-valuemax="' + target + '">' +
          '<div class="macro-mini-fill ' + escapeHtml(opts.macroClass) + '" style="width:' + pct + '%;"></div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderDashboard(opts) {
    var container = global.document.getElementById('view-dashboard');
    if (!container) return;

    var cfg = opts && typeof opts === 'object' ? opts : {};
    var state = cfg.state || (CalorieLens.Store ? CalorieLens.Store.getState() : {});
    var profile = (state && state.profile) || {};
    var allMeals = Array.isArray(state && state.meals) ? state.meals : [];

    var Nutrition = CalorieLens.Nutrition;
    var Charts = CalorieLens.Charts;

    var todayKey = Nutrition ? Nutrition.getDateKey() : '';
    var selectedDateKey = cfg.selectedDateKey || todayKey;
    var isToday = selectedDateKey === todayKey;

    var targets = cfg.targets || { targetCalories: 2000, proteinG: 150, carbsG: 200, fatG: 65, fiberG: 28, waterMl: 2500 };
    var meals = Array.isArray(cfg.meals) ? cfg.meals : [];
    var waterMl = nonNegInt(cfg.waterMl);

    var profileName = (profile.name && String(profile.name).trim()) || 'Friend';
    var avatarInitials = getInitials(profileName);
    var greetingText = getGreetingPrefix() + ', ' + profileName;
    var kickerDate = formatKickerDate(selectedDateKey || todayKey);

    var dayTotals = Nutrition ? Nutrition.sumMeals(meals) : { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    var consumed = nonNegInt(dayTotals.calories);
    var targetCal = Math.max(1, nonNegInt(targets.targetCalories));
    var diff = targetCal - consumed;
    var isOver = diff < 0;
    var goalPct = Math.round((consumed / targetCal) * 100);
    var barFillPct = Math.min(100, Math.max(0, goalPct));

    // Build date set with logged meals for week strip indicator dots
    var datesWithMeals = Object.create(null);
    for (var mIdx = 0; mIdx < allMeals.length; mIdx++) {
      var mEntry = allMeals[mIdx];
      if (mEntry && typeof mEntry.dateKey === 'string') {
        datesWithMeals[mEntry.dateKey] = true;
      }
    }

    // 7-day Mon-Sun strip containing selectedDateKey
    var selDateObj = parseDateKeyLocal(selectedDateKey);
    var mondayOffset = -((selDateObj.getDay() + 6) % 7);
    var mondayKey = Nutrition ? Nutrition.shiftDateKey(selectedDateKey, mondayOffset) : selectedDateKey;
    var monthYearLabel = FULL_MONTHS[selDateObj.getMonth()] + ' ' + selDateObj.getFullYear();

    var weekPillsHtml = '';
    for (var dIdx = 0; dIdx < 7; dIdx++) {
      var dayKey = Nutrition ? Nutrition.shiftDateKey(mondayKey, dIdx) : selectedDateKey;
      var dayObj = parseDateKeyLocal(dayKey);
      var dayNum = dayObj.getDate();
      var isDayActive = dayKey === selectedDateKey;
      var isDayToday = dayKey === todayKey;
      var hasDayData = Boolean(datesWithMeals[dayKey]);

      var pillClass = 'week-day-pill' +
        (isDayActive ? ' is-active' : '') +
        (isDayToday ? ' is-today' : '');

      weekPillsHtml +=
        '<button type="button" class="' + pillClass + '" data-action="date-select" data-date="' + escapeHtml(dayKey) + '" aria-label="' + escapeHtml(formatKickerDate(dayKey) + (isDayToday ? ' (Today)' : '')) + '"' + (isDayActive ? ' aria-current="date"' : '') + '>' +
          '<span style="font-size:0.72rem;font-weight:700;opacity:0.85;">' + WEEK_INITIALS[dIdx] + '</span>' +
          '<span class="week-day-dot' + (hasDayData ? ' has-data' : '') + '" aria-hidden="true"></span>' +
          '<span class="week-day-num tabular-nums">' + dayNum + '</span>' +
        '</button>';
    }

    // Goal Sparkline SVG
    var goalAreaSvg = Charts
      ? Charts.renderGoalAreaChart({ consumed: consumed, target: targetCal, meals: meals })
      : '';

    // Water Bento calculations
    var waterTarget = Math.max(250, nonNegInt(targets.waterMl || 2500));
    var totalGlasses = Math.min(10, Math.max(6, Math.round(waterTarget / 250)));
    var filledGlasses = Math.floor(waterMl / 250);
    var glassesFloat = (waterMl / 250).toFixed(1);
    var loggedGlassVal = Number((waterMl / 250).toFixed(1));
    var glassesLoggedText = loggedGlassVal === 1 ? '1 glass logged' : loggedGlassVal + ' glasses logged';

    var waterGlassesHtml = '';
    for (var g = 1; g <= totalGlasses; g++) {
      var glassMl = g * 250;
      var isFilled = g <= filledGlasses;
      waterGlassesHtml +=
        '<button type="button" class="water-glass-btn' + (isFilled ? ' is-filled' : '') + '" data-action="water-set" data-ml="' + glassMl + '" title="' + glassMl + ' ml" aria-label="Set water to ' + glassMl + ' ml">' +
          getWaterGlassSvg(isFilled) +
        '</button>';
    }

    // Group meals by slot for Planned Meals section
    var grouped = { breakfast: [], lunch: [], snack: [], dinner: [] };
    for (var i = 0; i < meals.length; i++) {
      var m = meals[i];
      if (!m) continue;
      var slot = grouped[m.slot] ? m.slot : 'snack';
      grouped[slot].push(m);
    }

    var plannedSlotsHtml = '';
    for (var s = 0; s < SLOT_ORDER.length; s++) {
      var slotKey = SLOT_ORDER[s];
      var slotMeta = SLOT_META[slotKey] || { label: 'Meal', minPct: 0.2, maxPct: 0.3, bg: 'var(--bg-subtle)', color: 'var(--accent-primary)' };
      var slotMeals = grouped[slotKey];
      var slotTotals = Nutrition ? Nutrition.sumMeals(slotMeals) : { calories: 0 };
      var recMin = Math.round(targetCal * slotMeta.minPct);
      var recMax = Math.round(targetCal * slotMeta.maxPct);

      plannedSlotsHtml +=
        '<div class="planned-slot-group">' +
          '<div class="planned-slot-card">' +
            '<div class="planned-slot-icon" style="background:' + slotMeta.bg + ';color:' + slotMeta.color + ';" aria-hidden="true">' +
              getSlotIconSvg(slotKey) +
            '</div>' +
            '<div class="planned-slot-info">' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                '<strong style="font-family:var(--font-heading);font-size:0.98rem;">' + escapeHtml(getSlotLabel(slotKey)) + '</strong>' +
                '<span class="badge ' + (slotTotals.calories > 0 ? 'badge-ai' : 'badge-neutral') + ' tabular-nums">' + slotTotals.calories + ' kcal</span>' +
              '</div>' +
              '<span class="planned-slot-range tabular-nums">Recommended · ' + recMin + ' - ' + recMax + ' kcal</span>' +
            '</div>' +
            '<button type="button" class="planned-slot-add" data-action="open-quick-add" data-slot="' + slotKey + '" aria-label="Add to ' + escapeHtml(getSlotLabel(slotKey)) + '" title="Add to ' + escapeHtml(getSlotLabel(slotKey)) + '">' +
              '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>' +
            '</button>' +
          '</div>';

      for (var idx = 0; idx < slotMeals.length; idx++) {
        plannedSlotsHtml += renderMealCardHtml(slotMeals[idx]);
      }

      plannedSlotsHtml += '</div>';
    }

    container.innerHTML =
      '<div class="dash-greeting-row">' +
        '<div class="dash-greeting-left">' +
          '<div class="dash-date-kicker">' + escapeHtml(kickerDate) + '</div>' +
          '<h1 class="dash-greeting-title">' + escapeHtml(greetingText) + '</h1>' +
        '</div>' +
        '<div class="dash-greeting-actions">' +
          '<button type="button" class="btn btn-primary btn-sm dash-scan-cta" data-view="scan">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M4 16v2a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v2M16 20h2a2 2 0 0 0 2-2v-2"/><circle cx="12" cy="12" r="3"/></svg>' +
            '<span>Scan Photo</span>' +
          '</button>' +
          '<button type="button" class="dash-avatar" data-view="plan" aria-label="Open Diet Plan for ' + escapeHtml(profileName) + '" title="' + escapeHtml(profileName) + ' · Diet Plan">' +
            escapeHtml(avatarInitials) +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="dash-search-wrap">' +
        '<div class="dash-search-input-box">' +
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>' +
          '</svg>' +
          '<input type="search" id="dash-search-input" placeholder="Search 120+ foods to quick-log..." autocomplete="off" aria-label="Search 120+ foods to quick-log">' +
        '</div>' +
        '<div id="dash-search-results" class="dash-search-dropdown hidden" role="listbox" aria-label="Quick-log food suggestions"></div>' +
      '</div>' +

      '<section class="week-strip-card" aria-label="Weekly date selector">' +
        '<div class="week-strip-header">' +
          '<div class="date-nav-controls">' +
            '<button type="button" class="btn-icon" data-action="week-prev" aria-label="Previous week" title="Previous week">' +
              '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>' +
            '</button>' +
            '<span class="date-nav-label" style="min-width:auto;">' + escapeHtml(monthYearLabel) + '</span>' +
            '<button type="button" class="btn-icon" data-action="week-next" aria-label="Next week" title="Next week">' +
              '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="date-nav-right">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="date-today"' + (isToday ? ' disabled' : '') + '>Today</button>' +
            '<input type="date" id="dashboard-date-input" class="input date-picker-input" value="' + escapeHtml(selectedDateKey) + '" aria-label="Jump to date">' +
          '</div>' +
        '</div>' +
        '<div class="week-strip">' + weekPillsHtml + '</div>' +
      '</section>' +

      '<div class="dash-bento-grid">' +
        '<div class="dash-bento-col">' +
          '<section class="hero-calorie-card" aria-label="Daily calorie balance">' +
            '<div class="hero-card-top">' +
              '<span style="font-family:var(--font-heading);font-weight:700;font-size:1rem;">Count Your Daily Calories 🥑</span>' +
              '<span class="badge tabular-nums" style="background:rgba(255,255,255,0.2);color:#FFFFFF;">' + goalPct + '% of goal</span>' +
            '</div>' +
            '<div class="hero-eaten-label tabular-nums">Eaten ' + consumed + ' kcal</div>' +
            '<div class="hero-kcal-row">' +
              '<span class="hero-kcal-big tabular-nums">' + (isOver ? Math.abs(diff) : diff) + '</span>' +
              '<span class="hero-kcal-unit">' + (isOver ? 'KCAL OVER' : 'KCAL LEFT') + '</span>' +
            '</div>' +
            '<div class="hatched-progress-track" role="progressbar" aria-label="Daily calories consumed" aria-valuenow="' + consumed + '" aria-valuemin="0" aria-valuemax="' + targetCal + '">' +
              '<div class="hatched-progress-fill" style="width:' + barFillPct + '%;">' +
                '<span class="hatched-progress-pill tabular-nums">' + consumed + ' kcal</span>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<div class="macro-mini-grid" aria-label="Macronutrient progress">' +
            renderMacroMiniCard({ label: 'Carbs', macroClass: 'carbs', consumed: dayTotals.carbs, target: targets.carbsG }) +
            renderMacroMiniCard({ label: 'Protein', macroClass: 'protein', consumed: dayTotals.protein, target: targets.proteinG }) +
            renderMacroMiniCard({ label: 'Fat', macroClass: 'fat', consumed: dayTotals.fat, target: targets.fatG }) +
          '</div>' +

          '<div class="macro-fiber-row">' +
            '<span class="tabular-nums">Fiber <strong style="color:var(--text-primary);">' + formatGrams(dayTotals.fiber) + ' g</strong> / ' + formatGrams(targets.fiberG || 28) + ' g</span>' +
            '<span class="tabular-nums">' + (meals.length === 1 ? '1 meal logged' : meals.length + ' meals logged') + ' · ' + targetCal + ' kcal goal</span>' +
          '</div>' +
        '</div>' +

        '<div class="dash-bento-col">' +
          '<section class="goal-sparkline-card" aria-label="Your calorie goal pace">' +
            '<div class="goal-card-header">' +
              '<div>' +
                '<div class="text-secondary" style="font-size:0.82rem;font-weight:700;">Your Goal</div>' +
                '<div class="goal-kcal-big tabular-nums">' + targetCal + ' <span style="font-size:0.95rem;font-weight:600;color:var(--text-secondary);">kcal</span></div>' +
              '</div>' +
              '<button type="button" class="goal-chevron-btn" data-view="plan" aria-label="Open Diet Plan" title="Open Diet Plan">' +
                '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>' +
              '</button>' +
            '</div>' +
            '<div class="goal-chart-wrap">' + goalAreaSvg + '</div>' +
          '</section>' +

          '<section class="water-bento-card" aria-label="Hydration tracker">' +
            '<div class="water-card-top">' +
              '<div>' +
                '<div class="text-secondary" style="font-size:0.82rem;font-weight:700;">Water</div>' +
                '<div class="water-big-val tabular-nums">' + glassesFloat + ' GLASS</div>' +
              '</div>' +
              '<span class="badge badge-neutral tabular-nums">' + waterMl + ' / ' + waterTarget + ' ml</span>' +
            '</div>' +
            '<div class="water-glasses-row" style="--water-glass-count:' + totalGlasses + ';" aria-label="Quick glass selector (' + totalGlasses + ' glasses target)">' +
              waterGlassesHtml +
            '</div>' +
            '<div class="water-controls-row">' +
              '<span class="hydration-progress-text tabular-nums">' + escapeHtml(glassesLoggedText) + '</span>' +
              '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                '<button type="button" class="btn btn-secondary btn-sm" data-action="water-delta" data-delta="-250"' + (waterMl <= 0 ? ' disabled' : '') + '>-250 ml</button>' +
                '<button type="button" class="btn btn-secondary btn-sm" data-action="water-delta" data-delta="250">+250 ml</button>' +
                '<button type="button" class="btn btn-primary btn-sm" data-action="water-delta" data-delta="500">+500 ml</button>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>' +

      '<section class="planned-meals-section" aria-label="Planned meals">' +
        '<div class="planned-meals-header">' +
          '<div>' +
            '<h2 class="card-title" style="font-size:1.22rem;">Planned Meals</h2>' +
            '<p class="card-subtitle">' + escapeHtml(formatDateDisplay(selectedDateKey)) + '</p>' +
          '</div>' +
          '<div class="quick-actions-buttons">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-view="scan">Scan Meal</button>' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="open-quick-add">+ Quick Add</button>' +
          '</div>' +
        '</div>' +
        plannedSlotsHtml +
      '</section>';
  }

  function renderScannerItemRowHtml(item, idx) {
    var activeMult = Number(item.multiplier);
    if (!Number.isFinite(activeMult) || activeMult < 0) activeMult = 1;

    var chipsHtml = '';
    for (var i = 0; i < MULTIPLIER_PRESETS.length; i++) {
      var preset = MULTIPLIER_PRESETS[i];
      var isActive = Math.abs(activeMult - preset) < 0.001;
      chipsHtml +=
        '<button type="button" class="chip' + (isActive ? ' is-active' : '') + '" data-action="scan-set-mult" data-item-index="' + idx + '" data-mult="' + preset + '">' +
          preset + '×' +
        '</button>';
    }

    return (
      '<div class="food-item-row" data-item-index="' + idx + '">' +
        '<div class="food-item-header">' +
          '<div class="food-item-title-wrap">' +
            '<div class="food-item-name">' + escapeHtml(item.name) + '</div>' +
            '<div class="food-item-portion">' + escapeHtml(item.portion || '1 serving') + ' · <span class="js-item-grams tabular-nums">' + formatGrams(item.grams) + ' g</span></div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
            '<span class="food-item-kcal tabular-nums js-item-kcal">' + nonNegInt(item.calories) + ' kcal</span>' +
            '<button type="button" class="btn-icon" data-action="scan-remove-item" data-item-index="' + idx + '" aria-label="Remove ' + escapeHtml(item.name) + '" title="Remove item" style="width:28px;height:28px;color:var(--accent-danger);">&times;</button>' +
          '</div>' +
        '</div>' +
        '<div class="food-item-controls">' +
          '<div class="multiplier-chips">' +
            chipsHtml +
            '<input type="number" class="input custom-multiplier-input tabular-nums" data-action="scan-custom-mult" data-item-index="' + idx + '" min="0.1" max="20" step="0.05" value="' + formatMultiplierLabel(activeMult) + '" aria-label="Custom portion multiplier for ' + escapeHtml(item.name) + '" title="Custom multiplier">' +
          '</div>' +
          '<div class="food-item-macros tabular-nums js-item-macros">' +
            '<span>P ' + formatGrams(item.protein) + 'g</span>' +
            '<span>C ' + formatGrams(item.carbs) + 'g</span>' +
            '<span>F ' + formatGrams(item.fat) + 'g</span>' +
            '<span>Fiber ' + formatGrams(item.fiber) + 'g</span>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderScannerTotalsFooterHtml(totals, targets, isEditing) {
    var targetCal = Math.max(1, nonNegInt(targets && targets.targetCalories ? targets.targetCalories : 2000));
    var pctTarget = Math.round((nonNegInt(totals.calories) / targetCal) * 100);

    return (
      '<div class="scanner-totals-grid">' +
        '<div>' +
          '<div class="scanner-total-label">Calories</div>' +
          '<div class="scanner-total-val tabular-nums" style="color:var(--accent-primary);">' + nonNegInt(totals.calories) + ' kcal</div>' +
        '</div>' +
        '<div>' +
          '<div class="scanner-total-label">Protein</div>' +
          '<div class="scanner-total-val tabular-nums">' + formatGrams(totals.protein) + 'g</div>' +
        '</div>' +
        '<div>' +
          '<div class="scanner-total-label">Carbs</div>' +
          '<div class="scanner-total-val tabular-nums">' + formatGrams(totals.carbs) + 'g</div>' +
        '</div>' +
        '<div>' +
          '<div class="scanner-total-label">Fat</div>' +
          '<div class="scanner-total-val tabular-nums">' + formatGrams(totals.fat) + 'g</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:0.8rem;color:var(--text-secondary);">' +
        '<span class="tabular-nums">Fiber: <strong>' + formatGrams(totals.fiber) + 'g</strong></span>' +
        '<span class="tabular-nums"><strong>' + pctTarget + '%</strong> of daily ' + targetCal + ' kcal target</span>' +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
        '<button type="button" id="btn-save-scanned-meal" class="btn btn-primary btn-lg" style="flex:1;" data-action="scan-save-meal">' +
          (isEditing ? 'Save Changes' : 'Log to Diary') +
        '</button>' +
        (isEditing
          ? '<button type="button" class="btn btn-secondary" data-action="scan-cancel-edit">Cancel</button>'
          : '') +
      '</div>'
    );
  }

  function renderScanner(opts) {
    var container = global.document.getElementById('view-scan');
    if (!container) return;

    var cfg = opts && typeof opts === 'object' ? opts : {};
    var scannerState = cfg.scannerState || {};
    var targets = cfg.targets || { targetCalories: 2000 };
    var hasApiKey = Boolean(cfg.hasApiKey);
    var FoodDB = CalorieLens.FoodDB;
    var Nutrition = CalorieLens.Nutrition;

    var hasImage = isSafeImageUrl(scannerState.previewDataUrl);
    var isScanning = Boolean(scannerState.isScanning);
    var analysis = scannerState.analysis || null;
    var isEditing = Boolean(scannerState.editingMealId);
    var canAnalyze = (hasImage || Boolean(scannerState.file) || Boolean(scannerState.sampleMealId)) && !isScanning;

    var mediaHtml = '';
    if (hasImage) {
      mediaHtml =
        '<div class="preview-wrap">' +
          '<img class="preview-img" src="' + escapeHtml(scannerState.previewDataUrl) + '" alt="Selected meal preview">' +
          '<button type="button" class="btn-icon preview-remove-btn" data-action="scan-clear-image" aria-label="Remove photo" title="Remove photo">&times;</button>' +
          '<div class="scan-overlay' + (isScanning ? ' is-scanning' : '') + '">' +
            '<div class="scan-laser"></div>' +
            '<div class="scan-status-pill">' + (hasApiKey && !scannerState.sampleMealId ? 'Analyzing plate with AI Vision...' : 'Estimating portions & macros...') + '</div>' +
          '</div>' +
        '</div>';
    } else {
      mediaHtml =
        '<div id="scan-dropzone" class="dropzone" tabindex="0" role="button" aria-label="Upload or drop a meal photo">' +
          '<div class="dropzone-icon" aria-hidden="true">' +
            '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
              '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>' +
            '</svg>' +
          '</div>' +
          '<div class="dropzone-title">Drop a meal photo here, click to browse, or paste (Ctrl+V)</div>' +
          '<p class="dropzone-sub">Supports JPG, PNG, WebP · Automatically compressed before analysis</p>' +
        '</div>';
    }

    var sampleMeals = FoodDB && Array.isArray(FoodDB.SAMPLE_MEALS) ? FoodDB.SAMPLE_MEALS : [];
    var samplesHtml = '';
    for (var s = 0; s < sampleMeals.length; s++) {
      var sm = sampleMeals[s];
      samplesHtml +=
        '<button type="button" class="sample-meal-card" data-action="load-sample" data-sample-id="' + escapeHtml(sm.id) + '">' +
          '<img class="sample-meal-thumb" src="' + escapeHtml(sm.imageDataUrl) + '" alt="' + escapeHtml(sm.title) + '">' +
          '<div>' +
            '<div class="sample-meal-name">' + escapeHtml(sm.title) + '</div>' +
            '<div class="sample-meal-meta">' + escapeHtml(sm.subtitle) + '</div>' +
          '</div>' +
        '</button>';
    }

    var rightHtml = '';
    if (!analysis) {
      rightHtml =
        '<div class="card empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">' +
            '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
              '<path d="M4 8V6a2 2 0 0 1 2-2h2M4 16v2a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v2M16 20h2a2 2 0 0 0 2-2v-2"/><circle cx="12" cy="12" r="3"/>' +
            '</svg>' +
          '</div>' +
          '<h2 class="empty-state-title">' + (isScanning ? 'Analyzing Your Meal...' : 'Ready to Scan Your Plate') + '</h2>' +
          '<p class="empty-state-desc">' +
            (isScanning
              ? 'Identifying individual dishes, estimating portion weights, and calculating macronutrients.'
              : 'Upload, paste, or snap a meal photo—or click any sample meal on the left to inspect an instant breakdown.') +
          '</p>' +
          (!hasApiKey
            ? '<div class="callout callout-warn" style="text-align:left;margin-top:8px;">' +
                '<div style="flex:1;">' +
                  '<strong>Demo Mode Active:</strong> Sample meals work offline at full detail, and uploaded photos use smart keyword/demo matching. Add a free Gemini API key for real visual recognition.' +
                  '<div style="margin-top:8px;"><button type="button" class="btn btn-secondary btn-sm" data-action="open-settings">Configure AI Key</button></div>' +
                '</div>' +
              '</div>'
            : '<div class="callout callout-info" style="text-align:left;margin-top:8px;">' +
                '<span><strong>AI Vision Ready:</strong> Snap or upload a photo and click Analyze Photo for real-time portion &amp; macro estimation.</span>' +
              '</div>') +
        '</div>';
    } else {
      var items = Array.isArray(analysis.items) ? analysis.items : [];
      var totals = Nutrition ? Nutrition.sumItems(items) : (analysis.totals || { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
      var slotVal = analysis.slot || analysis.defaultSlot || (Nutrition ? Nutrition.getDefaultMealSlot() : 'lunch');
      var dateVal = analysis.dateKey || (Nutrition ? Nutrition.getDateKey() : '');

      var warningsHtml = '';
      var warnings = Array.isArray(analysis.warnings) ? analysis.warnings : [];
      for (var w = 0; w < warnings.length; w++) {
        warningsHtml +=
          '<div class="callout callout-warn">' +
            '<div style="flex:1;">' +
              '<span>' + escapeHtml(warnings[w]) + '</span>' +
              (!hasApiKey && analysis.source === 'demo'
                ? '<div style="margin-top:8px;"><button type="button" class="btn btn-secondary btn-sm" data-action="open-settings">Add Free Gemini Key</button></div>'
                : '') +
            '</div>' +
          '</div>';
      }

      var healthNotesHtml = analysis.healthNotes
        ? '<div class="callout callout-info"><span><strong>Nutrition Note:</strong> ' + escapeHtml(analysis.healthNotes) + '</span></div>'
        : '';

      var itemsHtml = '';
      if (items.length > 0) {
        for (var idx = 0; idx < items.length; idx++) {
          itemsHtml += renderScannerItemRowHtml(items[idx], idx);
        }
      } else {
        itemsHtml =
          '<div class="card card-subtle" style="text-align:center;padding:18px;">' +
            '<p class="text-secondary" style="font-size:0.86rem;">No food items in this meal yet. Search below to add foods.</p>' +
          '</div>';
      }

      rightHtml =
        '<div class="card scanner-results-card">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
              renderSourceBadge(analysis.source) +
              renderConfidenceBadge(analysis.confidence) +
              (isEditing ? '<span class="badge badge-neutral">Editing Logged Meal</span>' : '') +
            '</div>' +
            '<span class="text-muted" style="font-size:0.8rem;">Adjust portions before saving</span>' +
          '</div>' +

          '<div class="form-group">' +
            '<label for="scan-meal-name" class="label">Meal Name</label>' +
            '<input type="text" id="scan-meal-name" class="input" value="' + escapeHtml(analysis.mealName || '') + '" placeholder="Meal title">' +
          '</div>' +

          '<div class="scanner-meta-row">' +
            '<div class="form-group">' +
              '<label for="scan-meal-date" class="label">Date</label>' +
              '<input type="date" id="scan-meal-date" class="input" value="' + escapeHtml(dateVal) + '">' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="scan-meal-slot" class="label">Meal Slot</label>' +
              '<select id="scan-meal-slot" class="select">' +
                '<option value="breakfast"' + (slotVal === 'breakfast' ? ' selected' : '') + '>Breakfast</option>' +
                '<option value="lunch"' + (slotVal === 'lunch' ? ' selected' : '') + '>Lunch</option>' +
                '<option value="snack"' + (slotVal === 'snack' ? ' selected' : '') + '>Snack</option>' +
                '<option value="dinner"' + (slotVal === 'dinner' ? ' selected' : '') + '>Dinner</option>' +
              '</select>' +
            '</div>' +
          '</div>' +

          warningsHtml +
          healthNotesHtml +

          '<div>' +
            '<div class="label" style="margin-bottom:8px;">Detected Items (' + items.length + ')</div>' +
            '<div class="scanner-items-list">' + itemsHtml + '</div>' +
          '</div>' +

          '<div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
              '<label for="scan-add-food-input" class="label">+ Add Food Item</label>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-action="scan-toggle-custom-item">+ Custom Item</button>' +
            '</div>' +
            '<div class="food-search-wrap">' +
              '<input type="search" id="scan-add-food-input" class="input" placeholder="Search 120+ foods (e.g. Nasi Putih, Egg, Avocado)..." autocomplete="off">' +
              '<div id="scan-food-search-results" class="food-search-results hidden" role="listbox" aria-label="Food search results"></div>' +
            '</div>' +
            '<div id="scan-custom-item-form" class="card card-subtle hidden" style="margin-top:10px;padding:14px;">' +
              '<div class="form-row" style="margin-bottom:10px;">' +
                '<div class="form-group">' +
                  '<label for="scan-custom-name" class="label">Item Name</label>' +
                  '<input type="text" id="scan-custom-name" class="input input-sm" placeholder="e.g. Sambal Terasi">' +
                '</div>' +
                '<div class="form-group">' +
                  '<label for="scan-custom-portion" class="label">Portion</label>' +
                  '<input type="text" id="scan-custom-portion" class="input input-sm" value="1 serving" placeholder="e.g. 2 tbsp (30g)">' +
                '</div>' +
              '</div>' +
              '<div class="form-row-3" style="margin-bottom:10px;">' +
                '<div class="form-group"><label for="scan-custom-kcal" class="label">Calories</label><input type="number" id="scan-custom-kcal" class="input input-sm" min="0" value="100"></div>' +
                '<div class="form-group"><label for="scan-custom-protein" class="label">Protein (g)</label><input type="number" id="scan-custom-protein" class="input input-sm" min="0" step="0.1" value="5"></div>' +
                '<div class="form-group"><label for="scan-custom-carbs" class="label">Carbs (g)</label><input type="number" id="scan-custom-carbs" class="input input-sm" min="0" step="0.1" value="10"></div>' +
              '</div>' +
              '<div class="form-row" style="margin-bottom:10px;">' +
                '<div class="form-group"><label for="scan-custom-fat" class="label">Fat (g)</label><input type="number" id="scan-custom-fat" class="input input-sm" min="0" step="0.1" value="4"></div>' +
                '<div class="form-group"><label for="scan-custom-fiber" class="label">Fiber (g)</label><input type="number" id="scan-custom-fiber" class="input input-sm" min="0" step="0.1" value="1"></div>' +
              '</div>' +
              '<div style="display:flex;justify-content:flex-end;gap:8px;">' +
                '<button type="button" class="btn btn-ghost btn-sm" data-action="scan-toggle-custom-item">Cancel</button>' +
                '<button type="button" class="btn btn-primary btn-sm" data-action="scan-add-custom-item">Add to Meal</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div id="scanner-totals-footer" class="scanner-totals-footer">' +
            renderScannerTotalsFooterHtml(totals, targets, isEditing) +
          '</div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="view-header">' +
        '<div>' +
          '<h1 class="view-title">Meal Photo Scanner</h1>' +
          '<p class="view-subtitle">Upload, snap, or paste a plate photo to estimate calories and adjust individual portions.</p>' +
        '</div>' +
      '</div>' +

      '<div class="scanner-grid">' +
        '<div class="scanner-left">' +
          '<div class="card" style="display:flex;flex-direction:column;gap:14px;">' +
            '<input type="file" id="scan-file-input" class="hidden" accept="image/*">' +
            mediaHtml +
            '<div class="scanner-actions">' +
              '<button type="button" class="btn btn-secondary" data-action="scan-open-camera">Open Camera</button>' +
              '<button type="button" class="btn btn-secondary" data-action="scan-choose-photo">Choose Photo</button>' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="scan-hint-input" class="label">Optional Meal Hint</label>' +
              '<input type="text" id="scan-hint-input" class="input" value="' + escapeHtml(scannerState.hint || '') + '" placeholder="e.g. Nasi goreng ayam with fried egg, ~1 plate">' +
              '<span class="field-hint">Helps both AI Vision and Demo Mode match hidden ingredients or sauces.</span>' +
            '</div>' +
            '<button type="button" id="btn-analyze-photo" class="btn btn-primary btn-lg" data-action="scan-analyze"' + (canAnalyze ? '' : ' disabled') + '>' +
              (isScanning ? 'Analyzing...' : (analysis ? 'Re-analyze' : 'Analyze Photo')) +
            '</button>' +
          '</div>' +

          '<section class="card sample-meals-section" aria-label="Sample meals">' +
            '<div class="sample-meals-label">' +
              '<span>Try a Sample Meal</span>' +
              '<span class="badge badge-neutral">Instant Demo</span>' +
            '</div>' +
            '<div class="sample-meals-grid">' + samplesHtml + '</div>' +
          '</section>' +
        '</div>' +

        '<div>' + rightHtml + '</div>' +
      '</div>';
  }

  function updateScannerItemInPlace(index, item, totals, targets, isEditing) {
    var container = global.document.getElementById('view-scan');
    if (!container) return;

    var row = container.querySelector('.food-item-row[data-item-index="' + index + '"]');
    if (row && item) {
      var gramsEl = row.querySelector('.js-item-grams');
      if (gramsEl) gramsEl.textContent = formatGrams(item.grams) + ' g';

      var kcalEl = row.querySelector('.js-item-kcal');
      if (kcalEl) kcalEl.textContent = nonNegInt(item.calories) + ' kcal';

      var macrosEl = row.querySelector('.js-item-macros');
      if (macrosEl) {
        macrosEl.innerHTML =
          '<span>P ' + formatGrams(item.protein) + 'g</span>' +
          '<span>C ' + formatGrams(item.carbs) + 'g</span>' +
          '<span>F ' + formatGrams(item.fat) + 'g</span>' +
          '<span>Fiber ' + formatGrams(item.fiber) + 'g</span>';
      }

      var activeMult = Number(item.multiplier);
      var chips = row.querySelectorAll('.chip[data-mult]');
      for (var i = 0; i < chips.length; i++) {
        var chipMult = Number(chips[i].getAttribute('data-mult'));
        chips[i].classList.toggle('is-active', Math.abs(activeMult - chipMult) < 0.001);
      }
    }

    var footer = global.document.getElementById('scanner-totals-footer');
    if (footer && totals) {
      footer.innerHTML = renderScannerTotalsFooterHtml(totals, targets, isEditing);
    }
  }

  function renderScannerSearchDropdown(items) {
    var dropdown = global.document.getElementById('scan-food-search-results');
    if (!dropdown) return;

    if (!Array.isArray(items) || items.length === 0) {
      dropdown.innerHTML = '<div style="padding:10px 12px;font-size:0.84rem;color:var(--text-muted);">No matching foods found. Try "+ Custom Item" above.</div>';
      dropdown.classList.remove('hidden');
      return;
    }

    var html = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      html +=
        '<button type="button" class="food-search-option" role="option" data-action="scan-add-db-item" data-food-id="' + escapeHtml(it.id) + '">' +
          '<div>' +
            '<div class="food-search-option-name">' + escapeHtml(it.name) + '</div>' +
            '<div class="food-search-option-meta">' + escapeHtml(it.portion) + ' · P ' + formatGrams(it.protein) + 'g · C ' + formatGrams(it.carbs) + 'g · F ' + formatGrams(it.fat) + 'g</div>' +
          '</div>' +
          '<strong class="tabular-nums" style="color:var(--accent-primary);font-size:0.85rem;">' + nonNegInt(it.calories) + ' kcal</strong>' +
        '</button>';
    }
    dropdown.innerHTML = html;
    dropdown.classList.remove('hidden');
  }

  function renderProgress(opts) {
    var container = global.document.getElementById('view-progress');
    if (!container) return;

    var cfg = opts && typeof opts === 'object' ? opts : {};
    var state = cfg.state || {};
    var profile = state.profile || {};
    var targets = cfg.targets || { targetCalories: 2000, proteinG: 150 };
    var stats = cfg.stats || { dailySeries14: [], totalMeals: 0, avgCalories: 0, avgProtein: 0, daysOnTrack: 0, currentStreak: 0 };
    var weights = Array.isArray(cfg.weights) ? cfg.weights : [];
    var rangeDays = cfg.rangeDays === 7 ? 7 : 14;

    var Nutrition = CalorieLens.Nutrition;
    var Charts = CalorieLens.Charts;

    var fullSeries = Array.isArray(stats.dailySeries14) ? stats.dailySeries14 : [];
    var seriesSlice = fullSeries.slice(-rangeDays);
    var last7Calories = fullSeries.slice(-7).map(function (entry) {
      return entry ? nonNegInt(entry.calories) : 0;
    });

    var loggedDays = 0;
    var sumP = 0, sumC = 0, sumF = 0;
    for (var i = 0; i < seriesSlice.length; i++) {
      var d = seriesSlice[i];
      if (d && (d.calories > 0 || d.protein > 0 || d.carbs > 0 || d.fat > 0)) {
        loggedDays += 1;
        sumP += Number(d.protein) || 0;
        sumC += Number(d.carbs) || 0;
        sumF += Number(d.fat) || 0;
      }
    }

    var avgP = loggedDays > 0 ? round1(sumP / loggedDays) : 0;
    var avgC = loggedDays > 0 ? round1(sumC / loggedDays) : 0;
    var avgF = loggedDays > 0 ? round1(sumF / loggedDays) : 0;
    var macroPct = Nutrition
      ? Nutrition.getMacroPercentages({ protein: avgP, carbs: avgC, fat: avgF })
      : { proteinPct: 0, carbsPct: 0, fatPct: 0 };

    var targetCal = Math.max(1, nonNegInt(targets.targetCalories));
    var trendSvg = Charts
      ? Charts.renderCalorieTrend({ daysData: seriesSlice, target: targetCal })
      : '';
    var sparklineSvg = Charts && typeof Charts.renderMiniBarSparkline === 'function'
      ? Charts.renderMiniBarSparkline({ values: last7Calories })
      : '';
    var donutSvg = Charts
      ? Charts.renderMacroDonut({ protein: avgP, carbs: avgC, fat: avgF })
      : '';
    var weightSvg = Charts
      ? Charts.renderWeightChart({ weights: weights, targetWeightKg: profile.targetWeightKg })
      : '';

    var todayKey = Nutrition ? Nutrition.getDateKey() : '';
    var sortedWeights = weights.slice().sort(function (a, b) {
      return a.date > b.date ? -1 : (a.date < b.date ? 1 : 0);
    });

    var latestWeight = sortedWeights.length > 0 ? sortedWeights[0].weightKg : (profile.weightKg || 70);

    var weightRowsHtml = '';
    if (sortedWeights.length > 0) {
      for (var w = 0; w < sortedWeights.length; w++) {
        var entry = sortedWeights[w];
        weightRowsHtml +=
          '<div class="weight-history-row">' +
            '<span class="tabular-nums"><strong>' + escapeHtml(entry.date) + '</strong></span>' +
            '<div style="display:flex;align-items:center;gap:10px;">' +
              '<span class="tabular-nums">' + Number(entry.weightKg).toFixed(1) + ' kg</span>' +
              '<button type="button" class="btn-icon" data-action="delete-weight" data-date="' + escapeHtml(entry.date) + '" aria-label="Delete weight entry for ' + escapeHtml(entry.date) + '" title="Delete entry" style="width:26px;height:26px;color:var(--accent-danger);">&times;</button>' +
            '</div>' +
          '</div>';
      }
    } else {
      weightRowsHtml = '<p class="text-muted" style="font-size:0.84rem;">No weight entries yet. Log your first check-in below.</p>';
    }

    var mealsLabel = stats.totalMeals === 1 ? '1 meal' : stats.totalMeals + ' meals';
    var proteinTarget = nonNegInt(targets.proteinG || 150);
    var proteinPctGoal = proteinTarget > 0 ? Math.round((Number(stats.avgProtein || 0) / proteinTarget) * 100) : 0;

    container.innerHTML =
      '<div class="progress-header">' +
        '<div>' +
          '<h1 class="view-title">Statistics &amp; Progress</h1>' +
          '<p class="view-subtitle">Monitor calorie adherence, average macro balance, and body-weight trajectory.</p>' +
        '</div>' +
      '</div>' +

      '<section class="stats-chart-card" aria-label="Calories trend chart">' +
        '<div class="stats-chart-header">' +
          '<div>' +
            '<h2 class="card-title">Calories</h2>' +
            '<p class="card-subtitle tabular-nums">Target ' + targetCal + ' kcal · Last ' + rangeDays + ' days</p>' +
          '</div>' +
          '<div class="range-pill-group" role="group" aria-label="Trend time range">' +
            '<button type="button" class="range-pill-btn' + (rangeDays === 7 ? ' is-active' : '') + '" data-action="range-days" data-range="7">7D</button>' +
            '<button type="button" class="range-pill-btn' + (rangeDays === 14 ? ' is-active' : '') + '" data-action="range-days" data-range="14">14D</button>' +
          '</div>' +
        '</div>' +
        '<div class="chart-wrap">' + trendSvg + '</div>' +
        '<div class="stats-legend">' +
          '<span class="chart-legend-item"><span class="stats-legend-dot" style="background:var(--text-muted);"></span>Target</span>' +
          '<span class="chart-legend-item"><span class="stats-legend-dot" style="background:var(--accent-primary);"></span>On Track</span>' +
          '<span class="chart-legend-item"><span class="stats-legend-dot" style="background:var(--accent-danger);"></span>Over Goal</span>' +
        '</div>' +
      '</section>' +

      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">' +
        '<h2 class="card-title" style="font-size:1.15rem;">This Week Average</h2>' +
        '<span class="text-muted" style="font-size:0.82rem;">Last 14 days overview</span>' +
      '</div>' +

      '<div class="stats-bento-grid">' +
        '<div class="stats-bento-card">' +
          '<div class="kpi-label">Current Streak</div>' +
          '<div>' +
            '<span class="kpi-big-num tabular-nums">' + stats.currentStreak + '</span>' +
            '<span class="kpi-unit">' + (stats.currentStreak === 1 ? 'DAY' : 'DAYS') + '</span>' +
          '</div>' +
          '<div class="kpi-delta">Consecutive days logged</div>' +
        '</div>' +

        '<div class="stats-bento-card">' +
          '<div class="kpi-label">Days On Track</div>' +
          '<div>' +
            '<span class="kpi-big-num tabular-nums">' + stats.daysOnTrack + ' / 14</span>' +
            '<span class="kpi-unit">DAYS</span>' +
          '</div>' +
          '<div class="kpi-delta">Within ±15% of ' + targetCal + ' kcal</div>' +
        '</div>' +

        '<div class="stats-bento-card">' +
          '<div class="kpi-label">Avg Daily Calories</div>' +
          '<div>' +
            '<span class="kpi-big-num tabular-nums">' + nonNegInt(stats.avgCalories) + '</span>' +
            '<span class="kpi-unit">KCAL</span>' +
          '</div>' +
          '<div class="mini-sparkline-wrap">' + sparklineSvg + '</div>' +
          '<div class="kpi-delta">Across logged days (' + mealsLabel + ')</div>' +
        '</div>' +

        '<div class="stats-bento-card">' +
          '<div class="kpi-label">Avg Daily Protein</div>' +
          '<div>' +
            '<span class="kpi-big-num tabular-nums">' + formatGrams(stats.avgProtein) + '</span>' +
            '<span class="kpi-unit">G / DAY</span>' +
          '</div>' +
          '<div class="kpi-delta">Target: ' + proteinTarget + ' g/day (' + proteinPctGoal + '%)</div>' +
        '</div>' +
      '</div>' +

      '<div class="charts-secondary-grid">' +
        '<section class="card chart-card" aria-label="Macro breakdown chart">' +
          '<div class="card-header">' +
            '<h2 class="card-title">Macro Breakdown (' + rangeDays + 'd Avg)</h2>' +
            '<span class="text-muted" style="font-size:0.82rem;">' + loggedDays + ' logged ' + (loggedDays === 1 ? 'day' : 'days') + '</span>' +
          '</div>' +
          '<div class="chart-wrap" style="max-width:220px;margin:auto;">' + donutSvg + '</div>' +
          '<div class="chart-legend" style="justify-content:center;">' +
            '<span class="chart-legend-item"><span class="macro-dot carbs"></span>Carbs ' + formatGrams(avgC) + 'g (' + macroPct.carbsPct + '%)</span>' +
            '<span class="chart-legend-item"><span class="macro-dot protein"></span>Protein ' + formatGrams(avgP) + 'g (' + macroPct.proteinPct + '%)</span>' +
            '<span class="chart-legend-item"><span class="macro-dot fat"></span>Fat ' + formatGrams(avgF) + 'g (' + macroPct.fatPct + '%)</span>' +
          '</div>' +
        '</section>' +

        '<section class="card chart-card" aria-label="Weight trend and weigh-in">' +
          '<div class="card-header">' +
            '<h2 class="card-title">Weight Trend</h2>' +
            (profile.targetWeightKg ? '<span class="badge badge-high tabular-nums">Goal ' + Number(profile.targetWeightKg).toFixed(1) + ' kg</span>' : '') +
          '</div>' +
          '<div class="chart-wrap">' + weightSvg + '</div>' +
          '<form id="weight-log-form" class="form-row" style="margin-top:14px;align-items:end;">' +
            '<div class="form-group">' +
              '<label for="weight-date-input" class="label">Date</label>' +
              '<input type="date" id="weight-date-input" class="input input-sm" value="' + escapeHtml(todayKey) + '" required>' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="weight-kg-input" class="label">Weight (kg)</label>' +
              '<div style="display:flex;gap:8px;">' +
                '<input type="number" id="weight-kg-input" class="input input-sm tabular-nums" min="20" max="400" step="0.1" value="' + escapeHtml(latestWeight) + '" required>' +
                '<button type="submit" class="btn btn-primary btn-sm">Log Weight</button>' +
              '</div>' +
            '</div>' +
          '</form>' +
          '<div class="weight-history-list">' + weightRowsHtml + '</div>' +
        '</section>' +
      '</div>';
  }

  function renderDietPlanPreviewHtml(profile, targets) {
    var p = profile || {};
    var t = targets || { bmr: 0, tdee: 0, targetCalories: 2000, minSafeCalories: 1500, isClamped: false, proteinG: 150, carbsG: 200, fatG: 65, fiberG: 28, waterMl: 2500, weeklyRateKg: 0, estimatedWeeksToGoal: null };

    var pKcal = nonNegInt(t.proteinG) * 4;
    var cKcal = nonNegInt(t.carbsG) * 4;
    var fKcal = nonNegInt(t.fatG) * 9;
    var macroTotal = Math.max(1, pKcal + cKcal + fKcal);
    var pPct = Math.round((pKcal / macroTotal) * 100);
    var cPct = Math.round((cKcal / macroTotal) * 100);
    var fPct = Math.max(0, 100 - pPct - cPct);

    var rateText = t.weeklyRateKg === 0
      ? 'Maintain (0.00 kg/wk)'
      : (t.weeklyRateKg > 0 ? '+' : '') + Number(t.weeklyRateKg).toFixed(2) + ' kg/wk';

    var timelineText = '';
    if (t.estimatedWeeksToGoal != null) {
      timelineText = 'Estimated ~' + t.estimatedWeeksToGoal + ' ' + (t.estimatedWeeksToGoal === 1 ? 'week' : 'weeks') + ' to reach ' + Number(p.targetWeightKg).toFixed(1) + ' kg';
    } else if (Number(p.targetWeightKg) > 0 && Number(p.weightKg) > 0 && Number(p.targetWeightKg) === Number(p.weightKg)) {
      timelineText = 'Currently at target weight (' + Number(p.targetWeightKg).toFixed(1) + ' kg)';
    } else {
      timelineText = 'Set a matching goal direction to estimate weeks to target weight';
    }

    var clampWarning = t.isClamped
      ? '<div class="callout callout-warn" style="margin-bottom:14px;">' +
          '<span><strong>Safe Calorie Floor:</strong> ' +
            (p.manualCalorieTarget ? 'Your manual target is below the recommended minimum of ' : 'Target was safely clamped to the minimum of ') +
            '<strong>' + t.minSafeCalories + ' kcal/day</strong> for ' + (p.sex === 'male' ? 'men' : 'women') + '.</span>' +
        '</div>'
      : '';

    return (
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">Live Target Preview</h2>' +
          '<p class="card-subtitle">' + escapeHtml(p.name || 'My Diet Plan') + '</p>' +
        '</div>' +
        '<span class="badge badge-ai">Mifflin-St Jeor</span>' +
      '</div>' +

      '<div class="target-calories-hero">' +
        '<div class="target-calories-label">Daily Calorie Target</div>' +
        '<div class="target-calories-val tabular-nums">' + nonNegInt(t.targetCalories) + ' kcal</div>' +
        '<div class="text-secondary" style="font-size:0.82rem;margin-top:4px;">' + escapeHtml(rateText) + '</div>' +
      '</div>' +

      clampWarning +

      '<div class="bmr-tdee-grid">' +
        '<div class="metric-box">' +
          '<div class="metric-box-label">Basal Metabolic Rate (BMR)</div>' +
          '<div class="metric-box-val tabular-nums">' + nonNegInt(t.bmr) + ' kcal</div>' +
        '</div>' +
        '<div class="metric-box">' +
          '<div class="metric-box-label">Maintenance (TDEE)</div>' +
          '<div class="metric-box-val tabular-nums">' + nonNegInt(t.tdee) + ' kcal</div>' +
        '</div>' +
      '</div>' +

      '<div class="macro-split-bars">' +
        '<div class="macro-split-stacked" aria-label="Macro calorie ratio bar">' +
          '<div style="width:' + pPct + '%;background:var(--macro-protein);" title="Protein ' + pPct + '%"></div>' +
          '<div style="width:' + cPct + '%;background:var(--macro-carbs);" title="Carbs ' + cPct + '%"></div>' +
          '<div style="width:' + fPct + '%;background:var(--macro-fat);" title="Fat ' + fPct + '%"></div>' +
        '</div>' +
        '<div class="bmr-tdee-grid" style="margin-bottom:0;">' +
          '<div class="metric-box">' +
            '<div class="metric-box-label"><span class="macro-dot protein" style="display:inline-block;margin-right:6px;"></span>Protein (' + pPct + '%)</div>' +
            '<div class="metric-box-val tabular-nums">' + nonNegInt(t.proteinG) + ' g/day</div>' +
          '</div>' +
          '<div class="metric-box">' +
            '<div class="metric-box-label"><span class="macro-dot carbs" style="display:inline-block;margin-right:6px;"></span>Carbs (' + cPct + '%)</div>' +
            '<div class="metric-box-val tabular-nums">' + nonNegInt(t.carbsG) + ' g/day</div>' +
          '</div>' +
          '<div class="metric-box">' +
            '<div class="metric-box-label"><span class="macro-dot fat" style="display:inline-block;margin-right:6px;"></span>Fat (' + fPct + '%)</div>' +
            '<div class="metric-box-val tabular-nums">' + nonNegInt(t.fatG) + ' g/day</div>' +
          '</div>' +
          '<div class="metric-box">' +
            '<div class="metric-box-label">Fiber &amp; Hydration</div>' +
            '<div class="metric-box-val tabular-nums">' + nonNegInt(t.fiberG) + 'g · ' + nonNegInt(t.waterMl) + 'ml</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="callout callout-info">' +
        '<span>' + escapeHtml(timelineText) + '</span>' +
      '</div>'
    );
  }

  function renderDietPlanPreview(profile, targets) {
    var previewCard = global.document.getElementById('plan-preview-card');
    if (!previewCard) return;
    previewCard.innerHTML = renderDietPlanPreviewHtml(profile, targets);
  }

  function renderDietPlan(opts) {
    var container = global.document.getElementById('view-plan');
    if (!container) return;

    var cfg = opts && typeof opts === 'object' ? opts : {};
    var profile = cfg.profile || {};
    var targets = cfg.targets || {};
    var customMacros = profile.customMacros || { p: 35, c: 35, f: 30 };

    var activityHtml = '';
    for (var a = 0; a < ACTIVITY_OPTIONS.length; a++) {
      var act = ACTIVITY_OPTIONS[a];
      activityHtml += '<option value="' + act.id + '"' + (profile.activity === act.id ? ' selected' : '') + '>' + escapeHtml(act.label) + '</option>';
    }

    var goalPillsHtml = '';
    for (var g = 0; g < GOAL_OPTIONS.length; g++) {
      var goalOpt = GOAL_OPTIONS[g];
      var isActive = (profile.goal || 'lose_moderate') === goalOpt.id;
      goalPillsHtml +=
        '<button type="button" class="goal-pill' + (isActive ? ' is-active' : '') + '" data-action="plan-set-goal" data-goal="' + goalOpt.id + '">' +
          '<div class="goal-pill-title">' + escapeHtml(goalOpt.title) + '</div>' +
          '<div class="goal-pill-desc">' + escapeHtml(goalOpt.desc) + '</div>' +
        '</button>';
    }

    var macroOptsHtml = '';
    for (var m = 0; m < MACRO_PRESET_OPTIONS.length; m++) {
      var mp = MACRO_PRESET_OPTIONS[m];
      macroOptsHtml += '<option value="' + mp.id + '"' + (profile.macroPreset === mp.id ? ' selected' : '') + '>' + escapeHtml(mp.label) + '</option>';
    }

    var isCustomMacros = profile.macroPreset === 'custom';

    container.innerHTML =
      '<div class="view-header">' +
        '<div>' +
          '<h1 class="view-title">Diet Plan &amp; Targets</h1>' +
          '<p class="view-subtitle">Personalize your BMR, TDEE, macronutrient split, and local backup data.</p>' +
        '</div>' +
      '</div>' +

      '<div class="plan-grid">' +
        '<section class="card" aria-label="Profile and goal calculator">' +
          '<div class="card-header">' +
            '<h2 class="card-title">Body Metrics &amp; Goal</h2>' +
          '</div>' +
          '<form id="diet-plan-form" style="display:flex;flex-direction:column;gap:14px;">' +
            '<div class="form-group">' +
              '<label for="plan-name" class="label">Plan Name</label>' +
              '<input type="text" id="plan-name" name="name" class="input" value="' + escapeHtml(profile.name || 'My Diet Plan') + '" required>' +
            '</div>' +

            '<div class="form-row">' +
              '<div class="form-group">' +
                '<label for="plan-sex" class="label">Sex (for BMR)</label>' +
                '<select id="plan-sex" name="sex" class="select">' +
                  '<option value="male"' + (profile.sex === 'male' ? ' selected' : '') + '>Male</option>' +
                  '<option value="female"' + (profile.sex === 'female' ? ' selected' : '') + '>Female</option>' +
                '</select>' +
              '</div>' +
              '<div class="form-group">' +
                '<label for="plan-age" class="label">Age (years)</label>' +
                '<input type="number" id="plan-age" name="age" class="input tabular-nums" min="13" max="110" value="' + escapeHtml(profile.age || 28) + '" required>' +
              '</div>' +
            '</div>' +

            '<div class="form-row">' +
              '<div class="form-group">' +
                '<label for="plan-height" class="label">Height (cm)</label>' +
                '<input type="number" id="plan-height" name="heightCm" class="input tabular-nums" min="100" max="250" value="' + escapeHtml(profile.heightCm || 172) + '" required>' +
              '</div>' +
              '<div class="form-group">' +
                '<label for="plan-weight" class="label">Current Weight (kg)</label>' +
                '<input type="number" id="plan-weight" name="weightKg" class="input tabular-nums" min="25" max="350" step="0.1" value="' + escapeHtml(profile.weightKg || 76) + '" required>' +
              '</div>' +
            '</div>' +

            '<div class="form-row">' +
              '<div class="form-group">' +
                '<label for="plan-target-weight" class="label">Target Weight (kg)</label>' +
                '<input type="number" id="plan-target-weight" name="targetWeightKg" class="input tabular-nums" min="25" max="350" step="0.1" value="' + escapeHtml(profile.targetWeightKg || 68) + '">' +
              '</div>' +
              '<div class="form-group">' +
                '<label for="plan-activity" class="label">Activity Level</label>' +
                '<select id="plan-activity" name="activity" class="select">' + activityHtml + '</select>' +
              '</div>' +
            '</div>' +

            '<div class="form-group">' +
              '<span class="label">Calorie Goal</span>' +
              '<input type="hidden" id="plan-goal" name="goal" value="' + escapeHtml(profile.goal || 'lose_moderate') + '">' +
              '<div class="goal-options">' + goalPillsHtml + '</div>' +
            '</div>' +

            '<div class="form-group">' +
              '<label for="plan-macro-preset" class="label">Macro Preset</label>' +
              '<select id="plan-macro-preset" name="macroPreset" class="select">' + macroOptsHtml + '</select>' +
            '</div>' +

            '<div id="plan-custom-macros-wrap" class="form-row-3' + (isCustomMacros ? '' : ' hidden') + '">' +
              '<div class="form-group">' +
                '<label for="plan-macro-p" class="label">Protein %</label>' +
                '<input type="number" id="plan-macro-p" name="customP" class="input tabular-nums" min="0" max="100" value="' + escapeHtml(customMacros.p) + '">' +
              '</div>' +
              '<div class="form-group">' +
                '<label for="plan-macro-c" class="label">Carbs %</label>' +
                '<input type="number" id="plan-macro-c" name="customC" class="input tabular-nums" min="0" max="100" value="' + escapeHtml(customMacros.c) + '">' +
              '</div>' +
              '<div class="form-group">' +
                '<label for="plan-macro-f" class="label">Fat %</label>' +
                '<input type="number" id="plan-macro-f" name="customF" class="input tabular-nums" min="0" max="100" value="' + escapeHtml(customMacros.f) + '">' +
              '</div>' +
            '</div>' +

            '<div class="form-row">' +
              '<div class="form-group">' +
                '<label for="plan-manual-calories" class="label">Manual Calorie Override (optional)</label>' +
                '<input type="number" id="plan-manual-calories" name="manualCalorieTarget" class="input tabular-nums" min="600" max="8000" placeholder="Auto (from TDEE)" value="' + escapeHtml(profile.manualCalorieTarget != null ? profile.manualCalorieTarget : '') + '">' +
                '<span class="field-hint">Leave blank to auto-calculate from TDEE + goal.</span>' +
              '</div>' +
              '<div class="form-group">' +
                '<label for="plan-water-target" class="label">Daily Water Goal (ml)</label>' +
                '<input type="number" id="plan-water-target" name="waterTargetMl" class="input tabular-nums" min="500" max="10000" step="100" value="' + escapeHtml(profile.waterTargetMl || 2500) + '">' +
              '</div>' +
            '</div>' +

            '<button type="submit" id="btn-save-plan" class="btn btn-primary btn-lg">Save Diet Plan</button>' +
          '</form>' +
        '</section>' +

        '<div class="plan-right-stack">' +
          '<section id="plan-preview-card" class="card" aria-label="Live target preview">' +
            renderDietPlanPreviewHtml(profile, targets) +
          '</section>' +

          '<section class="card" aria-label="Data management and backups">' +
            '<div class="card-header">' +
              '<div>' +
                '<h2 class="card-title">Data Management &amp; Backup</h2>' +
                '<p class="card-subtitle">All data lives locally in your browser. Export anytime.</p>' +
              '</div>' +
            '</div>' +
            '<input type="file" id="import-json-input" class="hidden" accept=".json,application/json">' +
            '<div class="backup-actions">' +
              '<button type="button" class="btn btn-secondary" data-action="export-json">Export JSON</button>' +
              '<button type="button" class="btn btn-secondary" data-action="import-json">Import JSON</button>' +
              '<button type="button" class="btn btn-secondary" data-action="export-csv">Export CSV</button>' +
              '<button type="button" class="btn btn-danger" data-action="reset-all">Reset All Data</button>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';
  }

  function openModalElement(modalId) {
    var modal = global.document.getElementById(modalId);
    if (!modal) return null;
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    return modal;
  }

  function closeModal(modalId) {
    var doc = global.document;
    var modal = doc.getElementById(modalId);
    if (!modal) return;
    modal.classList.add('hidden');
    var active = doc.activeElement;
    if (active && typeof active.blur === 'function') {
      var mobileNav = doc.getElementById('mobile-nav');
      var inModal = typeof modal.contains === 'function' && modal.contains(active);
      var inMobileNav = mobileNav && typeof mobileNav.contains === 'function' && mobileNav.contains(active);
      if (inModal || inMobileNav) {
        active.blur();
      }
    }
    modal.setAttribute('aria-hidden', 'true');
  }

  function openSettingsModal(settings) {
    var modal = global.document.getElementById('modal-settings');
    if (!modal) return;
    var content = modal.querySelector('.modal-content');
    if (!content) return;

    var s = settings && typeof settings === 'object' ? settings : {};
    var provider = s.provider || 'gemini';

    content.innerHTML =
      '<div class="modal-header">' +
        '<h2 id="modal-settings-title" class="modal-title">AI Vision &amp; App Settings</h2>' +
        '<button type="button" class="btn-icon" data-modal-close="modal-settings" aria-label="Close settings">&times;</button>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="callout callout-info">' +
          '<div style="font-size:0.84rem;">' +
            '<strong>Get a Free Google Gemini API Key:</strong> Visit ' +
            '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>, ' +
            'click <em>Create API key</em>, and paste it below. Keys are stored only in your browser\'s <code>localStorage</code> and sent directly to the selected provider.' +
          '</div>' +
        '</div>' +

        '<form id="settings-form" style="display:flex;flex-direction:column;gap:14px;">' +
          '<div class="form-group">' +
            '<label for="settings-provider" class="label">AI Vision Provider</label>' +
            '<select id="settings-provider" class="select">' +
              '<option value="gemini"' + (provider === 'gemini' ? ' selected' : '') + '>Google Gemini (Free Tier Available)</option>' +
              '<option value="openai"' + (provider === 'openai' ? ' selected' : '') + '>OpenAI Vision</option>' +
              '<option value="custom"' + (provider === 'custom' ? ' selected' : '') + '>Custom OpenAI-Compatible Endpoint</option>' +
            '</select>' +
          '</div>' +

          '<div class="form-group">' +
            '<label for="settings-api-key" class="label">API Key</label>' +
            '<div style="display:flex;gap:8px;">' +
              '<input type="password" id="settings-api-key" class="input" value="' + escapeHtml(s.apiKey || '') + '" placeholder="Paste your API key (leave empty for Demo Mode)" autocomplete="off">' +
              '<button type="button" id="btn-toggle-api-key" class="btn btn-secondary btn-sm" data-action="toggle-api-key-vis">Show</button>' +
            '</div>' +
          '</div>' +

          '<div id="settings-gemini-group" class="form-group' + (provider === 'gemini' ? '' : ' hidden') + '">' +
            '<label for="settings-gemini-model" class="label">Gemini Model</label>' +
            '<input type="text" id="settings-gemini-model" list="gemini-model-suggestions" class="input" value="' + escapeHtml(s.geminiModel || 'gemini-2.5-flash') + '">' +
            '<datalist id="gemini-model-suggestions">' +
              '<option value="gemini-2.5-flash"></option>' +
              '<option value="gemini-2.5-flash-lite"></option>' +
              '<option value="gemini-2.5-pro"></option>' +
              '<option value="gemini-2.0-flash"></option>' +
            '</datalist>' +
          '</div>' +

          '<div id="settings-openai-group" class="form-group' + (provider === 'openai' ? '' : ' hidden') + '">' +
            '<label for="settings-openai-model" class="label">OpenAI Model</label>' +
            '<input type="text" id="settings-openai-model" list="openai-model-suggestions" class="input" value="' + escapeHtml(s.openaiModel || 'gpt-4o-mini') + '">' +
            '<datalist id="openai-model-suggestions">' +
              '<option value="gpt-4o-mini"></option>' +
              '<option value="gpt-4o"></option>' +
              '<option value="gpt-4.1-mini"></option>' +
            '</datalist>' +
          '</div>' +

          '<div id="settings-custom-group" class="' + (provider === 'custom' ? '' : ' hidden') + '" style="display:flex;flex-direction:column;gap:12px;">' +
            '<div class="form-group">' +
              '<label for="settings-custom-endpoint" class="label">Custom Base URL / Chat Completions Endpoint</label>' +
              '<input type="url" id="settings-custom-endpoint" class="input" value="' + escapeHtml(s.customEndpoint || '') + '" placeholder="https://openrouter.ai/api/v1">' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="settings-custom-model" class="label">Custom Vision Model</label>' +
              '<input type="text" id="settings-custom-model" class="input" value="' + escapeHtml(s.customModel || '') + '" placeholder="e.g. google/gemini-2.5-flash">' +
            '</div>' +
          '</div>' +

          '<div id="settings-test-result" class="callout hidden"></div>' +
        '</form>' +
      '</div>' +
      '<div class="modal-footer">' +
        '<button type="button" id="btn-test-connection" class="btn btn-secondary" data-action="test-connection">Test Connection</button>' +
        '<button type="button" class="btn btn-ghost" data-modal-close="modal-settings">Cancel</button>' +
        '<button type="button" id="btn-save-settings" class="btn btn-primary" data-action="save-settings">Save Settings</button>' +
      '</div>';

    openModalElement('modal-settings');
  }

  function openCameraModal() {
    var modal = global.document.getElementById('modal-camera');
    if (!modal) return;

    var controls = modal.querySelector('.camera-controls');
    if (controls && !global.document.getElementById('btn-camera-switch')) {
      var switchBtn = global.document.createElement('button');
      switchBtn.type = 'button';
      switchBtn.id = 'btn-camera-switch';
      switchBtn.className = 'btn btn-secondary';
      switchBtn.textContent = 'Switch Camera';
      switchBtn.setAttribute('data-action', 'camera-switch');
      controls.insertBefore(switchBtn, controls.firstChild);
    }

    var body = modal.querySelector('.modal-body');
    var statusEl = global.document.getElementById('camera-status-msg');
    if (body && !statusEl) {
      statusEl = global.document.createElement('div');
      statusEl.id = 'camera-status-msg';
      statusEl.className = 'callout callout-danger hidden';
      body.insertBefore(statusEl, body.firstChild);
    }
    if (statusEl) {
      statusEl.classList.add('hidden');
      statusEl.textContent = '';
    }

    openModalElement('modal-camera');
  }

  function closeCameraModal() {
    var video = global.document.getElementById('camera-video');
    if (video && video.srcObject) {
      var tracks = typeof video.srcObject.getTracks === 'function' ? video.srcObject.getTracks() : [];
      for (var i = 0; i < tracks.length; i++) {
        try {
          tracks[i].stop();
        } catch (err) {
          // ignore track stop error
        }
      }
      video.srcObject = null;
    }
    closeModal('modal-camera');
  }

  function renderQuickAddFoodRowsHtml(items, multiplier) {
    var mult = Number.isFinite(Number(multiplier)) && Number(multiplier) > 0 ? Number(multiplier) : 1;
    if (!Array.isArray(items) || items.length === 0) {
      return '<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:0.86rem;">No matching foods found. Switch to Custom Food to log any item.</div>';
    }

    var html = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var cal = Math.round((Number(it.calories) || 0) * mult);
      var p = round1((Number(it.protein) || 0) * mult);
      var c = round1((Number(it.carbs) || 0) * mult);
      var f = round1((Number(it.fat) || 0) * mult);

      html +=
        '<button type="button" class="food-search-option" data-action="qa-pick-food" data-food-id="' + escapeHtml(it.id) + '">' +
          '<div style="min-width:0;">' +
            '<div class="food-search-option-name">' + escapeHtml(it.name) + '</div>' +
            '<div class="food-search-option-meta">' + escapeHtml(it.portion) + (mult !== 1 ? ' × ' + formatMultiplierLabel(mult) : '') + ' · P ' + formatGrams(p) + 'g · C ' + formatGrams(c) + 'g · F ' + formatGrams(f) + 'g</div>' +
          '</div>' +
          '<span class="btn btn-primary btn-sm tabular-nums">+ ' + cal + ' kcal</span>' +
        '</button>';
    }
    return html;
  }

  function renderQuickAddResults(query, multiplier) {
    var listEl = global.document.getElementById('qa-search-results');
    if (!listEl || !CalorieLens.FoodDB) return;
    var items = CalorieLens.FoodDB.search(query || '', 24);
    listEl.innerHTML = renderQuickAddFoodRowsHtml(items, multiplier);
  }

  function setQuickAddTab(tabName) {
    var isCustom = tabName === 'custom';
    var searchPanel = global.document.getElementById('qa-panel-search');
    var customPanel = global.document.getElementById('qa-panel-custom');
    if (searchPanel) searchPanel.classList.toggle('hidden', isCustom);
    if (customPanel) customPanel.classList.toggle('hidden', !isCustom);

    var modal = global.document.getElementById('modal-quick-add');
    if (modal) {
      var btns = modal.querySelectorAll('[data-action="qa-switch-tab"]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('is-active', btns[i].getAttribute('data-qa-tab') === (isCustom ? 'custom' : 'search'));
      }
    }
  }

  function openQuickAddModal(opts) {
    var modal = global.document.getElementById('modal-quick-add');
    if (!modal) return;
    var content = modal.querySelector('.modal-content');
    if (!content) return;

    var cfg = opts && typeof opts === 'object' ? opts : {};
    var Nutrition = CalorieLens.Nutrition;
    var dateKey = cfg.dateKey || (Nutrition ? Nutrition.getDateKey() : '');
    var defaultSlot = cfg.defaultSlot || (Nutrition ? Nutrition.getDefaultMealSlot() : 'lunch');
    var editMeal = cfg.editMeal || null;

    if (editMeal) {
      var mealSlot = editMeal.slot || defaultSlot;
      var mealDate = editMeal.dateKey || dateKey;
      var items = Array.isArray(editMeal.items) ? editMeal.items : [];
      var totals = getMealTotals(editMeal);

      var itemsEditorHtml = '';
      if (items.length > 0) {
        var rowsHtml = '';
        for (var idx = 0; idx < items.length; idx++) {
          var item = items[idx];
          rowsHtml +=
            '<div class="food-item-row" data-qa-item-index="' + idx + '">' +
              '<div class="food-item-header">' +
                '<div class="food-item-title-wrap">' +
                  '<div class="food-item-name">' + escapeHtml(item.name) + '</div>' +
                  '<div class="food-item-portion">' + escapeHtml(item.portion || '1 serving') + ' · <span class="js-qa-grams tabular-nums">' + formatGrams(item.grams) + ' g</span></div>' +
                '</div>' +
                '<div style="display:flex;align-items:center;gap:6px;">' +
                  '<span class="food-item-kcal tabular-nums js-qa-kcal">' + nonNegInt(item.calories) + ' kcal</span>' +
                  (items.length > 1
                    ? '<button type="button" class="btn-icon" data-action="qa-edit-remove-item" data-item-index="' + idx + '" aria-label="Remove item" style="width:26px;height:26px;color:var(--accent-danger);">&times;</button>'
                    : '') +
                '</div>' +
              '</div>' +
              '<div class="food-item-controls">' +
                '<label class="label" style="display:inline-flex;align-items:center;gap:6px;">' +
                  '<span>Portion ×</span>' +
                  '<input type="number" class="input custom-multiplier-input tabular-nums" data-action="qa-edit-item-mult" data-item-index="' + idx + '" min="0.1" max="20" step="0.05" value="' + formatMultiplierLabel(item.multiplier || 1) + '">' +
                '</label>' +
                '<div class="food-item-macros tabular-nums js-qa-macros">P ' + formatGrams(item.protein) + 'g · C ' + formatGrams(item.carbs) + 'g · F ' + formatGrams(item.fat) + 'g</div>' +
              '</div>' +
            '</div>';
        }

        itemsEditorHtml =
          '<div style="display:flex;flex-direction:column;gap:8px;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;">' +
              '<span class="label">Meal Items (' + items.length + ')</span>' +
              '<span id="qa-edit-live-total" class="badge badge-high tabular-nums">' + totals.calories + ' kcal total</span>' +
            '</div>' +
            '<div id="qa-edit-items-list" style="display:flex;flex-direction:column;gap:8px;max-height:240px;overflow-y:auto;">' +
              rowsHtml +
            '</div>' +
          '</div>';
      } else {
        itemsEditorHtml =
          '<div class="form-row-3">' +
            '<div class="form-group"><label for="qa-edit-calories" class="label">Calories</label><input type="number" id="qa-edit-calories" class="input tabular-nums" min="0" value="' + totals.calories + '"></div>' +
            '<div class="form-group"><label for="qa-edit-protein" class="label">Protein (g)</label><input type="number" id="qa-edit-protein" class="input tabular-nums" min="0" step="0.1" value="' + formatGrams(totals.protein) + '"></div>' +
            '<div class="form-group"><label for="qa-edit-carbs" class="label">Carbs (g)</label><input type="number" id="qa-edit-carbs" class="input tabular-nums" min="0" step="0.1" value="' + formatGrams(totals.carbs) + '"></div>' +
          '</div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="qa-edit-fat" class="label">Fat (g)</label><input type="number" id="qa-edit-fat" class="input tabular-nums" min="0" step="0.1" value="' + formatGrams(totals.fat) + '"></div>' +
            '<div class="form-group"><label for="qa-edit-fiber" class="label">Fiber (g)</label><input type="number" id="qa-edit-fiber" class="input tabular-nums" min="0" step="0.1" value="' + formatGrams(totals.fiber) + '"></div>' +
          '</div>';
      }

      content.innerHTML =
        '<div class="modal-header">' +
          '<h2 id="modal-quick-add-title" class="modal-title">Edit Meal</h2>' +
          '<button type="button" class="btn-icon" data-modal-close="modal-quick-add" aria-label="Close edit meal">&times;</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<form id="qa-edit-form" data-meal-id="' + escapeHtml(editMeal.id) + '" style="display:flex;flex-direction:column;gap:14px;">' +
            '<div class="form-group">' +
              '<label for="qa-edit-name" class="label">Meal Name</label>' +
              '<input type="text" id="qa-edit-name" class="input" value="' + escapeHtml(editMeal.mealName || '') + '" required>' +
            '</div>' +
            '<div class="form-row">' +
              '<div class="form-group">' +
                '<label for="qa-edit-date" class="label">Date</label>' +
                '<input type="date" id="qa-edit-date" class="input" value="' + escapeHtml(mealDate) + '" required>' +
              '</div>' +
              '<div class="form-group">' +
                '<label for="qa-edit-slot" class="label">Meal Slot</label>' +
                '<select id="qa-edit-slot" class="select">' +
                  '<option value="breakfast"' + (mealSlot === 'breakfast' ? ' selected' : '') + '>Breakfast</option>' +
                  '<option value="lunch"' + (mealSlot === 'lunch' ? ' selected' : '') + '>Lunch</option>' +
                  '<option value="snack"' + (mealSlot === 'snack' ? ' selected' : '') + '>Snack</option>' +
                  '<option value="dinner"' + (mealSlot === 'dinner' ? ' selected' : '') + '>Dinner</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            itemsEditorHtml +
          '</form>' +
        '</div>' +
        '<div class="modal-footer" style="justify-content:space-between;">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="open-meal-in-scanner" data-meal-id="' + escapeHtml(editMeal.id) + '">Open in Full Editor</button>' +
          '<div style="display:flex;gap:8px;">' +
            '<button type="button" class="btn btn-ghost" data-modal-close="modal-quick-add">Cancel</button>' +
            '<button type="button" id="btn-qa-edit-save" class="btn btn-primary" data-action="qa-save-edit">Save Changes</button>' +
          '</div>' +
        '</div>';

      openModalElement('modal-quick-add');
      return;
    }

    var initialFoods = CalorieLens.FoodDB ? CalorieLens.FoodDB.search('', 24) : [];

    content.innerHTML =
      '<div class="modal-header">' +
        '<h2 id="modal-quick-add-title" class="modal-title">Quick Add Food</h2>' +
        '<button type="button" class="btn-icon" data-modal-close="modal-quick-add" aria-label="Close quick add">&times;</button>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="segmented-control" style="align-self:flex-start;">' +
          '<button type="button" class="segmented-btn is-active" data-action="qa-switch-tab" data-qa-tab="search">Search Food DB</button>' +
          '<button type="button" class="segmented-btn" data-action="qa-switch-tab" data-qa-tab="custom">Custom Food</button>' +
        '</div>' +

        '<div class="form-row">' +
          '<div class="form-group">' +
            '<label for="qa-date" class="label">Date</label>' +
            '<input type="date" id="qa-date" class="input" value="' + escapeHtml(dateKey) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label for="qa-slot" class="label">Meal Slot</label>' +
            '<select id="qa-slot" class="select">' +
              '<option value="breakfast"' + (defaultSlot === 'breakfast' ? ' selected' : '') + '>Breakfast</option>' +
              '<option value="lunch"' + (defaultSlot === 'lunch' ? ' selected' : '') + '>Lunch</option>' +
              '<option value="snack"' + (defaultSlot === 'snack' ? ' selected' : '') + '>Snack</option>' +
              '<option value="dinner"' + (defaultSlot === 'dinner' ? ' selected' : '') + '>Dinner</option>' +
            '</select>' +
          '</div>' +
        '</div>' +

        '<div id="qa-panel-search" style="display:flex;flex-direction:column;gap:10px;">' +
          '<div style="display:flex;gap:8px;align-items:center;">' +
            '<input type="search" id="qa-search-input" class="input" placeholder="Search 120+ foods (e.g. Nasi Merah, Salmon, Egg)..." autocomplete="off">' +
            '<select id="qa-multiplier" class="select" style="width:96px;flex-shrink:0;" aria-label="Portion multiplier">' +
              '<option value="0.5">0.5×</option>' +
              '<option value="0.75">0.75×</option>' +
              '<option value="1" selected>1×</option>' +
              '<option value="1.25">1.25×</option>' +
              '<option value="1.5">1.5×</option>' +
              '<option value="2">2×</option>' +
            '</select>' +
          '</div>' +
          '<div id="qa-search-results" style="max-height:280px;overflow-y:auto;border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:4px;">' +
            renderQuickAddFoodRowsHtml(initialFoods, 1) +
          '</div>' +
        '</div>' +

        '<form id="qa-panel-custom" class="hidden" style="display:flex;flex-direction:column;gap:12px;">' +
          '<div class="form-row">' +
            '<div class="form-group">' +
              '<label for="qa-custom-name" class="label">Food / Meal Name</label>' +
              '<input type="text" id="qa-custom-name" class="input" placeholder="e.g. Homemade Smoothie" required>' +
            '</div>' +
            '<div class="form-group">' +
              '<label for="qa-custom-portion" class="label">Portion</label>' +
              '<input type="text" id="qa-custom-portion" class="input" value="1 serving" placeholder="1 bowl (300g)">' +
            '</div>' +
          '</div>' +
          '<div class="form-row-3">' +
            '<div class="form-group"><label for="qa-custom-calories" class="label">Calories (kcal)</label><input type="number" id="qa-custom-calories" class="input tabular-nums" min="0" value="250" required></div>' +
            '<div class="form-group"><label for="qa-custom-protein" class="label">Protein (g)</label><input type="number" id="qa-custom-protein" class="input tabular-nums" min="0" step="0.1" value="15"></div>' +
            '<div class="form-group"><label for="qa-custom-carbs" class="label">Carbs (g)</label><input type="number" id="qa-custom-carbs" class="input tabular-nums" min="0" step="0.1" value="30"></div>' +
          '</div>' +
          '<div class="form-row">' +
            '<div class="form-group"><label for="qa-custom-fat" class="label">Fat (g)</label><input type="number" id="qa-custom-fat" class="input tabular-nums" min="0" step="0.1" value="8"></div>' +
            '<div class="form-group"><label for="qa-custom-fiber" class="label">Fiber (g)</label><input type="number" id="qa-custom-fiber" class="input tabular-nums" min="0" step="0.1" value="3"></div>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">' +
            '<button type="button" class="btn btn-ghost" data-modal-close="modal-quick-add">Cancel</button>' +
            '<button type="submit" id="btn-qa-custom-submit" class="btn btn-primary">Add Meal</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    openModalElement('modal-quick-add');
    var searchInput = global.document.getElementById('qa-search-input');
    if (searchInput) {
      searchInput.focus();
    }
  }

  CalorieLens.UI = {
    escapeHtml: escapeHtml,
    showToast: showToast,
    updateHeaderStatus: updateHeaderStatus,
    setActiveView: setActiveView,
    renderDashboard: renderDashboard,
    renderDashboardSearchResults: renderDashboardSearchResults,
    renderScanner: renderScanner,
    updateScannerItemInPlace: updateScannerItemInPlace,
    renderScannerSearchDropdown: renderScannerSearchDropdown,
    renderProgress: renderProgress,
    renderDietPlan: renderDietPlan,
    renderDietPlanPreview: renderDietPlanPreview,
    openSettingsModal: openSettingsModal,
    closeModal: closeModal,
    openCameraModal: openCameraModal,
    closeCameraModal: closeCameraModal,
    openQuickAddModal: openQuickAddModal,
    renderQuickAddResults: renderQuickAddResults,
    setQuickAddTab: setQuickAddTab
  };
})(window);
