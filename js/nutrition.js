(function (global) {
  'use strict';

  var CalorieLens = global.CalorieLens = global.CalorieLens || {};

  var ACTIVITY_MULTIPLIERS = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9
  };

  var GOAL_ADJUSTMENTS = {
    lose_mild: -250,
    lose_moderate: -500,
    lose_aggressive: -750,
    maintain: 0,
    gain_mild: 250,
    gain_moderate: 450
  };

  var MACRO_PRESETS = {
    balanced: { p: 30, c: 40, f: 30 },
    high_protein: { p: 35, c: 35, f: 30 },
    low_carb: { p: 35, c: 20, f: 45 },
    athletic: { p: 30, c: 50, f: 20 }
  };

  var MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function round1(val) {
    var num = Number(val);
    if (!Number.isFinite(num)) return 0;
    return Number(num.toFixed(1));
  }

  function nonNegFinite(val, fallback) {
    var num = Number(val);
    if (!Number.isFinite(num) || num < 0) return fallback;
    return num;
  }

  /**
   * Mifflin-St Jeor BMR equation.
   */
  function calculateBMR(params) {
    var p = params && typeof params === 'object' ? params : {};
    var weightKg = Number(p.weightKg);
    var heightCm = Number(p.heightCm);
    var age = Number(p.age);

    if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || !Number.isFinite(age)) {
      return 0;
    }
    if (weightKg <= 0 || heightCm <= 0 || age < 0) {
      return 0;
    }

    var sexOffset = p.sex === 'male' ? 5 : -161;
    var raw = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
    return Math.max(0, Math.round(raw));
  }

  /**
   * Total Daily Energy Expenditure based on BMR and activity level.
   */
  function calculateTDEE(profile) {
    var p = profile && typeof profile === 'object' ? profile : {};
    var bmr = calculateBMR(p);
    var multiplier = ACTIVITY_MULTIPLIERS[p.activity] || 1.55;
    return Math.round(bmr * multiplier);
  }

  function normalizeMacroSplit(profile) {
    var p = profile && typeof profile === 'object' ? profile : {};
    var raw = p.macroPreset === 'custom'
      ? (p.customMacros && typeof p.customMacros === 'object' ? p.customMacros : MACRO_PRESETS.high_protein)
      : (MACRO_PRESETS[p.macroPreset] || MACRO_PRESETS.high_protein);

    var mp = nonNegFinite(raw.p, 0);
    var mc = nonNegFinite(raw.c, 0);
    var mf = nonNegFinite(raw.f, 0);
    var sum = mp + mc + mf;

    if (sum <= 0) {
      return { p: 35, c: 35, f: 30 };
    }
    if (Math.abs(sum - 100) > 0.001) {
      mp = (mp / sum) * 100;
      mc = (mc / sum) * 100;
      mf = (mf / sum) * 100;
    }
    return { p: mp, c: mc, f: mf };
  }

  /**
   * Computes daily calorie, macro, fiber, water, and timeline targets.
   */
  function calculateTargets(profile) {
    var p = profile && typeof profile === 'object' ? profile : {};
    var bmr = calculateBMR(p);
    var tdee = calculateTDEE(p);
    var minSafeCalories = p.sex === 'male' ? 1500 : 1200;

    var hasManual = p.manualCalorieTarget !== null &&
      p.manualCalorieTarget !== undefined &&
      p.manualCalorieTarget !== '' &&
      Number.isFinite(Number(p.manualCalorieTarget)) &&
      Number(p.manualCalorieTarget) > 0;

    var targetCalories;
    var isClamped;
    if (hasManual) {
      targetCalories = Math.round(Number(p.manualCalorieTarget));
      isClamped = targetCalories < minSafeCalories;
    } else {
      var goalAdj = Object.prototype.hasOwnProperty.call(GOAL_ADJUSTMENTS, p.goal)
        ? GOAL_ADJUSTMENTS[p.goal]
        : 0;
      var rawTarget = tdee + goalAdj;
      targetCalories = Math.max(minSafeCalories, rawTarget);
      isClamped = rawTarget < minSafeCalories;
    }

    var macros = normalizeMacroSplit(p);
    var proteinG = Math.round((targetCalories * (macros.p / 100)) / 4);
    var carbsG = Math.round((targetCalories * (macros.c / 100)) / 4);
    var fatG = Math.round((targetCalories * (macros.f / 100)) / 9);
    var fiberG = Math.max(20, Math.round((targetCalories / 1000) * 14));

    var customWater = Number(p.waterTargetMl);
    var weightKg = Number(p.weightKg);
    var waterMl = Number.isFinite(customWater) && customWater > 0
      ? Math.round(customWater)
      : Math.round((Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 70) * 35);

    var weeklyRateKg = Number((((targetCalories - tdee) * 7) / 7700).toFixed(2));

    var targetWeightKg = Number(p.targetWeightKg);
    var estimatedWeeksToGoal = null;
    if (
      Number.isFinite(weightKg) && weightKg > 0 &&
      Number.isFinite(targetWeightKg) && targetWeightKg > 0 &&
      targetWeightKg !== weightKg &&
      (targetWeightKg - weightKg) * weeklyRateKg > 0 &&
      Math.abs(weeklyRateKg) > 0
    ) {
      estimatedWeeksToGoal = Math.ceil(Math.abs(targetWeightKg - weightKg) / Math.abs(weeklyRateKg));
    }

    return {
      bmr: bmr,
      tdee: tdee,
      targetCalories: targetCalories,
      minSafeCalories: minSafeCalories,
      isClamped: isClamped,
      proteinG: proteinG,
      carbsG: carbsG,
      fatG: fatG,
      fiberG: fiberG,
      waterMl: waterMl,
      weeklyRateKg: weeklyRateKg,
      estimatedWeeksToGoal: estimatedWeeksToGoal
    };
  }

  /**
   * Scales a food item proportionally from immutable base* values to avoid drift.
   */
  function scaleItem(item, multiplier) {
    if (!item || typeof item !== 'object') return null;

    var rawMult = Number(multiplier);
    var m = Number.isFinite(rawMult) ? Math.max(0, rawMult) : 0;

    var baseGrams = item.baseGrams != null && Number.isFinite(Number(item.baseGrams))
      ? Math.max(0, Number(item.baseGrams))
      : nonNegFinite(item.grams, 0);
    var baseCalories = item.baseCalories != null && Number.isFinite(Number(item.baseCalories))
      ? Math.max(0, Number(item.baseCalories))
      : nonNegFinite(item.calories, 0);
    var baseProtein = item.baseProtein != null && Number.isFinite(Number(item.baseProtein))
      ? Math.max(0, Number(item.baseProtein))
      : nonNegFinite(item.protein, 0);
    var baseCarbs = item.baseCarbs != null && Number.isFinite(Number(item.baseCarbs))
      ? Math.max(0, Number(item.baseCarbs))
      : nonNegFinite(item.carbs, 0);
    var baseFat = item.baseFat != null && Number.isFinite(Number(item.baseFat))
      ? Math.max(0, Number(item.baseFat))
      : nonNegFinite(item.fat, 0);
    var baseFiber = item.baseFiber != null && Number.isFinite(Number(item.baseFiber))
      ? Math.max(0, Number(item.baseFiber))
      : nonNegFinite(item.fiber, 0);

    var scaled = {};
    var keys = Object.keys(item);
    for (var i = 0; i < keys.length; i++) {
      scaled[keys[i]] = item[keys[i]];
    }

    scaled.baseGrams = baseGrams;
    scaled.baseCalories = baseCalories;
    scaled.baseProtein = baseProtein;
    scaled.baseCarbs = baseCarbs;
    scaled.baseFat = baseFat;
    scaled.baseFiber = baseFiber;

    scaled.grams = round1(baseGrams * m);
    scaled.calories = Math.round(baseCalories * m);
    scaled.protein = round1(baseProtein * m);
    scaled.carbs = round1(baseCarbs * m);
    scaled.fat = round1(baseFat * m);
    scaled.fiber = round1(baseFiber * m);
    scaled.multiplier = m;

    return scaled;
  }

  /**
   * Sums calories and macros across an array of food items.
   */
  function sumItems(items) {
    if (!Array.isArray(items) || items.length === 0) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    }

    var calories = 0;
    var protein = 0;
    var carbs = 0;
    var fat = 0;
    var fiber = 0;

    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it || typeof it !== 'object') continue;
      calories += nonNegFinite(it.calories, 0);
      protein += nonNegFinite(it.protein, 0);
      carbs += nonNegFinite(it.carbs, 0);
      fat += nonNegFinite(it.fat, 0);
      fiber += nonNegFinite(it.fiber, 0);
    }

    return {
      calories: Math.round(calories),
      protein: round1(protein),
      carbs: round1(carbs),
      fat: round1(fat),
      fiber: round1(fiber)
    };
  }

  function extractMealTotals(meal) {
    if (!meal || typeof meal !== 'object') {
      return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    }
    if (Array.isArray(meal.items) && meal.items.length > 0) {
      return sumItems(meal.items);
    }
    if (meal.totals && typeof meal.totals === 'object') {
      return {
        calories: Math.round(nonNegFinite(meal.totals.calories, 0)),
        protein: round1(nonNegFinite(meal.totals.protein, 0)),
        carbs: round1(nonNegFinite(meal.totals.carbs, 0)),
        fat: round1(nonNegFinite(meal.totals.fat, 0)),
        fiber: round1(nonNegFinite(meal.totals.fiber, 0))
      };
    }
    return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  }

  /**
   * Sums nutrition totals across an array of meals.
   */
  function sumMeals(meals) {
    if (!Array.isArray(meals) || meals.length === 0) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    }

    var calories = 0;
    var protein = 0;
    var carbs = 0;
    var fat = 0;
    var fiber = 0;

    for (var i = 0; i < meals.length; i++) {
      var t = extractMealTotals(meals[i]);
      calories += t.calories;
      protein += t.protein;
      carbs += t.carbs;
      fat += t.fat;
      fiber += t.fiber;
    }

    return {
      calories: Math.round(calories),
      protein: round1(protein),
      carbs: round1(carbs),
      fat: round1(fat),
      fiber: round1(fiber)
    };
  }

  /**
   * Calculates caloric percentage split for protein, carbs, and fat summing to 100.
   */
  function getMacroPercentages(macros) {
    var m = macros && typeof macros === 'object' ? macros : {};
    var pKcal = nonNegFinite(m.protein, 0) * 4;
    var cKcal = nonNegFinite(m.carbs, 0) * 4;
    var fKcal = nonNegFinite(m.fat, 0) * 9;
    var totalKcal = pKcal + cKcal + fKcal;

    if (totalKcal <= 0) {
      return { proteinPct: 0, carbsPct: 0, fatPct: 0 };
    }

    var proteinPct = Math.round((pKcal / totalKcal) * 100);
    var carbsPct = Math.round((cKcal / totalKcal) * 100);
    var fatPct = Math.round((fKcal / totalKcal) * 100);

    var diff = 100 - (proteinPct + carbsPct + fatPct);
    if (diff !== 0) {
      if (pKcal >= cKcal && pKcal >= fKcal) {
        proteinPct += diff;
      } else if (cKcal >= pKcal && cKcal >= fKcal) {
        carbsPct += diff;
      } else {
        fatPct += diff;
      }
    }

    return {
      proteinPct: proteinPct,
      carbsPct: carbsPct,
      fatPct: fatPct
    };
  }

  /**
   * Formats a local Date into YYYY-MM-DD without UTC conversion.
   */
  function getDateKey(date) {
    var d;
    if (date === undefined || date === null) {
      d = new Date();
    } else if (date instanceof Date) {
      d = date;
    } else if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return date;
    } else {
      d = new Date(date);
    }

    if (Number.isNaN(d.getTime())) {
      d = new Date();
    }

    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd;
  }

  function parseLocalDateKey(dateKey) {
    if (typeof dateKey === 'string') {
      var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
      if (match) {
        return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0);
      }
    }
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
  }

  /**
   * Shifts a YYYY-MM-DD local date key by deltaDays.
   */
  function shiftDateKey(dateKey, deltaDays) {
    var d = parseLocalDateKey(dateKey);
    var delta = Number.isFinite(Number(deltaDays)) ? Math.trunc(Number(deltaDays)) : 0;
    d.setDate(d.getDate() + delta);
    return getDateKey(d);
  }

  function formatShortDateLabel(dateKey) {
    var d = parseLocalDateKey(dateKey);
    return MONTH_NAMES[d.getMonth()] + ' ' + d.getDate();
  }

  /**
   * Suggests the meal slot based on local hour of day.
   */
  function getDefaultMealSlot(date) {
    var d = date instanceof Date ? date : (date !== undefined ? new Date(date) : new Date());
    if (Number.isNaN(d.getTime())) {
      d = new Date();
    }
    var hr = d.getHours();
    if (hr < 11) return 'breakfast';
    if (hr < 15) return 'lunch';
    if (hr < 18) return 'snack';
    return 'dinner';
  }

  /**
   * Computes 14-day series, averages, days on track, and current streak.
   */
  function computeStats(meals, targetCalories, todayKey) {
    var safeToday = todayKey || getDateKey();
    var mealList = Array.isArray(meals) ? meals : [];
    var target = nonNegFinite(targetCalories, 0);

    var byDate = Object.create(null);
    for (var i = 0; i < mealList.length; i++) {
      var m = mealList[i];
      if (!m || typeof m !== 'object') continue;
      var key = (typeof m.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.dateKey))
        ? m.dateKey
        : getDateKey(m.createdAt ? new Date(m.createdAt) : new Date());
      var t = extractMealTotals(m);
      if (!byDate[key]) {
        byDate[key] = { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 };
      }
      byDate[key].calories += t.calories;
      byDate[key].protein += t.protein;
      byDate[key].carbs += t.carbs;
      byDate[key].fat += t.fat;
      byDate[key].count += 1;
    }

    var dailySeries14 = [];
    var daysOnTrack = 0;
    for (var offset = -13; offset <= 0; offset++) {
      var dKey = shiftDateKey(safeToday, offset);
      var entry = byDate[dKey];
      var dayCalories = entry ? Math.round(entry.calories) : 0;
      var dayProtein = entry ? round1(entry.protein) : 0;
      var dayCarbs = entry ? round1(entry.carbs) : 0;
      var dayFat = entry ? round1(entry.fat) : 0;

      dailySeries14.push({
        date: dKey,
        label: formatShortDateLabel(dKey),
        calories: dayCalories,
        protein: dayProtein,
        carbs: dayCarbs,
        fat: dayFat
      });

      if (target > 0 && dayCalories > 0 && Math.abs(dayCalories - target) <= target * 0.15) {
        daysOnTrack += 1;
      }
    }

    var loggedKeys = Object.keys(byDate);
    var totalCaloriesAll = 0;
    var totalProteinAll = 0;
    var loggedDayCount = 0;

    for (var j = 0; j < loggedKeys.length; j++) {
      var dayData = byDate[loggedKeys[j]];
      if (dayData && dayData.count > 0) {
        loggedDayCount += 1;
        totalCaloriesAll += dayData.calories;
        totalProteinAll += dayData.protein;
      }
    }

    var avgCalories = loggedDayCount > 0 ? Math.round(totalCaloriesAll / loggedDayCount) : 0;
    var avgProtein = loggedDayCount > 0 ? round1(totalProteinAll / loggedDayCount) : 0;

    var currentStreak = 0;
    var yesterdayKey = shiftDateKey(safeToday, -1);
    var cursor = null;
    if (byDate[safeToday] && byDate[safeToday].count > 0) {
      cursor = safeToday;
    } else if (byDate[yesterdayKey] && byDate[yesterdayKey].count > 0) {
      cursor = yesterdayKey;
    }

    if (cursor) {
      var guard = 0;
      while (byDate[cursor] && byDate[cursor].count > 0 && guard < 3650) {
        currentStreak += 1;
        cursor = shiftDateKey(cursor, -1);
        guard += 1;
      }
    }

    return {
      dailySeries14: dailySeries14,
      totalMeals: mealList.length,
      avgCalories: avgCalories,
      avgProtein: avgProtein,
      daysOnTrack: daysOnTrack,
      currentStreak: currentStreak
    };
  }

  CalorieLens.Nutrition = {
    ACTIVITY_MULTIPLIERS: ACTIVITY_MULTIPLIERS,
    GOAL_ADJUSTMENTS: GOAL_ADJUSTMENTS,
    MACRO_PRESETS: MACRO_PRESETS,
    calculateBMR: calculateBMR,
    calculateTDEE: calculateTDEE,
    calculateTargets: calculateTargets,
    scaleItem: scaleItem,
    sumItems: sumItems,
    sumMeals: sumMeals,
    getMacroPercentages: getMacroPercentages,
    getDateKey: getDateKey,
    shiftDateKey: shiftDateKey,
    getDefaultMealSlot: getDefaultMealSlot,
    computeStats: computeStats
  };
})(window);
