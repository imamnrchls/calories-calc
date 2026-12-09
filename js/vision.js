(function (global) {
  'use strict';

  var CalorieLens = global.CalorieLens = global.CalorieLens || {};

  var REQUEST_TIMEOUT_MS = 45000;
  var STOP_WORDS = {
    jpg: true, jpeg: true, png: true, webp: true, gif: true, heic: true, svg: true,
    img: true, image: true, photo: true, pic: true, picture: true, screenshot: true,
    dsc: true, pxl: true, meal: true, food: true, dish: true, plate: true, bowl: true,
    with: true, and: true, the: true, for: true, from: true, some: true, my: true
  };

  var DEFAULT_DEMO_ITEMS = [
    { name: 'Grilled Chicken Breast', portion: '150g fillet', grams: 150, calories: 248, protein: 46.5, carbs: 0, fat: 5.4, fiber: 0 },
    { name: 'Steamed Jasmine Rice', portion: '1 cup (160g)', grams: 160, calories: 208, protein: 4.3, carbs: 45.1, fat: 0.4, fiber: 0.6 },
    { name: 'Steamed Broccoli & Olive Oil', portion: '1 cup (110g)', grams: 110, calories: 82, protein: 3.1, carbs: 7.2, fat: 4.8, fiber: 2.9 }
  ];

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

  function sumItemsTotals(items) {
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

  function makeItemId(idx) {
    return 'item_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 6);
  }

  function normalizeAnalysisItem(raw, idx) {
    var it = raw && typeof raw === 'object' ? raw : {};
    var grams = round1(it.grams != null ? it.grams : (it.servingGrams != null ? it.servingGrams : 100));
    var calories = nonNegInt(it.calories);
    var protein = round1(it.protein);
    var carbs = round1(it.carbs);
    var fat = round1(it.fat);
    var fiber = round1(it.fiber);

    var portion = '';
    if (typeof it.portion === 'string' && it.portion.trim()) {
      portion = it.portion.trim();
    } else if (typeof it.defaultPortion === 'string' && it.defaultPortion.trim()) {
      portion = it.defaultPortion.trim();
    } else {
      portion = grams > 0 ? grams + 'g' : '1 serving';
    }

    return {
      id: typeof it.id === 'string' && it.id ? it.id : makeItemId(idx || 0),
      name: typeof it.name === 'string' && it.name.trim() ? it.name.trim() : 'Food item',
      portion: portion,
      grams: grams,
      calories: calories,
      protein: protein,
      carbs: carbs,
      fat: fat,
      fiber: fiber,
      multiplier: 1,
      baseGrams: grams,
      baseCalories: calories,
      baseProtein: protein,
      baseCarbs: carbs,
      baseFat: fat,
      baseFiber: fiber
    };
  }

  function readAsDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || ''));
      };
      reader.onerror = function () {
        reject(new Error('Could not read the selected image file.'));
      };
      reader.readAsDataURL(blob);
    });
  }

  function extractBase64FromDataUrl(dataUrl) {
    if (typeof dataUrl !== 'string') return '';
    var commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return '';
    var meta = dataUrl.slice(0, commaIdx);
    var payload = dataUrl.slice(commaIdx + 1);
    if (/;base64$/i.test(meta)) {
      return payload;
    }
    try {
      var decoded = decodeURIComponent(payload);
      if (typeof TextEncoder !== 'undefined') {
        var bytes = new TextEncoder().encode(decoded);
        var bin = '';
        for (var i = 0; i < bytes.length; i++) {
          bin += String.fromCharCode(bytes[i]);
        }
        return global.btoa(bin);
      }
      return global.btoa(decoded);
    } catch (err) {
      return '';
    }
  }

  function parseSvgViewBox(svgDataUrl) {
    try {
      var commaIdx = svgDataUrl.indexOf(',');
      if (commaIdx === -1) return null;
      var raw = decodeURIComponent(svgDataUrl.slice(commaIdx + 1));
      var match = /viewBox\s*=\s*["'][\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)["']/i.exec(raw);
      if (match) {
        var vw = Number(match[1]);
        var vh = Number(match[2]);
        if (vw > 0 && vh > 0) return { width: vw, height: vh };
      }
    } catch (err) {
      return null;
    }
    return null;
  }

  function loadImageElement(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        reject(new Error('Failed to decode image for resizing.'));
      };
      img.src = src;
    });
  }

  function renderScaledJpeg(img, maxDim, quality, fallbackW, fallbackH) {
    var w = img.naturalWidth || img.width || fallbackW || 640;
    var h = img.naturalHeight || img.height || fallbackH || 480;

    if (w > maxDim || h > maxDim) {
      var ratio = Math.min(maxDim / w, maxDim / h);
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));
    }

    var canvas = global.document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    // Fill white background before drawing so PNG/SVG alpha channels do not render black in JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    var dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (!dataUrl || dataUrl === 'data:,') {
      throw new Error('Canvas image export returned empty data.');
    }
    return {
      dataUrl: dataUrl,
      base64: dataUrl.split(',')[1] || '',
      width: w,
      height: h
    };
  }

  /**
   * Compresses a File, Blob, or data URL to a resized JPEG and lightweight 260px thumbnail.
   */
  async function compressImage(fileOrDataUrl, opts) {
    var options = opts && typeof opts === 'object' ? opts : {};
    var maxDim = Number(options.maxDim) > 0 ? Number(options.maxDim) : 1024;
    var quality = options.quality != null && Number.isFinite(Number(options.quality))
      ? Math.min(1, Math.max(0.1, Number(options.quality)))
      : 0.82;

    if (!fileOrDataUrl) {
      throw new Error('No image file or data URL was provided.');
    }

    var srcUrl;
    if (typeof fileOrDataUrl === 'string') {
      srcUrl = fileOrDataUrl;
    } else if (typeof Blob !== 'undefined' && fileOrDataUrl instanceof Blob) {
      srcUrl = await readAsDataUrl(fileOrDataUrl);
    } else {
      throw new Error('Unsupported image input type.');
    }

    var isSvg = /^data:image\/svg\+xml/i.test(srcUrl);
    var svgBox = isSvg ? parseSvgViewBox(srcUrl) : null;
    var fallbackW = svgBox ? svgBox.width : (isSvg ? 640 : 800);
    var fallbackH = svgBox ? svgBox.height : (isSvg ? 480 : 600);

    try {
      var img = await loadImageElement(srcUrl);
      var main = renderScaledJpeg(img, maxDim, quality, fallbackW, fallbackH);
      var thumb = renderScaledJpeg(img, 260, 0.7, main.width, main.height);
      return {
        base64: main.base64,
        mimeType: 'image/jpeg',
        dataUrl: main.dataUrl,
        thumbnailDataUrl: thumb.dataUrl,
        width: main.width,
        height: main.height
      };
    } catch (err) {
      if (isSvg) {
        return {
          base64: extractBase64FromDataUrl(srcUrl),
          mimeType: 'image/svg+xml',
          dataUrl: srcUrl,
          thumbnailDataUrl: srcUrl,
          width: fallbackW,
          height: fallbackH
        };
      }
      throw err;
    }
  }

  /**
   * Builds a strict JSON nutritionist analysis prompt with user context.
   */
  function buildPrompt(hint, profile, targets) {
    var p = profile && typeof profile === 'object' ? profile : {};
    var t = targets && typeof targets === 'object' ? targets : {};
    var goalLabel = p.goal ? String(p.goal).replace(/_/g, ' ') : 'balanced nutrition';
    var targetCal = t.targetCalories ? Math.round(Number(t.targetCalories)) : null;
    var targetProt = t.proteinG ? Math.round(Number(t.proteinG)) : null;
    var trimmedHint = typeof hint === 'string' ? hint.trim() : '';

    var lines = [
      'You are an expert clinical nutritionist and visual portion estimator.',
      'Analyze the meal in this image and return ONLY a single valid JSON object (no markdown fences, no commentary) with this exact schema:',
      '{',
      '  "mealName": "string",',
      '  "confidence": "high" | "medium" | "low",',
      '  "items": [',
      '    { "name": "string", "portion": "string", "grams": number, "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number }',
      '  ],',
      '  "healthNotes": "string",',
      '  "warnings": ["string"]',
      '}',
      'Rules:',
      '- Break mixed dishes into realistic component items with estimated grams, kcal, and macros (non-negative numbers).',
      '- Use "low" confidence and add an explanatory message in "warnings" if the image is unclear, heavily obscured, or does not show food.'
    ];

    if (trimmedHint) {
      lines.push('- User description/hint to account for: "' + trimmedHint + '".');
    }

    var contextParts = ['Goal: ' + goalLabel];
    if (targetCal) contextParts.push('Daily target: ' + targetCal + ' kcal');
    if (targetProt) contextParts.push('Protein target: ' + targetProt + 'g/day');
    lines.push('- Personalize "healthNotes" (1-2 concise sentences) for this profile: ' + contextParts.join(', ') + '.');

    return lines.join('\n');
  }

  function extractJsonObject(rawText) {
    var text = String(rawText || '').trim();
    if (!text) {
      throw new Error('Empty response received from AI provider.');
    }

    // Strip markdown code fences if present
    var fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
    if (fenceMatch && fenceMatch[1]) {
      text = fenceMatch[1].trim();
    }

    try {
      return JSON.parse(text);
    } catch (directErr) {
      // Scan for outermost balanced { ... } object
      var start = text.indexOf('{');
      if (start === -1) {
        throw new Error('AI response did not contain a valid JSON object.');
      }

      var depth = 0;
      var inString = false;
      var escaped = false;
      var end = -1;

      for (var i = start; i < text.length; i++) {
        var ch = text.charAt(i);
        if (inString) {
          if (escaped) {
            escaped = false;
          } else if (ch === '\\') {
            escaped = true;
          } else if (ch === '"') {
            inString = false;
          }
          continue;
        }
        if (ch === '"') {
          inString = true;
        } else if (ch === '{') {
          depth += 1;
        } else if (ch === '}') {
          depth -= 1;
          if (depth === 0) {
            end = i;
            break;
          }
        }
      }

      var candidate = end !== -1
        ? text.slice(start, end + 1)
        : text.slice(start, text.lastIndexOf('}') + 1);

      if (!candidate) {
        throw new Error('AI response contained incomplete JSON.');
      }

      try {
        return JSON.parse(candidate);
      } catch (parseErr) {
        throw new Error('Could not parse AI nutrition response as valid JSON.');
      }
    }
  }

  /**
   * Parses and normalizes raw LLM JSON text into structured meal analysis.
   */
  function parseAnalysisResponse(rawText) {
    var parsed = extractJsonObject(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('AI response JSON must be an object.');
    }

    if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
      throw new Error('No food items were recognized in the AI response.');
    }

    var items = parsed.items.map(function (raw, idx) {
      return normalizeAnalysisItem(raw, idx);
    });

    var totals = sumItemsTotals(items);
    var confidenceRaw = typeof parsed.confidence === 'string' ? parsed.confidence.toLowerCase().trim() : '';
    var confidence = (confidenceRaw === 'high' || confidenceRaw === 'medium' || confidenceRaw === 'low')
      ? confidenceRaw
      : 'medium';

    var mealName = typeof parsed.mealName === 'string' && parsed.mealName.trim()
      ? parsed.mealName.trim()
      : items.slice(0, 2).map(function (it) { return it.name; }).join(' & ');

    var healthNotes = typeof parsed.healthNotes === 'string' ? parsed.healthNotes.trim() : '';
    var warnings = Array.isArray(parsed.warnings)
      ? parsed.warnings.map(function (w) { return String(w || '').trim(); }).filter(Boolean)
      : [];

    return {
      mealName: mealName,
      confidence: confidence,
      items: items,
      totals: totals,
      healthNotes: healthNotes,
      warnings: warnings
    };
  }

  async function fetchJsonWithTimeout(url, options, providerName) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = null;

    if (controller) {
      timerId = global.setTimeout(function () {
        controller.abort();
      }, REQUEST_TIMEOUT_MS);
    }

    var fetchOpts = Object.assign({}, options);
    if (controller) {
      fetchOpts.signal = controller.signal;
    }

    var response;
    try {
      response = await global.fetch(url, fetchOpts);
    } catch (err) {
      if (timerId) global.clearTimeout(timerId);
      if (err && err.name === 'AbortError') {
        throw new Error(providerName + ' request timed out. Please try again.');
      }
      throw new Error('Network error contacting ' + providerName + '. Check your internet connection or CORS settings.');
    }

    if (timerId) global.clearTimeout(timerId);

    var rawBody = '';
    var jsonBody = null;
    try {
      rawBody = await response.text();
      jsonBody = rawBody ? JSON.parse(rawBody) : null;
    } catch (parseErr) {
      jsonBody = null;
    }

    if (!response.ok) {
      var apiMsg = jsonBody && jsonBody.error && jsonBody.error.message
        ? String(jsonBody.error.message)
        : (jsonBody && jsonBody.message ? String(jsonBody.message) : '');
      var status = response.status;

      if (status === 400) {
        throw new Error(providerName + ' rejected the request (400): ' + (apiMsg || 'Invalid image payload or model parameters.'));
      }
      if (status === 401 || status === 403) {
        throw new Error(providerName + ' authentication failed (' + status + '). Please verify your API key in Settings.');
      }
      if (status === 404) {
        throw new Error(providerName + ' endpoint or model was not found (404). ' + (apiMsg || 'Check your model name in Settings.'));
      }
      if (status === 429) {
        throw new Error(providerName + ' rate limit exceeded (429). Please wait a moment and try again.');
      }
      if (status >= 500) {
        throw new Error(providerName + ' server error (' + status + '). The service may be temporarily unavailable.');
      }
      throw new Error(providerName + ' error (' + status + '): ' + (apiMsg || response.statusText || 'Unexpected error.'));
    }

    if (!jsonBody) {
      throw new Error(providerName + ' returned an empty or non-JSON API response.');
    }

    return jsonBody;
  }

  /**
   * Calls Google Gemini generateContent API with image inline_data and JSON response mime type.
   */
  async function analyzeWithGemini(params) {
    var cfg = params && typeof params === 'object' ? params : {};
    var apiKey = String(cfg.apiKey || '').trim();
    var model = String(cfg.model || 'gemini-2.5-flash').trim();
    if (!apiKey) {
      throw new Error('Gemini API key is required.');
    }

    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey);

    var payload = {
      contents: [{
        parts: [
          { text: cfg.prompt },
          {
            inline_data: {
              mime_type: cfg.mimeType || 'image/jpeg',
              data: cfg.base64
            }
          }
        ]
      }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2
      }
    };

    var data = await fetchJsonWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }, 'Gemini');

    if (data.promptFeedback && data.promptFeedback.blockReason) {
      throw new Error('Gemini blocked the request (' + data.promptFeedback.blockReason + ').');
    }

    var candidate = data.candidates && data.candidates[0];
    if (!candidate) {
      throw new Error('Gemini returned no candidates. Please try another photo.');
    }
    if (candidate.finishReason === 'SAFETY') {
      throw new Error('Gemini blocked this image due to safety filters.');
    }

    var parts = candidate.content && Array.isArray(candidate.content.parts) ? candidate.content.parts : [];
    var text = parts.map(function (p) { return p && p.text ? p.text : ''; }).join('').trim();
    if (!text) {
      throw new Error('Gemini returned an empty response.');
    }
    return text;
  }

  function normalizeOpenAIEndpoint(endpoint) {
    var base = (endpoint && String(endpoint).trim()) || 'https://api.openai.com/v1';
    base = base.replace(/\/+$/, '');
    if (/\/chat\/completions$/i.test(base)) {
      return base;
    }
    return base + '/chat/completions';
  }

  /**
   * Calls OpenAI or OpenAI-compatible Chat Completions Vision API.
   */
  async function analyzeWithOpenAI(params) {
    var cfg = params && typeof params === 'object' ? params : {};
    var apiKey = String(cfg.apiKey || '').trim();
    var model = String(cfg.model || 'gpt-4o-mini').trim();
    if (!apiKey) {
      throw new Error('API key is required.');
    }

    var url = normalizeOpenAIEndpoint(cfg.endpoint);
    var mime = cfg.mimeType || 'image/jpeg';
    var payload = {
      model: model,
      response_format: { type: 'json_object' },
      temperature: 0.2,
      max_tokens: 1200,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: cfg.prompt },
          { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + cfg.base64 } }
        ]
      }]
    };

    var providerLabel = cfg.endpoint && !/api\.openai\.com/i.test(cfg.endpoint) ? 'Custom AI' : 'OpenAI';
    var data = await fetchJsonWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify(payload)
    }, providerLabel);

    var msgContent = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    var text = '';
    if (typeof msgContent === 'string') {
      text = msgContent.trim();
    } else if (Array.isArray(msgContent)) {
      text = msgContent.map(function (c) {
        return c && typeof c.text === 'string' ? c.text : '';
      }).join('').trim();
    }

    if (!text) {
      throw new Error(providerLabel + ' returned an empty response.');
    }
    return text;
  }

  /**
   * Verifies API key and model connectivity with a minimal text-only request.
   */
  async function testConnection(settings) {
    var s = settings && typeof settings === 'object' ? settings : {};
    var apiKey = String(s.apiKey || '').trim();
    if (!apiKey) {
      throw new Error('Please enter an API key before testing connection.');
    }

    var provider = s.provider || 'gemini';
    if (provider === 'gemini') {
      var geminiModel = String(s.geminiModel || 'gemini-2.5-flash').trim();
      var gUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(geminiModel) + ':generateContent?key=' + encodeURIComponent(apiKey);
      await fetchJsonWithTimeout(gUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Reply with OK' }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 8 }
        })
      }, 'Gemini');
      return {
        ok: true,
        model: geminiModel,
        message: 'Connected to Gemini (' + geminiModel + ').'
      };
    }

    var isCustom = provider === 'custom';
    var model = isCustom
      ? String(s.customModel || s.openaiModel || 'gpt-4o-mini').trim()
      : String(s.openaiModel || 'gpt-4o-mini').trim();
    var endpoint = isCustom ? String(s.customEndpoint || '').trim() : 'https://api.openai.com/v1';

    if (isCustom && !endpoint) {
      throw new Error('Please enter a custom OpenAI-compatible endpoint URL.');
    }

    var oUrl = normalizeOpenAIEndpoint(endpoint);
    var label = isCustom ? 'Custom AI' : 'OpenAI';
    await fetchJsonWithTimeout(oUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: model,
        messages: [{ role: 'user', content: 'Reply with OK' }],
        temperature: 0,
        max_tokens: 8
      })
    }, label);

    return {
      ok: true,
      model: model,
      message: 'Connected to ' + (isCustom ? 'Custom Endpoint' : 'OpenAI') + ' (' + model + ').'
    };
  }

  function tokenizeQuery(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(function (tok) {
        return tok.length >= 2 && !STOP_WORDS[tok] && !/^\d+$/.test(tok);
      });
  }

  function findOfflineMatches(hint, fileName, foodDB) {
    if (!foodDB || typeof foodDB.search !== 'function') {
      return [];
    }

    var buckets = [];
    var trimmedHint = String(hint || '').trim();
    if (trimmedHint.length >= 2) {
      var phraseHits = foodDB.search(trimmedHint) || [];
      if (phraseHits.length > 0) buckets.push(phraseHits);
    }

    var tokens = tokenizeQuery(trimmedHint + ' ' + String(fileName || ''));
    for (var i = 0; i < tokens.length; i++) {
      var hits = foodDB.search(tokens[i]) || [];
      if (hits.length > 0) buckets.push(hits);
    }

    // Round-robin across keyword buckets so multi-item hints pick distinct foods
    var picked = [];
    var seen = Object.create(null);
    var maxRounds = 4;
    for (var round = 0; round < maxRounds && picked.length < 4; round++) {
      for (var b = 0; b < buckets.length && picked.length < 4; b++) {
        var item = buckets[b][round];
        if (!item) continue;
        var key = item.id || item.name;
        if (key && !seen[key]) {
          seen[key] = true;
          picked.push(item);
        }
      }
    }

    return picked;
  }

  /**
   * Simulates photo recognition offline using FoodDB sample meals or keyword search.
   */
  async function analyzeOffline(params) {
    var cfg = params && typeof params === 'object' ? params : {};
    var fileName = cfg.fileName || '';
    var hint = cfg.hint || '';
    var sampleMealId = cfg.sampleMealId || null;

    await new Promise(function (resolve) {
      global.setTimeout(resolve, 650);
    });

    var foodDB = CalorieLens.FoodDB;

    if (sampleMealId && foodDB && Array.isArray(foodDB.SAMPLE_MEALS)) {
      var sample = null;
      for (var i = 0; i < foodDB.SAMPLE_MEALS.length; i++) {
        if (foodDB.SAMPLE_MEALS[i] && foodDB.SAMPLE_MEALS[i].id === sampleMealId) {
          sample = foodDB.SAMPLE_MEALS[i];
          break;
        }
      }

      if (sample && sample.analysis) {
        var cloned = JSON.parse(JSON.stringify(sample.analysis));
        var sampleItems = Array.isArray(cloned.items)
          ? cloned.items.map(function (it, idx) { return normalizeAnalysisItem(it, idx); })
          : [];
        return {
          mealName: cloned.mealName || sample.title || sample.name || 'Sample Meal',
          confidence: cloned.confidence || 'high',
          defaultSlot: sample.defaultSlot || null,
          items: sampleItems,
          totals: sumItemsTotals(sampleItems),
          healthNotes: cloned.healthNotes || '',
          warnings: Array.isArray(cloned.warnings) ? cloned.warnings : [],
          source: 'sample'
        };
      }
    }

    var matches = findOfflineMatches(hint, fileName, foodDB);
    var chosen = matches.length > 0 ? matches : DEFAULT_DEMO_ITEMS;
    var items = chosen.map(function (it, idx) {
      return normalizeAnalysisItem(it, idx);
    });

    var mealName = matches.length > 0
      ? items.slice(0, 3).map(function (it) { return it.name; }).join(' & ')
      : 'Balanced Demo Plate';

    return {
      mealName: mealName,
      confidence: 'low',
      items: items,
      totals: sumItemsTotals(items),
      healthNotes: matches.length > 0
        ? 'Demo estimate built from offline nutrition database matches. Review and adjust portion sizes before logging.'
        : 'Showing a balanced demo meal estimate. Add keywords in the meal hint or connect an API key for live visual recognition.',
      warnings: [
        'Demo Mode is active (offline estimation without AI vision). Add a free Gemini API key in Settings for real photo recognition.'
      ],
      source: 'demo'
    };
  }

  function findSampleImageDataUrl(sampleMealId) {
    var foodDB = CalorieLens.FoodDB;
    if (!sampleMealId || !foodDB || !Array.isArray(foodDB.SAMPLE_MEALS)) return '';
    for (var i = 0; i < foodDB.SAMPLE_MEALS.length; i++) {
      if (foodDB.SAMPLE_MEALS[i] && foodDB.SAMPLE_MEALS[i].id === sampleMealId) {
        return foodDB.SAMPLE_MEALS[i].imageDataUrl || '';
      }
    }
    return '';
  }

  /**
   * Main photo analysis pipeline: compresses image and routes to offline/sample or live AI vision.
   */
  async function analyzePhoto(params) {
    var cfg = params && typeof params === 'object' ? params : {};
    var inputSource = cfg.file || cfg.dataUrl || (cfg.sampleMealId ? findSampleImageDataUrl(cfg.sampleMealId) : '');
    var compressed = null;
    if (inputSource) {
      compressed = await compressImage(inputSource);
    }

    var settings = cfg.settings && typeof cfg.settings === 'object' ? cfg.settings : {};
    var apiKey = typeof settings.apiKey === 'string' ? settings.apiKey.trim() : '';
    var fileName = cfg.file && cfg.file.name ? cfg.file.name : '';

    var previewDataUrl = compressed ? compressed.dataUrl : (cfg.dataUrl || '');
    var thumbnailDataUrl = compressed ? compressed.thumbnailDataUrl : (cfg.dataUrl || '');

    if (cfg.sampleMealId || !apiKey) {
      var offlineResult = await analyzeOffline({
        fileName: fileName,
        hint: cfg.hint || '',
        sampleMealId: cfg.sampleMealId || null
      });
      offlineResult.thumbnailDataUrl = thumbnailDataUrl;
      offlineResult.previewDataUrl = previewDataUrl;
      return offlineResult;
    }

    if (!compressed || !compressed.base64) {
      throw new Error('Please select or capture a meal photo first.');
    }

    var prompt = buildPrompt(cfg.hint, cfg.profile, cfg.targets);
    var provider = settings.provider || 'gemini';
    var model;
    var rawText;

    if (provider === 'gemini') {
      model = String(settings.geminiModel || 'gemini-2.5-flash').trim();
      rawText = await analyzeWithGemini({
        base64: compressed.base64,
        mimeType: compressed.mimeType,
        apiKey: apiKey,
        model: model,
        prompt: prompt
      });
    } else {
      var isCustom = provider === 'custom';
      model = isCustom
        ? String(settings.customModel || settings.openaiModel || 'gpt-4o-mini').trim()
        : String(settings.openaiModel || 'gpt-4o-mini').trim();
      var endpoint = isCustom ? String(settings.customEndpoint || '').trim() : 'https://api.openai.com/v1';

      if (isCustom && !endpoint) {
        throw new Error('Custom AI endpoint URL is missing. Please configure it in Settings.');
      }

      rawText = await analyzeWithOpenAI({
        base64: compressed.base64,
        mimeType: compressed.mimeType,
        apiKey: apiKey,
        model: model,
        endpoint: endpoint,
        prompt: prompt
      });
    }

    var parsed = parseAnalysisResponse(rawText);
    parsed.source = 'ai';
    parsed.provider = provider;
    parsed.model = model;
    parsed.thumbnailDataUrl = thumbnailDataUrl;
    parsed.previewDataUrl = previewDataUrl;
    return parsed;
  }

  CalorieLens.Vision = {
    compressImage: compressImage,
    buildPrompt: buildPrompt,
    parseAnalysisResponse: parseAnalysisResponse,
    analyzeWithGemini: analyzeWithGemini,
    analyzeWithOpenAI: analyzeWithOpenAI,
    testConnection: testConnection,
    analyzeOffline: analyzeOffline,
    analyzePhoto: analyzePhoto
  };
})(window);
