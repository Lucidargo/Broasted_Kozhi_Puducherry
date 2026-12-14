import type { MenuCategory } from '../types/billing';

// Starters
import imgStarters from '../assets/products/starters/starters.jpeg';
import imgMushroomWings from '../assets/products/starters/mushroom_wings.jpeg';
import imgPaneerPops from '../assets/products/starters/paneer_pops.jpeg';
import imgMoruMoruChicken from '../assets/products/starters/moru_moru_chicken.jpeg';
import imgChickenPopcorn from '../assets/products/starters/chicken_popcorn.jpeg';

// Fried Chicken
import imgFriedChicken from '../assets/products/fried_chicken/fried_chicken.jpeg';
import imgFriedChicken2pcs from '../assets/products/fried_chicken/fried_chicken_2pcs.jpg';
import imgChickenWings from '../assets/products/fried_chicken/chicken_wings.jpeg';
import imgLollipop from '../assets/products/fried_chicken/chicken_lollipop.jpeg';
import imgStrips from '../assets/products/fried_chicken/chicken_strips.jpeg';
import imgFriedChickenBucket from '../assets/products/fried_chicken/fried_chicken_bucket.jpeg';

// Special Fried Bird
import imgSpecialBird from '../assets/products/special_fried_bird/special_fried_bird.jpeg';
import imgHalfBird from '../assets/products/special_fried_bird/half_bird.jpeg';

// Burgers
import imgBurgers from '../assets/products/burgers/burgers.jpeg';
import imgMushroomBurger from '../assets/products/burgers/mushroom_burger.jpeg';
import imgPaneerBurger from '../assets/products/burgers/paneer_burger.jpeg';

// Wraps
import imgWraps from '../assets/products/wraps/wraps.jpeg';
import imgMushroomWrap from '../assets/products/wraps/mushroom_wrap_new.jpg';
import imgPaneerWrap from '../assets/products/wraps/paneer_wrap.jpeg';
import imgBroastedChickenWrap from '../assets/products/wraps/broasted_chicken_wrap.jpg';

// Loaded Fries & French Fries
import imgLoadedFries from '../assets/products/loaded_fries/loaded_fries.jpeg';
import imgMushroomLoadedFries from '../assets/products/loaded_fries/mushroom_loaded_fries.jpg';
import imgPaneerLoadedFries from '../assets/products/loaded_fries/paneer_loaded_fries_new.jpg';
import imgPlainFries from '../assets/products/loaded_fries/plain_fries.jpeg';
import imgFrenchFriesLarge from '../assets/products/french_fries/french_fries_large.jpg';

// Momos
import imgMomos from '../assets/products/momos/momos.jpeg';
import imgVegMomos from '../assets/products/momos/veg_momos.jpeg';
import imgVegMomosSteam from '../assets/products/momos/veg_momos_steam.jpg';
import imgChickenMomosFried from '../assets/products/momos/chicken_momos_fried.jpg';

// BK Special Bao's
import imgBaos from '../assets/products/baos/baos_category.jpg';
import imgTandooriBao from '../assets/products/baos/tandoori_bao.jpg';
import imgNashvilleBao from '../assets/products/baos/nashville_bao.jpg';

// Sandwich
import imgSandwich from '../assets/products/sandwich/sandwich_category.jpg';
import imgChickenSandwich from '../assets/products/sandwich/chicken_sandwich.jpg';
import imgMushroomSandwich from '../assets/products/sandwich/mushroom_sandwich.jpg';
import imgPaneerSandwich from '../assets/products/sandwich/paneer_sandwich.jpg';
import imgCornSandwich from '../assets/products/sandwich/corn_sandwich.jpg';
import imgCheeseExtra from '../assets/products/sandwich/cheese_extra.jpg';

// Pizza
import imgPizza from '../assets/products/pizza/pizza_category.jpg';
import imgBkSpecialPizza from '../assets/products/pizza/bk_special_pizza.jpg';
import imgPaneerCheesePizza from '../assets/products/pizza/paneer_cheese_pizza.jpg';
import imgCornCheesePizza from '../assets/products/pizza/corn_cheese_pizza.jpg';

// Salads
import imgVegDelightSalad from '../assets/products/salads/veg_delight_salad.jpg';
import imgChickenSalad from '../assets/products/salads/chicken_salad.jpg';

// Boba Drink
import imgBoba from '../assets/products/boba/boba_category.jpg';
import imgTaroBoba from '../assets/products/boba/taro_boba.jpg';
import imgMangoBoba from '../assets/products/boba/mango_boba.jpg';
import imgGreenMelonBoba from '../assets/products/boba/green_melon_boba.jpg';

// Milk Shakes
import imgMilkshakes from '../assets/products/milkshakes/milkshakes.jpeg';
import imgMilkshakeButterscotch from '../assets/products/milkshakes/milkshake_butterscotch_new.jpg';
import imgMilkshakeStrawberry from '../assets/products/milkshakes/milkshake_strawberry.jpeg';
import imgMilkshakeChocolate from '../assets/products/milkshakes/milkshake_chocolate.jpeg';
import imgMilkshakeMango from '../assets/products/milkshakes/milkshake_mango.jpeg';
import imgMilkshakeLychee from '../assets/products/milkshakes/milkshake_lychee.jpeg';
import imgMilkshakeOreo from '../assets/products/milkshakes/milkshake_oreo.jpeg';

// Mocktails
import imgMocktails from '../assets/products/mocktails/mocktails.jpeg';
import imgMocktailTropical from '../assets/products/mocktails/mocktail_tropical_new.jpg';
import imgMocktailPinacolada from '../assets/products/mocktails/mocktail_pinacolada.jpeg';
import imgMocktailMango from '../assets/products/mocktails/mocktail_mango_masala.jpeg';
import imgMocktailCanberra from '../assets/products/mocktails/mocktail_canberra_delight.jpeg';
import imgMocktailMint from '../assets/products/mocktails/mocktail_mint_mojito.jpeg';
import imgMocktailBluecuraco from '../assets/products/mocktails/mocktail_bluecuraco.jpeg';

export const CATEGORIES: MenuCategory[] = [
  {
    id: 'bk-starters',
    name: 'BK Starters',
    image: imgStarters,
    items: [
      { id: 'mushroom-wings', name: 'Mushroom Wings (4pcs)', image: imgMushroomWings, prices: { Normal: 99, Nashville: 109, Korean: 109 } },
      { id: 'crispy-paneer-pops', name: "Crispy Paneer Pop's", image: imgPaneerPops, prices: { Normal: 109, Nashville: 119, Korean: 119 } },
      { id: 'moru-moru-chicken', name: 'Moru Moru Chicken (4pcs)', image: imgMoruMoruChicken, prices: { Normal: 99, Nashville: 109, Korean: 109 } },
      { id: 'crispy-chicken-popcorn', name: 'Crispy Chicken Popcorn (100gm)', image: imgChickenPopcorn, prices: { Normal: 99, Nashville: 109, Korean: 109 } },
    ],
  },
  {
    id: 'fried-chicken',
    name: 'Fried Chicken',
    image: imgFriedChicken,
    items: [
      { id: 'fried-chicken-2pcs', name: 'Fried Chicken (2pcs) (Infused Chicken)', image: imgFriedChicken2pcs, prices: { Normal: 149, Nashville: 169, Korean: 169 } },
      { id: 'fried-chicken-wings-5pcs', name: 'Fried Chicken Wings (5pcs)', image: imgChickenWings, prices: { Normal: 149, Nashville: 169, Korean: 169 } },
      { id: 'fried-chicken-lollipop-5pcs', name: 'Fried Chicken Lollipop (5pcs)', image: imgLollipop, prices: { Normal: 169, Nashville: 189, Korean: 189 } },
      { id: 'chicken-strip', name: 'Chicken Strip (5pcs)', image: imgStrips, prices: { Normal: 169, Nashville: 189, Korean: 189 } },
      { id: 'fried-chicken-6pcs', name: 'Fried Chicken (6pcs) (Wings & Lollipop Each 3)', image: imgFriedChickenBucket, prices: { Normal: 189, Nashville: 209, Korean: 209 } },
    ],
  },
  {
    id: 'special-fried-bird',
    name: "BK's Special Fried Bird",
    image: imgSpecialBird,
    items: [
      { id: 'fried-chicken-half-bird', name: 'Fried Chicken - Half Bird', image: imgHalfBird, prices: { Normal: 299, Nashville: 330, Korean: 330 } },
      { id: 'fried-chicken-full-bird', name: 'Fried Chicken - Full Bird', image: imgSpecialBird, prices: { Normal: 519, Nashville: 549, Korean: 549 } },
    ],
  },
  {
    id: 'burgers',
    name: 'Burgers',
    image: imgBurgers,
    items: [
      { id: 'royal-mushroom-burger', name: 'Royal Mushroom Burger', image: imgMushroomBurger, prices: { Normal: 99, Nashville: 119, Korean: 119 } },
      { id: 'classic-paneer-burger', name: 'Classic Paneer Burger', image: imgPaneerBurger, prices: { Normal: 109, Nashville: 119, Korean: 119 } },
      { id: 'broasted-chicken-burger', name: 'Broasted Chicken Burger', image: imgBurgers, prices: { Normal: 99, Nashville: 119, Korean: 119 } },
    ],
  },
  {
    id: 'wraps',
    name: 'Wraps',
    image: imgWraps,
    items: [
      { id: 'royal-mushroom-wrap', name: 'Royal Mushroom Wrap', image: imgMushroomWrap, prices: { Normal: 109, Nashville: 119, Korean: 119 } },
      { id: 'classic-paneer-wrap', name: 'Classic Paneer Wrap', image: imgPaneerWrap, prices: { Normal: 109, Nashville: 129, Korean: 129 } },
      { id: 'broasted-chicken-wrap', name: 'Broasted Chicken Wrap', image: imgBroastedChickenWrap, prices: { Normal: 109, Nashville: 129, Korean: 129 } },
      { id: 'jumbo-chicken-roll', name: 'Jumbo Chicken Roll', image: imgWraps, prices: { Normal: 149, Nashville: 169, Korean: 169 } },
    ],
  },
  {
    id: 'loaded-fries',
    name: 'Loaded Fries',
    image: imgLoadedFries,
    items: [
      { id: 'mushroom-loaded-fries', name: 'Mushroom Loaded Fries', image: imgMushroomLoadedFries, prices: { Normal: 149, Nashville: 159, Korean: 159 } },
      { id: 'paneer-loaded-fries', name: 'Paneer Loaded Fries', image: imgPaneerLoadedFries, prices: { Normal: 179, Nashville: 189, Korean: 189 } },
      { id: 'chicken-loaded-fries', name: 'Chicken Loaded Fries', image: imgLoadedFries, prices: { Normal: 159, Nashville: 169, Korean: 169 } },
    ],
  },
  {
    id: 'french-fries',
    name: 'French Fries',
    image: imgFrenchFriesLarge,
    items: [
      { id: 'french-fries-large', name: 'French Fries (Large)', image: imgFrenchFriesLarge, prices: { Normal: 129, Tandoori: 149 } },
      { id: 'french-fries-small', name: 'French Fries (Small)', image: imgPlainFries, prices: { Normal: 89, Tandoori: 99 } },
    ],
  },
  {
    id: 'momos',
    name: "Momo's - 5 Pcs",
    image: imgMomos,
    items: [
      { id: 'veg-momos-steam', name: 'Veg Momos Steam (5pcs)', image: imgVegMomosSteam, prices: { Normal: 89, Nashville: 99, Korean: 99 } },
      { id: 'chicken-momos-steam', name: 'Chicken Momos Steam (5pcs)', image: imgMomos, prices: { Normal: 99, Nashville: 109, Korean: 109 } },
      { id: 'veg-momos-fried', name: 'Veg Momos Fried (5pcs)', image: imgVegMomos, prices: { Normal: 79, Nashville: 89, Korean: 89 } },
      { id: 'chicken-momos-fried', name: 'Chicken Momos Fried (5pcs)', image: imgChickenMomosFried, prices: { Normal: 89, Nashville: 99, Korean: 99 } },
    ],
  },
  {
    id: 'special-baos',
    name: "BK Special Bao's",
    image: imgBaos,
    items: [
      { id: 'tandoori-bao', name: 'Tandoori Bao', image: imgTandooriBao, prices: { Normal: 159, Nashville: 139, Korean: 139 } },
      { id: 'nashville-bks-bao', name: "Nashville BK's Bao", image: imgNashvilleBao, prices: { Normal: 169, Nashville: 149, Korean: 149 } },
      { id: 'korean-bao', name: 'Korean Bao', image: imgBaos, prices: { Normal: 169, Nashville: 149, Korean: 149 } },
    ],
  },
  {
    id: 'sandwich',
    name: 'Sandwich',
    image: imgSandwich,
    items: [
      { id: 'bks-special-chicken-sandwich', name: "BK's Special Chicken Sandwich", image: imgChickenSandwich, prices: { Normal: 99, Nashville: 109, Korean: 109 } },
      { id: 'mushroom-sandwich', name: 'Mushroom Sandwich', image: imgMushroomSandwich, prices: { Normal: 99, Nashville: 109, Korean: 109 } },
      { id: 'paneer-sandwich', name: 'Paneer Sandwich', image: imgPaneerSandwich, prices: { Normal: 109, Nashville: 119, Korean: 119 } },
      { id: 'corn-sandwich', name: 'Corn Sandwich', image: imgCornSandwich, prices: { Normal: 99, Nashville: 109, Korean: 109 } },
      { id: 'cheese-extra', name: 'Cheese Extra (Add-on)', image: imgCheeseExtra, price: 15 },
    ],
  },
  {
    id: 'pizza',
    name: 'Pizza',
    image: imgPizza,
    items: [
      { id: 'bks-special-pizza', name: "BK's Special Pizza", image: imgBkSpecialPizza, price: 149 },
      { id: 'paneer-cheese-pizza', name: 'Paneer Cheese Pizza', image: imgPaneerCheesePizza, price: 199 },
      { id: 'corn-cheese-pizza', name: 'Corn Cheese Pizza', image: imgCornCheesePizza, price: 149 },
    ],
  },
  {
    id: 'salads',
    name: 'Salads',
    image: imgVegDelightSalad,
    items: [
      { id: 'veg-delight-salad', name: 'Veg Delight Salad', image: imgVegDelightSalad, price: 179 },
      { id: 'chicken-salad', name: 'Chicken Salad', image: imgChickenSalad, price: 199 },
    ],
  },
  {
    id: 'boba-drink',
    name: 'Boba Drink',
    image: imgBoba,
    items: [
      { id: 'taro-boba-drink', name: 'Taro Boba Drink', image: imgTaroBoba, price: 150 },
      { id: 'tiramisu-boba-drink', name: 'Tiramisu Boba Drink', image: imgBoba, price: 150 },
      { id: 'mango-boba-drink', name: 'Mango Boba Drink', image: imgMangoBoba, price: 150 },
      { id: 'green-melon-boba-drink', name: 'Green Melon Boba Drink', image: imgGreenMelonBoba, price: 150 },
    ],
  },
  {
    id: 'milkshakes',
    name: 'Milk Shakes',
    image: imgMilkshakes,
    items: [
      { id: 'butterscotch-crystals', name: 'Butterscotch Crystals', image: imgMilkshakeButterscotch, price: 99 },
      { id: 'super-strawberry', name: 'Super Strawberry', image: imgMilkshakeStrawberry, price: 99 },
      { id: 'chocolate', name: 'Chocolate', image: imgMilkshakeChocolate, price: 99 },
      { id: 'mango-blast', name: 'Mango Blast', image: imgMilkshakeMango, price: 109 },
      { id: 'monster-lychee', name: 'Monster Lychee', image: imgMilkshakeLychee, price: 109 },
      { id: 'chocolate-oreo', name: 'Chocolate Oreo', image: imgMilkshakeOreo, price: 119 },
    ],
  },
  {
    id: 'mocktails',
    name: "Mocktail's",
    image: imgMocktails,
    items: [
      { id: 'tropical-delight', name: 'Tropical Delight', image: imgMocktailTropical, price: 99 },
      { id: 'pinacolada', name: 'Pinacolada', image: imgMocktailPinacolada, price: 99 },
      { id: 'mango-masala', name: 'Mango Masala', image: imgMocktailMango, price: 99 },
      { id: 'cranberry-delight', name: 'Cranberry Delight', image: imgMocktailCanberra, price: 99 },
      { id: 'mint-mojito', name: 'Mint Mojito', image: imgMocktailMint, price: 89 },
      { id: 'bluecuraco', name: 'Bluecuraco', image: imgMocktailBluecuraco, price: 89 },
    ],
  },
];

export const STORE_INFO = {
  name: 'Broasted Kozhi',
  addressLines: [
    'No. 18, West Car Street,',
    'Villianur,',
    'Pondicherry 605110',
  ],
  phone: '9894846478',
  branch: 'Villianur, Pondicherry',
};

