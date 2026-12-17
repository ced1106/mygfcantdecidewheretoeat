/**
 * Seed script: `npx prisma db seed` (configured in prisma.config.ts).
 *
 * Wipes and re-creates demo data: 25 food items (recipes + restaurants),
 * 4 users with a follow graph, interactions, posts, comments and collections.
 * Restaurant names and addresses are fictional; neighborhoods are real Boston
 * neighborhoods so "Trending in Boston" style copy has something to hang on.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import {
  PrismaClient,
  InteractionType,
  ItemType,
  PriceTier,
  type Prisma,
} from "../lib/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

export const INTERACTION_WEIGHTS: Record<InteractionType, number> = {
  VIEW: 1,
  LIKE: 2,
  SAVE: 3,
  SHARE: 4,
  CHECK_IN: 5,
};

type SeedFoodItem = Prisma.FoodItemCreateInput & { key: string };

const recipe = (
  key: string,
  data: Omit<Prisma.FoodItemCreateInput, "type">,
): SeedFoodItem => ({ key, type: ItemType.RECIPE, ...data });

const restaurant = (
  key: string,
  data: Omit<Prisma.FoodItemCreateInput, "type">,
): SeedFoodItem => ({ key, type: ItemType.RESTAURANT, ...data });

const foodItems: SeedFoodItem[] = [
  // ---------- Recipes ----------
  recipe("garlicNoodles", {
    title: "Spicy Garlic Noodles",
    description: "Chewy noodles tossed in chili crisp, garlic and soy. Done before the water's fully boiled twice.",
    cuisine: "Asian Fusion",
    tags: ["Spicy", "Quick", "Comforting", "Vegetarian"],
    cookTimeMins: 15,
    calories: 620,
    proteinGrams: 18,
    ingredients: ["Wheat noodles", "Garlic", "Chili crisp", "Soy sauce", "Scallions", "Sesame oil", "Sugar"],
    instructions: "Boil noodles until just tender.\nFry minced garlic in sesame oil until golden.\nStir in chili crisp, soy sauce and a pinch of sugar.\nToss noodles in the sauce with a splash of pasta water.\nTop with scallions.",
    avgRating: 4.8,
    reviewCount: 3,
  }),
  recipe("smashburger", {
    title: "Classic Smashburger",
    description: "Two thin, crispy-edged patties with American cheese and a tangy house sauce.",
    cuisine: "American",
    tags: ["Comforting", "Indulgent", "Quick"],
    cookTimeMins: 20,
    calories: 850,
    proteinGrams: 42,
    ingredients: ["Ground beef", "American cheese", "Potato buns", "Onion", "Pickles", "Mayonnaise", "Ketchup", "Mustard"],
    instructions: "Mix mayo, ketchup, mustard and chopped pickles for the sauce.\nHeat a cast iron pan until smoking.\nSmash 3 oz beef balls flat with a spatula and season.\nFlip after 2 minutes, add cheese.\nStack on toasted buns with onions and sauce.",
    avgRating: 4.9,
    reviewCount: 2,
  }),
  recipe("misoSalmon", {
    title: "Miso Glazed Salmon",
    description: "Sweet-savory miso glaze broiled until caramelized. Weeknight-easy, dinner-party good.",
    cuisine: "Japanese",
    tags: ["Healthy", "High Protein", "Date Night", "Gluten-Free"],
    cookTimeMins: 30,
    calories: 480,
    proteinGrams: 38,
    ingredients: ["Salmon", "White miso", "Mirin", "Honey", "Ginger", "Rice", "Scallions"],
    instructions: "Whisk miso, mirin, honey and grated ginger.\nCoat salmon and marinate 10 minutes.\nBroil 8 to 10 minutes until the glaze caramelizes.\nServe over rice with scallions.",
    avgRating: 4.6,
    reviewCount: 2,
  }),
  recipe("pastorTacos", {
    title: "Tacos al Pastor",
    description: "Achiote-marinated pork with charred pineapple, onion and cilantro.",
    cuisine: "Mexican",
    tags: ["Spicy", "Street Food", "Date Night"],
    cookTimeMins: 25,
    calories: 640,
    proteinGrams: 34,
    ingredients: ["Pork shoulder", "Achiote paste", "Pineapple", "Corn tortillas", "Onion", "Cilantro", "Guajillo chiles", "Lime"],
    instructions: "Blend achiote, rehydrated guajillos and pineapple juice into a marinade.\nSlice pork thin and marinate.\nSear pork and pineapple in a hot skillet.\nChop and serve in warm tortillas with onion, cilantro and lime.",
    avgRating: 4.7,
    reviewCount: 2,
  }),
  recipe("chickenTeriyakiBowl", {
    title: "Chicken Teriyaki Rice Bowl",
    description: "Glossy homemade teriyaki over rice with steamed broccoli.",
    cuisine: "Japanese",
    tags: ["High Protein", "Quick", "Meal Prep"],
    cookTimeMins: 25,
    calories: 590,
    proteinGrams: 45,
    ingredients: ["Chicken thighs", "Soy sauce", "Mirin", "Brown sugar", "Garlic", "Rice", "Broccoli"],
    instructions: "Simmer soy, mirin, sugar and garlic until syrupy.\nSear chicken thighs skin-side down until crisp.\nGlaze with sauce.\nSlice and serve over rice with broccoli.",
    avgRating: 4.5,
    reviewCount: 1,
  }),
  recipe("veggieRamen", {
    title: "15-Minute Miso Ramen",
    description: "A cozy shortcut ramen with miso broth, soft egg and mushrooms.",
    cuisine: "Japanese",
    tags: ["Comforting", "Quick", "Warm", "Vegetarian"],
    cookTimeMins: 15,
    calories: 540,
    proteinGrams: 22,
    ingredients: ["Ramen noodles", "White miso", "Vegetable stock", "Mushrooms", "Egg", "Bok choy", "Scallions"],
    instructions: "Soft-boil eggs for 6.5 minutes and chill.\nWhisk miso into hot stock.\nSimmer mushrooms and bok choy for 3 minutes.\nCook noodles, add to broth, top with egg and scallions.",
    avgRating: 4.4,
    reviewCount: 1,
  }),
  recipe("koreanBeefBowl", {
    title: "Gochujang Beef Bowl",
    description: "Sweet-heat ground beef over rice with quick-pickled cucumbers.",
    cuisine: "Asian Fusion",
    tags: ["Spicy", "High Protein", "Quick", "Meal Prep"],
    cookTimeMins: 20,
    calories: 680,
    proteinGrams: 40,
    ingredients: ["Ground beef", "Gochujang", "Soy sauce", "Garlic", "Rice", "Cucumber", "Rice vinegar", "Sesame seeds"],
    instructions: "Quick-pickle sliced cucumber in rice vinegar and salt.\nBrown beef with garlic.\nStir in gochujang and soy sauce.\nServe over rice with pickles and sesame seeds.",
    avgRating: 4.7,
    reviewCount: 1,
  }),
  recipe("thaiBasilChicken", {
    title: "Thai Basil Chicken (Pad Kra Pao)",
    description: "Fiery minced chicken with holy basil and a crispy fried egg.",
    cuisine: "Thai",
    tags: ["Spicy", "Quick", "High Protein"],
    cookTimeMins: 15,
    calories: 560,
    proteinGrams: 36,
    ingredients: ["Ground chicken", "Thai basil", "Thai chiles", "Garlic", "Oyster sauce", "Fish sauce", "Egg", "Rice"],
    instructions: "Pound garlic and chiles together.\nStir-fry with chicken over high heat.\nSeason with oyster and fish sauce.\nFold in basil off the heat.\nServe on rice with a fried egg.",
    avgRating: 4.8,
    reviewCount: 1,
  }),
  recipe("chanaMasala", {
    title: "Weeknight Chana Masala",
    description: "Tangy, warmly spiced chickpeas in a tomato-onion gravy.",
    cuisine: "Indian",
    tags: ["Vegetarian", "Vegan", "Comforting", "Warm", "Halal"],
    cookTimeMins: 35,
    calories: 450,
    proteinGrams: 17,
    ingredients: ["Chickpeas", "Onion", "Tomato", "Garlic", "Ginger", "Garam masala", "Cumin", "Cilantro"],
    instructions: "Saute onion until deep golden.\nAdd garlic, ginger and spices and bloom for a minute.\nAdd tomatoes and cook down.\nStir in chickpeas and simmer 15 minutes.\nFinish with cilantro.",
    avgRating: 4.6,
    reviewCount: 1,
  }),
  recipe("greekChickenSalad", {
    title: "Greek Chicken Power Salad",
    description: "Lemon-oregano chicken with crunchy veg, feta and a bright vinaigrette.",
    cuisine: "Mediterranean",
    tags: ["Healthy", "High Protein", "Low Calorie", "Gluten-Free"],
    cookTimeMins: 25,
    calories: 430,
    proteinGrams: 41,
    ingredients: ["Chicken breast", "Romaine", "Cucumber", "Tomato", "Red onion", "Kalamata olives", "Feta", "Lemon", "Oregano"],
    instructions: "Marinate chicken in lemon, oregano and olive oil.\nGrill or pan-sear until cooked through.\nChop vegetables.\nToss with vinaigrette, top with sliced chicken and feta.",
    avgRating: 4.3,
    reviewCount: 1,
  }),
  recipe("cacioEPepe", {
    title: "Cacio e Pepe",
    description: "Three ingredients, one pan, endless comfort.",
    cuisine: "Italian",
    tags: ["Comforting", "Quick", "Vegetarian", "Date Night"],
    cookTimeMins: 15,
    calories: 650,
    proteinGrams: 24,
    ingredients: ["Spaghetti", "Pecorino Romano", "Black pepper"],
    instructions: "Toast cracked pepper in a dry pan.\nCook pasta in less water than usual to keep it starchy.\nMix grated pecorino with a little pasta water into a paste.\nToss pasta, pepper and cheese paste off the heat until creamy.",
    avgRating: 4.5,
    reviewCount: 1,
  }),
  recipe("chickenBurritoBowl", {
    title: "Chipotle Chicken Burrito Bowl",
    description: "Smoky chicken, black beans, corn salsa and lime rice.",
    cuisine: "Mexican",
    tags: ["High Protein", "Meal Prep", "Gluten-Free"],
    cookTimeMins: 30,
    calories: 610,
    proteinGrams: 46,
    ingredients: ["Chicken breast", "Chipotle in adobo", "Black beans", "Corn", "Rice", "Lime", "Cilantro", "Avocado"],
    instructions: "Blend chipotle, lime and garlic into a marinade.\nGrill chicken and slice.\nCook rice with lime zest and cilantro.\nAssemble with beans, corn and avocado.",
    avgRating: 4.4,
    reviewCount: 0,
  }),
  recipe("mushroomRisotto", {
    title: "Creamy Mushroom Risotto",
    description: "Slow-stirred arborio with roasted mixed mushrooms and parmesan.",
    cuisine: "Italian",
    tags: ["Comforting", "Warm", "Vegetarian", "Date Night", "Gluten-Free"],
    cookTimeMins: 45,
    calories: 580,
    proteinGrams: 16,
    ingredients: ["Arborio rice", "Mushrooms", "Shallot", "White wine", "Vegetable stock", "Parmesan", "Butter"],
    instructions: "Roast mushrooms until browned.\nSweat shallots, toast rice, deglaze with wine.\nAdd hot stock a ladle at a time, stirring.\nFinish with butter, parmesan and mushrooms.",
    avgRating: 4.2,
    reviewCount: 0,
  }),
  recipe("bbqPulledPork", {
    title: "Slow-Cooker BBQ Pulled Pork",
    description: "Set it in the morning, pile it on buns at night.",
    cuisine: "American",
    tags: ["Comforting", "Indulgent", "Meal Prep"],
    cookTimeMins: 480,
    calories: 720,
    proteinGrams: 44,
    ingredients: ["Pork shoulder", "BBQ sauce", "Brown sugar", "Smoked paprika", "Apple cider vinegar", "Buns", "Coleslaw"],
    instructions: "Rub pork with sugar, paprika and salt.\nSlow-cook 8 hours with vinegar and half the sauce.\nShred and toss with remaining sauce.\nServe on buns with coleslaw.",
    avgRating: 4.6,
    reviewCount: 0,
  }),
  recipe("tofuStirFry", {
    title: "Crispy Tofu & Veggie Stir-Fry",
    description: "Cornstarch-crisped tofu and snap peas in a ginger-soy glaze.",
    cuisine: "Asian Fusion",
    tags: ["Vegan", "Vegetarian", "Healthy", "Low Calorie", "Quick"],
    cookTimeMins: 20,
    calories: 390,
    proteinGrams: 22,
    ingredients: ["Firm tofu", "Cornstarch", "Snap peas", "Bell pepper", "Ginger", "Soy sauce", "Maple syrup", "Garlic"],
    instructions: "Press and cube tofu, toss in cornstarch.\nPan-fry until crisp on all sides.\nStir-fry vegetables.\nAdd sauce, return tofu, toss to glaze.",
    avgRating: 4.3,
    reviewCount: 0,
  }),

  // ---------- Restaurants (fictional) ----------
  restaurant("ramenBar", {
    title: "Kumo Ramen Bar",
    description: "Rich tonkotsu, late-night counter seats and a very good spicy miso.",
    cuisine: "Japanese",
    tags: ["Warm", "Comforting", "Late Night", "Spicy"],
    ingredients: ["Pork broth", "Ramen noodles", "Chashu", "Egg"],
    locationName: "Kumo Ramen Bar",
    address: "112 Harrison Ave, Boston, MA",
    neighborhood: "Chinatown",
    priceTier: PriceTier.MODERATE,
    avgRating: 4.7,
    reviewCount: 3,
  }),
  restaurant("tacoSpot", {
    title: "La Esquina Taqueria",
    description: "Counter-service tacos with house-made tortillas and a killer salsa bar.",
    cuisine: "Mexican",
    tags: ["Spicy", "Street Food", "Quick", "Casual"],
    ingredients: ["Corn tortillas", "Carnitas", "Al pastor", "Salsa verde"],
    locationName: "La Esquina Taqueria",
    address: "48 Bennington St, East Boston, MA",
    neighborhood: "East Boston",
    priceTier: PriceTier.BUDGET,
    avgRating: 4.8,
    reviewCount: 2,
  }),
  restaurant("burgerJoint", {
    title: "Griddle & Bun",
    description: "Smashburgers, crinkle fries and frozen custard shakes.",
    cuisine: "American",
    tags: ["Comforting", "Indulgent", "Casual", "Late Night"],
    ingredients: ["Beef", "American cheese", "Potato buns", "Fries"],
    locationName: "Griddle & Bun",
    address: "901 Boylston St, Boston, MA",
    neighborhood: "Back Bay",
    priceTier: PriceTier.BUDGET,
    avgRating: 4.5,
    reviewCount: 1,
  }),
  restaurant("omakase", {
    title: "Hoshi Omakase",
    description: "Twelve-seat omakase counter. Book two weeks out.",
    cuisine: "Japanese",
    tags: ["Date Night", "Special Occasion", "Seafood", "Gluten-Free"],
    ingredients: ["Raw fish", "Sushi rice", "Nori", "Wasabi"],
    locationName: "Hoshi Omakase",
    address: "27 Thayer St, Boston, MA",
    neighborhood: "South End",
    priceTier: PriceTier.FINE_DINING,
    avgRating: 4.9,
    reviewCount: 2,
  }),
  restaurant("fusionBistro", {
    title: "Wok & Roll Kitchen",
    description: "Playful pan-Asian small plates: bao, kimchi fried rice, crispy brussels.",
    cuisine: "Asian Fusion",
    tags: ["Spicy", "Date Night", "Shareable"],
    ingredients: ["Bao buns", "Pork belly", "Kimchi", "Rice", "Brussels sprouts"],
    locationName: "Wok & Roll Kitchen",
    address: "350 Massachusetts Ave, Cambridge, MA",
    neighborhood: "Central Square",
    priceTier: PriceTier.MODERATE,
    avgRating: 4.4,
    reviewCount: 1,
  }),
  restaurant("pastaHouse", {
    title: "Nonna Lucia's",
    description: "Hand-rolled pasta and candlelit tables in a North End basement.",
    cuisine: "Italian",
    tags: ["Date Night", "Comforting", "Romantic"],
    ingredients: ["Fresh pasta", "Parmesan", "Tomato", "Basil"],
    locationName: "Nonna Lucia's",
    address: "88 Salem St, Boston, MA",
    neighborhood: "North End",
    priceTier: PriceTier.UPSCALE,
    avgRating: 4.6,
    reviewCount: 2,
  }),
  restaurant("thaiSpot", {
    title: "Baan Siam",
    description: "Family-run Thai with a real-deal spice scale. Ask for 'Thai hot' at your own risk.",
    cuisine: "Thai",
    tags: ["Spicy", "Casual", "Warm"],
    ingredients: ["Rice noodles", "Thai basil", "Fish sauce", "Coconut milk"],
    locationName: "Baan Siam",
    address: "1420 Commonwealth Ave, Allston, MA",
    neighborhood: "Allston",
    priceTier: PriceTier.BUDGET,
    avgRating: 4.5,
    reviewCount: 1,
  }),
  restaurant("curryHouse", {
    title: "Saffron Table",
    description: "North Indian curries, tandoori breads and an excellent lunch thali. Fully halal.",
    cuisine: "Indian",
    tags: ["Warm", "Comforting", "Halal", "Vegetarian Options"],
    ingredients: ["Basmati rice", "Paneer", "Chicken", "Naan", "Lentils"],
    locationName: "Saffron Table",
    address: "65 Davis Sq, Somerville, MA",
    neighborhood: "Davis Square",
    priceTier: PriceTier.MODERATE,
    avgRating: 4.6,
    reviewCount: 1,
  }),
  restaurant("mezze", {
    title: "Olive & Ember",
    description: "Wood-fired mezze, shawarma plates and bright salads.",
    cuisine: "Mediterranean",
    tags: ["Healthy", "Shareable", "Date Night", "Halal"],
    ingredients: ["Hummus", "Pita", "Lamb", "Chicken", "Tahini", "Falafel"],
    locationName: "Olive & Ember",
    address: "210 Hanover St, Boston, MA",
    neighborhood: "North End",
    priceTier: PriceTier.MODERATE,
    avgRating: 4.4,
    reviewCount: 0,
  }),
  restaurant("steakhouse", {
    title: "The Copper Cut",
    description: "Dry-aged steaks, tableside martinis and a serious dessert cart.",
    cuisine: "American",
    tags: ["Special Occasion", "Date Night", "High Protein", "Indulgent"],
    ingredients: ["Dry-aged beef", "Potatoes", "Creamed spinach"],
    locationName: "The Copper Cut",
    address: "1 Seaport Ln, Boston, MA",
    neighborhood: "Seaport",
    priceTier: PriceTier.FINE_DINING,
    avgRating: 4.7,
    reviewCount: 1,
  }),
];

/** Demo-only password for every seeded account. Never use seed data in production. */
const DEMO_PASSWORD = "password123";

type SeedUser = Prisma.UserCreateInput & { key: string };

const users: SeedUser[] = [
  {
    key: "maryella",
    email: "maryella@example.com",
    username: "maryella",
    name: "Mary Ella",
    bio: "Can never decide where to eat. Will always say yes to ramen.",
    favoriteCuisines: ["Japanese", "Asian Fusion", "Italian"],
    dietaryTags: [],
    dislikedItems: ["Cilantro"],
    healthGoal: "COMFORT",
    maxBudget: PriceTier.UPSCALE,
  },
  {
    key: "connor",
    email: "connor@example.com",
    username: "connor",
    name: "Connor",
    bio: "Gym in the morning, tacos at night.",
    favoriteCuisines: ["Mexican", "American", "Japanese"],
    dietaryTags: [],
    dislikedItems: [],
    healthGoal: "HIGH_PROTEIN",
    maxBudget: PriceTier.MODERATE,
  },
  {
    key: "priya",
    email: "priya@example.com",
    username: "priya_eats",
    name: "Priya",
    bio: "Vegetarian, spice maximalist, home cook.",
    favoriteCuisines: ["Indian", "Thai", "Mediterranean"],
    dietaryTags: ["Vegetarian"],
    dislikedItems: ["Mushrooms"],
    healthGoal: "LOW_CALORIE",
    maxBudget: PriceTier.MODERATE,
  },
  {
    key: "devon",
    email: "devon@example.com",
    username: "devon.dines",
    name: "Devon",
    bio: "Chasing the best burger in Boston. Currently undefeated: none.",
    favoriteCuisines: ["American", "Mexican", "Asian Fusion"],
    dietaryTags: [],
    dislikedItems: ["Olives"],
    healthGoal: null,
    maxBudget: PriceTier.BUDGET,
  },
];

// [follower, following, closenessScore]
const follows: Array<[string, string, number]> = [
  ["maryella", "connor", 3.0],
  ["connor", "maryella", 3.0],
  ["maryella", "priya", 1.5],
  ["connor", "devon", 2.0],
  ["devon", "connor", 1.5],
  ["priya", "maryella", 1.2],
  ["devon", "maryella", 1.0],
  ["priya", "devon", 1.0],
];

// [user, foodItem, types]
const interactions: Array<[string, string, InteractionType[]]> = [
  ["maryella", "ramenBar", ["VIEW", "LIKE", "SAVE", "CHECK_IN"]],
  ["maryella", "misoSalmon", ["VIEW", "LIKE", "SAVE"]],
  ["maryella", "garlicNoodles", ["VIEW", "LIKE"]],
  ["maryella", "omakase", ["VIEW", "SAVE"]],
  ["maryella", "pastaHouse", ["VIEW", "LIKE", "CHECK_IN"]],
  ["maryella", "cacioEPepe", ["VIEW", "SAVE"]],
  ["maryella", "veggieRamen", ["VIEW", "LIKE"]],

  ["connor", "pastorTacos", ["VIEW", "LIKE", "SAVE"]],
  ["connor", "tacoSpot", ["VIEW", "LIKE", "CHECK_IN"]],
  ["connor", "smashburger", ["VIEW", "SAVE"]],
  ["connor", "chickenTeriyakiBowl", ["VIEW", "LIKE", "SAVE"]],
  ["connor", "koreanBeefBowl", ["VIEW", "SAVE", "SHARE"]],
  ["connor", "ramenBar", ["VIEW", "CHECK_IN"]],
  ["connor", "steakhouse", ["VIEW", "LIKE"]],
  ["connor", "misoSalmon", ["VIEW", "LIKE"]],

  ["priya", "chanaMasala", ["VIEW", "LIKE", "SAVE"]],
  ["priya", "curryHouse", ["VIEW", "LIKE", "CHECK_IN"]],
  ["priya", "tofuStirFry", ["VIEW", "SAVE"]],
  ["priya", "thaiSpot", ["VIEW", "CHECK_IN"]],
  ["priya", "garlicNoodles", ["VIEW", "LIKE", "SAVE"]],
  ["priya", "greekChickenSalad", ["VIEW"]],

  ["devon", "burgerJoint", ["VIEW", "LIKE", "CHECK_IN"]],
  ["devon", "smashburger", ["VIEW", "LIKE", "SAVE"]],
  ["devon", "tacoSpot", ["VIEW", "SAVE"]],
  ["devon", "fusionBistro", ["VIEW", "CHECK_IN"]],
  ["devon", "bbqPulledPork", ["VIEW", "SAVE"]],
  ["devon", "koreanBeefBowl", ["VIEW", "LIKE"]],
  ["devon", "pastorTacos", ["VIEW", "LIKE"]],
];

type SeedPost = {
  user: string;
  item: string | null;
  caption: string;
  rating: number | null;
  daysAgo: number;
  comments: Array<[string, string]>; // [user, content]
};

const posts: SeedPost[] = [
  {
    user: "maryella",
    item: "ramenBar",
    caption: "Spicy miso on a rainy Tuesday. Zero regrets, slightly sweaty.",
    rating: 4.8,
    daysAgo: 1,
    comments: [
      ["connor", "you didn't invite me??"],
      ["priya", "Is there a veggie broth option?"],
    ],
  },
  {
    user: "connor",
    item: "tacoSpot",
    caption: "Al pastor x3, salsa verde x too many. Best $12 in East Boston.",
    rating: 4.9,
    daysAgo: 2,
    comments: [["devon", "Adding this to the list"]],
  },
  {
    user: "devon",
    item: "burgerJoint",
    caption: "Strong contender for best smashburger. Fries were a little limp though.",
    rating: 4.3,
    daysAgo: 3,
    comments: [["connor", "Still think the homemade one wins"]],
  },
  {
    user: "priya",
    item: "curryHouse",
    caption: "Lunch thali is unreal. The dal makhani alone is worth the trip to Davis.",
    rating: 4.7,
    daysAgo: 4,
    comments: [["maryella", "Saving this for this weekend!"]],
  },
  {
    user: "maryella",
    item: "pastaHouse",
    caption: "Anniversary dinner. Cacio e pepe was perfect, tiramisu even better.",
    rating: 4.6,
    daysAgo: 6,
    comments: [],
  },
  {
    user: "connor",
    item: "chickenTeriyakiBowl",
    caption: "Meal prep Sunday. 45g protein per bowl and it actually tastes good.",
    rating: 4.5,
    daysAgo: 7,
    comments: [["priya", "Would this work with tofu?"]],
  },
  {
    user: "priya",
    item: "garlicNoodles",
    caption: "Made these with extra chili crisp. 15 minutes from craving to couch.",
    rating: 4.8,
    daysAgo: 9,
    comments: [],
  },
  {
    user: "devon",
    item: "fusionBistro",
    caption: "The pork belly bao are the move. Skip the brussels.",
    rating: 4.2,
    daysAgo: 10,
    comments: [],
  },
];

const collections: Array<{ user: string; name: string; isPublic: boolean; items: string[] }> = [
  { user: "maryella", name: "Date Night Spots", isPublic: true, items: ["omakase", "pastaHouse", "ramenBar"] },
  { user: "maryella", name: "Cozy Night In", isPublic: false, items: ["misoSalmon", "cacioEPepe", "veggieRamen"] },
  { user: "connor", name: "High Protein Weeknights", isPublic: true, items: ["chickenTeriyakiBowl", "koreanBeefBowl", "chickenBurritoBowl"] },
  { user: "priya", name: "Vegetarian Staples", isPublic: true, items: ["chanaMasala", "tofuStirFry", "garlicNoodles"] },
  { user: "devon", name: "The Burger Quest", isPublic: true, items: ["burgerJoint", "smashburger", "steakhouse"] },
];

const daysAgo = (n: number): Date => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

async function main(): Promise<void> {
  console.log("Clearing existing data...");
  // Children first; cascades would cover most of this but explicit is clearer.
  await prisma.comment.deleteMany();
  await prisma.post.deleteMany();
  await prisma.collectionItem.deleteMany();
  await prisma.collection.deleteMany();
  await prisma.interaction.deleteMany();
  await prisma.follow.deleteMany();
  await prisma.foodItem.deleteMany();
  await prisma.account.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  console.log(`Creating ${foodItems.length} food items...`);
  const itemIds = new Map<string, string>();
  for (const { key, ...data } of foodItems) {
    const created = await prisma.foodItem.create({ data });
    itemIds.set(key, created.id);
  }

  console.log(`Creating ${users.length} users (password for all: ${DEMO_PASSWORD})...`);
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const userIds = new Map<string, string>();
  for (const { key, ...data } of users) {
    const created = await prisma.user.create({ data: { ...data, passwordHash, onboardedAt: new Date() } });
    userIds.set(key, created.id);
  }

  const userId = (key: string): string => {
    const id = userIds.get(key);
    if (!id) throw new Error(`Unknown seed user: ${key}`);
    return id;
  };
  const itemId = (key: string): string => {
    const id = itemIds.get(key);
    if (!id) throw new Error(`Unknown seed food item: ${key}`);
    return id;
  };

  console.log("Creating follow graph...");
  await prisma.follow.createMany({
    data: follows.map(([follower, following, closenessScore]) => ({
      followerId: userId(follower),
      followingId: userId(following),
      closenessScore,
    })),
  });

  console.log("Creating interactions...");
  await prisma.interaction.createMany({
    data: interactions.flatMap(([user, item, types]) =>
      types.map((type) => ({
        userId: userId(user),
        foodItemId: itemId(item),
        type,
        weight: INTERACTION_WEIGHTS[type],
      })),
    ),
  });

  console.log("Creating posts and comments...");
  for (const post of posts) {
    const createdAt = daysAgo(post.daysAgo);
    await prisma.post.create({
      data: {
        userId: userId(post.user),
        foodItemId: post.item ? itemId(post.item) : null,
        caption: post.caption,
        // Placeholder until media uploads land (Cloudinary/UploadThing).
        imageUrl: "",
        rating: post.rating,
        createdAt,
        comments: {
          create: post.comments.map(([commenter, content], i) => ({
            userId: userId(commenter),
            content,
            createdAt: new Date(createdAt.getTime() + (i + 1) * 60 * 60 * 1000),
          })),
        },
      },
    });
  }

  console.log("Creating collections...");
  for (const c of collections) {
    await prisma.collection.create({
      data: {
        userId: userId(c.user),
        name: c.name,
        isPublic: c.isPublic,
        items: { create: c.items.map((item) => ({ foodItemId: itemId(item) })) },
      },
    });
  }

  const counts = {
    users: await prisma.user.count(),
    foodItems: await prisma.foodItem.count(),
    follows: await prisma.follow.count(),
    interactions: await prisma.interaction.count(),
    posts: await prisma.post.count(),
    comments: await prisma.comment.count(),
    collections: await prisma.collection.count(),
  };
  console.log("Seed complete:", counts);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
