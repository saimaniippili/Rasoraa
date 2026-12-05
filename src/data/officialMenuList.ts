export type MenuGroup = 'snacks' | 'indian' | 'pasta-pizza' | 'drinks' | 'desserts' | 'sides' | 'sizzlers' | 'soups';

export interface MenuListSection {
  title: string;
  group: MenuGroup;
  items: { name: string; price: number }[];
}

const parseItems = (source: string) => source.split(';').map((entry) => {
  const [name, price] = entry.split('|');
  return { name: name.trim(), price: Number(price) };
});

export const OFFICIAL_MENU_LIST: MenuListSection[] = [
  { title: 'Appetizers', group: 'snacks', items: parseItems('6 Balls 6 Dips|289;Cheese Garlic Bread|259;Classic Bruschetta|219;Corn Au Gratin|299;Loaded Nachos|239;Mexican Lollypop|289;Paneer Tikka Nachos|329;Paneer Tikka Quesadilla|389;Plain Garlic Bread|149;Quesadilla|289;Spicy Corn Au Gratin|329') },
  { title: 'Burgers', group: 'snacks', items: parseItems('Classic Burger|139;The Great Indian Burger|219;Veg Supreme Burger|159') },
  { title: 'Chaat', group: 'snacks', items: parseItems('Bhel Puri|129;Cheese Mushroom Sandwich|149;Cheese Pav Bhaji|199;Dahi Papdi Chaat|139;Dahi Puri|129;Masala Maggei|129;Masala Maggie|129;Paneer Pav Bhaji|199;Pani Puri|89;Pav|50;Pav Bhaji|149;Plain Maggie|119;Sev Puri|119;Cheese Murukku Sandwich|149') },
  { title: 'Chinese Starter', group: 'snacks', items: parseItems('Chilli Mushroom|249;Chilli Paneer|339;Crispy Corn|299;Dragon Paneer|349;Gobi 65|289;Gobi Manchurian Dry|299;Gobi Manchurian Gravy|319;Honey Chilli Lotus Stem|399;Honey Chilli Potato|289;Paneer 65|319;Paneer Manchurian Dry|339;Paneer Manchurian Gravy|359;Veg Manchurian Dry|299;Veg Manchurian Gravy|319') },
  { title: 'Fries', group: 'snacks', items: parseItems('Cheesy Fries|179;Classic Fries|129;Corn & Cheese Nuggets|129;Peri Peri Fries|189;Potato Wedges|149;Veg Momos (Fried)|159;Veg Momos (Steamed)|139;Veg Nuggets|119;Veg Roll (3 Pcs)|129') },
  { title: 'Sandwich', group: 'snacks', items: parseItems('Bombay Sandwich|129;Corn & Cheese Sandwich|199;Paneer Tikka Sandwich|229;Veg Grilled Sandwich|189') },
  { title: 'Tandoori Starter', group: 'indian', items: parseItems('Achari Paneer Tikka|369;Assorted Platter|599;Hara Bhara Kebab|299;Malai Broccoli|399;Malai Paneer Tikka|369;Mushroom Tikka|379;Paneer Tikka|349;Veg Seekh Kebab|299') },
  { title: 'Indian Curry', group: 'indian', items: parseItems('Aloo Jeera|249;Bhindi Masala|259;Chana Masala|259;Diwani Handi|379;Handi Paneer|369;Kadai Paneer|369;Malai Kofta (White Gravy)|369;Mushroom Masala|359;Palak Paneer|369;Paneer Butter Masala|369;Paneer Khurchan|379;Paneer Lababdar|369;Paneer Pasanda|389;Paneer Tikka Masala|389;Sooji Makhani Bhopali|429;Veg Jalfrezi|349;Veg Kofta|349;Veg Kolhapuri|349') },
  { title: 'Lentils', group: 'indian', items: parseItems('Dal Fry|229;Dal Makhani|319;Dal Tadka|259') },
  { title: 'Dosa', group: 'indian', items: parseItems('Garlic Podi Dosa|109;Masala Dosa|99;Mushroom Dosa|115;Onion Dosa|109;Paneer Dosa|125;Pizza Dosa|139;Plain Dosa|79;Podi Dosa|89;Rava Dosa|77') },
  { title: 'Indian Bread', group: 'indian', items: parseItems('Cheese Chilli Naan|139;Garlic Naan|99;Lacha Paratha|99;Missi Roti|119;Naan Butter|79;Naan Plain|69;Plain Kulcha|99;Roti Butter|69;Roti Plain|59;Stuffed Kulcha|129') },
  { title: 'Paratha', group: 'indian', items: parseItems('Aloo Pyaaz|189;Kuban Kulcha|279;Mix Paratha|279;Paneer Paratha|229') },
  { title: 'Rice & Noodles', group: 'indian', items: parseItems('Burnt Garlic Fried Rice|319;Chilli Garlic Noodles|299;Hakka Noodles|289;Hyderabadi Biryani|399;Jeera Rice|329;Schezwan Fried Rice|289;Veg Fried Rice|289') },
  { title: 'Thali', group: 'indian', items: parseItems('North Indian Thali|230;South Indian Thali|199') },
  { title: 'Pizza', group: 'pasta-pizza', items: parseItems('Corn & Cheese|419;Farm House|429;Garden Fresh Delight|429;Hawaiian Pizza|439;Paneer Makhani|459;Queen Margherita|389;Spicy Paneer Pizza|469;Spinach Mushroom Cottage Cheese Pizza|469') },
  { title: 'Pasta', group: 'pasta-pizza', items: parseItems('Aglio E Olio|349;Alfredo Pasta (White Sauce)|299;Arrabbiata Spaghetti (Red Sauce)|359;Creamy Mushroom (White Sauce)|329;Creamy Pesto Pasta (Pesto Sauce)|329;Mac & Cheese (White Sauce)|349;Pasta Supreme (Pink Sauce)|359;Spaghetti Pasta (White Sauce)|299;Spaghetti Primavera (White Sauce)|359') },
  { title: 'Mocktails', group: 'drinks', items: parseItems('Blueberry Blue|170;Cranberry Basil Cooler|230;Spicy Guava|200;Virgin Mojito|190;Virgin Pina Colada|260;Virgin Sangria|230;Watermelon Cooler|230') },
  { title: 'Lemonade & Ice Tea', group: 'drinks', items: parseItems('Fresh Lime Soda|120;Fresh Lime Water|100;Lemon Ice Tea|140;Mint Lemonade|130;Peach Ice Tea|140') },
  { title: 'Shakes', group: 'drinks', items: parseItems('Biscoff Shake|230;Kitkat Shake|190;Nutty Brownie Shake|210;Oreo Shake|190;Strawberry Shake|160;Vanilla Shake|150') },
  { title: 'Desserts', group: 'desserts', items: parseItems('Brownie With Ice Cream|199;Pana Cotta|189;Sizzling Brownie|289') },
  { title: 'Sizzlers', group: 'sizzlers', items: parseItems('Chinese Sizzler|499;Continental Sizzler|499;Italian Sizzler|499') },
  { title: 'Soup', group: 'soups', items: parseItems('Cream Of Mushroom|179;Cream Of Tomato|169;Hot & Sour Soup|169;Manchow Soup|169;Sweet Corn Soup|179;Roasted Broccoli Soup|169') },
  { title: 'Salad', group: 'sides', items: parseItems('Green Salad|119;Masala Papad|99;Onion Salad|89;Pesto Salad|249;Plain Papad|79') },
  { title: 'Raita', group: 'sides', items: parseItems('Boondi Raita|159;Butter Milk|119;Pineapple Raita|189;Plain Curd|69;Veg Raita|159') },
  { title: 'Extras', group: 'sides', items: parseItems('Extra Pav|60;Mineral Water|30;Steam Rice|300') },
];
