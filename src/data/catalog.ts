import type { Category, Product, Purpose, SmartBasket, Vendor } from '@/types';

const img = (id: string, file: string, w = 800) =>
  `https://images.pexels.com/photos/${id}/${file}?auto=compress&cs=tinysrgb&w=${w}&h=${w}&fit=crop`;

export const vendors: Vendor[] = [
  {
    id: 'v1',
    name: 'GreenCart Organics',
    tagline: 'Farm-fresh staples delivered weekly',
    location: 'Pune, MH',
    rating: 4.8,
    productCount: 120,
    image: img('7879965', 'pexels-photo-7879965.jpeg', 600),
  },
  {
    id: 'v2',
    name: 'HomeNest Living',
    tagline: 'Cozy, handcrafted home essentials',
    location: 'Jaipur, RJ',
    rating: 4.7,
    productCount: 86,
    image: img('1421176', 'pexels-photo-1421176.jpeg', 600),
  },
  {
    id: 'v3',
    name: 'StudyWagon',
    tagline: 'Supplies for school and college life',
    location: 'Bengaluru, KA',
    rating: 4.6,
    productCount: 210,
    image: img('6192763', 'pexels-photo-6192763.jpeg', 600),
  },
  {
    id: 'v4',
    name: 'Trailhead Gear Co.',
    tagline: 'Travel and adventure gear built to last',
    location: 'Manali, HP',
    rating: 4.9,
    productCount: 64,
    image: img('4907167', 'pexels-photo-4907167.jpeg', 600),
  },
  {
    id: 'v5',
    name: 'FestiveAura',
    tagline: 'Decor and gifts for every celebration',
    location: 'Ahmedabad, GJ',
    rating: 4.8,
    productCount: 158,
    image: img('8887279', 'pexels-photo-8887279.jpeg', 600),
  },
  {
    id: 'v6',
    name: 'LittleSprout Baby',
    tagline: 'Gentle, safe essentials for little ones',
    location: 'Kochi, KL',
    rating: 4.9,
    productCount: 92,
    image: img('4886896', 'pexels-photo-4886896.jpeg', 600),
  },
];

export const categories: Category[] = [
  { id: 'essentials', name: 'Daily & Weekly Essentials', description: 'Groceries, cleaning and everyday restocks', image: img('9705830', 'pexels-photo-9705830.jpeg', 600) },
  { id: 'home', name: 'Home & Living', description: 'Cushions, decor and cozy upgrades', image: img('6801218', 'pexels-photo-6801218.jpeg', 600) },
  { id: 'kitchen', name: 'Kitchen & Dining', description: 'Cookware, mugs and table essentials', image: img('31110049', 'pexels-photo-31110049.jpeg', 600) },
  { id: 'school', name: 'School & Education', description: 'Notebooks, stationery and study aids', image: img('8251117', 'pexels-photo-8251117.jpeg', 600) },
  { id: 'college', name: 'College & Hostel', description: 'Everything a hostel room needs', image: img('5124868', 'pexels-photo-5124868.jpeg', 600) },
  { id: 'office', name: 'Office & Career', description: 'Interview-ready and desk-friendly picks', image: img('32819856', 'pexels-photo-32819856.jpeg', 600) },
  { id: 'travel', name: 'Travel & Adventure', description: 'Backpacks, organisers and gear', image: img('7968271', 'pexels-photo-7968271.jpeg', 600) },
  { id: 'festivals', name: 'Festivals & Traditions', description: 'Diyas, rangoli and festive decor', image: img('40897753', 'pexels-photo-40897753.jpeg', 600) },
  { id: 'wedding', name: 'Wedding & Celebrations', description: 'Gifts and decor for big days', image: img('31002035', 'pexels-photo-31002035.jpeg', 600) },
  { id: 'baby', name: 'Baby & Family', description: 'Soft, safe picks for little ones', image: img('4887104', 'pexels-photo-4887104.jpeg', 600) },
  { id: 'lifestyle', name: 'Personal Lifestyle', description: 'Everyday carry and self-care', image: img('1253674', 'pexels-photo-1253674.jpeg', 600) },
  { id: 'fashion', name: 'Fashion & Accessories', description: 'Watches, eyewear and finishing touches', image: img('1619651', 'pexels-photo-1619651.jpeg', 600) },
  { id: 'fitness', name: 'Fitness & Sports', description: 'Home workout and training gear', image: img('8032959', 'pexels-photo-8032959.jpeg', 600) },
  { id: 'books', name: 'Books & Hobbies', description: 'Reads and pastimes for slow hours', image: img('207636', 'pexels-photo-207636.jpeg', 600) },
  { id: 'gifts', name: 'Gifts', description: 'Ready-to-give boxes and hampers', image: img('5872362', 'pexels-photo-5872362.jpeg', 600) },
];

export const purposes: Purpose[] = [
  { id: 'weekly-home', name: 'Weekly Home Shopping', description: 'One basket for the whole week of essentials', image: img('8422681', 'pexels-photo-8422681.jpeg', 800), accent: 'from-brand-600 to-brand-800' },
  { id: 'new-home', name: 'New Home', description: 'Set up your space from day one', image: img('36813411', 'pexels-photo-36813411.jpeg', 800), accent: 'from-emerald-600 to-teal-800' },
  { id: 'school', name: 'School & College', description: 'Supplies for the new academic year', image: img('8617992', 'pexels-photo-8617992.jpeg', 800), accent: 'from-lime-600 to-emerald-800' },
  { id: 'interview', name: 'Job Interview', description: 'Look sharp, walk in confident', image: img('4965011', 'pexels-photo-4965011.jpeg', 800), accent: 'from-teal-700 to-emerald-900' },
  { id: 'first-job', name: 'First Job Essentials', description: 'Everything for your first payday upgrade', image: img('8122037', 'pexels-photo-8122037.jpeg', 800), accent: 'from-emerald-500 to-green-800' },
  { id: 'travel', name: 'Travel', description: 'Pack light, go far', image: img('4901963', 'pexels-photo-4901963.jpeg', 800), accent: 'from-green-600 to-emerald-900' },
  { id: 'festival', name: 'Festival Celebration', description: 'Lights, decor and festive cheer', image: img('34641279', 'pexels-photo-34641279.jpeg', 800), accent: 'from-amber-500 to-rose-700' },
  { id: 'wedding', name: 'Wedding', description: 'Gifts and trousseau touches', image: img('13156145', 'pexels-photo-13156145.jpeg', 800), accent: 'from-rose-600 to-red-900' },
  { id: 'new-parent', name: 'New Parent', description: 'Gentle essentials for baby and you', image: img('3875082', 'pexels-photo-3875082.jpeg', 800), accent: 'from-sky-600 to-teal-800' },
  { id: 'housewarming', name: 'Housewarming', description: 'Thoughtful gifts for new doorsteps', image: img('7415037', 'pexels-photo-7415037.jpeg', 800), accent: 'from-brand-700 to-emerald-950' },
];

export const products: Product[] = [
  // Essentials
  { id: 'p1', name: 'Mixed Vegetable Weekly Box (3kg)', description: 'A curated mix of farm-fresh vegetables, handpicked every morning and delivered in a reusable crate.', price: 349, originalPrice: 499, rating: 4.7, reviewCount: 231, image: img('7879896', 'pexels-photo-7879896.jpeg'), categoryId: 'essentials', purposeId: 'weekly-home', vendorId: 'v1', tags: ['fresh', 'vegetables'], trending: true, weeklyEssential: true, inStock: true },
  { id: 'p2', name: 'Seasonal Fruit Medley (2kg)', description: 'Sweet, seasonal fruits chosen at peak ripeness — perfect for the family fruit bowl.', price: 299, originalPrice: 399, rating: 4.6, reviewCount: 158, image: img('39584438', 'pexels-photo-39584438.jpeg'), categoryId: 'essentials', purposeId: 'weekly-home', vendorId: 'v1', tags: ['fresh', 'fruits'], weeklyEssential: true, inStock: true },
  { id: 'p3', name: 'Leafy Greens Combo Pack', description: 'Spinach, fenugreek and coriander, washed and ready to cook. Straight from partner farms.', price: 129, originalPrice: 179, rating: 4.5, reviewCount: 97, image: img('8805183', 'pexels-photo-8805183.jpeg'), categoryId: 'essentials', purposeId: 'weekly-home', vendorId: 'v1', tags: ['fresh', 'greens'], weeklyEssential: true, inStock: true },
  { id: 'p4', name: 'Home Cleaning Kit (5-piece)', description: 'Plant-based surface cleaner, dish wash, floor cleaner, brush and microfibre cloth in one kit.', price: 549, originalPrice: 799, rating: 4.6, reviewCount: 342, image: img('5217889', 'pexels-photo-5217889.jpeg'), categoryId: 'essentials', purposeId: 'new-home', vendorId: 'v2', tags: ['cleaning', 'eco'], trending: true, weeklyEssential: true, inStock: true },
  { id: 'p5', name: 'Eco Dish Soap & Brush Set', description: 'Coconut-based dish soap with a beechwood brush. Gentle on hands, tough on grease.', price: 249, originalPrice: 349, rating: 4.4, reviewCount: 76, image: img('10574049', 'pexels-photo-10574049.jpeg'), categoryId: 'essentials', purposeId: 'new-home', vendorId: 'v2', tags: ['cleaning', 'eco'], weeklyEssential: true, inStock: true },

  // Home & Living
  { id: 'p6', name: 'Handloom Cushion Cover Set (2)', description: 'Woven cotton cushion covers with textured patterns. 16x16 inches, covers only.', price: 449, originalPrice: 699, rating: 4.7, reviewCount: 189, image: img('6801218', 'pexels-photo-6801218.jpeg'), categoryId: 'home', purposeId: 'new-home', vendorId: 'v2', tags: ['decor', 'handmade'], trending: true, bestSeller: true, inStock: true },
  { id: 'p7', name: 'Chunky Knit Throw Blanket', description: 'A soft, breathable knit throw for couch naps and cool evenings. 50x60 inches.', price: 899, originalPrice: 1299, rating: 4.8, reviewCount: 264, image: img('1248586', 'pexels-photo-1248586.jpeg'), categoryId: 'home', purposeId: 'housewarming', vendorId: 'v2', tags: ['cozy', 'decor'], bestSeller: true, inStock: true },
  { id: 'p8', name: 'Ceramic Table Vase', description: 'Minimal matte-finish vase that suits fresh or dried stems. Height 9 inches.', price: 599, originalPrice: 849, rating: 4.5, reviewCount: 88, image: img('11295890', 'pexels-photo-11295890.jpeg'), categoryId: 'home', purposeId: 'housewarming', vendorId: 'v2', tags: ['decor'], inStock: true },
  { id: 'p9', name: 'Monstera in Terracotta Pot', description: 'A hardy, air-purifying monstera in a hand-thrown terracotta pot. About 2 feet tall.', price: 749, originalPrice: 999, rating: 4.8, reviewCount: 412, image: img('12935672', 'pexels-photo-12935672.jpeg'), categoryId: 'home', purposeId: 'housewarming', vendorId: 'v2', tags: ['plants', 'decor'], trending: true, bestSeller: true, inStock: true },
  { id: 'p10', name: 'Succulent Trio Desk Garden', description: 'Three low-maintenance succulents in matching pots — ideal for desks and windowsills.', price: 399, originalPrice: 549, rating: 4.6, reviewCount: 143, image: img('2266845', 'pexels-photo-2266845.jpeg'), categoryId: 'home', purposeId: 'first-job', vendorId: 'v2', tags: ['plants'], inStock: true },

  // Kitchen & Dining
  { id: 'p11', name: 'Stainless Steel Cookware Set (5 pc)', description: 'Triply base set with two pots, a kadai, a pan and a glass lid. Induction friendly.', price: 2499, originalPrice: 3599, rating: 4.7, reviewCount: 521, image: img('31110049', 'pexels-photo-31110049.jpeg'), categoryId: 'kitchen', purposeId: 'new-home', vendorId: 'v2', tags: ['cookware'], trending: true, bestSeller: true, inStock: true },
  { id: 'p12', name: 'Utensil & Tool Hanging Set', description: 'Seven stainless steel tools with a wall rail — spatula, ladles, whisk and tongs.', price: 799, originalPrice: 1149, rating: 4.5, reviewCount: 167, image: img('12181753', 'pexels-photo-12181753.jpeg'), categoryId: 'kitchen', purposeId: 'new-home', vendorId: 'v2', tags: ['cookware'], inStock: true },
  { id: 'p13', name: 'Studio Ceramic Mug Pair', description: 'Two hand-glazed 320ml mugs with a speckled finish. Microwave and dishwasher safe.', price: 449, originalPrice: 649, rating: 4.8, reviewCount: 203, image: img('1724181', 'pexels-photo-1724181.jpeg'), categoryId: 'kitchen', purposeId: 'first-job', vendorId: 'v2', tags: ['drinkware'], trending: true, inStock: true },
  { id: 'p14', name: 'Everyday Dinner Plates (4)', description: 'Stackable stoneware plates in a soft neutral glaze. Chip-resistant edges.', price: 699, originalPrice: 949, rating: 4.6, reviewCount: 121, image: img('6312177', 'pexels-photo-6312177.jpeg'), categoryId: 'kitchen', purposeId: 'new-home', vendorId: 'v2', tags: ['drinkware'], inStock: true },

  // School & Education
  { id: 'p15', name: 'A5 Notebook Bundle (6 pack)', description: 'Six ruled A5 notebooks with 160 pages each and lay-flat binding.', price: 299, originalPrice: 449, rating: 4.7, reviewCount: 389, image: img('8251117', 'pexels-photo-8251117.jpeg'), categoryId: 'school', purposeId: 'school', vendorId: 'v3', tags: ['stationery'], bestSeller: true, weeklyEssential: false, inStock: true },
  { id: 'p16', name: 'Complete Stationery Pouch Kit', description: 'Pens, pencils, highlighters, sharpener, eraser and ruler packed in a canvas pouch.', price: 349, originalPrice: 499, rating: 4.6, reviewCount: 274, image: img('6192763', 'pexels-photo-6192763.jpeg'), categoryId: 'school', purposeId: 'school', vendorId: 'v3', tags: ['stationery'], trending: true, inStock: true },
  { id: 'p17', name: 'Desk Planner & Sticky Note Set', description: 'Undated weekly planner with colour-coded sticky notes and page flags.', price: 279, originalPrice: 399, rating: 4.5, reviewCount: 158, image: img('5190598', 'pexels-photo-5190598.jpeg'), categoryId: 'school', purposeId: 'school', vendorId: 'v3', tags: ['stationery'], inStock: true },

  // College & Hostel
  { id: 'p18', name: 'Hostel Comfort Kit', description: 'Mattress protector, pillow, Bedsheet and a laundry bag sized for hostel beds.', price: 1199, originalPrice: 1699, rating: 4.6, reviewCount: 196, image: img('8423360', 'pexels-photo-8423360.jpeg'), categoryId: 'college', purposeId: 'school', vendorId: 'v3', tags: ['hostel'], trending: true, inStock: true },
  { id: 'p19', name: 'Study Lamp with Clip Base', description: 'Three-tone LED study lamp with a sturdy clip, USB powered. Saves desk space.', price: 549, originalPrice: 799, rating: 4.4, reviewCount: 132, image: img('15483356', 'pexels-photo-15483356.jpeg'), categoryId: 'college', purposeId: 'school', vendorId: 'v3', tags: ['hostel', 'desk'], inStock: true },

  // Office & Career
  { id: 'p20', name: 'Slim Fit Formal Shirt', description: 'Wrinkle-resistant cotton-blend shirt in classic white. Machine washable.', price: 1299, originalPrice: 1999, rating: 4.7, reviewCount: 445, image: img('32819856', 'pexels-photo-32819856.jpeg'), categoryId: 'office', purposeId: 'interview', vendorId: 'v4', tags: ['formal'], trending: true, bestSeller: true, inStock: true },
  { id: 'p21', name: 'Charcoal Two-Piece Suit', description: 'Tailored single-breasted suit in breathable charcoal wool blend. Jacket and trousers.', price: 5999, originalPrice: 8999, rating: 4.8, reviewCount: 178, image: img('4965011', 'pexels-photo-4965011.jpeg'), categoryId: 'office', purposeId: 'interview', vendorId: 'v4', tags: ['formal'], inStock: true },
  { id: 'p22', name: 'Vegan Leather Portfolio Folder', description: 'Slim A4 portfolio with a pad, card slots and a pen loop for interviews and meetings.', price: 649, originalPrice: 899, rating: 4.6, reviewCount: 209, image: img('5124868', 'pexels-photo-5124868.jpeg'), categoryId: 'office', purposeId: 'interview', vendorId: 'v3', tags: ['formal', 'office'], inStock: true },
  { id: 'p23', name: 'Executive Desk Organiser', description: 'Walnut-finish desktop organiser with compartments for stationery, phone and keys.', price: 899, originalPrice: 1249, rating: 4.5, reviewCount: 96, image: img('35819426', 'pexels-photo-35819426.jpeg'), categoryId: 'office', purposeId: 'first-job', vendorId: 'v2', tags: ['office'], inStock: true },

  // Travel & Adventure
  { id: 'p24', name: 'Trailhead 45L Trek Backpack', description: 'Weatherproof 45L pack with padded laptop sleeve, rain cover and load straps.', price: 2199, originalPrice: 3299, rating: 4.8, reviewCount: 603, image: img('4907167', 'pexels-photo-4907167.jpeg'), categoryId: 'travel', purposeId: 'travel', vendorId: 'v4', tags: ['travel'], trending: true, bestSeller: true, inStock: true },
  { id: 'p25', name: 'Cabin Trolley Duffel 55L', description: 'Hybrid duffel with wheels and backpack straps, sized for cabin check-ins.', price: 2799, originalPrice: 3999, rating: 4.6, reviewCount: 187, image: img('6407567', 'pexels-photo-6407567.jpeg'), categoryId: 'travel', purposeId: 'travel', vendorId: 'v4', tags: ['travel'], inStock: true },
  { id: 'p26', name: 'Packing Cube Set (4 pc)', description: 'Mesh-top cubes in four sizes to keep clothes, tech and toiletries sorted.', price: 599, originalPrice: 849, rating: 4.7, reviewCount: 254, image: img('5479765', 'pexels-photo-5479765.jpeg'), categoryId: 'travel', purposeId: 'travel', vendorId: 'v4', tags: ['travel', 'organiser'], weeklyEssential: false, inStock: true },

  // Festivals & Traditions
  { id: 'p27', name: 'Clay Diya Set (12 pc)', description: 'Hand-moulded terracotta diyas with a natural finish, ready to light.', price: 199, originalPrice: 299, rating: 4.8, reviewCount: 512, image: img('40897753', 'pexels-photo-40897753.jpeg'), categoryId: 'festivals', purposeId: 'festival', vendorId: 'v5', tags: ['festive'], trending: true, festival: true, bestSeller: true, inStock: true },
  { id: 'p28', name: 'Brass Oil Lamp Pair', description: 'Traditional brass lamps with a polished finish — a timeless festive centrepiece.', price: 899, originalPrice: 1299, rating: 4.7, reviewCount: 167, image: img('8887279', 'pexels-photo-8887279.jpeg'), categoryId: 'festivals', purposeId: 'festival', vendorId: 'v5', tags: ['festive'], festival: true, inStock: true },
  { id: 'p29', name: 'Festive String Lights (10m)', description: 'Warm white micro-LED string with eight modes and a remote. Indoor-safe.', price: 449, originalPrice: 699, rating: 4.6, reviewCount: 388, image: img('34641279', 'pexels-photo-34641279.jpeg'), categoryId: 'festivals', purposeId: 'festival', vendorId: 'v5', tags: ['festive'], festival: true, trending: true, inStock: true },
  { id: 'p30', name: 'Rangoli Colour & Stencil Kit', description: 'Ten vibrant colour powders with reusable stencils and a design booklet.', price: 299, originalPrice: 449, rating: 4.5, reviewCount: 143, image: img('8305735', 'pexels-photo-8305735.jpeg'), categoryId: 'festivals', purposeId: 'festival', vendorId: 'v5', tags: ['festive'], festival: true, inStock: true },

  // Wedding & Celebrations
  { id: 'p31', name: 'Marigold Celebration Drape Set', description: 'Fresh-look marigold garlands and drapes for entrances and photo walls.', price: 1299, originalPrice: 1899, rating: 4.7, reviewCount: 121, image: img('31002035', 'pexels-photo-31002035.jpeg'), categoryId: 'wedding', purposeId: 'wedding', vendorId: 'v5', tags: ['celebration'], festival: true, inStock: true },
  { id: 'p32', name: 'Keepsake Gift Box (Large)', description: 'A rigid magnetic gift box with ribbon and tissue — fits scarves, watches and more.', price: 349, originalPrice: 499, rating: 4.6, reviewCount: 233, image: img('5872362', 'pexels-photo-5872362.jpeg'), categoryId: 'wedding', purposeId: 'wedding', vendorId: 'v5', tags: ['gifting'], inStock: true },

  // Baby & Family
  { id: 'p33', name: 'Organic Cotton Onesie (3 pack)', description: 'GOTS-certified cotton bodysuits in soft pastels, sizes 0–12 months.', price: 649, originalPrice: 899, rating: 4.8, reviewCount: 356, image: img('34121886', 'pexels-photo-34121886.jpeg'), categoryId: 'baby', purposeId: 'new-parent', vendorId: 'v6', tags: ['baby'], trending: true, inStock: true },
  { id: 'p34', name: 'Knitted Elephant Soft Toy', description: 'A huggable hand-knit elephant in natural cotton yarn. Safe from birth.', price: 549, originalPrice: 749, rating: 4.9, reviewCount: 267, image: img('4886896', 'pexels-photo-4886896.jpeg'), categoryId: 'baby', purposeId: 'new-parent', vendorId: 'v6', tags: ['baby'], bestSeller: true, inStock: true },
  { id: 'p35', name: 'Plush Blanket & Heart Pillow Set', description: 'A textured plush blanket with a matching heart pillow for the nursery.', price: 899, originalPrice: 1249, rating: 4.7, reviewCount: 148, image: img('4887104', 'pexels-photo-4887104.jpeg'), categoryId: 'baby', purposeId: 'new-parent', vendorId: 'v6', tags: ['baby'], inStock: true },

  // Personal Lifestyle
  { id: 'p36', name: 'Insulated Travel Bottle 750ml', description: 'Keeps drinks hot for 12 hours or cold for 18. Leak-proof, BPA-free steel.', price: 799, originalPrice: 1099, rating: 4.7, reviewCount: 498, image: img('1253674', 'pexels-photo-1253674.jpeg'), categoryId: 'lifestyle', purposeId: 'first-job', vendorId: 'v4', tags: ['lifestyle'], trending: true, inStock: true },
  { id: 'p37', name: 'Minimalist Sunglasses (UV400)', description: 'Polarised UV400 lenses in a lightweight acetate frame with a hard case.', price: 999, originalPrice: 1499, rating: 4.5, reviewCount: 176, image: img('8514966', 'pexels-photo-8514966.jpeg'), categoryId: 'lifestyle', purposeId: 'travel', vendorId: 'v4', tags: ['lifestyle'], inStock: true },

  // Fashion & Accessories
  { id: 'p38', name: 'Classic Gold-Tone Watch', description: 'Slim quartz watch with a mesh strap and sapphire-coated glass. Water resistant.', price: 1899, originalPrice: 2799, rating: 4.6, reviewCount: 289, image: img('1619651', 'pexels-photo-1619651.jpeg'), categoryId: 'fashion', purposeId: 'first-job', vendorId: 'v4', tags: ['accessories'], trending: true, inStock: true },
  { id: 'p39', name: 'Everyday Leather Belt', description: 'Full-grain leather belt with a brushed buckle, handcrafted in small batches.', price: 749, originalPrice: 1099, rating: 4.5, reviewCount: 112, image: img('28719728', 'pexels-photo-28719728.jpeg'), categoryId: 'fashion', purposeId: 'interview', vendorId: 'v4', tags: ['accessories'], inStock: true },

  // Fitness & Sports
  { id: 'p40', name: 'Home Gym Starter Set', description: 'Dumbbells, jump rope, resistance bands and a bottle — everything for a home routine.', price: 1699, originalPrice: 2399, rating: 4.7, reviewCount: 322, image: img('8032959', 'pexels-photo-8032959.jpeg'), categoryId: 'fitness', purposeId: 'first-job', vendorId: 'v4', tags: ['fitness'], trending: true, inStock: true },
  { id: 'p41', name: 'Anti-Slip Yoga Mat 6mm', description: 'Cushioned TPE mat with alignment lines and a carry strap. 183x61cm.', price: 899, originalPrice: 1299, rating: 4.6, reviewCount: 401, image: img('6339636', 'pexels-photo-6339636.jpeg'), categoryId: 'fitness', purposeId: 'weekly-home', vendorId: 'v4', tags: ['fitness'], inStock: true },

  // Books & Hobbies
  { id: 'p42', name: 'Reader Favourites Box Set', description: 'Three acclaimed contemporary novels in a collectible slipcase.', price: 1099, originalPrice: 1599, rating: 4.8, reviewCount: 530, image: img('207636', 'pexels-photo-207636.jpeg'), categoryId: 'books', purposeId: 'travel', vendorId: 'v3', tags: ['books'], bestSeller: true, inStock: true },
  { id: 'p43', name: 'Beginner Journaling Kit', description: 'A dotted journal, fineliners, washi tapes and prompt cards to get started.', price: 649, originalPrice: 899, rating: 4.6, reviewCount: 187, image: img('4218588', 'pexels-photo-4218588.jpeg'), categoryId: 'books', purposeId: 'school', vendorId: 'v3', tags: ['books', 'hobby'], inStock: true },

  // Gifts
  { id: 'p44', name: 'Signature Gift Hamper', description: 'Mugs, artisan chocolate, a candle and a journal in a reusable basket.', price: 1799, originalPrice: 2499, rating: 4.8, reviewCount: 267, image: img('10584347', 'pexels-photo-10584347.jpeg'), categoryId: 'gifts', purposeId: 'housewarming', vendorId: 'v5', tags: ['gifting'], trending: true, bestSeller: true, inStock: true },
  { id: 'p45', name: 'Festive Gift Box Trio', description: 'Three ribboned boxes in festive prints, ready to fill or gift as is.', price: 449, originalPrice: 649, rating: 4.5, reviewCount: 134, image: img('1428477', 'pexels-photo-1428477.jpeg'), categoryId: 'gifts', purposeId: 'festival', vendorId: 'v5', tags: ['gifting'], festival: true, inStock: true },
];

export const smartBaskets: SmartBasket[] = [
  { id: 'b1', name: 'Weekly Home Basket', description: 'Fresh produce, greens and pantry basics to cover the week’s cooking.', purposeId: 'weekly-home', image: img('8422681', 'pexels-photo-8422681.jpeg', 900), color: 'bg-brand-50', items: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 1 }, { productId: 'p3', quantity: 1 }, { productId: 'p5', quantity: 1 }] },
  { id: 'b2', name: 'New Home Starter Basket', description: 'Cleaning, cookware and comfort basics for your first days in a new place.', purposeId: 'new-home', image: img('36813411', 'pexels-photo-36813411.jpeg', 900), color: 'bg-emerald-50', items: [{ productId: 'p4', quantity: 1 }, { productId: 'p11', quantity: 1 }, { productId: 'p14', quantity: 1 }, { productId: 'p7', quantity: 1 }] },
  { id: 'b3', name: 'School Starter Basket', description: 'Notebooks, stationery and a planner so day one is fully stocked.', purposeId: 'school', image: img('8617992', 'pexels-photo-8617992.jpeg', 900), color: 'bg-lime-50', items: [{ productId: 'p15', quantity: 1 }, { productId: 'p16', quantity: 1 }, { productId: 'p17', quantity: 1 }] },
  { id: 'b4', name: 'College Hostel Basket', description: 'Bedding, lighting and desk essentials sized for hostel life.', purposeId: 'school', image: img('8423360', 'pexels-photo-8423360.jpeg', 900), color: 'bg-teal-50', items: [{ productId: 'p18', quantity: 1 }, { productId: 'p19', quantity: 1 }, { productId: 'p15', quantity: 2 }] },
  { id: 'b5', name: 'Job Interview Ready Basket', description: 'A sharp shirt, portfolio and finishing touches for the big day.', purposeId: 'interview', image: img('4965011', 'pexels-photo-4965011.jpeg', 900), color: 'bg-ink-50', items: [{ productId: 'p20', quantity: 1 }, { productId: 'p22', quantity: 1 }, { productId: 'p39', quantity: 1 }] },
  { id: 'b6', name: 'First Job Essentials Basket', description: 'Desk upgrades, a watch and a bottle to start your earning era right.', purposeId: 'first-job', image: img('8122037', 'pexels-photo-8122037.jpeg', 900), color: 'bg-brand-50', items: [{ productId: 'p38', quantity: 1 }, { productId: 'p36', quantity: 1 }, { productId: 'p13', quantity: 1 }, { productId: 'p10', quantity: 1 }] },
  { id: 'b7', name: 'Weekend Travel Basket', description: 'A pack, cubes and quick-dry picks for spontaneous getaways.', purposeId: 'travel', image: img('4901963', 'pexels-photo-4901963.jpeg', 900), color: 'bg-sky-50', items: [{ productId: 'p24', quantity: 1 }, { productId: 'p26', quantity: 1 }, { productId: 'p37', quantity: 1 }] },
  { id: 'b8', name: 'Festival Celebration Basket', description: 'Diyas, lights, rangoli and gifts to light up the season.', purposeId: 'festival', image: img('34641279', 'pexels-photo-34641279.jpeg', 900), color: 'bg-amber-50', items: [{ productId: 'p27', quantity: 1 }, { productId: 'p29', quantity: 1 }, { productId: 'p30', quantity: 1 }, { productId: 'p45', quantity: 1 }] },
  { id: 'b9', name: 'New Parent Basket', description: 'Soft, safe essentials for the newest member of the family.', purposeId: 'new-parent', image: img('3875082', 'pexels-photo-3875082.jpeg', 900), color: 'bg-rose-50', items: [{ productId: 'p33', quantity: 1 }, { productId: 'p34', quantity: 1 }, { productId: 'p35', quantity: 1 }] },
  { id: 'b10', name: 'Housewarming Gift Basket', description: 'A plant, throw and a hamper that makes any new house feel homey.', purposeId: 'housewarming', image: img('7415037', 'pexels-photo-7415037.jpeg', 900), color: 'bg-brand-50', items: [{ productId: 'p9', quantity: 1 }, { productId: 'p7', quantity: 1 }, { productId: 'p44', quantity: 1 }] },
];

export const getProduct = (id: string): Product | undefined =>
  products.find((p) => p.id === id);

export const getCategory = (id: string): Category | undefined =>
  categories.find((c) => c.id === id);

export const getPurpose = (id: string): Purpose | undefined =>
  purposes.find((p) => p.id === id);

export const getVendor = (id: string): Vendor | undefined =>
  vendors.find((v) => v.id === id);

export const getVendorName = (id: string): string =>
  getVendor(id)?.name ?? 'Marketplace';

export const basketPrice = (basket: SmartBasket): number =>
  basket.items.reduce((sum, item) => {
    const product = getProduct(item.productId);
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);

export const basketOriginalPrice = (basket: SmartBasket): number =>
  basket.items.reduce((sum, item) => {
    const product = getProduct(item.productId);
    return sum + (product ? product.originalPrice * item.quantity : 0);
  }, 0);
