// MOCK Monday meal data for ETH and UZH mensas
// This is SAMPLE/MOCK data - replace with actual menu information from scraper
// Source: Example data (not real menu)

export const mondayMeals = [
  // Mensa Polyterrasse - Monday Specials
  {
    location: 'Mensa Polyterrasse',
    name: 'MOCK: Spaghetti Carbonara',
    description: '[SAMPLE DATA] Classic Italian pasta with bacon, eggs, parmesan cheese, and black pepper',
    price_student: 9.50,
    category: 'Pasta Line',
    dietary_info: [],
    allergens: ['gluten', 'dairy', 'eggs'],
  },
  {
    location: 'Mensa Polyterrasse',
    name: 'MOCK: Veggie Burger mit Süsskartoffel-Pommes',
    description: '[SAMPLE DATA] Grilled vegetable patty with lettuce, tomato, and sweet potato fries',
    price_student: 11.90,
    category: 'Grill',
    dietary_info: ['vegetarian'],
    allergens: ['gluten'],
  },
  {
    location: 'Mensa Polyterrasse',
    name: 'MOCK: Poulet Curry mit Reis',
    description: '[SAMPLE DATA] Tender chicken in mild curry sauce served with basmati rice',
    price_student: 12.50,
    category: 'World',
    dietary_info: ['gluten-free'],
    allergens: [],
  },

  // Untere Mensa - Monday Menu
  {
    location: 'Untere Mensa',
    name: 'MOCK: Schweinsschnitzel mit Kartoffelsalat',
    description: '[SAMPLE DATA] Breaded pork schnitzel with traditional Swiss potato salad',
    price_student: 13.90,
    category: 'Butcher',
    dietary_info: [],
    allergens: ['gluten', 'eggs'],
  },
  {
    location: 'Untere Mensa',
    name: 'MOCK: Gemüse-Lasagne',
    description: '[SAMPLE DATA] Layered pasta with seasonal vegetables, tomato sauce, and cheese',
    price_student: 10.50,
    category: 'Vegetarian',
    dietary_info: ['vegetarian'],
    allergens: ['gluten', 'dairy'],
  },
  {
    location: 'Untere Mensa',
    name: 'MOCK: Quinoa-Bowl mit geröstetem Gemüse',
    description: '[SAMPLE DATA] Quinoa with roasted seasonal vegetables, chickpeas, and tahini dressing',
    price_student: 11.20,
    category: 'Green',
    dietary_info: ['vegan', 'vegetarian', 'gluten-free'],
    allergens: [],
  },

  // FUSION meal - Monday Specials
  {
    location: 'FUSION meal',
    name: 'MOCK: Rindsgeschnetzeltes Züri Art',
    description: '[SAMPLE DATA] Sliced veal in cream sauce with mushrooms, served with rösti',
    price_student: 15.50,
    category: 'Traditional',
    dietary_info: [],
    allergens: ['dairy'],
  },
  {
    location: 'FUSION meal',
    name: 'MOCK: Tofu-Gemüse-Wok',
    description: '[SAMPLE DATA] Stir-fried tofu with Asian vegetables and soy sauce, served with rice',
    price_student: 9.90,
    category: 'Asia',
    dietary_info: ['vegan', 'vegetarian'],
    allergens: ['soy'],
  },

  // Mensa Irchel - Monday Menu
  {
    location: 'Mensa Irchel',
    name: 'MOCK: Hackbraten mit Kartoffelpüree',
    description: '[SAMPLE DATA] Meatloaf with creamy mashed potatoes and gravy',
    price_student: 11.80,
    category: 'Home Style',
    dietary_info: [],
    allergens: ['dairy', 'gluten'],
  },
  {
    location: 'Mensa Irchel',
    name: 'MOCK: Falafel-Teller mit Hummus',
    description: '[SAMPLE DATA] Crispy falafel balls with hummus, salad, and pita bread',
    price_student: 10.20,
    category: 'Mediterranean',
    dietary_info: ['vegan', 'vegetarian'],
    allergens: ['gluten'],
  },

  // Nearby Restaurants
  {
    location: 'Nearby: Hiltl',
    name: 'MOCK: Buddha Bowl',
    description: '[SAMPLE DATA] Quinoa, roasted sweet potato, avocado, edamame, and miso dressing',
    price_student: 16.50,
    category: 'Bowls',
    dietary_info: ['vegan', 'vegetarian', 'gluten-free'],
    allergens: ['soy'],
  },
  {
    location: 'Nearby: Holy Cow',
    name: 'MOCK: Holy Monday Burger',
    description: '[SAMPLE DATA] Grass-fed Swiss beef, aged cheddar, bacon, and Holy sauce with fries',
    price_student: 15.90,
    category: 'Burgers',
    dietary_info: [],
    allergens: ['gluten', 'dairy'],
  },
];
