(function (global) {
  'use strict';

  var CalorieLens = global.CalorieLens = global.CalorieLens || {};
  var STORAGE_KEY = 'calorielens_v1';

  var DEFAULT_STATE = {
    version: 1,
    theme: 'light',
    profile: {
      name: 'My Diet Plan',
      sex: 'male',
      age: 28,
      heightCm: 172,
      weightKg: 76,
      targetWeightKg: 68,
      activity: 'moderate',
      goal: 'lose_moderate',
      macroPreset: 'high_protein',
      customMacros: { p: 35, c: 35, f: 30 },
      manualCalorieTarget: null,
      waterTargetMl: 2500
    },
    settings: {
      provider: 'gemini',
      apiKey: '',
      geminiModel: 'gemini-2.5-flash',
      openaiModel: 'gpt-4o-mini',
      customEndpoint: '',
      customModel: ''
    },
    meals: [],
    waterByDate: {},
    weights: []
  };

  var subscribers = new Set();
  var state = null;

  function isPlainObject(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function cloneJSON(val) {
    return JSON.parse(JSON.stringify(val));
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

  function getTodayKey() {
    if (CalorieLens.Nutrition && typeof CalorieLens.Nutrition.getDateKey === 'function') {
      return CalorieLens.Nutrition.getDateKey();
    }
    var d = new Date();
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function getDefaultSlot() {
    if (CalorieLens.Nutrition && typeof CalorieLens.Nutrition.getDefaultMealSlot === 'function') {
      return CalorieLens.Nutrition.getDefaultMealSlot();
    }
    var hr = new Date().getHours();
    if (hr < 11) return 'breakfast';
    if (hr < 15) return 'lunch';
    if (hr < 18) return 'snack';
    return 'dinner';
  }

  function generateId(prefix) {
    return (prefix || 'id') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }

  function sumMealItems(items) {
    if (CalorieLens.Nutrition && typeof CalorieLens.Nutrition.sumItems === 'function') {
      return CalorieLens.Nutrition.sumItems(items);
    }
    var list = Array.isArray(items) ? items : [];
    var cal = 0, pro = 0, carb = 0, fat = 0, fib = 0;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it || typeof it !== 'object') continue;
      cal += Number(it.calories) || 0;
      pro += Number(it.protein) || 0;
      carb += Number(it.carbs) || 0;
      fat += Number(it.fat) || 0;
      fib += Number(it.fiber) || 0;
    }
    return {
      calories: Math.round(Math.max(0, cal)),
      protein: round1(pro),
      carbs: round1(carb),
      fat: round1(fat),
      fiber: round1(fib)
    };
  }

  function normalizeItem(raw, idx) {
    var it = isPlainObject(raw) ? cloneJSON(raw) : {};
    var grams = round1(it.grams);
    var calories = nonNegInt(it.calories);
    var protein = round1(it.protein);
    var carbs = round1(it.carbs);
    var fat = round1(it.fat);
    var fiber = round1(it.fiber);
    var mult = Number(it.multiplier);

    it.id = typeof it.id === 'string' && it.id ? it.id : generateId('item_' + idx);
    it.name = typeof it.name === 'string' && it.name.trim() ? it.name.trim() : 'Food item';
    it.portion = typeof it.portion === 'string' && it.portion.trim() ? it.portion.trim() : (grams ? grams + 'g' : '1 serving');
    it.grams = grams;
    it.calories = calories;
    it.protein = protein;
    it.carbs = carbs;
    it.fat = fat;
    it.fiber = fiber;
    it.multiplier = Number.isFinite(mult) && mult >= 0 ? mult : 1;

    it.baseGrams = it.baseGrams != null && Number.isFinite(Number(it.baseGrams)) ? round1(it.baseGrams) : grams;
    it.baseCalories = it.baseCalories != null && Number.isFinite(Number(it.baseCalories)) ? nonNegInt(it.baseCalories) : calories;
    it.baseProtein = it.baseProtein != null && Number.isFinite(Number(it.baseProtein)) ? round1(it.baseProtein) : protein;
    it.baseCarbs = it.baseCarbs != null && Number.isFinite(Number(it.baseCarbs)) ? round1(it.baseCarbs) : carbs;
    it.baseFat = it.baseFat != null && Number.isFinite(Number(it.baseFat)) ? round1(it.baseFat) : fat;
    it.baseFiber = it.baseFiber != null && Number.isFinite(Number(it.baseFiber)) ? round1(it.baseFiber) : fiber;

    return it;
  }

  function normalizeMeal(raw) {
    var m = isPlainObject(raw) ? cloneJSON(raw) : {};
    m.id = typeof m.id === 'string' && m.id ? m.id : generateId('meal');
    m.dateKey = typeof m.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.dateKey)
      ? m.dateKey
      : getTodayKey();
    m.slot = typeof m.slot === 'string' && m.slot ? m.slot : getDefaultSlot();
    m.mealName = typeof m.mealName === 'string' && m.mealName.trim() ? m.mealName.trim() : 'Logged Meal';
    m.items = Array.isArray(m.items) ? m.items.filter(isPlainObject).map(normalizeItem) : [];

    if (m.items.length > 0) {
      m.totals = sumMealItems(m.items);
    } else if (isPlainObject(m.totals)) {
      m.totals = {
        calories: nonNegInt(m.totals.calories),
        protein: round1(m.totals.protein),
        carbs: round1(m.totals.carbs),
        fat: round1(m.totals.fat),
        fiber: round1(m.totals.fiber)
      };
    } else {
      m.totals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    }

    m.createdAt = m.createdAt || new Date().toISOString();
    m.source = typeof m.source === 'string' && m.source ? m.source : 'manual';

    if (m.thumbnailDataUrl && m.previewDataUrl) {
      delete m.previewDataUrl;
    }

    return m;
  }

  function normalizeWeights(rawWeights) {
    if (!Array.isArray(rawWeights)) return [];
    var byDate = Object.create(null);
    for (var i = 0; i < rawWeights.length; i++) {
      var entry = rawWeights[i];
      if (!isPlainObject(entry)) continue;
      var date = typeof entry.date === 'string' ? entry.date : (typeof entry.dateKey === 'string' ? entry.dateKey : '');
      var w = Number(entry.weightKg);
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(w) && w > 0) {
        byDate[date] = { date: date, weightKg: Number(w.toFixed(1)) };
      }
    }
    return Object.keys(byDate).sort().map(function (k) { return byDate[k]; });
  }

  function normalizeWater(rawWater) {
    var out = {};
    if (!isPlainObject(rawWater)) return out;
    var keys = Object.keys(rawWater);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      var val = Number(rawWater[k]);
      out[k] = Number.isFinite(val) && val >= 0 ? Math.round(val) : 0;
    }
    return out;
  }

  function normalizeProfile(rawProfile) {
    var def = cloneJSON(DEFAULT_STATE.profile);
    var p = isPlainObject(rawProfile) ? rawProfile : {};
    var merged = Object.assign({}, def, p);
    merged.customMacros = Object.assign({}, def.customMacros, isPlainObject(p.customMacros) ? p.customMacros : {});

    var manual = merged.manualCalorieTarget;
    if (manual === null || manual === undefined || manual === '' || !Number.isFinite(Number(manual)) || Number(manual) <= 0) {
      merged.manualCalorieTarget = null;
    } else {
      merged.manualCalorieTarget = Math.round(Number(manual));
    }

    return merged;
  }

  function normalizeState(raw) {
    var base = cloneJSON(DEFAULT_STATE);
    var r = isPlainObject(raw) ? raw : {};

    return {
      version: 1,
      theme: r.theme === 'dark' ? 'dark' : 'light',
      profile: normalizeProfile(r.profile),
      settings: Object.assign({}, base.settings, isPlainObject(r.settings) ? r.settings : {}),
      meals: Array.isArray(r.meals) ? r.meals.filter(isPlainObject).map(normalizeMeal) : [],
      waterByDate: normalizeWater(r.waterByDate),
      weights: normalizeWeights(r.weights)
    };
  }

  function isQuotaError(err) {
    if (!err) return false;
    return err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014;
  }

  function notify() {
    var snapshot = Array.from(subscribers);
    for (var i = 0; i < snapshot.length; i++) {
      try {
        snapshot[i](state);
      } catch (err) {
        if (global.console && typeof global.console.error === 'function') {
          global.console.error('CalorieLens Store subscriber error:', err);
        }
      }
    }
  }

  function ensureState() {
    if (!state) {
      load();
    }
    return state;
  }

  function load() {
    var parsed = null;
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        parsed = JSON.parse(raw);
      }
    } catch (err) {
      parsed = null;
    }
    state = normalizeState(parsed);
    return state;
  }

  function save() {
    ensureState();
    var json = JSON.stringify(state);
    try {
      global.localStorage.setItem(STORAGE_KEY, json);
    } catch (err) {
      if (!isQuotaError(err)) {
        throw err;
      }

      // Iteratively strip thumbnails from oldest meals first to reclaim quota
      var candidates = [];
      for (var i = 0; i < state.meals.length; i++) {
        var m = state.meals[i];
        if (m && (m.thumbnailDataUrl || m.previewDataUrl)) {
          candidates.push({
            index: i,
            sortKey: (m.dateKey || '') + '|' + String(m.createdAt || '')
          });
        }
      }
      candidates.sort(function (a, b) {
        return a.sortKey < b.sortKey ? -1 : (a.sortKey > b.sortKey ? 1 : a.index - b.index);
      });

      var saved = false;
      var lastErr = err;
      for (var j = 0; j < candidates.length; j++) {
        var meal = state.meals[candidates[j].index];
        delete meal.thumbnailDataUrl;
        delete meal.previewDataUrl;
        try {
          global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          saved = true;
          break;
        } catch (retryErr) {
          lastErr = retryErr;
          if (!isQuotaError(retryErr)) {
            throw retryErr;
          }
        }
      }

      if (!saved) {
        throw lastErr;
      }
    }

    notify();
    return state;
  }

  function getState() {
    return ensureState();
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') {
      return function () {};
    }
    subscribers.add(fn);
    return function () {
      subscribers.delete(fn);
    };
  }

  function updateProfile(patch) {
    ensureState();
    if (!isPlainObject(patch)) return state.profile;
    var nextProfile = Object.assign({}, state.profile, patch);
    if (isPlainObject(patch.customMacros)) {
      nextProfile.customMacros = Object.assign({}, state.profile.customMacros, patch.customMacros);
    }
    state.profile = normalizeProfile(nextProfile);
    save();
    return state.profile;
  }

  function updateSettings(patch) {
    ensureState();
    if (!isPlainObject(patch)) return state.settings;
    state.settings = Object.assign({}, DEFAULT_STATE.settings, state.settings, patch);
    save();
    return state.settings;
  }

  function setTheme(theme) {
    ensureState();
    state.theme = theme === 'dark' ? 'dark' : 'light';
    save();
    return state.theme;
  }

  function addMeal(meal) {
    ensureState();
    var normalized = normalizeMeal(meal);
    state.meals.push(normalized);
    save();
    return normalized;
  }

  function updateMeal(id, patch) {
    ensureState();
    if (!id || !isPlainObject(patch)) return null;
    var idx = -1;
    for (var i = 0; i < state.meals.length; i++) {
      if (state.meals[i] && state.meals[i].id === id) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return null;

    var merged = Object.assign({}, state.meals[idx], cloneJSON(patch), { id: state.meals[idx].id });
    if (merged.items && Array.isArray(merged.items) && merged.items.length > 0 && !isPlainObject(patch.totals)) {
      merged.totals = sumMealItems(merged.items);
    }
    state.meals[idx] = normalizeMeal(merged);
    save();
    return state.meals[idx];
  }

  function deleteMeal(id) {
    ensureState();
    if (!id) return false;
    var before = state.meals.length;
    state.meals = state.meals.filter(function (m) {
      return m && m.id !== id;
    });
    if (state.meals.length === before) return false;
    save();
    return true;
  }

  function duplicateMealToDate(id, dateKey) {
    ensureState();
    var source = null;
    for (var i = 0; i < state.meals.length; i++) {
      if (state.meals[i] && state.meals[i].id === id) {
        source = state.meals[i];
        break;
      }
    }
    if (!source) return null;

    var cloned = cloneJSON(source);
    cloned.id = generateId('meal');
    cloned.createdAt = new Date().toISOString();
    cloned.dateKey = typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
      ? dateKey
      : getTodayKey();
    if (Array.isArray(cloned.items)) {
      cloned.items = cloned.items.map(function (it, idx) {
        it.id = generateId('item_' + idx);
        return it;
      });
    }

    var normalized = normalizeMeal(cloned);
    state.meals.push(normalized);
    save();
    return normalized;
  }

  function getMealsByDate(dateKey) {
    ensureState();
    var key = dateKey || getTodayKey();
    return state.meals.filter(function (m) {
      return m && m.dateKey === key;
    });
  }

  function addWater(dateKey, deltaMl) {
    ensureState();
    var key = typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
      ? dateKey
      : getTodayKey();
    var curr = Number(state.waterByDate[key]) || 0;
    var delta = Number(deltaMl) || 0;
    var next = Math.max(0, Math.round(curr + delta));
    state.waterByDate[key] = next;
    save();
    return next;
  }

  function getWater(dateKey) {
    ensureState();
    var key = typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
      ? dateKey
      : getTodayKey();
    var val = Number(state.waterByDate[key]);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }

  function logWeight(dateKey, weightKg) {
    ensureState();
    var key = typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
      ? dateKey
      : getTodayKey();
    var w = Number(weightKg);
    if (!Number.isFinite(w) || w <= 0) {
      return null;
    }
    var roundedW = Number(w.toFixed(1));
    var entry = null;

    for (var i = 0; i < state.weights.length; i++) {
      if (state.weights[i] && state.weights[i].date === key) {
        state.weights[i].weightKg = roundedW;
        entry = state.weights[i];
        break;
      }
    }
    if (!entry) {
      entry = { date: key, weightKg: roundedW };
      state.weights.push(entry);
    }

    state.weights.sort(function (a, b) {
      return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
    });

    save();
    return entry;
  }

  function deleteWeight(dateKey) {
    ensureState();
    if (!dateKey) return false;
    var before = state.weights.length;
    state.weights = state.weights.filter(function (w) {
      return w && w.date !== dateKey;
    });
    if (state.weights.length === before) return false;
    save();
    return true;
  }

  function getWeights() {
    ensureState();
    return state.weights.slice();
  }

  function hasApiKey() {
    ensureState();
    return Boolean(state.settings && typeof state.settings.apiKey === 'string' && state.settings.apiKey.trim());
  }

  function exportJSON() {
    ensureState();
    return JSON.stringify(state, null, 2);
  }

  function importJSON(str) {
    var parsed;
    if (typeof str === 'string') {
      try {
        parsed = JSON.parse(str);
      } catch (err) {
        throw new Error('Invalid JSON file: ' + err.message);
      }
    } else if (isPlainObject(str)) {
      parsed = str;
    } else {
      throw new Error('Backup data must be a valid JSON string.');
    }

    if (!isPlainObject(parsed)) {
      throw new Error('Invalid CalorieLens backup format: expected a JSON object.');
    }

    var expectedKeys = ['version', 'profile', 'settings', 'meals', 'waterByDate', 'weights'];
    var hasKnownKey = expectedKeys.some(function (k) {
      return Object.prototype.hasOwnProperty.call(parsed, k);
    });
    if (!hasKnownKey) {
      throw new Error('Invalid CalorieLens backup: missing required data sections.');
    }

    if (parsed.meals !== undefined && !Array.isArray(parsed.meals)) {
      throw new Error('Invalid backup format: "meals" must be an array.');
    }
    if (parsed.weights !== undefined && !Array.isArray(parsed.weights)) {
      throw new Error('Invalid backup format: "weights" must be an array.');
    }
    if (parsed.profile !== undefined && !isPlainObject(parsed.profile)) {
      throw new Error('Invalid backup format: "profile" must be an object.');
    }
    if (parsed.settings !== undefined && !isPlainObject(parsed.settings)) {
      throw new Error('Invalid backup format: "settings" must be an object.');
    }
    if (parsed.waterByDate !== undefined && !isPlainObject(parsed.waterByDate)) {
      throw new Error('Invalid backup format: "waterByDate" must be an object.');
    }

    state = normalizeState(parsed);
    save();
    return state;
  }

  function csvCell(value) {
    var str = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function exportCSV() {
    ensureState();
    var headers = ['Date', 'Slot', 'Meal Name', 'Calories', 'Protein(g)', 'Carbs(g)', 'Fat(g)', 'Fiber(g)', 'Source'];
    var rows = [headers.map(csvCell).join(',')];

    var sortedMeals = state.meals.slice().sort(function (a, b) {
      var ka = (a.dateKey || '') + '|' + String(a.createdAt || '');
      var kb = (b.dateKey || '') + '|' + String(b.createdAt || '');
      return ka < kb ? -1 : (ka > kb ? 1 : 0);
    });

    for (var i = 0; i < sortedMeals.length; i++) {
      var m = sortedMeals[i];
      var totals = (Array.isArray(m.items) && m.items.length > 0)
        ? sumMealItems(m.items)
        : (m.totals || { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });

      var row = [
        m.dateKey || '',
        m.slot || '',
        m.mealName || '',
        nonNegInt(totals.calories),
        round1(totals.protein),
        round1(totals.carbs),
        round1(totals.fat),
        round1(totals.fiber),
        m.source || 'manual'
      ];
      rows.push(row.map(csvCell).join(','));
    }

    return rows.join('\n');
  }

  function resetAll() {
    state = cloneJSON(DEFAULT_STATE);
    save();
    return state;
  }

  load();

  CalorieLens.Store = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_STATE: cloneJSON(DEFAULT_STATE),
    load: load,
    save: save,
    getState: getState,
    subscribe: subscribe,
    updateProfile: updateProfile,
    updateSettings: updateSettings,
    setTheme: setTheme,
    addMeal: addMeal,
    updateMeal: updateMeal,
    deleteMeal: deleteMeal,
    duplicateMealToDate: duplicateMealToDate,
    getMealsByDate: getMealsByDate,
    addWater: addWater,
    getWater: getWater,
    logWeight: logWeight,
    deleteWeight: deleteWeight,
    getWeights: getWeights,
    hasApiKey: hasApiKey,
    exportJSON: exportJSON,
    importJSON: importJSON,
    exportCSV: exportCSV,
    resetAll: resetAll
  };
})(window);
