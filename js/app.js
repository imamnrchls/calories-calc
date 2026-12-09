(function (global) {
  'use strict';

  var CalorieLens = (global.CalorieLens = global.CalorieLens || {});

  var activeView = 'dashboard';
  var selectedDateKey = '';
  var rangeDays = 14;
  var scanRequestSeq = 0;
  var fileLoadSeq = 0;
  var planDirty = false;
  var draftProfile = null;

  var scannerState = createEmptyScannerState();

  var cameraState = {
    stream: null,
    facingMode: 'environment'
  };

  var quickEditDraft = {
    mealId: null,
    items: []
  };

  function createEmptyScannerState() {
    return {
      previewDataUrl: '',
      thumbnailDataUrl: '',
      file: null,
      fileName: '',
      sampleMealId: null,
      hint: '',
      isScanning: false,
      analysis: null,
      editingMealId: null
    };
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

  function getStore() { return CalorieLens.Store; }
  function getNutrition() { return CalorieLens.Nutrition; }
  function getFoodDB() { return CalorieLens.FoodDB; }
  function getVision() { return CalorieLens.Vision; }
  function getUI() { return CalorieLens.UI; }

  function getCurrentTargets(profileOverride) {
    var Store = getStore();
    var Nutrition = getNutrition();
    var profile = profileOverride || (Store ? Store.getState().profile : {});
    return Nutrition ? Nutrition.calculateTargets(profile) : {
      bmr: 1650, tdee: 2550, targetCalories: 2050, minSafeCalories: 1500, isClamped: false,
      proteinG: 179, carbsG: 179, fatG: 68, fiberG: 29, waterMl: 2500, weeklyRateKg: -0.45, estimatedWeeksToGoal: 18
    };
  }

  function getActiveModelName(settings) {
    var s = settings || {};
    if (s.provider === 'openai') return s.openaiModel || 'gpt-4o-mini';
    if (s.provider === 'custom') return s.customModel || s.openaiModel || '';
    return s.geminiModel || 'gemini-2.5-flash';
  }

  function syncHeaderStatus(state) {
    var Store = getStore();
    var UI = getUI();
    if (!UI || !state) return;
    var settings = state.settings || {};
    UI.updateHeaderStatus({
      hasApiKey: Store ? Store.hasApiKey() : Boolean(settings.apiKey && settings.apiKey.trim()),
      provider: settings.provider || 'gemini',
      model: getActiveModelName(settings),
      theme: state.theme || 'light'
    });
  }

  function renderActiveView() {
    var Store = getStore();
    var Nutrition = getNutrition();
    var UI = getUI();
    if (!Store || !UI) return;

    var state = Store.getState();
    var targets = getCurrentTargets(state.profile);

    if (activeView === 'dashboard') {
      var meals = Store.getMealsByDate(selectedDateKey);
      var waterMl = Store.getWater(selectedDateKey);
      UI.renderDashboard({
        state: state,
        selectedDateKey: selectedDateKey,
        targets: targets,
        meals: meals,
        waterMl: waterMl
      });
    } else if (activeView === 'scan') {
      UI.renderScanner({
        scannerState: scannerState,
        targets: targets,
        hasApiKey: Store.hasApiKey()
      });
    } else if (activeView === 'progress') {
      var todayKey = Nutrition ? Nutrition.getDateKey() : selectedDateKey;
      var stats = Nutrition
        ? Nutrition.computeStats(state.meals, targets.targetCalories, todayKey)
        : { dailySeries14: [], totalMeals: 0, avgCalories: 0, avgProtein: 0, daysOnTrack: 0, currentStreak: 0 };
      UI.renderProgress({
        state: state,
        targets: targets,
        stats: stats,
        weights: Store.getWeights(),
        rangeDays: rangeDays
      });
    } else if (activeView === 'plan') {
      if (!draftProfile || !planDirty) {
        draftProfile = cloneJSON(state.profile);
      }
      UI.renderDietPlan({
        profile: draftProfile,
        targets: getCurrentTargets(draftProfile)
      });
    }
  }

  function navigateTo(viewName) {
    var valid = viewName === 'scan' || viewName === 'progress' || viewName === 'plan' ? viewName : 'dashboard';
    if (activeView === 'plan' && valid !== 'plan') {
      planDirty = false;
    }
    activeView = valid;
    if (valid === 'plan' && !planDirty) {
      draftProfile = cloneJSON(getStore().getState().profile);
    }
    getUI().setActiveView(valid);
    renderActiveView();
    if (typeof global.scrollTo === 'function') {
      global.scrollTo(0, 0);
    }
  }

  function onStoreUpdate(nextState) {
    syncHeaderStatus(nextState);
    if (activeView === 'plan') {
      if (!planDirty) {
        draftProfile = cloneJSON(nextState.profile);
        renderActiveView();
      }
      return;
    }
    renderActiveView();
  }

  function createItemFromFoodDB(foodItem, multiplier) {
    var mult = Number.isFinite(Number(multiplier)) && Number(multiplier) >= 0 ? Number(multiplier) : 1;
    var baseItem = {
      id: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      name: foodItem.name,
      portion: foodItem.portion || (foodItem.grams ? foodItem.grams + ' g' : '1 serving'),
      grams: round1(foodItem.grams),
      calories: nonNegInt(foodItem.calories),
      protein: round1(foodItem.protein),
      carbs: round1(foodItem.carbs),
      fat: round1(foodItem.fat),
      fiber: round1(foodItem.fiber),
      multiplier: 1,
      baseGrams: round1(foodItem.grams),
      baseCalories: nonNegInt(foodItem.calories),
      baseProtein: round1(foodItem.protein),
      baseCarbs: round1(foodItem.carbs),
      baseFat: round1(foodItem.fat),
      baseFiber: round1(foodItem.fiber)
    };
    var Nutrition = getNutrition();
    return Nutrition && mult !== 1 ? Nutrition.scaleItem(baseItem, mult) : baseItem;
  }

  /* ------------------------------------------------------------------------
     Scanner Actions
     ------------------------------------------------------------------------ */
  function isImageFile(file) {
    if (!file) return false;
    if (file.type && file.type.indexOf('image/') === 0) return true;
    return /\.(png|jpe?g|webp|gif|bmp|heic|svg)$/i.test(file.name || '');
  }

  async function handleScannerFile(file) {
    var UI = getUI();
    var Vision = getVision();
    if (!isImageFile(file)) {
      UI.showToast('Please choose a valid image file (JPG, PNG, or WebP).', 'error');
      return;
    }

    var seq = ++fileLoadSeq;
    scanRequestSeq += 1;

    try {
      var compressed = await Vision.compressImage(file);
      if (seq !== fileLoadSeq) return;

      scannerState.file = file;
      scannerState.fileName = file.name || '';
      scannerState.sampleMealId = null;
      scannerState.editingMealId = null;
      scannerState.isScanning = false;
      scannerState.analysis = null;
      scannerState.previewDataUrl = compressed.dataUrl;
      scannerState.thumbnailDataUrl = compressed.thumbnailDataUrl;

      renderActiveView();
    } catch (err) {
      if (seq !== fileLoadSeq) return;
      UI.showToast(err && err.message ? err.message : 'Could not load image.', 'error');
    }
  }

  async function runScanAnalysis() {
    var Store = getStore();
    var Vision = getVision();
    var Nutrition = getNutrition();
    var UI = getUI();

    if (!scannerState.previewDataUrl && !scannerState.file && !scannerState.sampleMealId) {
      UI.showToast('Select, capture, or paste a meal photo first.', 'warn');
      return;
    }

    var reqId = ++scanRequestSeq;
    scannerState.isScanning = true;
    renderActiveView();

    var state = Store.getState();
    var targets = getCurrentTargets(state.profile);

    try {
      var result = await Vision.analyzePhoto({
        file: scannerState.file,
        dataUrl: scannerState.previewDataUrl,
        sampleMealId: scannerState.sampleMealId,
        hint: scannerState.hint,
        settings: state.settings,
        profile: state.profile,
        targets: targets
      });

      if (reqId !== scanRequestSeq) return;

      var prevAnalysis = scannerState.analysis;
      var slot = result.defaultSlot || (prevAnalysis && prevAnalysis.slot) || (Nutrition ? Nutrition.getDefaultMealSlot() : 'lunch');
      var dateKey = (prevAnalysis && prevAnalysis.dateKey) || selectedDateKey || (Nutrition ? Nutrition.getDateKey() : '');

      scannerState.isScanning = false;
      if (result.previewDataUrl) scannerState.previewDataUrl = result.previewDataUrl;
      if (result.thumbnailDataUrl) scannerState.thumbnailDataUrl = result.thumbnailDataUrl;

      scannerState.analysis = {
        mealName: result.mealName || 'Analyzed Meal',
        confidence: result.confidence || 'medium',
        slot: slot,
        dateKey: dateKey,
        items: Array.isArray(result.items) ? result.items : [],
        totals: result.totals || (Nutrition ? Nutrition.sumItems(result.items) : { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }),
        healthNotes: result.healthNotes || '',
        warnings: Array.isArray(result.warnings) ? result.warnings : [],
        source: result.source || (Store.hasApiKey() ? 'ai' : 'demo')
      };

      renderActiveView();
    } catch (err) {
      if (reqId !== scanRequestSeq) return;
      scannerState.isScanning = false;
      renderActiveView();
      UI.showToast(err && err.message ? err.message : 'Meal analysis failed. Please try again.', 'error');
    }
  }

  function loadSampleMeal(sampleId) {
    var FoodDB = getFoodDB();
    var sample = FoodDB ? FoodDB.getById(sampleId) : null;
    if (!sample) return;

    scannerState.file = null;
    scannerState.fileName = '';
    scannerState.sampleMealId = sample.id;
    scannerState.editingMealId = null;
    scannerState.analysis = null;
    scannerState.previewDataUrl = sample.imageDataUrl || '';
    scannerState.thumbnailDataUrl = sample.imageDataUrl || '';

    runScanAnalysis();
  }

  function setScannerItemMultiplier(index, multiplier, skipFullRender) {
    if (!scannerState.analysis || !Array.isArray(scannerState.analysis.items)) return;
    var item = scannerState.analysis.items[index];
    if (!item) return;

    var Nutrition = getNutrition();
    var scaled = Nutrition ? Nutrition.scaleItem(item, multiplier) : item;
    if (!scaled) return;

    scannerState.analysis.items[index] = scaled;
    scannerState.analysis.totals = Nutrition ? Nutrition.sumItems(scannerState.analysis.items) : scannerState.analysis.totals;

    if (skipFullRender) {
      getUI().updateScannerItemInPlace(
        index,
        scaled,
        scannerState.analysis.totals,
        getCurrentTargets(),
        Boolean(scannerState.editingMealId)
      );
    } else {
      renderActiveView();
    }
  }

  function saveScannerMeal() {
    var Store = getStore();
    var Nutrition = getNutrition();
    var UI = getUI();
    var analysis = scannerState.analysis;

    if (!analysis || !Array.isArray(analysis.items) || analysis.items.length === 0) {
      UI.showToast('Add at least one food item before saving.', 'warn');
      return;
    }

    var nameInput = global.document.getElementById('scan-meal-name');
    var slotSelect = global.document.getElementById('scan-meal-slot');
    var dateInput = global.document.getElementById('scan-meal-date');

    var mealName = (nameInput ? nameInput.value : analysis.mealName || '').trim() || 'Logged Meal';
    var slot = slotSelect ? slotSelect.value : (analysis.slot || 'lunch');
    var dateKey = dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.value)
      ? dateInput.value
      : (analysis.dateKey || selectedDateKey || (Nutrition ? Nutrition.getDateKey() : ''));

    var totals = Nutrition ? Nutrition.sumItems(analysis.items) : analysis.totals;

    var payload = {
      dateKey: dateKey,
      slot: slot,
      mealName: mealName,
      items: cloneJSON(analysis.items),
      totals: totals,
      source: analysis.source || 'manual',
      confidence: analysis.confidence || 'medium',
      healthNotes: analysis.healthNotes || ''
    };

    if (scannerState.thumbnailDataUrl) {
      payload.thumbnailDataUrl = scannerState.thumbnailDataUrl;
    }

    try {
      selectedDateKey = dateKey;
      if (scannerState.editingMealId) {
        Store.updateMeal(scannerState.editingMealId, payload);
        UI.showToast('Updated "' + mealName + '" (' + totals.calories + ' kcal)', 'success');
      } else {
        Store.addMeal(payload);
        UI.showToast('Logged "' + mealName + '" (' + totals.calories + ' kcal)', 'success');
      }

      scannerState = createEmptyScannerState();
      scanRequestSeq += 1;
      navigateTo('dashboard');
    } catch (err) {
      UI.showToast(err && err.message ? err.message : 'Could not save meal to local storage.', 'error');
    }
  }

  function loadMealIntoScanner(meal) {
    if (!meal) return;
    var Nutrition = getNutrition();
    var items = Array.isArray(meal.items) && meal.items.length > 0
      ? cloneJSON(meal.items)
      : [{
          id: 'item_' + Date.now(),
          name: meal.mealName || 'Logged Meal',
          portion: '1 serving',
          grams: 100,
          calories: nonNegInt(meal.totals && meal.totals.calories),
          protein: round1(meal.totals && meal.totals.protein),
          carbs: round1(meal.totals && meal.totals.carbs),
          fat: round1(meal.totals && meal.totals.fat),
          fiber: round1(meal.totals && meal.totals.fiber),
          multiplier: 1,
          baseGrams: 100,
          baseCalories: nonNegInt(meal.totals && meal.totals.calories),
          baseProtein: round1(meal.totals && meal.totals.protein),
          baseCarbs: round1(meal.totals && meal.totals.carbs),
          baseFat: round1(meal.totals && meal.totals.fat),
          baseFiber: round1(meal.totals && meal.totals.fiber)
        }];

    var thumb = meal.thumbnailDataUrl || meal.previewDataUrl || '';
    scannerState = {
      previewDataUrl: thumb,
      thumbnailDataUrl: thumb,
      file: null,
      fileName: '',
      sampleMealId: null,
      hint: '',
      isScanning: false,
      editingMealId: meal.id,
      analysis: {
        mealName: meal.mealName || 'Logged Meal',
        confidence: meal.confidence || 'high',
        slot: meal.slot || 'lunch',
        dateKey: meal.dateKey || selectedDateKey,
        items: items,
        totals: Nutrition ? Nutrition.sumItems(items) : meal.totals,
        healthNotes: meal.healthNotes || '',
        warnings: [],
        source: meal.source || 'manual'
      }
    };

    navigateTo('scan');
  }

  /* ------------------------------------------------------------------------
     Camera Controls
     ------------------------------------------------------------------------ */
  function stopCameraStream() {
    if (cameraState.stream) {
      var tracks = typeof cameraState.stream.getTracks === 'function' ? cameraState.stream.getTracks() : [];
      for (var i = 0; i < tracks.length; i++) {
        try {
          tracks[i].stop();
        } catch (err) {
          // ignore track stop error
        }
      }
      cameraState.stream = null;
    }
    var video = global.document.getElementById('camera-video');
    if (video) {
      video.srcObject = null;
    }
  }

  function showCameraError(msg) {
    var statusEl = global.document.getElementById('camera-status-msg');
    if (statusEl) {
      statusEl.textContent = msg;
      statusEl.classList.remove('hidden');
    }
    var captureBtn = global.document.getElementById('btn-camera-capture');
    if (captureBtn) captureBtn.disabled = true;
  }

  async function startCameraStream(facingMode) {
    stopCameraStream();

    var captureBtn = global.document.getElementById('btn-camera-capture');
    if (captureBtn) captureBtn.disabled = true;

    var statusEl = global.document.getElementById('camera-status-msg');
    if (statusEl) {
      statusEl.classList.add('hidden');
      statusEl.textContent = '';
    }

    if (!global.navigator || !global.navigator.mediaDevices || typeof global.navigator.mediaDevices.getUserMedia !== 'function') {
      showCameraError('Camera access is not available in this browser or context. Try uploading a photo instead.');
      return;
    }

    var stream = null;
    try {
      stream = await global.navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode || 'environment' } },
        audio: false
      });
    } catch (err) {
      if (err && (err.name === 'OverconstrainedError' || err.name === 'NotFoundError')) {
        try {
          stream = await global.navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch (fallbackErr) {
          showCameraError('Unable to access camera: ' + (fallbackErr.message || 'Permission denied or no camera found.'));
          return;
        }
      } else {
        showCameraError('Unable to access camera: ' + (err && err.message ? err.message : 'Permission denied.'));
        return;
      }
    }

    var modal = global.document.getElementById('modal-camera');
    if (!modal || modal.classList.contains('hidden')) {
      var orphanTracks = typeof stream.getTracks === 'function' ? stream.getTracks() : [];
      for (var i = 0; i < orphanTracks.length; i++) {
        orphanTracks[i].stop();
      }
      return;
    }

    cameraState.stream = stream;
    var video = global.document.getElementById('camera-video');
    if (video) {
      video.srcObject = stream;
      try {
        await video.play();
      } catch (playErr) {
        // Autoplay attribute handles playback on most browsers
      }
    }
    if (captureBtn) captureBtn.disabled = false;
  }

  function closeCameraSafe() {
    stopCameraStream();
    getUI().closeCameraModal();
  }

  function captureCameraSnapshot() {
    var UI = getUI();
    var video = global.document.getElementById('camera-video');
    if (!video || !video.videoWidth || !video.videoHeight) {
      UI.showToast('Camera stream is not ready yet.', 'warn');
      return;
    }

    var canvas = global.document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      closeCameraSafe();
      UI.showToast('Canvas capture is unavailable.', 'error');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    var dataUrl = canvas.toDataURL('image/jpeg', 0.9);

    closeCameraSafe();

    scannerState.file = null;
    scannerState.fileName = 'camera-capture.jpg';
    scannerState.sampleMealId = null;
    scannerState.editingMealId = null;
    scannerState.analysis = null;
    scannerState.previewDataUrl = dataUrl;
    scannerState.thumbnailDataUrl = dataUrl;

    runScanAnalysis();
  }

  /* ------------------------------------------------------------------------
     Diet Plan & Backups
     ------------------------------------------------------------------------ */
  function readDietPlanForm() {
    var form = global.document.getElementById('diet-plan-form');
    if (!form) return draftProfile || cloneJSON(getStore().getState().profile);

    var base = draftProfile ? cloneJSON(draftProfile) : cloneJSON(getStore().getState().profile);
    var getVal = function (id) {
      var el = global.document.getElementById(id);
      return el ? el.value : '';
    };

    base.name = getVal('plan-name').trim() || 'My Diet Plan';
    base.sex = getVal('plan-sex') === 'female' ? 'female' : 'male';
    base.age = Number(getVal('plan-age')) || base.age;
    base.heightCm = Number(getVal('plan-height')) || base.heightCm;
    base.weightKg = Number(getVal('plan-weight')) || base.weightKg;

    var targetW = getVal('plan-target-weight').trim();
    base.targetWeightKg = targetW !== '' && Number.isFinite(Number(targetW)) && Number(targetW) > 0
      ? Number(targetW)
      : base.weightKg;

    base.activity = getVal('plan-activity') || 'moderate';
    base.goal = getVal('plan-goal') || 'lose_moderate';
    base.macroPreset = getVal('plan-macro-preset') || 'high_protein';

    base.customMacros = {
      p: Math.max(0, Number(getVal('plan-macro-p')) || 0),
      c: Math.max(0, Number(getVal('plan-macro-c')) || 0),
      f: Math.max(0, Number(getVal('plan-macro-f')) || 0)
    };

    var manualRaw = getVal('plan-manual-calories').trim();
    base.manualCalorieTarget = manualRaw !== '' && Number.isFinite(Number(manualRaw)) && Number(manualRaw) > 0
      ? Math.round(Number(manualRaw))
      : null;

    var waterRaw = Number(getVal('plan-water-target'));
    base.waterTargetMl = Number.isFinite(waterRaw) && waterRaw > 0 ? Math.round(waterRaw) : 2500;

    return base;
  }

  function downloadTextFile(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = global.URL.createObjectURL(blob);
    var a = global.document.createElement('a');
    a.href = url;
    a.download = filename;
    global.document.body.appendChild(a);
    a.click();
    global.document.body.removeChild(a);
    global.setTimeout(function () {
      global.URL.revokeObjectURL(url);
    }, 1000);
  }

  /* ------------------------------------------------------------------------
     Settings Modal Helpers
     ------------------------------------------------------------------------ */
  function readSettingsModalValues() {
    var providerEl = global.document.getElementById('settings-provider');
    var keyEl = global.document.getElementById('settings-api-key');
    var geminiEl = global.document.getElementById('settings-gemini-model');
    var openaiEl = global.document.getElementById('settings-openai-model');
    var endpointEl = global.document.getElementById('settings-custom-endpoint');
    var customModelEl = global.document.getElementById('settings-custom-model');

    return {
      provider: providerEl ? providerEl.value : 'gemini',
      apiKey: keyEl ? keyEl.value.trim() : '',
      geminiModel: geminiEl && geminiEl.value.trim() ? geminiEl.value.trim() : 'gemini-2.5-flash',
      openaiModel: openaiEl && openaiEl.value.trim() ? openaiEl.value.trim() : 'gpt-4o-mini',
      customEndpoint: endpointEl ? endpointEl.value.trim() : '',
      customModel: customModelEl ? customModelEl.value.trim() : ''
    };
  }

  function syncSettingsProviderVisibility(provider) {
    var g = global.document.getElementById('settings-gemini-group');
    var o = global.document.getElementById('settings-openai-group');
    var c = global.document.getElementById('settings-custom-group');
    if (g) g.classList.toggle('hidden', provider !== 'gemini');
    if (o) o.classList.toggle('hidden', provider !== 'openai');
    if (c) c.classList.toggle('hidden', provider !== 'custom');
  }

  async function handleTestConnection() {
    var Vision = getVision();
    var btn = global.document.getElementById('btn-test-connection');
    var resultEl = global.document.getElementById('settings-test-result');
    var settings = readSettingsModalValues();

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Testing...';
    }
    if (resultEl) {
      resultEl.className = 'callout callout-info';
      resultEl.textContent = 'Testing connection to AI provider...';
      resultEl.classList.remove('hidden');
    }

    try {
      var res = await Vision.testConnection(settings);
      if (resultEl) {
        resultEl.className = 'callout callout-info';
        resultEl.textContent = res.message || 'Connection verified!';
      }
    } catch (err) {
      if (resultEl) {
        resultEl.className = 'callout callout-danger';
        resultEl.textContent = err && err.message ? err.message : 'Connection failed.';
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Test Connection';
      }
    }
  }

  /* ------------------------------------------------------------------------
     Quick Add / Edit Meal Modal Helpers
     ------------------------------------------------------------------------ */
  function saveQuickEditMeal() {
    var Store = getStore();
    var Nutrition = getNutrition();
    var UI = getUI();
    var form = global.document.getElementById('qa-edit-form');
    if (!form) return;

    var mealId = form.getAttribute('data-meal-id');
    var nameEl = global.document.getElementById('qa-edit-name');
    var dateEl = global.document.getElementById('qa-edit-date');
    var slotEl = global.document.getElementById('qa-edit-slot');

    var mealName = nameEl && nameEl.value.trim() ? nameEl.value.trim() : 'Logged Meal';
    var dateKey = dateEl && /^\d{4}-\d{2}-\d{2}$/.test(dateEl.value) ? dateEl.value : selectedDateKey;
    var slot = slotEl ? slotEl.value : 'lunch';

    var patch = {
      mealName: mealName,
      dateKey: dateKey,
      slot: slot
    };

    if (quickEditDraft.mealId === mealId && Array.isArray(quickEditDraft.items) && quickEditDraft.items.length > 0) {
      patch.items = cloneJSON(quickEditDraft.items);
      patch.totals = Nutrition ? Nutrition.sumItems(patch.items) : undefined;
    } else {
      var calEl = global.document.getElementById('qa-edit-calories');
      var proEl = global.document.getElementById('qa-edit-protein');
      var carbEl = global.document.getElementById('qa-edit-carbs');
      var fatEl = global.document.getElementById('qa-edit-fat');
      var fibEl = global.document.getElementById('qa-edit-fiber');
      patch.totals = {
        calories: nonNegInt(calEl ? calEl.value : 0),
        protein: round1(proEl ? proEl.value : 0),
        carbs: round1(carbEl ? carbEl.value : 0),
        fat: round1(fatEl ? fatEl.value : 0),
        fiber: round1(fibEl ? fibEl.value : 0)
      };
    }

    try {
      selectedDateKey = dateKey;
      Store.updateMeal(mealId, patch);
      quickEditDraft = { mealId: null, items: [] };
      UI.closeModal('modal-quick-add');
      renderActiveView();
      UI.showToast('Updated "' + mealName + '"', 'success');
    } catch (err) {
      UI.showToast(err && err.message ? err.message : 'Failed to update meal.', 'error');
    }
  }

  function updateQuickEditItemMultiplier(idx, mult, normalizeInput) {
    if (!Array.isArray(quickEditDraft.items) || !quickEditDraft.items[idx]) return;
    var Nutrition = getNutrition();
    var scaled = Nutrition ? Nutrition.scaleItem(quickEditDraft.items[idx], mult) : quickEditDraft.items[idx];
    quickEditDraft.items[idx] = scaled;

    var row = global.document.querySelector('#qa-edit-items-list [data-qa-item-index="' + idx + '"]');
    if (row) {
      var gramsEl = row.querySelector('.js-qa-grams');
      var kcalEl = row.querySelector('.js-qa-kcal');
      var macrosEl = row.querySelector('.js-qa-macros');
      if (gramsEl) gramsEl.textContent = scaled.grams + ' g';
      if (kcalEl) kcalEl.textContent = scaled.calories + ' kcal';
      if (macrosEl) macrosEl.textContent = 'P ' + scaled.protein + 'g · C ' + scaled.carbs + 'g · F ' + scaled.fat + 'g';
      if (normalizeInput) {
        var inp = row.querySelector('[data-action="qa-edit-item-mult"]');
        if (inp) inp.value = String(Number(scaled.multiplier.toFixed(2)));
      }
    }

    var totalBadge = global.document.getElementById('qa-edit-live-total');
    if (totalBadge && Nutrition) {
      var totals = Nutrition.sumItems(quickEditDraft.items);
      totalBadge.textContent = totals.calories + ' kcal total';
    }
  }

  /* ------------------------------------------------------------------------
     Modal & Global Event Binding
     ------------------------------------------------------------------------ */
  function closeTopmostModal() {
    var UI = getUI();
    var cameraModal = global.document.getElementById('modal-camera');
    if (cameraModal && !cameraModal.classList.contains('hidden')) {
      closeCameraSafe();
      return true;
    }
    var modalIds = ['modal-quick-add', 'modal-settings'];
    for (var i = 0; i < modalIds.length; i++) {
      var m = global.document.getElementById(modalIds[i]);
      if (m && !m.classList.contains('hidden')) {
        UI.closeModal(modalIds[i]);
        return true;
      }
    }
    return false;
  }

  function findMealById(mealId) {
    var meals = getStore().getState().meals || [];
    for (var i = 0; i < meals.length; i++) {
      if (meals[i] && meals[i].id === mealId) return meals[i];
    }
    return null;
  }

  function bindGlobalEvents() {
    var doc = global.document;
    var Store = getStore();
    var Nutrition = getNutrition();
    var FoodDB = getFoodDB();
    var UI = getUI();

    // Global delegated clicks
    doc.addEventListener('click', function (e) {
      var target = e.target;

      // Close modal via backdrop click
      if (target && target.classList && target.classList.contains('modal-backdrop')) {
        if (target.id === 'modal-camera') {
          closeCameraSafe();
        } else {
          UI.closeModal(target.id);
        }
        return;
      }

      // Close modal via [data-modal-close]
      var closeTrigger = target.closest ? target.closest('[data-modal-close]') : null;
      if (closeTrigger) {
        var modalId = closeTrigger.getAttribute('data-modal-close');
        if (modalId === 'modal-camera') {
          closeCameraSafe();
        } else {
          UI.closeModal(modalId);
        }
        return;
      }

      // Close scanner search dropdown when clicking outside .food-search-wrap
      var dropdown = doc.getElementById('scan-food-search-results');
      if (dropdown && !dropdown.classList.contains('hidden')) {
        if (!target.closest || !target.closest('.food-search-wrap')) {
          dropdown.classList.add('hidden');
        }
      }

      // Close dashboard search dropdown when clicking outside .dash-search-wrap
      var dashDropdown = doc.getElementById('dash-search-results');
      if (dashDropdown && !dashDropdown.classList.contains('hidden')) {
        if (!target.closest || !target.closest('.dash-search-wrap')) {
          dashDropdown.classList.add('hidden');
        }
      }

      // Navigation tabs, CTAs & brand link
      var navEl = target.closest ? target.closest('[data-view]') : null;
      if (navEl) {
        var targetView = navEl.getAttribute('data-view');
        if (targetView) {
          e.preventDefault();
          navigateTo(targetView);
          return;
        }
      }

      // Header buttons
      if (target.closest && target.closest('#btn-theme-toggle')) {
        var currTheme = Store.getState().theme;
        Store.setTheme(currTheme === 'dark' ? 'light' : 'dark');
        return;
      }
      if (target.closest && (target.closest('#btn-api-status') || target.closest('#btn-open-settings'))) {
        UI.openSettingsModal(Store.getState().settings);
        return;
      }

      // Camera capture button
      if (target.closest && target.closest('#btn-camera-capture')) {
        captureCameraSnapshot();
        return;
      }

      // Scanner dropzone click
      var dropzone = target.closest ? target.closest('#scan-dropzone') : null;
      if (dropzone) {
        var fi = doc.getElementById('scan-file-input');
        if (fi) fi.click();
        return;
      }

      // Action dispatcher
      var actionEl = target.closest ? target.closest('[data-action]') : null;
      if (!actionEl) return;

      var action = actionEl.getAttribute('data-action');
      switch (action) {
        case 'date-select': {
          var pickedDate = actionEl.getAttribute('data-date');
          if (pickedDate && /^\d{4}-\d{2}-\d{2}$/.test(pickedDate)) {
            selectedDateKey = pickedDate;
            renderActiveView();
          }
          break;
        }
        case 'week-prev':
          selectedDateKey = Nutrition.shiftDateKey(selectedDateKey, -7);
          renderActiveView();
          break;
        case 'week-next':
          selectedDateKey = Nutrition.shiftDateKey(selectedDateKey, 7);
          renderActiveView();
          break;
        case 'date-prev':
          selectedDateKey = Nutrition.shiftDateKey(selectedDateKey, -1);
          renderActiveView();
          break;
        case 'date-next':
          selectedDateKey = Nutrition.shiftDateKey(selectedDateKey, 1);
          renderActiveView();
          break;
        case 'date-today':
          selectedDateKey = Nutrition.getDateKey();
          renderActiveView();
          break;
        case 'dash-quick-log': {
          var dashFoodId = actionEl.getAttribute('data-food-id');
          var dashFood = FoodDB ? FoodDB.getById(dashFoodId) : null;
          if (!dashFood) break;

          var dashSlot = Nutrition ? Nutrition.getDefaultMealSlot() : 'lunch';
          var dashItem = createItemFromFoodDB(dashFood, 1);
          var dashTotals = Nutrition ? Nutrition.sumItems([dashItem]) : {
            calories: dashItem.calories,
            protein: dashItem.protein,
            carbs: dashItem.carbs,
            fat: dashItem.fat,
            fiber: dashItem.fiber
          };

          var dashSearchInput = doc.getElementById('dash-search-input');
          if (dashSearchInput) dashSearchInput.value = '';
          var dashDd = doc.getElementById('dash-search-results');
          if (dashDd) dashDd.classList.add('hidden');

          Store.addMeal({
            dateKey: selectedDateKey,
            slot: dashSlot,
            mealName: dashItem.name,
            items: [dashItem],
            totals: dashTotals,
            source: 'manual'
          });

          UI.showToast('Logged "' + dashItem.name + '" (' + dashTotals.calories + ' kcal)', 'success');
          break;
        }
        case 'water-delta': {
          var delta = Number(actionEl.getAttribute('data-delta')) || 0;
          Store.addWater(selectedDateKey, delta);
          break;
        }
        case 'water-set': {
          var targetMl = Number(actionEl.getAttribute('data-ml')) || 0;
          var currentMl = Store.getWater(selectedDateKey);
          var diff = currentMl === targetMl ? -250 : targetMl - currentMl;
          Store.addWater(selectedDateKey, diff);
          break;
        }
        case 'go-scan':
          navigateTo('scan');
          break;
        case 'open-quick-add': {
          var slot = actionEl.getAttribute('data-slot') || Nutrition.getDefaultMealSlot();
          quickEditDraft = { mealId: null, items: [] };
          UI.openQuickAddModal({ dateKey: selectedDateKey, defaultSlot: slot });
          break;
        }
        case 'edit-meal': {
          var editId = actionEl.getAttribute('data-meal-id');
          var mealToEdit = findMealById(editId);
          if (!mealToEdit) return;
          quickEditDraft = {
            mealId: mealToEdit.id,
            items: Array.isArray(mealToEdit.items) ? cloneJSON(mealToEdit.items) : []
          };
          UI.openQuickAddModal({ dateKey: selectedDateKey, editMeal: mealToEdit });
          break;
        }
        case 'duplicate-meal': {
          var dupId = actionEl.getAttribute('data-meal-id');
          var dupMeal = Store.duplicateMealToDate(dupId, Nutrition.getDateKey());
          if (dupMeal) {
            UI.showToast('Duplicated "' + dupMeal.mealName + '" to Today', 'success');
          }
          break;
        }
        case 'delete-meal': {
          var delId = actionEl.getAttribute('data-meal-id');
          var delMeal = findMealById(delId);
          if (Store.deleteMeal(delId)) {
            UI.showToast('Deleted "' + (delMeal ? delMeal.mealName : 'meal') + '"', 'info');
          }
          break;
        }
        case 'open-settings':
          UI.openSettingsModal(Store.getState().settings);
          break;
        case 'scan-choose-photo': {
          var fileInput = doc.getElementById('scan-file-input');
          if (fileInput) fileInput.click();
          break;
        }
        case 'scan-open-camera':
          UI.openCameraModal();
          startCameraStream(cameraState.facingMode);
          break;
        case 'camera-switch':
          cameraState.facingMode = cameraState.facingMode === 'environment' ? 'user' : 'environment';
          startCameraStream(cameraState.facingMode);
          break;
        case 'scan-clear-image':
          scanRequestSeq += 1;
          fileLoadSeq += 1;
          scannerState = createEmptyScannerState();
          renderActiveView();
          break;
        case 'scan-analyze':
          runScanAnalysis();
          break;
        case 'load-sample':
          loadSampleMeal(actionEl.getAttribute('data-sample-id'));
          break;
        case 'scan-set-mult': {
          var idx = Number(actionEl.getAttribute('data-item-index'));
          var mult = Number(actionEl.getAttribute('data-mult'));
          if (Number.isInteger(idx) && Number.isFinite(mult)) {
            setScannerItemMultiplier(idx, mult, false);
          }
          break;
        }
        case 'scan-remove-item': {
          var remIdx = Number(actionEl.getAttribute('data-item-index'));
          if (scannerState.analysis && Array.isArray(scannerState.analysis.items) && Number.isInteger(remIdx)) {
            scannerState.analysis.items.splice(remIdx, 1);
            scannerState.analysis.totals = Nutrition.sumItems(scannerState.analysis.items);
            renderActiveView();
          }
          break;
        }
        case 'scan-add-db-item': {
          var foodId = actionEl.getAttribute('data-food-id');
          var food = FoodDB ? FoodDB.getById(foodId) : null;
          if (food && scannerState.analysis) {
            var added = createItemFromFoodDB(food, 1);
            scannerState.analysis.items.push(added);
            scannerState.analysis.totals = Nutrition.sumItems(scannerState.analysis.items);
            renderActiveView();
            UI.showToast('Added ' + added.name, 'success');
          }
          break;
        }
        case 'scan-toggle-custom-item': {
          var cForm = doc.getElementById('scan-custom-item-form');
          if (cForm) cForm.classList.toggle('hidden');
          break;
        }
        case 'scan-add-custom-item': {
          if (!scannerState.analysis) break;
          var cName = (doc.getElementById('scan-custom-name') || {}).value || '';
          var cPortion = (doc.getElementById('scan-custom-portion') || {}).value || '1 serving';
          var cKcal = Number((doc.getElementById('scan-custom-kcal') || {}).value);
          var cPro = Number((doc.getElementById('scan-custom-protein') || {}).value);
          var cCarb = Number((doc.getElementById('scan-custom-carbs') || {}).value);
          var cFat = Number((doc.getElementById('scan-custom-fat') || {}).value);
          var cFib = Number((doc.getElementById('scan-custom-fiber') || {}).value);

          if (!cName.trim()) {
            UI.showToast('Please enter a food item name.', 'warn');
            break;
          }
          var customItem = createItemFromFoodDB({
            name: cName.trim(),
            portion: cPortion.trim() || '1 serving',
            grams: 100,
            calories: Number.isFinite(cKcal) && cKcal >= 0 ? cKcal : 0,
            protein: Number.isFinite(cPro) && cPro >= 0 ? cPro : 0,
            carbs: Number.isFinite(cCarb) && cCarb >= 0 ? cCarb : 0,
            fat: Number.isFinite(cFat) && cFat >= 0 ? cFat : 0,
            fiber: Number.isFinite(cFib) && cFib >= 0 ? cFib : 0
          }, 1);

          scannerState.analysis.items.push(customItem);
          scannerState.analysis.totals = Nutrition.sumItems(scannerState.analysis.items);
          renderActiveView();
          UI.showToast('Added ' + customItem.name, 'success');
          break;
        }
        case 'scan-save-meal':
          saveScannerMeal();
          break;
        case 'scan-cancel-edit':
          scanRequestSeq += 1;
          scannerState = createEmptyScannerState();
          navigateTo('dashboard');
          break;
        case 'range-days':
        case 'set-range':
          rangeDays = Number(actionEl.getAttribute('data-range')) === 7 ? 7 : 14;
          renderActiveView();
          break;
        case 'delete-weight': {
          var wDate = actionEl.getAttribute('data-date');
          if (Store.deleteWeight(wDate)) {
            UI.showToast('Deleted weight entry for ' + wDate, 'info');
          }
          break;
        }
        case 'plan-set-goal': {
          var goalId = actionEl.getAttribute('data-goal');
          var goalInput = doc.getElementById('plan-goal');
          if (goalInput) goalInput.value = goalId;

          var pills = doc.querySelectorAll('#diet-plan-form .goal-pill');
          for (var p = 0; p < pills.length; p++) {
            pills[p].classList.toggle('is-active', pills[p].getAttribute('data-goal') === goalId);
          }

          planDirty = true;
          draftProfile = readDietPlanForm();
          draftProfile.goal = goalId;
          UI.renderDietPlanPreview(draftProfile, getCurrentTargets(draftProfile));
          break;
        }
        case 'export-json': {
          var jsonStr = Store.exportJSON();
          downloadTextFile('calorielens-backup-' + Nutrition.getDateKey() + '.json', jsonStr, 'application/json');
          UI.showToast('JSON backup exported.', 'success');
          break;
        }
        case 'import-json': {
          var impInput = doc.getElementById('import-json-input');
          if (impInput) impInput.click();
          break;
        }
        case 'export-csv': {
          var csvStr = Store.exportCSV();
          downloadTextFile('calorielens-meals-' + Nutrition.getDateKey() + '.csv', csvStr, 'text/csv;charset=utf-8;');
          UI.showToast('Meal history CSV exported.', 'success');
          break;
        }
        case 'reset-all':
          if (global.confirm('Reset all logged meals, hydration, weight entries, profile, and settings? This cannot be undone.')) {
            planDirty = false;
            Store.resetAll();
            selectedDateKey = Nutrition.getDateKey();
            scannerState = createEmptyScannerState();
            draftProfile = cloneJSON(Store.getState().profile);
            renderActiveView();
            UI.showToast('All CalorieLens data has been reset.', 'info');
          }
          break;
        case 'toggle-api-key-vis': {
          var keyInput = doc.getElementById('settings-api-key');
          if (keyInput) {
            var isHidden = keyInput.type === 'password';
            keyInput.type = isHidden ? 'text' : 'password';
            actionEl.textContent = isHidden ? 'Hide' : 'Show';
          }
          break;
        }
        case 'test-connection':
          handleTestConnection();
          break;
        case 'save-settings': {
          var nextSettings = readSettingsModalValues();
          Store.updateSettings(nextSettings);
          UI.closeModal('modal-settings');
          UI.showToast(
            nextSettings.apiKey ? 'AI Vision settings saved!' : 'Saved (Demo Mode active without API key).',
            'success'
          );
          break;
        }
        case 'qa-switch-tab':
          UI.setQuickAddTab(actionEl.getAttribute('data-qa-tab'));
          break;
        case 'qa-pick-food': {
          var pickedId = actionEl.getAttribute('data-food-id');
          var pickedFood = FoodDB ? FoodDB.getById(pickedId) : null;
          if (!pickedFood) break;

          var qaDateEl = doc.getElementById('qa-date');
          var qaSlotEl = doc.getElementById('qa-slot');
          var qaMultEl = doc.getElementById('qa-multiplier');

          var qaDate = qaDateEl && /^\d{4}-\d{2}-\d{2}$/.test(qaDateEl.value) ? qaDateEl.value : selectedDateKey;
          var qaSlot = qaSlotEl ? qaSlotEl.value : Nutrition.getDefaultMealSlot();
          var qaMult = qaMultEl ? (Number(qaMultEl.value) || 1) : 1;

          var itemObj = createItemFromFoodDB(pickedFood, qaMult);
          var totalsObj = Nutrition.sumItems([itemObj]);

          selectedDateKey = qaDate;
          Store.addMeal({
            dateKey: qaDate,
            slot: qaSlot,
            mealName: itemObj.name + (qaMult !== 1 ? ' (' + qaMult + '×)' : ''),
            items: [itemObj],
            totals: totalsObj,
            source: 'manual'
          });

          UI.closeModal('modal-quick-add');
          UI.showToast('Added "' + itemObj.name + '" (' + totalsObj.calories + ' kcal)', 'success');
          break;
        }
        case 'qa-edit-remove-item': {
          var qaRemIdx = Number(actionEl.getAttribute('data-item-index'));
          if (Array.isArray(quickEditDraft.items) && quickEditDraft.items.length > 1 && Number.isInteger(qaRemIdx)) {
            quickEditDraft.items.splice(qaRemIdx, 1);
            var origMeal = findMealById(quickEditDraft.mealId) || { id: quickEditDraft.mealId };
            var tempMeal = Object.assign({}, origMeal, {
              mealName: (doc.getElementById('qa-edit-name') || {}).value || origMeal.mealName,
              dateKey: (doc.getElementById('qa-edit-date') || {}).value || origMeal.dateKey,
              slot: (doc.getElementById('qa-edit-slot') || {}).value || origMeal.slot,
              items: quickEditDraft.items
            });
            UI.openQuickAddModal({ dateKey: selectedDateKey, editMeal: tempMeal });
          }
          break;
        }
        case 'qa-save-edit':
          saveQuickEditMeal();
          break;
        case 'open-meal-in-scanner': {
          var targetMealId = actionEl.getAttribute('data-meal-id');
          var targetMeal = findMealById(targetMealId);
          UI.closeModal('modal-quick-add');
          if (targetMeal) {
            loadMealIntoScanner(targetMeal);
          }
          break;
        }
      }
    });

    // Delegated input events (live search, multipliers, live Diet Plan preview)
    doc.addEventListener('input', function (e) {
      var target = e.target;
      if (!target) return;

      if (target.id === 'dash-search-input') {
        UI.renderDashboardSearchResults(target.value);
        return;
      }

      if (target.id === 'scan-hint-input') {
        scannerState.hint = target.value;
        return;
      }

      if (target.id === 'scan-meal-name' && scannerState.analysis) {
        scannerState.analysis.mealName = target.value;
        return;
      }

      if (target.classList && target.classList.contains('custom-multiplier-input') && target.getAttribute('data-action') === 'scan-custom-mult') {
        var idx = Number(target.getAttribute('data-item-index'));
        var raw = target.value.trim();
        if (raw === '' || raw === '.' || raw.endsWith('.')) return;
        var val = Number(raw);
        if (Number.isInteger(idx) && Number.isFinite(val) && val >= 0) {
          setScannerItemMultiplier(idx, Math.min(20, val), true);
        }
        return;
      }

      if (target.id === 'scan-add-food-input') {
        var results = FoodDB ? FoodDB.search(target.value, 15) : [];
        UI.renderScannerSearchDropdown(results);
        return;
      }

      if (target.closest && target.closest('#diet-plan-form')) {
        planDirty = true;
        draftProfile = readDietPlanForm();
        var customWrap = doc.getElementById('plan-custom-macros-wrap');
        if (customWrap) {
          customWrap.classList.toggle('hidden', draftProfile.macroPreset !== 'custom');
        }
        UI.renderDietPlanPreview(draftProfile, getCurrentTargets(draftProfile));
        return;
      }

      if (target.id === 'qa-search-input') {
        var multEl = doc.getElementById('qa-multiplier');
        var mult = multEl ? Number(multEl.value) : 1;
        UI.renderQuickAddResults(target.value, mult);
        return;
      }

      if (target.getAttribute && target.getAttribute('data-action') === 'qa-edit-item-mult') {
        var qaIdx = Number(target.getAttribute('data-item-index'));
        var qaRaw = target.value.trim();
        if (qaRaw === '' || qaRaw === '.' || qaRaw.endsWith('.')) return;
        var qaVal = Number(qaRaw);
        if (Number.isInteger(qaIdx) && Number.isFinite(qaVal) && qaVal >= 0) {
          updateQuickEditItemMultiplier(qaIdx, Math.min(20, qaVal), false);
        }
      }
    });

    // Delegated focusin for search dropdowns
    doc.addEventListener('focusin', function (e) {
      var target = e.target;
      if (target && target.id === 'dash-search-input' && target.value && target.value.trim()) {
        UI.renderDashboardSearchResults(target.value);
        return;
      }
      if (target && target.id === 'scan-add-food-input') {
        var results = FoodDB ? FoodDB.search(target.value, 15) : [];
        UI.renderScannerSearchDropdown(results);
      }
    });

    // Delegated change events (file inputs, selects, date inputs, multiplier normalization)
    doc.addEventListener('change', function (e) {
      var target = e.target;
      if (!target) return;

      if (target.id === 'dashboard-date-input') {
        if (/^\d{4}-\d{2}-\d{2}$/.test(target.value)) {
          selectedDateKey = target.value;
          renderActiveView();
        }
        return;
      }

      if (target.id === 'scan-file-input') {
        var file = target.files && target.files[0];
        target.value = '';
        if (file) {
          handleScannerFile(file);
        }
        return;
      }

      if (target.id === 'scan-meal-slot' && scannerState.analysis) {
        scannerState.analysis.slot = target.value;
        return;
      }

      if (target.id === 'scan-meal-date' && scannerState.analysis) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(target.value)) {
          scannerState.analysis.dateKey = target.value;
        }
        return;
      }

      if (target.classList && target.classList.contains('custom-multiplier-input') && target.getAttribute('data-action') === 'scan-custom-mult') {
        var idx = Number(target.getAttribute('data-item-index'));
        var parsed = Number(target.value);
        var clamped = Number.isFinite(parsed) && parsed > 0 ? Math.min(20, Math.max(0.05, parsed)) : 1;
        target.value = String(Number(clamped.toFixed(2)));
        setScannerItemMultiplier(idx, clamped, true);
        return;
      }

      if (target.id === 'settings-provider') {
        syncSettingsProviderVisibility(target.value);
        return;
      }

      if (target.id === 'qa-multiplier') {
        var qaSearch = doc.getElementById('qa-search-input');
        UI.renderQuickAddResults(qaSearch ? qaSearch.value : '', Number(target.value) || 1);
        return;
      }

      if (target.getAttribute && target.getAttribute('data-action') === 'qa-edit-item-mult') {
        var qaIdx = Number(target.getAttribute('data-item-index'));
        var qaParsed = Number(target.value);
        var qaClamped = Number.isFinite(qaParsed) && qaParsed > 0 ? Math.min(20, Math.max(0.05, qaParsed)) : 1;
        updateQuickEditItemMultiplier(qaIdx, qaClamped, true);
        return;
      }

      if (target.id === 'import-json-input') {
        var importFile = target.files && target.files[0];
        target.value = '';
        if (!importFile) return;

        var reader = new FileReader();
        reader.onload = function () {
          try {
            planDirty = false;
            Store.importJSON(String(reader.result || ''));
            draftProfile = cloneJSON(Store.getState().profile);
            scannerState = createEmptyScannerState();
            renderActiveView();
            UI.showToast('Backup imported successfully!', 'success');
          } catch (err) {
            UI.showToast(err && err.message ? err.message : 'Failed to import JSON backup.', 'error');
          }
        };
        reader.onerror = function () {
          UI.showToast('Could not read the selected JSON file.', 'error');
        };
        reader.readAsText(importFile);
        return;
      }

      if (target.closest && target.closest('#diet-plan-form')) {
        planDirty = true;
        draftProfile = readDietPlanForm();
        var customWrap = doc.getElementById('plan-custom-macros-wrap');
        if (customWrap) {
          customWrap.classList.toggle('hidden', draftProfile.macroPreset !== 'custom');
        }
        UI.renderDietPlanPreview(draftProfile, getCurrentTargets(draftProfile));
      }
    });

    // Delegated form submissions
    doc.addEventListener('submit', function (e) {
      var form = e.target;
      if (!form || !form.id) return;

      if (form.id === 'weight-log-form') {
        e.preventDefault();
        var dateInput = doc.getElementById('weight-date-input');
        var kgInput = doc.getElementById('weight-kg-input');
        var dKey = dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.value) ? dateInput.value : Nutrition.getDateKey();
        var kg = kgInput ? Number(kgInput.value) : NaN;
        if (!Number.isFinite(kg) || kg <= 0) {
          UI.showToast('Please enter a valid weight in kg.', 'warn');
          return;
        }
        var logged = Store.logWeight(dKey, kg);
        if (logged) {
          UI.showToast('Logged ' + logged.weightKg.toFixed(1) + ' kg for ' + logged.date, 'success');
        }
        return;
      }

      if (form.id === 'diet-plan-form') {
        e.preventDefault();
        draftProfile = readDietPlanForm();
        planDirty = false;
        Store.updateProfile(draftProfile);
        UI.showToast('Diet plan & daily targets saved!', 'success');
        return;
      }

      if (form.id === 'qa-panel-custom') {
        e.preventDefault();
        var nameEl = doc.getElementById('qa-custom-name');
        var portionEl = doc.getElementById('qa-custom-portion');
        var calEl = doc.getElementById('qa-custom-calories');
        var proEl = doc.getElementById('qa-custom-protein');
        var carbEl = doc.getElementById('qa-custom-carbs');
        var fatEl = doc.getElementById('qa-custom-fat');
        var fibEl = doc.getElementById('qa-custom-fiber');
        var dateEl = doc.getElementById('qa-date');
        var slotEl = doc.getElementById('qa-slot');

        var foodName = nameEl ? nameEl.value.trim() : '';
        if (!foodName) {
          UI.showToast('Please enter a food or meal name.', 'warn');
          return;
        }

        var qaDate = dateEl && /^\d{4}-\d{2}-\d{2}$/.test(dateEl.value) ? dateEl.value : selectedDateKey;
        var qaSlot = slotEl ? slotEl.value : Nutrition.getDefaultMealSlot();

        var customItem = createItemFromFoodDB({
          name: foodName,
          portion: (portionEl && portionEl.value.trim()) || '1 serving',
          grams: 100,
          calories: nonNegInt(calEl ? calEl.value : 0),
          protein: round1(proEl ? proEl.value : 0),
          carbs: round1(carbEl ? carbEl.value : 0),
          fat: round1(fatEl ? fatEl.value : 0),
          fiber: round1(fibEl ? fibEl.value : 0)
        }, 1);

        var totals = Nutrition.sumItems([customItem]);
        selectedDateKey = qaDate;
        Store.addMeal({
          dateKey: qaDate,
          slot: qaSlot,
          mealName: foodName,
          items: [customItem],
          totals: totals,
          source: 'manual'
        });

        UI.closeModal('modal-quick-add');
        UI.showToast('Added "' + foodName + '" (' + totals.calories + ' kcal)', 'success');
        return;
      }

      if (form.id === 'qa-edit-form') {
        e.preventDefault();
        saveQuickEditMeal();
        return;
      }

      if (form.id === 'settings-form') {
        e.preventDefault();
        var nextSettings = readSettingsModalValues();
        Store.updateSettings(nextSettings);
        UI.closeModal('modal-settings');
        UI.showToast(
          nextSettings.apiKey ? 'AI Vision settings saved!' : 'Saved (Demo Mode active without API key).',
          'success'
        );
      }
    });

    // Drag-and-drop on Scanner dropzone
    doc.addEventListener('dragenter', function (e) {
      var dz = e.target && e.target.closest ? e.target.closest('#scan-dropzone') : null;
      if (!dz) return;
      e.preventDefault();
      dz.classList.add('is-dragover');
    });

    doc.addEventListener('dragover', function (e) {
      var dz = e.target && e.target.closest ? e.target.closest('#scan-dropzone') : null;
      if (!dz) return;
      e.preventDefault();
      dz.classList.add('is-dragover');
    });

    doc.addEventListener('dragleave', function (e) {
      var dz = e.target && e.target.closest ? e.target.closest('#scan-dropzone') : null;
      if (!dz) return;
      if (!dz.contains(e.relatedTarget)) {
        dz.classList.remove('is-dragover');
      }
    });

    doc.addEventListener('drop', function (e) {
      var dz = e.target && e.target.closest ? e.target.closest('#scan-dropzone') : null;
      if (!dz) return;
      e.preventDefault();
      dz.classList.remove('is-dragover');
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) {
        handleScannerFile(file);
      }
    });

    // Paste image on Scanner view
    doc.addEventListener('paste', function (e) {
      if (activeView !== 'scan') return;
      var anyOpenModal = doc.querySelector('.modal-backdrop:not(.hidden)');
      if (anyOpenModal) return;

      var items = e.clipboardData && e.clipboardData.items ? e.clipboardData.items : [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          var pastedFile = items[i].getAsFile();
          if (pastedFile) {
            e.preventDefault();
            handleScannerFile(pastedFile);
            UI.showToast('Image pasted from clipboard!', 'info');
            break;
          }
        }
      }
    });

    // Keyboard shortcuts: Escape closes modal / dropdown; Enter/Space activates dropzone
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (closeTopmostModal()) {
          e.preventDefault();
          return;
        }
        var dd = doc.getElementById('scan-food-search-results');
        if (dd && !dd.classList.contains('hidden')) {
          dd.classList.add('hidden');
        }
        var dashDd = doc.getElementById('dash-search-results');
        if (dashDd && !dashDd.classList.contains('hidden')) {
          dashDd.classList.add('hidden');
        }
        return;
      }

      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.id === 'scan-dropzone') {
        e.preventDefault();
        var fi = doc.getElementById('scan-file-input');
        if (fi) fi.click();
      }
    });
  }

  function init() {
    var Store = getStore();
    var Nutrition = getNutrition();
    var UI = getUI();
    if (!Store || !UI) return;

    var state = Store.load();
    selectedDateKey = Nutrition ? Nutrition.getDateKey() : '';
    draftProfile = cloneJSON(state.profile);

    syncHeaderStatus(state);
    Store.subscribe(onStoreUpdate);
    bindGlobalEvents();

    UI.setActiveView('dashboard');
    renderActiveView();
  }

  global.document.addEventListener('DOMContentLoaded', init);

  CalorieLens.App = {
    init: init,
    navigateTo: navigateTo,
    getState: function () {
      return {
        activeView: activeView,
        selectedDateKey: selectedDateKey,
        rangeDays: rangeDays
      };
    }
  };
})(window);
