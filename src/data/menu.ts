export type FoodType = "Veg" | "Non-Veg" | "Vegan";

export type MenuCategory =
  | "Small Plates"
  | "Mains"
  | "From the Fire"
  | "Seafood"
  | "Desserts"
  | "Drinks";

export type MenuItem = {
  id: number;
  name: string;
  description: string;
  price: number;
  category: MenuCategory;
  foodType: FoodType;
  image: string;
};

const images = {
  green:
    "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1400&q=88",
  plate:
    "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1400&q=88",
  salad:
    "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=1400&q=88",
  fish:
    "https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=1400&q=88",
  grill:
    "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1400&q=88",
  pasta:
    "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=1400&q=88",
  dessert:
    "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1400&q=88",
  chocolate:
    "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=1400&q=88",
};

export const menuItems: MenuItem[] = [
  { id: 1, name: "Charred leek & cultured cream", description: "Hazelnut, preserved lemon, garden herbs", price: 18, category: "Small Plates", foodType: "Veg", image: images.green },
  { id: 2, name: "Scallop crudo", description: "Green strawberry, chilli oil, shiso", price: 24, category: "Small Plates", foodType: "Non-Veg", image: images.plate },
  { id: 3, name: "Smoked beetroot", description: "Goat curd, blackberry, rye", price: 17, category: "Small Plates", foodType: "Veg", image: images.salad },
  { id: 4, name: "Garden tartare", description: "Cucumber, caper, mustard leaf", price: 16, category: "Small Plates", foodType: "Vegan", image: images.green },
  { id: 5, name: "Crisp lamb croquette", description: "Mint, fermented chilli, yoghurt", price: 21, category: "Small Plates", foodType: "Non-Veg", image: images.grill },
  { id: 6, name: "Burrata & ember tomato", description: "Basil oil, sourdough, black pepper", price: 20, category: "Small Plates", foodType: "Veg", image: images.salad },
  { id: 7, name: "Roast pumpkin risotto", description: "Sage, aged parmesan, toasted seed", price: 28, category: "Mains", foodType: "Veg", image: images.pasta },
  { id: 8, name: "Herb gnocchi", description: "Wild mushroom, spinach, pecorino", price: 29, category: "Mains", foodType: "Veg", image: images.pasta },
  { id: 9, name: "Braised short rib", description: "Potato fondant, shallot, red wine", price: 39, category: "Mains", foodType: "Non-Veg", image: images.grill },
  { id: 10, name: "Coconut aubergine", description: "Tamarind, curry leaf, jasmine rice", price: 26, category: "Mains", foodType: "Vegan", image: images.green },
  { id: 11, name: "Chicken supreme", description: "Sweetcorn, thyme jus, charred onion", price: 34, category: "Mains", foodType: "Non-Veg", image: images.grill },
  { id: 12, name: "Coal-roasted sea bass", description: "Fennel, saffron broth, mussel", price: 36, category: "From the Fire", foodType: "Non-Veg", image: images.fish },
  { id: 13, name: "Dry-aged duck", description: "Fig, black garlic, endive", price: 38, category: "From the Fire", foodType: "Non-Veg", image: images.grill },
  { id: 14, name: "Ember cauliflower", description: "Sesame, date, brown butter", price: 27, category: "From the Fire", foodType: "Veg", image: images.green },
  { id: 15, name: "Fire-roasted cabbage", description: "Cashew cream, chilli, lime", price: 25, category: "From the Fire", foodType: "Vegan", image: images.green },
  { id: 16, name: "Wood-fired lamb", description: "Rosemary, smoked garlic, jus", price: 42, category: "From the Fire", foodType: "Non-Veg", image: images.grill },
  { id: 17, name: "Butter-poached cod", description: "Leek, clam, parsley oil", price: 37, category: "Seafood", foodType: "Non-Veg", image: images.fish },
  { id: 18, name: "Grilled tiger prawn", description: "Citrus butter, fennel, chilli", price: 35, category: "Seafood", foodType: "Non-Veg", image: images.plate },
  { id: 19, name: "Seared tuna", description: "Sesame, radish, ponzu", price: 33, category: "Seafood", foodType: "Non-Veg", image: images.fish },
  { id: 20, name: "Mussel pot", description: "White wine, garlic, grilled bread", price: 31, category: "Seafood", foodType: "Non-Veg", image: images.plate },
  { id: 21, name: "Burnt honey tart", description: "Crème fraîche, sea salt", price: 14, category: "Desserts", foodType: "Veg", image: images.dessert },
  { id: 22, name: "Dark chocolate crémeux", description: "Olive oil, cacao nib, cherry", price: 15, category: "Desserts", foodType: "Veg", image: images.chocolate },
  { id: 23, name: "Coconut panna cotta", description: "Mango, lime, toasted coconut", price: 13, category: "Desserts", foodType: "Vegan", image: images.dessert },
  { id: 24, name: "Vanilla mille-feuille", description: "Caramel, almond, vanilla cream", price: 15, category: "Desserts", foodType: "Veg", image: images.dessert },
  { id: 25, name: "Veloura spritz", description: "Bergamot, bitter orange, soda", price: 12, category: "Drinks", foodType: "Vegan", image: images.plate },
  { id: 26, name: "Garden tonic", description: "Cucumber, basil, lime, tonic", price: 10, category: "Drinks", foodType: "Vegan", image: images.green },
  { id: 27, name: "Espresso cloud", description: "Cold brew, vanilla, oat foam", price: 9, category: "Drinks", foodType: "Vegan", image: images.chocolate },
  { id: 28, name: "Blood orange fizz", description: "Orange, rosemary, sparkling water", price: 9, category: "Drinks", foodType: "Vegan", image: images.dessert },
];

export const menuCategories: MenuCategory[] = [
  "Small Plates",
  "Mains",
  "From the Fire",
  "Seafood",
  "Desserts",
  "Drinks",
];

export const foodTypes: FoodType[] = ["Veg", "Non-Veg", "Vegan"];
