(function (global) {
  'use strict';

  var CalorieLens = (global.CalorieLens = global.CalorieLens || {});

  var CATEGORIES = [
    'Protein',
    'Carbs & Grains',
    'Vegetables',
    'Fruits',
    'Dairy & Eggs',
    'Fats & Nuts',
    'Indonesian & Asian',
    'Meals & Dishes',
    'Drinks & Snacks'
  ];

  // Macro calories follow standard Atwater factors (~4P + 4C + 9F)
  var ITEMS = [
    // --- Protein (14) ---
    { id: 'grilled-chicken-breast', name: 'Grilled Chicken Breast', category: 'Protein', portion: '1 breast (150 g)', grams: 150, calories: 248, protein: 46.5, carbs: 0, fat: 5.4, fiber: 0 },
    { id: 'salmon-fillet', name: 'Salmon Fillet', category: 'Protein', portion: '1 fillet (150 g)', grams: 150, calories: 312, protein: 30, carbs: 0, fat: 20.4, fiber: 0 },
    { id: 'tuna-in-water', name: 'Tuna in Water', category: 'Protein', portion: '1 can drained (120 g)', grams: 120, calories: 132, protein: 28.8, carbs: 0, fat: 1.2, fiber: 0 },
    { id: 'beef-steak', name: 'Beef Steak', category: 'Protein', portion: '1 sirloin steak (170 g)', grams: 170, calories: 343, protein: 44.2, carbs: 0, fat: 17, fiber: 0 },
    { id: 'tofu', name: 'Tofu', category: 'Protein', portion: '1/2 block firm (150 g)', grams: 150, calories: 144, protein: 15.8, carbs: 3.5, fat: 7.8, fiber: 1.5 },
    { id: 'edamame', name: 'Edamame', category: 'Protein', portion: '1 cup shelled (155 g)', grams: 155, calories: 188, protein: 18.4, carbs: 13.8, fat: 8.1, fiber: 8.1 },
    { id: 'whey-protein-shake', name: 'Whey Protein Shake', category: 'Protein', portion: '1 scoop in water (300 ml)', grams: 300, calories: 120, protein: 24, carbs: 3, fat: 1.5, fiber: 0 },
    { id: 'turkey-breast', name: 'Roasted Turkey Breast', category: 'Protein', portion: '1 serving (120 g)', grams: 120, calories: 162, protein: 34.8, carbs: 0, fat: 2.1, fiber: 0 },
    { id: 'shrimp-boiled', name: 'Boiled Shrimp', category: 'Protein', portion: '120 g peeled', grams: 120, calories: 119, protein: 25.2, carbs: 0.2, fat: 1.4, fiber: 0 },
    { id: 'cod-fillet', name: 'Baked Cod Fillet', category: 'Protein', portion: '1 fillet (150 g)', grams: 150, calories: 158, protein: 34.2, carbs: 0, fat: 1.3, fiber: 0 },
    { id: 'chicken-thigh-skinless', name: 'Grilled Chicken Thigh (Skinless)', category: 'Protein', portion: '1 thigh (120 g)', grams: 120, calories: 215, protein: 29, carbs: 0, fat: 10.5, fiber: 0 },
    { id: 'lean-ground-beef', name: 'Lean Ground Beef (90/10)', category: 'Protein', portion: '1 serving cooked (120 g)', grams: 120, calories: 245, protein: 31.2, carbs: 0, fat: 12.8, fiber: 0 },
    { id: 'lentils-cooked', name: 'Cooked Lentils', category: 'Protein', portion: '1 cup (198 g)', grams: 198, calories: 230, protein: 17.9, carbs: 39.9, fat: 0.8, fiber: 15.6 },
    { id: 'chickpeas-cooked', name: 'Cooked Chickpeas', category: 'Protein', portion: '1 cup (164 g)', grams: 164, calories: 269, protein: 14.5, carbs: 45, fat: 4.2, fiber: 12.5 },

    // --- Carbs & Grains (13) ---
    { id: 'oatmeal', name: 'Oatmeal', category: 'Carbs & Grains', portion: '1/2 cup dry / 1 bowl cooked (234 g)', grams: 234, calories: 158, protein: 5.9, carbs: 27.4, fat: 3.2, fiber: 4 },
    { id: 'brown-rice', name: 'Brown Rice', category: 'Carbs & Grains', portion: '1 cup cooked (195 g)', grams: 195, calories: 218, protein: 4.5, carbs: 45.8, fat: 1.6, fiber: 3.5 },
    { id: 'white-rice', name: 'White Rice', category: 'Carbs & Grains', portion: '1 cup cooked (158 g)', grams: 158, calories: 205, protein: 4.3, carbs: 44.5, fat: 0.4, fiber: 0.6 },
    { id: 'quinoa', name: 'Quinoa', category: 'Carbs & Grains', portion: '1 cup cooked (185 g)', grams: 185, calories: 222, protein: 8.1, carbs: 39.4, fat: 3.6, fiber: 5.2 },
    { id: 'sweet-potato', name: 'Sweet Potato', category: 'Carbs & Grains', portion: '1 medium baked (150 g)', grams: 150, calories: 135, protein: 3, carbs: 31.1, fat: 0.2, fiber: 4.9 },
    { id: 'boiled-potato', name: 'Boiled Potato', category: 'Carbs & Grains', portion: '1 medium (170 g)', grams: 170, calories: 148, protein: 3.2, carbs: 34, fat: 0.2, fiber: 3.1 },
    { id: 'whole-wheat-bread', name: 'Whole Wheat Bread', category: 'Carbs & Grains', portion: '2 slices (64 g)', grams: 64, calories: 162, protein: 7.8, carbs: 27.6, fat: 2.2, fiber: 4.4 },
    { id: 'sourdough-bread', name: 'Sourdough Bread', category: 'Carbs & Grains', portion: '2 slices (80 g)', grams: 80, calories: 216, protein: 7.6, carbs: 42.4, fat: 1.2, fiber: 2.2 },
    { id: 'whole-wheat-pasta', name: 'Whole Wheat Pasta', category: 'Carbs & Grains', portion: '1 cup cooked (140 g)', grams: 140, calories: 174, protein: 7.5, carbs: 37.2, fat: 0.8, fiber: 6.3 },
    { id: 'rice-noodles', name: 'Cooked Rice Noodles', category: 'Carbs & Grains', portion: '1 cup (176 g)', grams: 176, calories: 192, protein: 1.6, carbs: 44, fat: 0.4, fiber: 1.8 },
    { id: 'corn-on-cob', name: 'Boiled Sweet Corn', category: 'Carbs & Grains', portion: '1 medium ear (103 g)', grams: 103, calories: 99, protein: 3.5, carbs: 21.6, fat: 1.5, fiber: 2.5 },
    { id: 'granola', name: 'Low-Sugar Granola', category: 'Carbs & Grains', portion: '1/2 cup (55 g)', grams: 55, calories: 238, protein: 6.2, carbs: 33.5, fat: 8.8, fiber: 4.5 },
    { id: 'rolled-oats-dry', name: 'Rolled Oats (Dry)', category: 'Carbs & Grains', portion: '1/2 cup (40 g)', grams: 40, calories: 152, protein: 5.3, carbs: 27, fat: 2.7, fiber: 4 },

    // --- Vegetables (11) ---
    { id: 'steamed-broccoli', name: 'Steamed Broccoli', category: 'Vegetables', portion: '1.5 cups (150 g)', grams: 150, calories: 52, protein: 3.6, carbs: 10.8, fat: 0.6, fiber: 4.9 },
    { id: 'baby-spinach', name: 'Fresh Baby Spinach', category: 'Vegetables', portion: '2 cups (60 g)', grams: 60, calories: 14, protein: 1.7, carbs: 2.2, fat: 0.2, fiber: 1.3 },
    { id: 'romaine-lettuce', name: 'Romaine Lettuce', category: 'Vegetables', portion: '2 cups shredded (94 g)', grams: 94, calories: 16, protein: 1.2, carbs: 3.1, fat: 0.3, fiber: 2 },
    { id: 'cucumber', name: 'Sliced Cucumber', category: 'Vegetables', portion: '1 cup (120 g)', grams: 120, calories: 18, protein: 0.8, carbs: 4.4, fat: 0.1, fiber: 0.6 },
    { id: 'cherry-tomatoes', name: 'Cherry Tomatoes', category: 'Vegetables', portion: '1 cup (150 g)', grams: 150, calories: 27, protein: 1.3, carbs: 5.8, fat: 0.3, fiber: 1.8 },
    { id: 'carrots', name: 'Raw Carrots', category: 'Vegetables', portion: '1 medium (72 g)', grams: 72, calories: 30, protein: 0.7, carbs: 6.9, fat: 0.2, fiber: 2 },
    { id: 'bell-pepper', name: 'Red Bell Pepper', category: 'Vegetables', portion: '1 medium (120 g)', grams: 120, calories: 37, protein: 1.2, carbs: 7.2, fat: 0.4, fiber: 2.5 },
    { id: 'roasted-asparagus', name: 'Roasted Asparagus', category: 'Vegetables', portion: '8 spears (120 g)', grams: 120, calories: 27, protein: 2.9, carbs: 4.9, fat: 0.2, fiber: 2.5 },
    { id: 'bok-choy', name: 'Steamed Bok Choy', category: 'Vegetables', portion: '1 cup (170 g)', grams: 170, calories: 20, protein: 2.7, carbs: 3, fat: 0.3, fiber: 1.7 },
    { id: 'green-beans', name: 'Steamed Green Beans', category: 'Vegetables', portion: '1 cup (125 g)', grams: 125, calories: 44, protein: 2.4, carbs: 9.9, fat: 0.4, fiber: 4 },
    { id: 'zucchini', name: 'Sauteed Zucchini', category: 'Vegetables', portion: '1 cup (140 g)', grams: 140, calories: 28, protein: 1.6, carbs: 4.4, fat: 0.6, fiber: 1.5 },

    // --- Fruits (11) ---
    { id: 'banana', name: 'Banana', category: 'Fruits', portion: '1 medium (118 g)', grams: 118, calories: 105, protein: 1.3, carbs: 27, fat: 0.4, fiber: 3.1 },
    { id: 'apple', name: 'Apple', category: 'Fruits', portion: '1 medium (182 g)', grams: 182, calories: 95, protein: 0.5, carbs: 25.1, fat: 0.3, fiber: 4.4 },
    { id: 'blueberries', name: 'Blueberries', category: 'Fruits', portion: '1 cup (148 g)', grams: 148, calories: 84, protein: 1.1, carbs: 21.4, fat: 0.5, fiber: 3.6 },
    { id: 'strawberries', name: 'Strawberries', category: 'Fruits', portion: '1 cup halved (152 g)', grams: 152, calories: 49, protein: 1, carbs: 11.7, fat: 0.5, fiber: 3 },
    { id: 'orange', name: 'Orange', category: 'Fruits', portion: '1 medium (131 g)', grams: 131, calories: 62, protein: 1.2, carbs: 15.4, fat: 0.2, fiber: 3.1 },
    { id: 'watermelon', name: 'Watermelon', category: 'Fruits', portion: '2 cups diced (304 g)', grams: 304, calories: 91, protein: 1.9, carbs: 23, fat: 0.5, fiber: 1.2 },
    { id: 'dragon-fruit', name: 'Dragon Fruit (Buah Naga)', category: 'Fruits', portion: '1 cup cubed (180 g)', grams: 180, calories: 108, protein: 2.1, carbs: 23.4, fat: 0.7, fiber: 5.4 },
    { id: 'pineapple', name: 'Fresh Pineapple', category: 'Fruits', portion: '1 cup chunks (165 g)', grams: 165, calories: 82, protein: 0.9, carbs: 21.6, fat: 0.2, fiber: 2.3 },
    { id: 'kiwi', name: 'Kiwi', category: 'Fruits', portion: '2 medium (150 g)', grams: 150, calories: 92, protein: 1.7, carbs: 22, fat: 0.8, fiber: 4.5 },
    { id: 'grapes', name: 'Red Grapes', category: 'Fruits', portion: '1 cup (151 g)', grams: 151, calories: 104, protein: 1.1, carbs: 27.3, fat: 0.2, fiber: 1.4 },
    { id: 'dates', name: 'Medjool Dates', category: 'Fruits', portion: '2 dates (48 g)', grams: 48, calories: 133, protein: 0.9, carbs: 36, fat: 0.1, fiber: 3.2 },

    // --- Dairy & Eggs (10) ---
    { id: 'greek-yogurt', name: 'Greek Yogurt (Plain Nonfat)', category: 'Dairy & Eggs', portion: '1 cup (170 g)', grams: 170, calories: 100, protein: 17.3, carbs: 6.1, fat: 0.7, fiber: 0 },
    { id: 'boiled-egg', name: 'Boiled Egg', category: 'Dairy & Eggs', portion: '1 large egg (50 g)', grams: 50, calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3, fiber: 0 },
    { id: 'scrambled-eggs', name: 'Scrambled Eggs', category: 'Dairy & Eggs', portion: '2 large eggs (120 g)', grams: 120, calories: 182, protein: 12.2, carbs: 1.8, fat: 13.4, fiber: 0 },
    { id: 'cottage-cheese', name: 'Cottage Cheese (Low-Fat)', category: 'Dairy & Eggs', portion: '1/2 cup (113 g)', grams: 113, calories: 92, protein: 13.8, carbs: 4.1, fat: 2.2, fiber: 0 },
    { id: 'egg-whites', name: 'Cooked Egg Whites', category: 'Dairy & Eggs', portion: '4 large whites (132 g)', grams: 132, calories: 68, protein: 14.4, carbs: 1, fat: 0.2, fiber: 0 },
    { id: 'skim-milk', name: 'Low-Fat Milk (1%)', category: 'Dairy & Eggs', portion: '1 glass (240 ml)', grams: 244, calories: 103, protein: 8.2, carbs: 12.2, fat: 2.4, fiber: 0 },
    { id: 'whole-milk', name: 'Whole Milk', category: 'Dairy & Eggs', portion: '1 glass (240 ml)', grams: 244, calories: 149, protein: 7.7, carbs: 11.7, fat: 7.9, fiber: 0 },
    { id: 'cheddar-cheese', name: 'Cheddar Cheese', category: 'Dairy & Eggs', portion: '1 slice / cube (28 g)', grams: 28, calories: 113, protein: 6.8, carbs: 0.9, fat: 9.3, fiber: 0 },
    { id: 'parmesan-cheese', name: 'Grated Parmesan Cheese', category: 'Dairy & Eggs', portion: '2 tbsp (15 g)', grams: 15, calories: 63, protein: 5.4, carbs: 0.6, fat: 4.3, fiber: 0 },
    { id: 'mozzarella-cheese', name: 'Part-Skim Mozzarella', category: 'Dairy & Eggs', portion: '30 g', grams: 30, calories: 76, protein: 7.3, carbs: 0.9, fat: 4.8, fiber: 0 },

    // --- Fats & Nuts (10) ---
    { id: 'avocado', name: 'Avocado', category: 'Fats & Nuts', portion: '1/2 medium (75 g)', grams: 75, calories: 120, protein: 1.5, carbs: 6.4, fat: 11, fiber: 5 },
    { id: 'almonds', name: 'Almonds', category: 'Fats & Nuts', portion: '1 oz / ~23 almonds (28 g)', grams: 28, calories: 164, protein: 6, carbs: 6.1, fat: 14.2, fiber: 3.5 },
    { id: 'peanut-butter', name: 'Peanut Butter', category: 'Fats & Nuts', portion: '1 tbsp (16 g)', grams: 16, calories: 94, protein: 4, carbs: 3.1, fat: 8, fiber: 1 },
    { id: 'olive-oil', name: 'Olive Oil', category: 'Fats & Nuts', portion: '1 tbsp (14 g)', grams: 14, calories: 119, protein: 0, carbs: 0, fat: 13.5, fiber: 0 },
    { id: 'chia-seeds', name: 'Chia Seeds', category: 'Fats & Nuts', portion: '1 tbsp (12 g)', grams: 12, calories: 58, protein: 2, carbs: 5, fat: 3.7, fiber: 4.1 },
    { id: 'walnuts', name: 'Walnuts', category: 'Fats & Nuts', portion: '1 oz / 14 halves (28 g)', grams: 28, calories: 185, protein: 4.3, carbs: 3.9, fat: 18.5, fiber: 1.9 },
    { id: 'cashews', name: 'Roasted Cashews', category: 'Fats & Nuts', portion: '1 oz (28 g)', grams: 28, calories: 163, protein: 4.3, carbs: 9.3, fat: 13.1, fiber: 0.9 },
    { id: 'pumpkin-seeds', name: 'Pumpkin Seeds', category: 'Fats & Nuts', portion: '2 tbsp (20 g)', grams: 20, calories: 112, protein: 6, carbs: 2.1, fat: 9.8, fiber: 1.2 },
    { id: 'butter', name: 'Unsalted Butter', category: 'Fats & Nuts', portion: '1 tbsp (14 g)', grams: 14, calories: 102, protein: 0.1, carbs: 0, fat: 11.5, fiber: 0 },
    { id: 'coconut-oil', name: 'Coconut Oil', category: 'Fats & Nuts', portion: '1 tbsp (14 g)', grams: 14, calories: 121, protein: 0, carbs: 0, fat: 13.5, fiber: 0 },

    // --- Indonesian & Asian (33) ---
    { id: 'nasi-putih', name: 'Nasi Putih', category: 'Indonesian & Asian', portion: '1 porsi / centong (150 g)', grams: 150, calories: 195, protein: 4.1, carbs: 42.3, fat: 0.4, fiber: 0.6 },
    { id: 'nasi-merah', name: 'Nasi Merah', category: 'Indonesian & Asian', portion: '1 porsi / centong (150 g)', grams: 150, calories: 168, protein: 3.9, carbs: 35.4, fat: 1.3, fiber: 2.7 },
    { id: 'dada-ayam-bakar', name: 'Dada Ayam Bakar', category: 'Indonesian & Asian', portion: '1 potong (140 g)', grams: 140, calories: 238, protein: 39.2, carbs: 4.5, fat: 6.5, fiber: 0.2 },
    { id: 'dada-ayam-rebus', name: 'Dada Ayam Rebus', category: 'Indonesian & Asian', portion: '1 potong (140 g)', grams: 140, calories: 215, protein: 42, carbs: 0, fat: 4.8, fiber: 0 },
    { id: 'paha-ayam-goreng', name: 'Paha Ayam Goreng', category: 'Indonesian & Asian', portion: '1 potong (130 g)', grams: 130, calories: 286, protein: 26, carbs: 4, fat: 18.2, fiber: 0.2 },
    { id: 'tempe-kukus', name: 'Tempe Kukus', category: 'Indonesian & Asian', portion: '2 potong sedang (80 g)', grams: 80, calories: 154, protein: 15.2, carbs: 7.5, fat: 7.2, fiber: 3.2 },
    { id: 'tempe-goreng', name: 'Tempe Goreng', category: 'Indonesian & Asian', portion: '2 potong sedang (80 g)', grams: 80, calories: 218, protein: 14.4, carbs: 8.8, fat: 14.2, fiber: 3 },
    { id: 'tahu-putih', name: 'Tahu Putih', category: 'Indonesian & Asian', portion: '2 buah sedang (110 g)', grams: 110, calories: 86, protein: 9.2, carbs: 2.2, fat: 4.8, fiber: 0.8 },
    { id: 'tahu-goreng', name: 'Tahu Goreng', category: 'Indonesian & Asian', portion: '2 buah sedang (100 g)', grams: 100, calories: 148, protein: 9.6, carbs: 3.2, fat: 10.8, fiber: 0.8 },
    { id: 'telur-dadar', name: 'Telur Dadar', category: 'Indonesian & Asian', portion: '1 butir (70 g)', grams: 70, calories: 135, protein: 7.5, carbs: 1.5, fat: 11, fiber: 0.2 },
    { id: 'telur-balado', name: 'Telur Balado', category: 'Indonesian & Asian', portion: '1 butir dengan sambal (80 g)', grams: 80, calories: 146, protein: 7.2, carbs: 4.5, fat: 11.2, fiber: 0.8 },
    { id: 'gado-gado', name: 'Gado-Gado', category: 'Indonesian & Asian', portion: '1 porsi lengkap (300 g)', grams: 300, calories: 398, protein: 17.5, carbs: 38.2, fat: 19.4, fiber: 7.8 },
    { id: 'soto-ayam', name: 'Soto Ayam', category: 'Indonesian & Asian', portion: '1 mangkuk tanpa nasi (320 g)', grams: 320, calories: 245, protein: 22.5, carbs: 16.8, fat: 9.8, fiber: 1.6 },
    { id: 'nasi-goreng-ayam', name: 'Nasi Goreng Ayam', category: 'Indonesian & Asian', portion: '1 piring (280 g)', grams: 280, calories: 486, protein: 20.5, carbs: 61, fat: 17.8, fiber: 2.4 },
    { id: 'sate-ayam-10-tusuk', name: 'Sate Ayam (10 tusuk)', category: 'Indonesian & Asian', portion: '10 tusuk + bumbu kacang (220 g)', grams: 220, calories: 432, protein: 34.5, carbs: 22.4, fat: 22.8, fiber: 2.5 },
    { id: 'rendang-sapi', name: 'Rendang Sapi', category: 'Indonesian & Asian', portion: '1 potong (100 g)', grams: 100, calories: 278, protein: 22.6, carbs: 6.2, fat: 18.2, fiber: 1.2 },
    { id: 'bakso-sapi', name: 'Bakso Sapi', category: 'Indonesian & Asian', portion: '1 mangkuk / 5 butir + mie (330 g)', grams: 330, calories: 342, protein: 21.5, carbs: 36, fat: 12.2, fiber: 1.8 },
    { id: 'pepes-ikan', name: 'Pepes Ikan', category: 'Indonesian & Asian', portion: '1 bungkus (130 g)', grams: 130, calories: 172, protein: 24.5, carbs: 4.2, fat: 6.2, fiber: 1 },
    { id: 'ikan-kembung-bakar', name: 'Ikan Kembung Bakar', category: 'Indonesian & Asian', portion: '1 ekor (120 g)', grams: 120, calories: 196, protein: 26.4, carbs: 1.8, fat: 9.2, fiber: 0.2 },
    { id: 'tumis-kangkung', name: 'Tumis Kangkung', category: 'Indonesian & Asian', portion: '1 porsi (140 g)', grams: 140, calories: 96, protein: 3.4, carbs: 7.2, fat: 6.2, fiber: 2.8 },
    { id: 'capcay-sayur', name: 'Capcay Sayur', category: 'Indonesian & Asian', portion: '1 mangkuk (220 g)', grams: 220, calories: 148, protein: 7.5, carbs: 14.2, fat: 6.8, fiber: 4.2 },
    { id: 'sayur-asem', name: 'Sayur Asem', category: 'Indonesian & Asian', portion: '1 mangkuk (250 g)', grams: 250, calories: 92, protein: 3.8, carbs: 14.5, fat: 2.2, fiber: 3.6 },
    { id: 'pecel-sayur', name: 'Pecel Sayur', category: 'Indonesian & Asian', portion: '1 porsi + bumbu kacang (240 g)', grams: 240, calories: 264, protein: 11.2, carbs: 28.4, fat: 11.8, fiber: 6.5 },
    { id: 'bubur-ayam', name: 'Bubur Ayam', category: 'Indonesian & Asian', portion: '1 mangkuk (320 g)', grams: 320, calories: 336, protein: 16.8, carbs: 46.5, fat: 9.2, fiber: 1.6 },
    { id: 'pisang-ambon', name: 'Pisang Ambon', category: 'Indonesian & Asian', portion: '1 buah sedang (115 g)', grams: 115, calories: 106, protein: 1.2, carbs: 27, fat: 0.3, fiber: 2.8 },
    { id: 'pepaya', name: 'Pepaya', category: 'Indonesian & Asian', portion: '1 potong besar (160 g)', grams: 160, calories: 69, protein: 0.8, carbs: 17.3, fat: 0.4, fiber: 2.7 },
    { id: 'mangga', name: 'Mangga', category: 'Indonesian & Asian', portion: '1 buah sedang (165 g)', grams: 165, calories: 99, protein: 1.4, carbs: 24.7, fat: 0.6, fiber: 2.6 },
    { id: 'es-teh-tawar', name: 'Es Teh Tawar', category: 'Indonesian & Asian', portion: '1 gelas (300 ml)', grams: 300, calories: 2, protein: 0, carbs: 0.5, fat: 0, fiber: 0 },
    { id: 'kopi-hitam-tanpa-gula', name: 'Kopi Hitam Tanpa Gula', category: 'Indonesian & Asian', portion: '1 cangkir (240 ml)', grams: 240, calories: 4, protein: 0.3, carbs: 0.6, fat: 0, fiber: 0 },
    { id: 'teh-tarik', name: 'Teh Tarik', category: 'Indonesian & Asian', portion: '1 gelas (250 ml)', grams: 250, calories: 158, protein: 3.6, carbs: 24.5, fat: 5.1, fiber: 0 },
    { id: 'susu-kedelai', name: 'Susu Kedelai', category: 'Indonesian & Asian', portion: '1 gelas (250 ml)', grams: 250, calories: 112, protein: 7.8, carbs: 10.5, fat: 4.3, fiber: 1.2 },
    { id: 'ayam-geprek-dada', name: 'Ayam Geprek (Dada)', category: 'Indonesian & Asian', portion: '1 potong tanpa nasi (150 g)', grams: 150, calories: 332, protein: 31.5, carbs: 14.5, fat: 16.4, fiber: 1.1 },
    { id: 'rawon-sapi', name: 'Rawon Sapi', category: 'Indonesian & Asian', portion: '1 mangkuk tanpa nasi (280 g)', grams: 280, calories: 268, protein: 22.8, carbs: 9.5, fat: 15.6, fiber: 1.4 },

    // --- Meals & Dishes (10) ---
    { id: 'caesar-salad', name: 'Caesar Salad', category: 'Meals & Dishes', portion: '1 bowl with chicken (320 g)', grams: 320, calories: 430, protein: 34, carbs: 18, fat: 24, fiber: 4.5 },
    { id: 'turkey-sandwich', name: 'Turkey Sandwich', category: 'Meals & Dishes', portion: '1 whole wheat sandwich (220 g)', grams: 220, calories: 365, protein: 28.5, carbs: 39, fat: 10.2, fiber: 5.2 },
    { id: 'salmon-quinoa-bowl', name: 'Salmon & Avocado Quinoa Bowl', category: 'Meals & Dishes', portion: '1 bowl (390 g)', grams: 390, calories: 585, protein: 36.2, carbs: 43.4, fat: 29.8, fiber: 10.2 },
    { id: 'chicken-teriyaki-bowl', name: 'Chicken Teriyaki Rice Bowl', category: 'Meals & Dishes', portion: '1 bowl (370 g)', grams: 370, calories: 520, protein: 38, carbs: 64, fat: 12, fiber: 3.6 },
    { id: 'avocado-toast-egg', name: 'Avocado Toast with Poached Egg', category: 'Meals & Dishes', portion: '2 slices (210 g)', grams: 210, calories: 388, protein: 16.5, carbs: 31, fat: 22, fiber: 7.4 },
    { id: 'beef-burrito-bowl', name: 'Beef & Black Bean Burrito Bowl', category: 'Meals & Dishes', portion: '1 bowl (400 g)', grams: 400, calories: 560, protein: 37, carbs: 56, fat: 20.5, fiber: 11.2 },
    { id: 'spaghetti-bolognese', name: 'Spaghetti Bolognese', category: 'Meals & Dishes', portion: '1 plate (340 g)', grams: 340, calories: 472, protein: 26, carbs: 58, fat: 15, fiber: 4.8 },
    { id: 'greek-chicken-wrap', name: 'Grilled Chicken Greek Wrap', category: 'Meals & Dishes', portion: '1 wrap (250 g)', grams: 250, calories: 412, protein: 32, carbs: 38, fat: 14.5, fiber: 4.2 },
    { id: 'tofu-veggie-stirfry', name: 'Tofu & Broccoli Stir-Fry', category: 'Meals & Dishes', portion: '1 plate (300 g)', grams: 300, calories: 294, protein: 20.2, carbs: 21, fat: 14.4, fiber: 5.8 },
    { id: 'tuna-salad-bowl', name: 'Mediterranean Tuna Salad Bowl', category: 'Meals & Dishes', portion: '1 bowl (290 g)', grams: 290, calories: 342, protein: 32.5, carbs: 16.8, fat: 16, fiber: 5.4 },

    // --- Drinks & Snacks (10) ---
    { id: 'dark-chocolate', name: 'Dark Chocolate (70% Cacao)', category: 'Drinks & Snacks', portion: '3 squares (30 g)', grams: 30, calories: 170, protein: 2.3, carbs: 13.8, fat: 12.8, fiber: 3.3 },
    { id: 'protein-bar', name: 'High-Protein Bar', category: 'Drinks & Snacks', portion: '1 bar (60 g)', grams: 60, calories: 215, protein: 20, carbs: 21, fat: 6.5, fiber: 6 },
    { id: 'rice-cakes', name: 'Plain Brown Rice Cakes', category: 'Drinks & Snacks', portion: '2 cakes (18 g)', grams: 18, calories: 70, protein: 1.5, carbs: 14.8, fat: 0.5, fiber: 0.8 },
    { id: 'hummus-veggie', name: 'Hummus', category: 'Drinks & Snacks', portion: '3 tbsp (45 g)', grams: 45, calories: 108, protein: 3.5, carbs: 9.2, fat: 6.4, fiber: 2.4 },
    { id: 'green-tea-unsweetened', name: 'Unsweetened Green Tea', category: 'Drinks & Snacks', portion: '1 cup (240 ml)', grams: 240, calories: 2, protein: 0, carbs: 0.4, fat: 0, fiber: 0 },
    { id: 'iced-latte-lowfat', name: 'Iced Latte (Low-Fat Milk, No Sugar)', category: 'Drinks & Snacks', portion: '1 tall glass (300 ml)', grams: 300, calories: 98, protein: 7.4, carbs: 10.8, fat: 2.5, fiber: 0 },
    { id: 'matcha-latte-oat', name: 'Matcha Oat Latte (Lightly Sweetened)', category: 'Drinks & Snacks', portion: '1 glass (300 ml)', grams: 300, calories: 142, protein: 2.8, carbs: 22.5, fat: 4.5, fiber: 1.5 },
    { id: 'coconut-water', name: 'Fresh Coconut Water', category: 'Drinks & Snacks', portion: '1 glass (250 ml)', grams: 250, calories: 48, protein: 1.8, carbs: 9.6, fat: 0.5, fiber: 2.5 },
    { id: 'roasted-seaweed', name: 'Roasted Seaweed Snacks', category: 'Drinks & Snacks', portion: '1 pack (10 g)', grams: 10, calories: 48, protein: 2.2, carbs: 2.8, fat: 3.1, fiber: 1.5 },
    { id: 'popcorn-airpopped', name: 'Air-Popped Popcorn', category: 'Drinks & Snacks', portion: '3 cups (24 g)', grams: 24, calories: 93, protein: 3.1, carbs: 18.7, fat: 1.1, fiber: 3.5 }
  ];

  function toSvgDataUri(svgString) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svgString.trim());
  }

  var SALMON_SVG = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 270">',
    '<defs>',
    '  <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">',
    '    <stop offset="0%" stop-color="#f3f7f4"/><stop offset="100%" stop-color="#e3ece6"/>',
    '  </linearGradient>',
    '  <linearGradient id="salmonGrad" x1="0" y1="0" x2="1" y2="1">',
    '    <stop offset="0%" stop-color="#fb8c6f"/><stop offset="100%" stop-color="#e65c44"/>',
    '  </linearGradient>',
    '  <filter id="sh1" x="-15%" y="-15%" width="130%" height="130%">',
    '    <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#1e293b" flood-opacity="0.14"/>',
    '  </filter>',
    '</defs>',
    '<rect width="360" height="270" fill="url(#bg1)"/>',
    '<circle cx="180" cy="135" r="108" fill="#ffffff" filter="url(#sh1)"/>',
    '<circle cx="180" cy="135" r="96" fill="#fafaf9" stroke="#e7e5e4" stroke-width="2"/>',
    // Greens bed
    '<g fill="#4ade80" opacity="0.88">',
    '  <ellipse cx="140" cy="110" rx="34" ry="20" transform="rotate(-22 140 110)" fill="#22c55e"/>',
    '  <ellipse cx="122" cy="145" rx="30" ry="18" transform="rotate(15 122 145)" fill="#16a34a"/>',
    '  <ellipse cx="158" cy="168" rx="32" ry="17" transform="rotate(-8 158 168)" fill="#4ade80"/>',
    '</g>',
    // Quinoa mound
    '<circle cx="215" cy="162" r="42" fill="#f5e6c8"/>',
    '<g fill="#d6b47c">',
    '  <circle cx="202" cy="148" r="2.5"/><circle cx="216" cy="154" r="2.5"/><circle cx="228" cy="146" r="2.5"/>',
    '  <circle cx="195" cy="165" r="2.5"/><circle cx="211" cy="172" r="2.5"/><circle cx="227" cy="168" r="2.5"/>',
    '  <circle cx="238" cy="158" r="2.5"/><circle cx="206" cy="183" r="2.5"/><circle cx="221" cy="181" r="2.5"/>',
    '</g>',
    // Avocado slices
    '<g transform="translate(115, 130)">',
    '  <ellipse cx="0" cy="0" rx="22" ry="11" transform="rotate(-30)" fill="#84cc16" stroke="#4d7c0f" stroke-width="2"/>',
    '  <ellipse cx="12" cy="16" rx="22" ry="11" transform="rotate(-18 12 16)" fill="#a3e635" stroke="#4d7c0f" stroke-width="2"/>',
    '  <ellipse cx="26" cy="30" rx="22" ry="11" transform="rotate(-6 26 30)" fill="#bef264" stroke="#4d7c0f" stroke-width="2"/>',
    '</g>',
    // Grilled salmon fillet
    '<g transform="translate(185, 86) rotate(12)">',
    '  <rect x="-46" y="-24" width="94" height="50" rx="14" fill="url(#salmonGrad)"/>',
    '  <path d="M-36 -10 Q-12 -18 10 -10 T40 -10" fill="none" stroke="#ffd4c4" stroke-width="2.5" opacity="0.75"/>',
    '  <path d="M-36 4 Q-12 -4 10 4 T40 4" fill="none" stroke="#ffd4c4" stroke-width="2.5" opacity="0.75"/>',
    '  <path d="M-36 17 Q-12 9 10 17 T40 17" fill="none" stroke="#ffd4c4" stroke-width="2.5" opacity="0.75"/>',
    '  <line x1="-26" y1="-22" x2="-12" y2="24" stroke="#7c2d12" stroke-width="2.5" opacity="0.35" stroke-linecap="round"/>',
    '  <line x1="2" y1="-22" x2="16" y2="24" stroke="#7c2d12" stroke-width="2.5" opacity="0.35" stroke-linecap="round"/>',
    '  <line x1="28" y1="-20" x2="40" y2="22" stroke="#7c2d12" stroke-width="2.5" opacity="0.35" stroke-linecap="round"/>',
    '</g>',
    // Edamame & lemon wedge garnish
    '<circle cx="236" cy="118" r="6" fill="#65a30d"/><circle cx="248" cy="126" r="6" fill="#84cc16"/>',
    '<path d="M124 88 A18 18 0 0 1 154 78 Z" fill="#facc15" stroke="#fef08a" stroke-width="2"/>',
    '</svg>'
  ].join('');

  var NASI_AYAM_SVG = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 270">',
    '<defs>',
    '  <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">',
    '    <stop offset="0%" stop-color="#fdf6ec"/><stop offset="100%" stop-color="#efe3d1"/>',
    '  </linearGradient>',
    '  <filter id="sh2" x="-15%" y="-15%" width="130%" height="130%">',
    '    <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#292524" flood-opacity="0.15"/>',
    '  </filter>',
    '</defs>',
    '<rect width="360" height="270" fill="url(#bg2)"/>',
    '<circle cx="180" cy="135" r="108" fill="#ffffff" filter="url(#sh2)"/>',
    '<circle cx="180" cy="135" r="95" fill="#faf8f5" stroke="#e5e0d8" stroke-width="2"/>',
    // Nasi Merah dome
    '<circle cx="136" cy="132" r="40" fill="#a16258"/>',
    '<g fill="#7f433a" opacity="0.65">',
    '  <circle cx="122" cy="118" r="2.2"/><circle cx="138" cy="112" r="2.2"/><circle cx="152" cy="124" r="2.2"/>',
    '  <circle cx="118" cy="136" r="2.2"/><circle cx="134" cy="134" r="2.2"/><circle cx="148" cy="144" r="2.2"/>',
    '  <circle cx="127" cy="152" r="2.2"/><circle cx="142" cy="155" r="2.2"/>',
    '</g>',
    // Dada Ayam Panggang
    '<g transform="translate(212, 108) rotate(-14)">',
    '  <ellipse cx="0" cy="0" rx="44" ry="26" fill="#d97706"/>',
    '  <ellipse cx="0" cy="-2" rx="40" ry="22" fill="#ea8c27"/>',
    '  <line x1="-24" y1="-16" x2="-12" y2="18" stroke="#78350f" stroke-width="3" stroke-linecap="round" opacity="0.6"/>',
    '  <line x1="-4" y1="-19" x2="8" y2="19" stroke="#78350f" stroke-width="3" stroke-linecap="round" opacity="0.6"/>',
    '  <line x1="16" y1="-17" x2="26" y2="16" stroke="#78350f" stroke-width="3" stroke-linecap="round" opacity="0.6"/>',
    '</g>',
    // Tempe slices
    '<g transform="translate(208, 168)">',
    '  <rect x="-34" y="-14" width="38" height="22" rx="4" transform="rotate(-12)" fill="#e7c99b" stroke="#b48342" stroke-width="2"/>',
    '  <rect x="0" y="-4" width="38" height="22" rx="4" transform="rotate(8)" fill="#deb982" stroke="#b48342" stroke-width="2"/>',
    '  <circle cx="-18" cy="-4" r="2" fill="#f5ead6"/><circle cx="-8" cy="-8" r="2" fill="#f5ead6"/>',
    '  <circle cx="16" cy="6" r="2" fill="#f5ead6"/><circle cx="24" cy="10" r="2" fill="#f5ead6"/>',
    '</g>',
    // Greens / Tumis Kangkung & Cucumber + Sambal
    '<path d="M126 184 Q154 166 172 192 Q146 212 126 184 Z" fill="#16a34a"/>',
    '<path d="M138 194 Q166 176 182 202 Q154 218 138 194 Z" fill="#22c55e"/>',
    '<circle cx="164" cy="82" r="14" fill="#86efac" stroke="#16a34a" stroke-width="2.5"/>',
    '<circle cx="184" cy="76" r="13" fill="#86efac" stroke="#16a34a" stroke-width="2.5"/>',
    '<circle cx="168" cy="158" r="11" fill="#dc2626"/>',
    '</svg>'
  ].join('');

  var CAESAR_SVG = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 270">',
    '<defs>',
    '  <linearGradient id="bg3" x1="0" y1="0" x2="1" y2="1">',
    '    <stop offset="0%" stop-color="#f2f8ef"/><stop offset="100%" stop-color="#e0edd8"/>',
    '  </linearGradient>',
    '  <filter id="sh3" x="-15%" y="-15%" width="130%" height="130%">',
    '    <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#1e293b" flood-opacity="0.14"/>',
    '  </filter>',
    '</defs>',
    '<rect width="360" height="270" fill="url(#bg3)"/>',
    '<circle cx="180" cy="135" r="108" fill="#ffffff" filter="url(#sh3)"/>',
    '<circle cx="180" cy="135" r="95" fill="#fbfdfb" stroke="#e2e8e0" stroke-width="2"/>',
    // Romaine leaves
    '<g>',
    '  <ellipse cx="145" cy="108" rx="44" ry="26" transform="rotate(-25 145 108)" fill="#4ade80"/>',
    '  <ellipse cx="212" cy="116" rx="44" ry="24" transform="rotate(24 212 116)" fill="#22c55e"/>',
    '  <ellipse cx="140" cy="160" rx="46" ry="24" transform="rotate(20 140 160)" fill="#22c55e"/>',
    '  <ellipse cx="210" cy="162" rx="42" ry="25" transform="rotate(-18 210 162)" fill="#4ade80"/>',
    '  <circle cx="180" cy="135" r="46" fill="#86efac" opacity="0.65"/>',
    '</g>',
    // Grilled chicken strips
    '<g fill="#e8b878" stroke="#b47b38" stroke-width="1.5">',
    '  <rect x="132" y="102" width="76" height="16" rx="7" transform="rotate(-10 170 110)"/>',
    '  <rect x="140" y="124" width="80" height="16" rx="7" transform="rotate(-6 180 132)"/>',
    '  <rect x="136" y="146" width="72" height="16" rx="7" transform="rotate(-12 172 154)"/>',
    '</g>',
    // Croutons
    '<g fill="#d99b43" stroke="#925e18" stroke-width="1.5">',
    '  <rect x="115" y="126" width="16" height="16" rx="3" transform="rotate(14 123 134)"/>',
    '  <rect x="224" y="138" width="16" height="16" rx="3" transform="rotate(-18 232 146)"/>',
    '  <rect x="172" y="176" width="15" height="15" rx="3" transform="rotate(25 179 183)"/>',
    '</g>',
    // Parmesan shavings & cherry tomatoes
    '<g fill="#fef3c7" stroke="#f59e0b" stroke-width="0.8">',
    '  <polygon points="154,90 172,94 162,102"/>',
    '  <polygon points="204,100 220,106 208,112"/>',
    '  <polygon points="146,166 164,170 152,178"/>',
    '</g>',
    '<circle cx="122" cy="162" r="8" fill="#ef4444"/><circle cx="234" cy="108" r="8" fill="#ef4444"/>',
    '</svg>'
  ].join('');

  var OATS_SVG = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 270">',
    '<defs>',
    '  <linearGradient id="bg4" x1="0" y1="0" x2="1" y2="1">',
    '    <stop offset="0%" stop-color="#f7f2fa"/><stop offset="100%" stop-color="#ebe3f3"/>',
    '  </linearGradient>',
    '  <filter id="sh4" x="-15%" y="-15%" width="130%" height="130%">',
    '    <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#312e81" flood-opacity="0.14"/>',
    '  </filter>',
    '</defs>',
    '<rect width="360" height="270" fill="url(#bg4)"/>',
    '<circle cx="180" cy="135" r="102" fill="#ffffff" filter="url(#sh4)"/>',
    '<circle cx="180" cy="135" r="86" fill="#f3eadb" stroke="#e2d9c8" stroke-width="3"/>',
    // Oat flakes texture
    '<g fill="#dfd0b8">',
    '  <ellipse cx="145" cy="115" rx="6" ry="3" transform="rotate(20 145 115)"/>',
    '  <ellipse cx="176" cy="128" rx="6" ry="3" transform="rotate(-15 176 128)"/>',
    '  <ellipse cx="164" cy="158" rx="6" ry="3" transform="rotate(35 164 158)"/>',
    '  <ellipse cx="204" cy="164" rx="6" ry="3" transform="rotate(-30 204 164)"/>',
    '  <ellipse cx="136" cy="148" rx="6" ry="3" transform="rotate(10 136 148)"/>',
    '</g>',
    // Banana slices
    '<g fill="#fef08a" stroke="#eab308" stroke-width="2">',
    '  <circle cx="138" cy="108" r="14"/><circle cx="126" cy="130" r="14"/><circle cx="132" cy="154" r="14"/>',
    '</g>',
    // Blueberries
    '<g fill="#3b82f6">',
    '  <circle cx="194" cy="96" r="8"/><circle cx="212" cy="102" r="8"/><circle cx="204" cy="116" r="8"/>',
    '  <circle cx="224" cy="118" r="7.5"/><circle cx="184" cy="110" r="7.5"/>',
    '</g>',
    // Strawberries
    '<g fill="#e11d48">',
    '  <ellipse cx="214" cy="154" rx="14" ry="11" transform="rotate(24 214 154)"/>',
    '  <ellipse cx="192" cy="174" rx="14" ry="11" transform="rotate(-18 192 174)"/>',
    '</g>',
    // Chia seed sprinkle
    '<g fill="#334155">',
    '  <circle cx="168" cy="138" r="1.8"/><circle cx="178" cy="145" r="1.8"/><circle cx="160" cy="146" r="1.8"/>',
    '  <circle cx="185" cy="132" r="1.8"/><circle cx="172" cy="156" r="1.8"/><circle cx="155" cy="128" r="1.8"/>',
    '  <circle cx="194" cy="142" r="1.8"/><circle cx="164" cy="172" r="1.8"/>',
    '</g>',
    // Almond slivers
    '<ellipse cx="172" cy="100" rx="9" ry="3.5" transform="rotate(-24 172 100)" fill="#d6b084"/>',
    '<ellipse cx="156" cy="178" rx="9" ry="3.5" transform="rotate(15 156 178)" fill="#d6b084"/>',
    '</svg>'
  ].join('');

  var SAMPLE_MEALS = [
    {
      id: 'sample-salmon',
      title: 'Grilled Salmon & Avocado Quinoa Bowl',
      subtitle: '~585 kcal · High Omega-3',
      defaultSlot: 'dinner',
      imageDataUrl: toSvgDataUri(SALMON_SVG),
      analysis: {
        mealName: 'Grilled Salmon & Avocado Quinoa Bowl',
        confidence: 'high',
        healthNotes: 'Rich in heart-healthy omega-3 fatty acids, complete protein, and slow-digesting complex carbohydrates with generous dietary fiber.',
        warnings: [],
        items: [
          { name: 'Grilled Salmon Fillet', portion: '1 fillet (140 g)', grams: 140, calories: 291, protein: 28, carbs: 0, fat: 19, fiber: 0 },
          { name: 'Cooked Quinoa', portion: '3/4 cup (140 g)', grams: 140, calories: 168, protein: 6.1, carbs: 29.8, fat: 2.7, fiber: 3.9 },
          { name: 'Sliced Avocado', portion: '1/2 medium (65 g)', grams: 65, calories: 104, protein: 1.3, carbs: 5.5, fat: 9.5, fiber: 4.4 },
          { name: 'Baby Spinach & Edamame', portion: '1 cup mixed (80 g)', grams: 80, calories: 22, protein: 2.3, carbs: 2.9, fat: 0.3, fiber: 1.9 }
        ]
      }
    },
    {
      id: 'sample-nasi-ayam',
      title: 'Nasi Merah, Dada Ayam Panggang & Tempe',
      subtitle: '~540 kcal · Balanced Indonesian',
      defaultSlot: 'lunch',
      imageDataUrl: toSvgDataUri(NASI_AYAM_SVG),
      analysis: {
        mealName: 'Nasi Merah, Dada Ayam Panggang & Tempe',
        confidence: 'high',
        healthNotes: 'High-protein Indonesian plate pairing lean grilled chicken breast and fermented tempeh with low-GI red rice and fresh vegetables.',
        warnings: [],
        items: [
          { name: 'Nasi Merah', portion: '1 porsi (150 g)', grams: 150, calories: 168, protein: 3.9, carbs: 35.4, fat: 1.3, fiber: 2.7 },
          { name: 'Dada Ayam Bakar', portion: '1 potong (140 g)', grams: 140, calories: 238, protein: 39.2, carbs: 4.5, fat: 6.5, fiber: 0.2 },
          { name: 'Tempe Kukus', portion: '1.5 potong (60 g)', grams: 60, calories: 116, protein: 11.4, carbs: 5.6, fat: 5.4, fiber: 2.4 },
          { name: 'Lalapan Timun & Kemangi', portion: '1 porsi (75 g)', grams: 75, calories: 18, protein: 0.9, carbs: 3.5, fat: 0.2, fiber: 1.5 }
        ]
      }
    },
    {
      id: 'sample-caesar',
      title: 'Grilled Chicken Caesar Salad',
      subtitle: '~430 kcal · Light & Crisp',
      defaultSlot: 'lunch',
      imageDataUrl: toSvgDataUri(CAESAR_SVG),
      analysis: {
        mealName: 'Grilled Chicken Caesar Salad',
        confidence: 'high',
        healthNotes: 'Crisp romaine and lean grilled chicken provide strong satiety with moderate calories; dressing and parmesan supply most of the fat.',
        warnings: [],
        items: [
          { name: 'Grilled Chicken Breast', portion: '130 g sliced', grams: 130, calories: 215, protein: 40.3, carbs: 0, fat: 4.7, fiber: 0 },
          { name: 'Romaine Lettuce & Cherry Tomatoes', portion: '2.5 cups (140 g)', grams: 140, calories: 24, protein: 1.8, carbs: 4.7, fat: 0.4, fiber: 2.8 },
          { name: 'Caesar Dressing', portion: '2 tbsp (30 g)', grams: 30, calories: 112, protein: 0.8, carbs: 1.8, fat: 11.4, fiber: 0 },
          { name: 'Croutons & Shaved Parmesan', portion: '1 small handful (25 g)', grams: 25, calories: 79, protein: 3.9, carbs: 8.5, fat: 3.3, fiber: 0.5 }
        ]
      }
    },
    {
      id: 'sample-oats',
      title: 'Overnight Berry & Chia Protein Oats',
      subtitle: '~395 kcal · High Fiber Breakfast',
      defaultSlot: 'breakfast',
      imageDataUrl: toSvgDataUri(OATS_SVG),
      analysis: {
        mealName: 'Overnight Berry & Chia Protein Oats',
        confidence: 'high',
        healthNotes: 'Sustained-energy breakfast combining beta-glucan oat fiber, probiotic Greek yogurt, antioxidant berries, and omega-rich chia seeds.',
        warnings: [],
        items: [
          { name: 'Rolled Oats (Dry)', portion: '1/2 cup (40 g)', grams: 40, calories: 152, protein: 5.3, carbs: 27, fat: 2.7, fiber: 4 },
          { name: 'Greek Yogurt (Plain Nonfat)', portion: '3/4 cup (130 g)', grams: 130, calories: 77, protein: 13.2, carbs: 4.7, fat: 0.5, fiber: 0 },
          { name: 'Blueberries & Strawberries', portion: '1 cup mixed (140 g)', grams: 140, calories: 64, protein: 1, carbs: 15.8, fat: 0.4, fiber: 3.2 },
          { name: 'Chia Seeds & Banana Slices', portion: '1 tbsp chia + 1/2 banana (65 g)', grams: 65, calories: 102, protein: 2.6, carbs: 16.5, fat: 3.8, fiber: 5.4 }
        ]
      }
    }
  ];

  function search(query, limit) {
    var maxResults = typeof limit === 'number' && limit > 0 ? limit : 15;
    var trimmed = (query || '').trim().toLowerCase();
    if (!trimmed) {
      return ITEMS.slice(0, maxResults);
    }

    var tokens = trimmed.split(/\s+/).filter(Boolean);
    var scored = [];

    for (var i = 0; i < ITEMS.length; i++) {
      var item = ITEMS[i];
      var nameLower = item.name.toLowerCase();
      var catLower = item.category.toLowerCase();
      var combined = nameLower + ' ' + catLower;

      var allMatch = true;
      for (var t = 0; t < tokens.length; t++) {
        if (combined.indexOf(tokens[t]) === -1) {
          allMatch = false;
          break;
        }
      }
      if (!allMatch) continue;

      var score = 10;
      if (nameLower === trimmed) {
        score = 100;
      } else if (nameLower.indexOf(trimmed) === 0) {
        score = 80;
      } else if (nameLower.indexOf(trimmed) !== -1) {
        score = 60;
      } else if (nameLower.indexOf(tokens[0]) === 0) {
        score = 45;
      } else if (catLower.indexOf(trimmed) !== -1) {
        score = 20;
      }

      scored.push({ item: item, score: score, index: i });
    }

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    });

    var results = [];
    for (var j = 0; j < scored.length && j < maxResults; j++) {
      results.push(scored[j].item);
    }
    return results;
  }

  function getById(id) {
    if (!id) return null;
    for (var i = 0; i < ITEMS.length; i++) {
      if (ITEMS[i].id === id) return ITEMS[i];
    }
    for (var j = 0; j < SAMPLE_MEALS.length; j++) {
      if (SAMPLE_MEALS[j].id === id) return SAMPLE_MEALS[j];
    }
    return null;
  }

  function getCategories() {
    return CATEGORIES.slice();
  }

  CalorieLens.FoodDB = {
    ITEMS: ITEMS,
    SAMPLE_MEALS: SAMPLE_MEALS,
    search: search,
    getById: getById,
    getCategories: getCategories
  };
})(window);
