export type MenuDish = {
  title: string;
  description: string;
  images: string[];
};

export type MenuSubcategory = {
  title: string;
  slug: string;
  description?: string;
  image: string;
  dishes: MenuDish[];
};

export type MenuCategory = {
  title: string;
  slug: string;
  image: string;
  description: string;
  intro?: string;
  subcategories: MenuSubcategory[];
};

const categoryImageFileBySlug: Record<string, string> = {
  breakfast: "daily-breakfast",
  lunch: "lunch-mains",
  "private-dinner-at-home": "seafood-and-grill",
  "childrens-favorites": "children-favorites",
  desserts: "desserts",
};

const subcategoryImageFileBySlug: Record<string, string> = {
  "daily-breakfast-includes": "daily-breakfast",
  "savory-breakfast-options": "savory-breakfast",
  "sweet-breakfast-options": "sweet-breakfast",

  "starters-sides": "starters-and-sides",
  salads: "salads",
  "fresh-coastal-options": "fresh-coastal",
  "lunch-mains": "lunch-mains",

  "mexican-favorites": "mexican-favorites",
  "seafood-grill": "seafood-and-grill",
  "pasta-comfort-dishes": "pasta-and-comfort-dishes",
};

const categoryImage = (slug: string) => {
  const fileName = categoryImageFileBySlug[slug] ?? slug;

  return `/villa-dining-menu/dishes/${fileName}.jpg`;
};

const subcategoryImage = (slug: string) => {
  const fileName = subcategoryImageFileBySlug[slug] ?? slug;

  return `/villa-dining-menu/dishes/${fileName}.jpg`;
};

const dishImageFileBySlug: Record<string, string> = {
  "fresh-seasonal-fruit-platter": "fresh-seasonal-fruit-platter",
  "fresh-orange-juice-green-juice": "fresh-orange-juice-or-green-juice",
  "coffee-and-creamer": "coffee-and-creamer",
  "granola-and-yogurt": "granola-and-yogurt",

  "red-green-chilaquiles-eggs-chicken": "chilaquiles",
  "huevos-rancheros": "huevos-rancheros",
  "huevos-a-la-mexicana": "huevos-a-la-mexicana",
  "eggs-any-style": "eggs-any-style",
  "breakfast-burrito": "breakfast-burrito",
  "molletes": "molletes",
  "enfrijoladas": "enfrijoladas",
  "quesadillas": "quesadillas",
  "avocado-toast": "avocado-toast",
  "smoked-salmon-toast-bagel": "smoked-salmon-toast-or-bagel",

  "pancakes": "pancakes",
  "waffles": "waffles",
  "french-toast": "french-toast",
  "oatmeal-bowl": "oatmeal-bowl",
  "tropical-yogurt-parfait": "tropical-yogurt-parfait",
  "acai-smoothie-bowl": "acai-or-smoothie-bowl",
  "sweet-bagel": "sweet-bagel",

  "guacamole-pico-de-gallo": "guacamole-and-pico-de-gallo",
  "cheese-arrachera-nachos": "cheese-and-arrachera-nachos",
  "grilled-vegetables": "grilled-vegetables",
  "mexican-rice": "mexican-rice",
  "refried-whole-beans": "refried-or-whole-beans",
  "french-fries": "french-fries",
  "seasonal-vegetable-crudites-house-dip":
    "seasonal-vegetable-crudites-with-house-dip",

  "caesar-salad": "caesar-salad",
  "caprese-salad": "caprese-salad",
  "mixed-green-salad": "mixed-green-salad",
  "citrus-salad": "citrus-salad",
  "greek-salad-grilled-shrimp": "greek-salad-with-grilled-shrimp",

  "vallarta-style-fish-ceviche": "vallarta-style-fish-ceviche",
  "shrimp-ceviche": "shrimp-ceviche",
  "green-black-aguachile": "green-or-black-aguachile",
  "tuna-sashimi": "tuna-sashimi",
  "tuna-tostadas": "tuna-tostadas",
  "fish-tostadas": "fish-tostadas",

  "baja-fish-shrimp-tacos": "baja-fish-or-shrimp-tacos",
  "grilled-fish-tacos": "grilled-fish-tacos",
  "shrimp-gobernador-tacos": "shrimp-gobernador-tacos",
  "mexican-tacos": "mexican-tacos",
  "chicken-tinga-tostadas": "chicken-tinga-tostadas",
  "fajitas": "fajitas",
  "mexican-bowl": "mexican-bowl",
  "club-sandwich-turkey-panini": "club-sandwich-or-turkey-panini",

  "chicken-mole-enchiladas": "chicken-mole-enchiladas",
  "mexican-antojitos": "mexican-antojitos",
  "cochinita-pibil-tacos": "cochinita-pibil-tacos",
  "stuffed-poblano-peppers": "stuffed-poblano-peppers",
  "arrachera-dinner-plate": "arrachera-dinner-plate",
  "chicken-creamy-poblano-sauce": "chicken-in-creamy-poblano-sauce",

  "catch-of-the-day-garlic-butter": "catch-of-the-day-with-garlic-butter",
  "pescado-a-la-veracruzana": "pescado-a-la-veracruzana",
  "fish-to-taste": "fish-to-taste",
  "shrimp-to-taste": "shrimp-to-taste",
  "zarandeado-style-seafood": "zarandeado-style-seafood",
  "garlic-fish-fillet-shrimp": "garlic-fish-fillet-or-shrimp",
  "grilled-platter": "grilled-platter",

  "pasta": "pasta",
  "seafood-pasta": "seafood-pasta",
  "dinner-fajitas": "fajitas-dinner",
  "burgers": "burgers",

  "chicken-tenders": "chicken-tenders",
  "chicken-nuggets": "chicken-nuggets",
  "cheese-quesadillas": "cheese-quesadillas",
  "children-french-fries": "french-fries-kids",
  "children-pasta": "pasta-with-butter-tomato-sauce-or-alfredo",
  "mini-pancakes": "mini-pancakes",
  "fruit-plate": "fruit-plate",
  "turkey-cheese-wrap": "turkey-and-cheese-wrap",
  "banana-strawberry-nutella-wrap": "banana-strawberry-and-nutella-wrap",

  "vanilla-flan-caramel-sauce": "vanilla-flan-with-caramel-sauce",
  "churros-chocolate-sauce": "churros-with-chocolate-sauce",
  "crepes-cajeta-strawberries": "crepes-with-cajeta-and-strawberries",
  "brownie-vanilla-ice-cream": "brownie-with-vanilla-ice-cream",
  "apple-pie": "apple-pie",
  "cheesecake": "cheesecake",
  "chocolate-lava-cake": "chocolate-lava-cake",
  "cajeta-lava-cake": "cajeta-lava-cake",
  "premium-assorted-ice-cream": "premium-assorted-ice-cream",
};

const dishImages = (slug: string) => {
  const fileName = dishImageFileBySlug[slug] ?? slug;

  return [`/villa-dining-menu/dishes/${fileName}.jpg`];
};

export const importantServiceDetails = [
  "Breakfast preparation is included with your rental.",
  "The cost of groceries, food, beverages, and ingredients is not included.",
  "All groceries required to prepare your selected meals will be charged separately at the end of your stay.",
  "A grocery shopping fee applies: MXN 1,200 + 15% of the receipts for villas, or MXN 2,500 + 20% for estates and larger homes.",
  "Lunch and dinner preparation may be arranged upon request for an additional service cost.",
  "Menus can be customized with advance notice.",
  "Leftover groceries remain at the villa and are not deducted from the final grocery bill.",
  "Please let us know in advance if you have allergies, dietary restrictions, children’s preferences, or special requests.",
];

export const villaDiningCategories: MenuCategory[] = [
  {
    title: "Breakfast",
    slug: "breakfast",
    image: categoryImage("breakfast"),
    description: "Preparation Included with Your Rental",
    intro:
      "Each morning, our housekeeper can prepare a fresh villa breakfast with seasonal fruit, juice, coffee, yogurt, and granola, plus a daily selection of savory and sweet dishes. Please note that breakfast preparation is included, but the cost of all food, groceries, and ingredients used for breakfast is charged separately.",
    subcategories: [
      {
        title: "Daily Breakfast Includes",
        slug: "daily-breakfast-includes",
        image: subcategoryImage("daily-breakfast-includes"),
        description:
          "Fresh morning essentials prepared at the villa using groceries purchased for your stay.",
        dishes: [
          {
            title: "Fresh Seasonal Fruit Platter",
            description: "A fresh selection of seasonal fruit prepared each morning.",
            images: dishImages("fresh-seasonal-fruit-platter"),
          },
          {
            title: "Fresh Orange Juice or Green Juice",
            description: "Fresh juice served with breakfast, based on availability and preference.",
            images: dishImages("fresh-orange-juice-green-juice"),
          },
          {
            title: "Coffee and Creamer",
            description: "Morning coffee service with creamer.",
            images: dishImages("coffee-and-creamer"),
          },
          {
            title: "Granola and Yogurt",
            description: "A light breakfast option served with yogurt and granola.",
            images: dishImages("granola-and-yogurt"),
          },
        ],
      },
      {
        title: "Savory Breakfast Options",
        slug: "savory-breakfast-options",
        image: subcategoryImage("savory-breakfast-options"),
        description:
          "Mexican classics, eggs, toasts, and warm breakfast dishes prepared fresh in the villa.",
        dishes: [
          {
            title: "Red or Green Chilaquiles with Eggs or Chicken",
            description:
              "Crispy tortilla chips with salsa, crema, cheese, and eggs or chicken.",
            images: dishImages("red-green-chilaquiles-eggs-chicken"),
          },
          {
            title: "Huevos Rancheros",
            description:
              "Fried eggs served with ranchero sauce, beans, and tortillas.",
            images: dishImages("huevos-rancheros"),
          },
          {
            title: "Huevos a la Mexicana",
            description: "Scrambled eggs with tomato, onion, and chile.",
            images: dishImages("huevos-a-la-mexicana"),
          },
          {
            title: "Eggs Any Style",
            description: "Scrambled, fried, omelette, or egg whites.",
            images: dishImages("eggs-any-style"),
          },
          {
            title: "Breakfast Burrito",
            description: "Flour tortilla filled with eggs and chorizo.",
            images: dishImages("breakfast-burrito"),
          },
          {
            title: "Molletes",
            description:
              "Toasted bread with refried beans, melted cheese, and pico de gallo.",
            images: dishImages("molletes"),
          },
          {
            title: "Enfrijoladas",
            description:
              "Tortillas dipped in creamy bean sauce, filled with egg, cheese, or chicken.",
            images: dishImages("enfrijoladas"),
          },
          {
            title: "Quesadillas",
            description:
              "Fresh tortillas with Oaxaca cheese, mushrooms, vegetables, or chicken.",
            images: dishImages("quesadillas"),
          },
          {
            title: "Avocado Toast",
            description: "Toasted bread with avocado, olive oil, and fresh toppings.",
            images: dishImages("avocado-toast"),
          },
          {
            title: "Smoked Salmon Toast or Bagel",
            description: "Served with cream cheese, capers, and herbs.",
            images: dishImages("smoked-salmon-toast-bagel"),
          },
        ],
      },
      {
        title: "Sweet Breakfast Options",
        slug: "sweet-breakfast-options",
        image: subcategoryImage("sweet-breakfast-options"),
        description:
          "Sweet morning favorites served with fruit, maple syrup, berries, yogurt, or toppings.",
        dishes: [
          {
            title: "Pancakes",
            description: "Served with maple syrup and fresh fruit.",
            images: dishImages("pancakes"),
          },
          {
            title: "Waffles",
            description: "Served with maple syrup, Nutella, or berries.",
            images: dishImages("waffles"),
          },
          {
            title: "French Toast",
            description: "Served with maple syrup and seasonal fruit.",
            images: dishImages("french-toast"),
          },
          {
            title: "Oatmeal Bowl",
            description: "With seeds, berries, banana, and honey.",
            images: dishImages("oatmeal-bowl"),
          },
          {
            title: "Tropical Yogurt Parfait",
            description: "Greek yogurt, granola, honey, and seasonal fruit.",
            images: dishImages("tropical-yogurt-parfait"),
          },
          {
            title: "Açaí or Smoothie Bowl",
            description:
              "Blended fruit bowl with granola, coconut, banana, and berries.",
            images: dishImages("acai-smoothie-bowl"),
          },
          {
            title: "Sweet Bagel",
            description: "With cream cheese and jam.",
            images: dishImages("sweet-bagel"),
          },
        ],
      },
    ],
  },
  {
  title: "Lunch",
  slug: "lunch",
  image: categoryImage("lunch"),
  description: "Fresh, Casual & Perfect for Villa Days",
    intro:
      "Lunch may be arranged upon request for an additional preparation/service cost. The cost of groceries and ingredients is charged separately.",
    subcategories: [
      {
        title: "Starters & Sides",
        slug: "starters-sides",
        image: subcategoryImage("starters-sides"),
        description:
          "Easy villa lunch additions for sharing by the pool or pairing with main dishes.",
        dishes: [
          {
            title: "Guacamole and Pico de Gallo",
            description: "Fresh guacamole served with pico de gallo.",
            images: dishImages("guacamole-pico-de-gallo"),
          },
          {
            title: "Cheese and Arrachera Nachos",
            description: "Nachos with cheese and arrachera.",
            images: dishImages("cheese-arrachera-nachos"),
          },
          {
            title: "Grilled Vegetables",
            description: "Seasonal vegetables prepared on the grill.",
            images: dishImages("grilled-vegetables"),
          },
          {
            title: "Mexican Rice",
            description: "Classic Mexican rice served as a side.",
            images: dishImages("mexican-rice"),
          },
          {
            title: "Refried or Whole Beans",
            description: "Beans prepared refried or whole.",
            images: dishImages("refried-whole-beans"),
          },
          {
            title: "French Fries",
            description: "Crispy fries for a casual villa lunch.",
            images: dishImages("french-fries"),
          },
          {
            title: "Seasonal Vegetable Crudités with House Dip",
            description: "Fresh vegetables served with house dip.",
            images: dishImages("seasonal-vegetable-crudites-house-dip"),
          },
        ],
      },
      {
        title: "Salads",
        slug: "salads",
        image: subcategoryImage("salads"),
        description:
          "Fresh, simple salads for lighter lunches or as a side to seafood and tacos.",
        dishes: [
          {
            title: "Caesar Salad",
            description: "Classic Caesar with romaine, parmesan, and dressing.",
            images: dishImages("caesar-salad"),
          },
          {
            title: "Caprese Salad",
            description: "Tomato, mozzarella, basil, and olive oil.",
            images: dishImages("caprese-salad"),
          },
          {
            title: "Mixed Green Salad",
            description: "Fresh greens with seasonal vegetables.",
            images: dishImages("mixed-green-salad"),
          },
          {
            title: "Citrus Salad",
            description:
              "Fresh greens with citrus, avocado, and light vinaigrette.",
            images: dishImages("citrus-salad"),
          },
          {
            title: "Greek Salad with Grilled Shrimp",
            description:
              "Cucumber, tomato, olives, cheese, and grilled shrimp.",
            images: dishImages("greek-salad-grilled-shrimp"),
          },
        ],
      },
      {
        title: "Fresh Coastal Options",
        slug: "fresh-coastal-options",
        image: subcategoryImage("fresh-coastal-options"),
        description:
          "Fresh ceviches, aguachiles, tostadas, and coastal dishes for warm villa days.",
        dishes: [
          {
            title: "Vallarta-Style Fish Ceviche",
            description: "Fresh fish marinated in lime juice with vegetables.",
            images: dishImages("vallarta-style-fish-ceviche"),
          },
          {
            title: "Shrimp Ceviche",
            description:
              "Shrimp with lime, tomato, onion, cilantro, and cucumber.",
            images: dishImages("shrimp-ceviche"),
          },
          {
            title: "Green or Black Aguachile",
            description: "Shrimp marinated in spicy lime sauce.",
            images: dishImages("green-black-aguachile"),
          },
          {
            title: "Tuna Sashimi",
            description: "Fresh tuna with ponzu-style sauce.",
            images: dishImages("tuna-sashimi"),
          },
          {
            title: "Tuna Tostadas",
            description:
              "Crispy tostadas with fresh tuna, avocado, cucumber, and spicy mayo.",
            images: dishImages("tuna-tostadas"),
          },
          {
            title: "Fish Tostadas",
            description:
              "Fresh fish ceviche over crispy tostadas with avocado and salsa.",
            images: dishImages("fish-tostadas"),
          },
        ],
      },
      {
        title: "Lunch Mains",
        slug: "lunch-mains",
        image: subcategoryImage("lunch-mains"),
        description:
          "Tacos, tostadas, bowls, fajitas, sandwiches, and familiar villa lunch favorites.",
        dishes: [
          {
            title: "Baja Fish or Shrimp Tacos",
            description:
              "Breaded fish or shrimp in homemade corn tortillas with cabbage, salsa, and chipotle dressing.",
            images: dishImages("baja-fish-shrimp-tacos"),
          },
          {
            title: "Grilled Fish Tacos",
            description:
              "A lighter option with avocado, cabbage, and house salsa.",
            images: dishImages("grilled-fish-tacos"),
          },
          {
            title: "Shrimp Gobernador Tacos",
            description: "Shrimp with melted cheese, peppers, and onions.",
            images: dishImages("shrimp-gobernador-tacos"),
          },
          {
            title: "Mexican Tacos",
            description:
              "Arrachera, pastor, or chicken served in homemade corn tortillas.",
            images: dishImages("mexican-tacos"),
          },
          {
            title: "Chicken Tinga Tostadas",
            description:
              "Crispy tostadas with shredded chicken in tomato-chipotle sauce, lettuce, cream, and cheese.",
            images: dishImages("chicken-tinga-tostadas"),
          },
          {
            title: "Fajitas",
            description:
              "Beef, chicken, shrimp, or mixed fajitas with homemade tortillas.",
            images: dishImages("fajitas"),
          },
          {
            title: "Mexican Bowl",
            description:
              "Rice, beans, grilled chicken or shrimp, avocado, pico de gallo, corn, and salsa.",
            images: dishImages("mexican-bowl"),
          },
          {
            title: "Club Sandwich or Turkey Panini",
            description: "A simple, familiar option for casual lunches.",
            images: dishImages("club-sandwich-turkey-panini"),
          },
        ],
      },
    ],
  },
  {
    title: "Private Dinner at Home",
    slug: "private-dinner-at-home",
    image: categoryImage("private-dinner-at-home"),
    description: "Relaxed Villa Dining After a Day in Punta Mita",
    intro:
      "Dinner may be arranged upon request for an additional preparation/service cost. The cost of groceries and ingredients is charged separately.",
    subcategories: [
      {
        title: "Mexican Favorites",
        slug: "mexican-favorites",
        image: subcategoryImage("mexican-favorites"),
        description:
          "Comforting Mexican dishes prepared at home for a relaxed villa dinner.",
        dishes: [
          {
            title: "Chicken Mole Enchiladas",
            description:
              "Corn tortillas filled with chicken and topped with mole sauce, sesame, crema, and queso fresco.",
            images: dishImages("chicken-mole-enchiladas"),
          },
          {
            title: "Mexican Antojitos",
            description:
              "Sopes, enchiladas, tostadas, huaraches, or flautas with chicken tinga, pork, or beef.",
            images: dishImages("mexican-antojitos"),
          },
          {
            title: "Cochinita Pibil Tacos",
            description:
              "Slow-cooked Yucatán-style pork with pickled onion and habanero salsa.",
            images: dishImages("cochinita-pibil-tacos"),
          },
          {
            title: "Stuffed Poblano Peppers",
            description:
              "Poblano peppers filled with cheese, beef, chicken, or vegetables.",
            images: dishImages("stuffed-poblano-peppers"),
          },
          {
            title: "Arrachera Dinner Plate",
            description:
              "Grilled arrachera with guacamole, beans, grilled onions, tortillas, and salsa.",
            images: dishImages("arrachera-dinner-plate"),
          },
          {
            title: "Chicken in Creamy Poblano Sauce",
            description: "Served with rice and vegetables.",
            images: dishImages("chicken-creamy-poblano-sauce"),
          },
        ],
      },
      {
        title: "Seafood & Grill",
        slug: "seafood-grill",
        image: subcategoryImage("seafood-grill"),
        description:
          "Fresh fish, shrimp, zarandeado-style seafood, and grilled dishes.",
        dishes: [
          {
            title: "Catch of the Day with Garlic Butter",
            description:
              "Fresh fish served with rice, grilled vegetables, and house salsa.",
            images: dishImages("catch-of-the-day-garlic-butter"),
          },
          {
            title: "Pescado a la Veracruzana",
            description: "Fish with tomato, olives, capers, peppers, and herbs.",
            images: dishImages("pescado-a-la-veracruzana"),
          },
          {
            title: "Fish to Taste",
            description: "Prepared garlic-style, diabla-style, or breaded.",
            images: dishImages("fish-to-taste"),
          },
          {
            title: "Shrimp to Taste",
            description:
              "Prepared garlic-style, coconut, diabla-style, mummy-style or breaded.",
            images: dishImages("shrimp-to-taste"),
          },
          {
            title: "Zarandeado-Style Seafood",
            description:
              "Fish, shrimp, octopus, or mixed seafood prepared zarandeado-style.",
            images: dishImages("zarandeado-style-seafood"),
          },
          {
            title: "Garlic Fish Fillet or Shrimp",
            description:
              "Served with white rice, sauces, and garlic bread.",
            images: dishImages("garlic-fish-fillet-shrimp"),
          },
          {
            title: "Grilled Platter",
            description:
              "Grilled chicken, arrachera, and chorizo with homemade corn tortillas.",
            images: dishImages("grilled-platter"),
          },
        ],
      },
      {
        title: "Pasta & Comfort Dishes",
        slug: "pasta-comfort-dishes",
        image: subcategoryImage("pasta-comfort-dishes"),
        description:
          "Casual dinner options including pasta, seafood pasta, fajitas, and burgers.",
        dishes: [
          {
            title: "Pasta",
            description:
              "Marinara, Alfredo, bolognese, mushroom, or shrimp.",
            images: dishImages("pasta"),
          },
          {
            title: "Seafood Pasta",
            description:
              "Pasta with shrimp, fish, or mixed seafood in garlic, tomato, or creamy sauce.",
            images: dishImages("seafood-pasta"),
          },
          {
            title: "Fajitas",
            description:
              "Beef, chicken, shrimp, or mixed fajitas with homemade tortillas.",
            images: dishImages("dinner-fajitas"),
          },
          {
            title: "Burgers",
            description: "Available upon request for casual dinners.",
            images: dishImages("burgers"),
          },
        ],
      },
    ],
  },
 {
  title: "Children’s Favorites",
  slug: "childrens-favorites",
  image: categoryImage("childrens-favorites"),
  description: "Familiar Favorites for Younger Guests",
  intro:
  "Familiar dishes can be prepared for children or guests who prefer relaxed, casual meals.",
  subcategories: [
    {
      title: "Children’s Favorites",
      slug: "childrens-favorites",
      image: subcategoryImage("childrens-favorites"),
      description:
  "Familiar favorites for younger guests and relaxed villa meals.",
        dishes: [
          {
            title: "Chicken Tenders",
            description: "A simple, familiar option for children.",
            images: dishImages("chicken-tenders"),
          },
          {
            title: "Chicken Nuggets",
            description: "A casual children’s favorite.",
            images: dishImages("chicken-nuggets"),
          },
          {
            title: "Cheese Quesadillas",
            description: "Fresh tortillas with melted cheese.",
            images: dishImages("cheese-quesadillas"),
          },
          {
            title: "French Fries",
            description: "Crispy fries served as a simple side.",
            images: dishImages("children-french-fries"),
          },
          {
            title: "Pasta with Butter, Tomato Sauce, or Alfredo",
            description:
              "Simple pasta prepared with butter, tomato sauce, or Alfredo.",
            images: dishImages("children-pasta"),
          },
          {
            title: "Mini Pancakes",
            description:
              "Small pancakes for children or light breakfast requests.",
            images: dishImages("mini-pancakes"),
          },
          {
            title: "Fruit Plate",
            description: "Fresh seasonal fruit served simply.",
            images: dishImages("fruit-plate"),
          },
          {
            title: "Turkey and Cheese Wrap",
            description: "A simple wrap with turkey and cheese.",
            images: dishImages("turkey-cheese-wrap"),
          },
          {
            title: "Banana, Strawberry, and Nutella Wrap",
            description:
              "A sweet wrap with banana, strawberry, and Nutella.",
            images: dishImages("banana-strawberry-nutella-wrap"),
          },
        ],
      },
    ],
  },
  {
    title: "Desserts",
    slug: "desserts",
    image: categoryImage("desserts"),
    description: "Sweet Finishes for Villa Meals",
    intro:
      "Desserts may be arranged as part of lunch or dinner service, depending on your selected menu and preferences.",
    subcategories: [
      {
        title: "Desserts",
        slug: "desserts",
        image: subcategoryImage("desserts"),
        description:
          "Classic sweet options to finish a villa lunch or dinner.",
        dishes: [
          {
            title: "Vanilla Flan with Caramel Sauce",
            description: "Classic vanilla flan served with caramel sauce.",
            images: dishImages("vanilla-flan-caramel-sauce"),
          },
          {
            title: "Churros with Chocolate Sauce",
            description: "Warm churros served with chocolate sauce.",
            images: dishImages("churros-chocolate-sauce"),
          },
          {
            title: "Crepes with Cajeta and Strawberries",
            description: "Crepes served with cajeta and strawberries.",
            images: dishImages("crepes-cajeta-strawberries"),
          },
          {
            title: "Brownie with Vanilla Ice Cream",
            description: "Warm brownie served with vanilla ice cream.",
            images: dishImages("brownie-vanilla-ice-cream"),
          },
          {
            title: "Apple Pie",
            description: "Classic apple pie.",
            images: dishImages("apple-pie"),
          },
          {
            title: "Cheesecake",
            description: "Classic cheesecake.",
            images: dishImages("cheesecake"),
          },
          {
            title: "Chocolate Lava Cake",
            description: "Warm chocolate lava cake.",
            images: dishImages("chocolate-lava-cake"),
          },
          {
            title: "Cajeta Lava Cake",
            description: "Warm cajeta lava cake.",
            images: dishImages("cajeta-lava-cake"),
          },
          {
            title: "Premium Assorted Ice Cream",
            description: "A selection of premium ice cream.",
            images: dishImages("premium-assorted-ice-cream"),
          },
        ],
      },
    ],
  },
];

export function getVillaDiningCategoryBySlug(slug: string) {
  return villaDiningCategories.find((category) => category.slug === slug);
}

export function getVillaDiningSubcategoryBySlug(
  categorySlug: string,
  subcategorySlug: string
) {
  const category = getVillaDiningCategoryBySlug(categorySlug);

  if (!category) {
    return undefined;
  }

  return category.subcategories.find(
    (subcategory) => subcategory.slug === subcategorySlug
  );
}

export function categoryShouldShowDishesDirectly(categorySlug: string) {
  return categorySlug === "childrens-favorites" || categorySlug === "desserts";
}

/**
 * Spanish names and descriptions for the menu, keyed by the English title
 * (dishes and sections). The English title stays the dish's id everywhere
 * (concierge, cook, saved answers); this is only what Spanish readers see.
 */
export const MENU_ES: Record<string, { t: string; d?: string }> = {
  // Breakfast
  "Daily Breakfast Includes": { t: "El Desayuno Siempre Incluye" },
  "Savory Breakfast Options": { t: "Desayunos Salados" },
  "Sweet Breakfast Options": { t: "Desayunos Dulces" },
  "Fresh Seasonal Fruit Platter": { t: "Plato de Fruta Fresca de Temporada", d: "Una selección de fruta fresca de temporada, preparada cada mañana." },
  "Fresh Orange Juice or Green Juice": { t: "Jugo de Naranja o Jugo Verde", d: "Jugo fresco con el desayuno, según disponibilidad y preferencia." },
  "Coffee and Creamer": { t: "Café y Crema", d: "Servicio de café por la mañana con crema." },
  "Granola and Yogurt": { t: "Granola y Yogurt", d: "Una opción ligera con yogurt y granola." },
  "Red or Green Chilaquiles with Eggs or Chicken": { t: "Chilaquiles Rojos o Verdes con Huevo o Pollo", d: "Totopos crujientes con salsa, crema, queso y huevo o pollo." },
  "Huevos Rancheros": { t: "Huevos Rancheros", d: "Huevos estrellados con salsa ranchera, frijoles y tortillas." },
  "Huevos a la Mexicana": { t: "Huevos a la Mexicana", d: "Huevos revueltos con jitomate, cebolla y chile." },
  "Eggs Any Style": { t: "Huevos al Gusto", d: "Revueltos, estrellados, en omelette o solo claras." },
  "Breakfast Burrito": { t: "Burrito de Desayuno", d: "Tortilla de harina rellena de huevo con chorizo." },
  "Molletes": { t: "Molletes", d: "Pan tostado con frijoles refritos, queso gratinado y pico de gallo." },
  "Enfrijoladas": { t: "Enfrijoladas", d: "Tortillas bañadas en salsa cremosa de frijol, rellenas de huevo, queso o pollo." },
  "Quesadillas": { t: "Quesadillas", d: "Tortillas recién hechas con queso Oaxaca, champiñones, verduras o pollo." },
  "Avocado Toast": { t: "Pan Tostado con Aguacate", d: "Pan tostado con aguacate, aceite de oliva y toppings frescos." },
  "Smoked Salmon Toast or Bagel": { t: "Pan Tostado o Bagel con Salmón Ahumado", d: "Con queso crema, alcaparras y hierbas finas." },
  "Pancakes": { t: "Hot Cakes", d: "Con miel de maple y fruta fresca." },
  "Waffles": { t: "Waffles", d: "Con miel de maple, Nutella o frutos rojos." },
  "French Toast": { t: "Pan Francés", d: "Con miel de maple y fruta de temporada." },
  "Oatmeal Bowl": { t: "Bowl de Avena", d: "Con semillas, frutos rojos, plátano y miel." },
  "Tropical Yogurt Parfait": { t: "Parfait Tropical de Yogurt", d: "Yogurt griego, granola, miel y fruta de temporada." },
  "Açaí or Smoothie Bowl": { t: "Bowl de Açaí o Smoothie", d: "Bowl de fruta licuada con granola, coco, plátano y frutos rojos." },
  "Sweet Bagel": { t: "Bagel Dulce", d: "Con queso crema y mermelada." },
  // Lunch
  "Starters & Sides": { t: "Entradas y Guarniciones" },
  "Salads": { t: "Ensaladas" },
  "Fresh Coastal Options": { t: "Opciones Frescas del Mar" },
  "Lunch Mains": { t: "Platos Fuertes de Comida" },
  "Guacamole and Pico de Gallo": { t: "Guacamole y Pico de Gallo", d: "Guacamole fresco con pico de gallo." },
  "Cheese and Arrachera Nachos": { t: "Nachos con Queso y Arrachera", d: "Nachos con queso y arrachera." },
  "Grilled Vegetables": { t: "Verduras a la Parrilla", d: "Verduras de temporada a la parrilla." },
  "Mexican Rice": { t: "Arroz a la Mexicana", d: "Arroz mexicano clásico como guarnición." },
  "Refried or Whole Beans": { t: "Frijoles Refritos o de la Olla", d: "Frijoles refritos o enteros." },
  "French Fries": { t: "Papas a la Francesa", d: "Papas fritas crujientes." },
  "Seasonal Vegetable Crudités with House Dip": { t: "Crudités de Verduras de Temporada con Dip de la Casa", d: "Verduras frescas con dip de la casa." },
  "Caesar Salad": { t: "Ensalada César", d: "César clásica con lechuga orejona, parmesano y aderezo." },
  "Caprese Salad": { t: "Ensalada Caprese", d: "Jitomate, mozzarella, albahaca y aceite de oliva." },
  "Mixed Green Salad": { t: "Ensalada Verde Mixta", d: "Hojas verdes frescas con verduras de temporada." },
  "Citrus Salad": { t: "Ensalada Cítrica", d: "Hojas verdes con cítricos, aguacate y vinagreta ligera." },
  "Greek Salad with Grilled Shrimp": { t: "Ensalada Griega con Camarones a la Parrilla", d: "Pepino, jitomate, aceitunas, queso y camarones a la parrilla." },
  "Vallarta-Style Fish Ceviche": { t: "Ceviche de Pescado Estilo Vallarta", d: "Pescado fresco marinado en limón con verduras." },
  "Shrimp Ceviche": { t: "Ceviche de Camarón", d: "Camarón con limón, jitomate, cebolla, cilantro y pepino." },
  "Green or Black Aguachile": { t: "Aguachile Verde o Negro", d: "Camarón marinado en salsa picante de limón." },
  "Tuna Sashimi": { t: "Sashimi de Atún", d: "Atún fresco con salsa estilo ponzu." },
  "Tuna Tostadas": { t: "Tostadas de Atún", d: "Tostadas crujientes con atún fresco, aguacate, pepino y mayonesa picante." },
  "Fish Tostadas": { t: "Tostadas de Pescado", d: "Ceviche de pescado sobre tostadas crujientes con aguacate y salsa." },
  "Baja Fish or Shrimp Tacos": { t: "Tacos Baja de Pescado o Camarón", d: "Pescado o camarón empanizado en tortillas de maíz hechas a mano, con col, salsa y aderezo de chipotle." },
  "Grilled Fish Tacos": { t: "Tacos de Pescado a la Parrilla", d: "Una opción más ligera con aguacate, col y salsa de la casa." },
  "Shrimp Gobernador Tacos": { t: "Tacos Gobernador de Camarón", d: "Camarón con queso gratinado, pimientos y cebolla." },
  "Mexican Tacos": { t: "Tacos Mexicanos", d: "Arrachera, pastor o pollo en tortillas de maíz hechas a mano." },
  "Chicken Tinga Tostadas": { t: "Tostadas de Tinga de Pollo", d: "Tostadas crujientes con pollo deshebrado en salsa de jitomate y chipotle, lechuga, crema y queso." },
  "Fajitas": { t: "Fajitas", d: "Fajitas de res, pollo, camarón o mixtas con tortillas hechas a mano." },
  "Mexican Bowl": { t: "Bowl Mexicano", d: "Arroz, frijoles, pollo o camarón a la parrilla, aguacate, pico de gallo, elote y salsa." },
  "Club Sandwich or Turkey Panini": { t: "Club Sándwich o Panini de Pavo", d: "Una opción sencilla y conocida para comidas casuales." },
  // Dinner
  "Mexican Favorites": { t: "Favoritos Mexicanos" },
  "Seafood & Grill": { t: "Mariscos y Parrilla" },
  "Pasta & Comfort Dishes": { t: "Pastas y Platillos Caseros" },
  "Chicken Mole Enchiladas": { t: "Enchiladas de Mole con Pollo", d: "Tortillas de maíz rellenas de pollo, bañadas en mole, con ajonjolí, crema y queso fresco." },
  "Mexican Antojitos": { t: "Antojitos Mexicanos", d: "Sopes, enchiladas, tostadas, huaraches o flautas con tinga de pollo, cerdo o res." },
  "Cochinita Pibil Tacos": { t: "Tacos de Cochinita Pibil", d: "Cerdo cocinado lentamente al estilo yucateco con cebolla encurtida y salsa de habanero." },
  "Stuffed Poblano Peppers": { t: "Chiles Poblanos Rellenos", d: "Chiles poblanos rellenos de queso, res, pollo o verduras." },
  "Arrachera Dinner Plate": { t: "Plato de Arrachera", d: "Arrachera a la parrilla con guacamole, frijoles, cebollitas asadas, tortillas y salsa." },
  "Chicken in Creamy Poblano Sauce": { t: "Pollo en Crema de Poblano", d: "Con arroz y verduras." },
  "Catch of the Day with Garlic Butter": { t: "Pesca del Día en Mantequilla de Ajo", d: "Pescado fresco con arroz, verduras a la parrilla y salsa de la casa." },
  "Pescado a la Veracruzana": { t: "Pescado a la Veracruzana", d: "Pescado con jitomate, aceitunas, alcaparras, pimientos y hierbas." },
  "Fish to Taste": { t: "Pescado al Gusto", d: "Al mojo de ajo, a la diabla o empanizado." },
  "Shrimp to Taste": { t: "Camarones al Gusto", d: "Al mojo de ajo, al coco, a la diabla, momia o empanizados." },
  "Zarandeado-Style Seafood": { t: "Mariscos Zarandeados", d: "Pescado, camarón, pulpo o mariscos mixtos al estilo zarandeado." },
  "Garlic Fish Fillet or Shrimp": { t: "Filete de Pescado o Camarones al Ajo", d: "Con arroz blanco, salsas y pan de ajo." },
  "Grilled Platter": { t: "Parrillada", d: "Pollo, arrachera y chorizo a la parrilla con tortillas de maíz hechas a mano." },
  "Pasta": { t: "Pasta", d: "Marinara, Alfredo, boloñesa, champiñones o camarón." },
  "Seafood Pasta": { t: "Pasta con Mariscos", d: "Pasta con camarón, pescado o mariscos mixtos en salsa de ajo, jitomate o crema." },
  "Burgers": { t: "Hamburguesas", d: "Disponibles a petición para cenas casuales." },
  // Children & desserts
  "Children’s Favorites": { t: "Favoritos de los Niños" },
  "Desserts": { t: "Postres" },
  "Chicken Tenders": { t: "Tiras de Pollo", d: "Una opción sencilla y conocida para niños." },
  "Chicken Nuggets": { t: "Nuggets de Pollo", d: "Un favorito casual de los niños." },
  "Cheese Quesadillas": { t: "Quesadillas de Queso", d: "Tortillas recién hechas con queso derretido." },
  "Pasta with Butter, Tomato Sauce, or Alfredo": { t: "Pasta con Mantequilla, Salsa de Jitomate o Alfredo", d: "Pasta sencilla con mantequilla, salsa de jitomate o Alfredo." },
  "Mini Pancakes": { t: "Mini Hot Cakes", d: "Hot cakes pequeños para niños o desayunos ligeros." },
  "Fruit Plate": { t: "Plato de Fruta", d: "Fruta fresca de temporada, servida sencilla." },
  "Turkey and Cheese Wrap": { t: "Wrap de Pavo y Queso", d: "Un wrap sencillo de pavo y queso." },
  "Banana, Strawberry, and Nutella Wrap": { t: "Wrap de Plátano, Fresa y Nutella", d: "Un wrap dulce de plátano, fresa y Nutella." },
  "Vanilla Flan with Caramel Sauce": { t: "Flan de Vainilla con Caramelo", d: "Flan de vainilla clásico con salsa de caramelo." },
  "Churros with Chocolate Sauce": { t: "Churros con Chocolate", d: "Churros calientes con salsa de chocolate." },
  "Crepes with Cajeta and Strawberries": { t: "Crepas con Cajeta y Fresas", d: "Crepas con cajeta y fresas." },
  "Brownie with Vanilla Ice Cream": { t: "Brownie con Helado de Vainilla", d: "Brownie caliente con helado de vainilla." },
  "Apple Pie": { t: "Pay de Manzana", d: "Pay de manzana clásico." },
  "Cheesecake": { t: "Pay de Queso", d: "Pay de queso clásico." },
  "Chocolate Lava Cake": { t: "Volcán de Chocolate", d: "Volcán de chocolate caliente." },
  "Cajeta Lava Cake": { t: "Volcán de Cajeta", d: "Volcán de cajeta caliente." },
  "Premium Assorted Ice Cream": { t: "Helados Premium Surtidos", d: "Una selección de helados premium." },
};
