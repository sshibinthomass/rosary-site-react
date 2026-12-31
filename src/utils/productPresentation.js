function compactText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

const SMALL_TITLE_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'by',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
  'x',
]);

const CATALOG_TYPO_REPLACEMENTS = [
  [/\bpepromia\b/gi, 'Peperomia'],
  [/\bdraft\b/gi, 'Dwarf'],
  [/\bverigated\b/gi, 'Variegated'],
  [/\bportulakarea\b/gi, 'Portulacaria'],
  [/\bportulaka\b/gi, 'Portulaca'],
  [/\bdoller\b/gi, 'Dollar'],
  [/\bchlorophytm\b/gi, 'Chlorophytum'],
  [/\bopentia\b/gi, 'Opuntia'],
  [/\bopuntua\b/gi, 'Opuntia'],
  [/\bspyder\b/gi, 'Spider'],
];

const EXACT_NAME_NORMALIZATIONS = new Map([
  ['aloe vera normal', 'Aloe Vera'],
]);

/**
 * Curated storefront identity overrides for catalog items where Firestore
 * titles/categories conflict with the verified species or static SEO/JSON-LD
 * identity (54 Step-2 verified overrides + 7 curated overrides).
 *
 * Category override decisions (strictly applied ONLY where Firestore category
 * is plainly wrong vs verified repo siteCategory AND maps cleanly to a valid
 * primary storefront category in CATEGORIES from src/config/constants.js):
 * - Overridden (14):
 *   - 74 (Succulent -> Peperomia), 132 (Creeper -> Peperomia),
 *     161 (Others -> Succulent), 206 (Aloe -> Succulent),
 *     285 (Cactus -> Succulent), 297 (Echeveria -> Cactus),
 *     304 (Echeveria -> Crassula), 312 (Echeveria -> Haworthia)
 *   - 116 (Aloe -> Succulent), 271 (Aloe -> Succulent): repo siteCategory
 *     'Succulents' mapped to singular storefront category 'Succulent'.
 *   - 78 (Aloe -> Succulent), 145 (Aloe -> Succulent),
 *     296 (Echeveria -> Succulent): verified Gasteria (78, 145) and Euphorbia
 *     (296) are not in CATEGORIES, so mapped to the accurate broad storefront
 *     category 'Succulent' instead of leaving plainly wrong Aloe / Echeveria.
 *   - 134 (Sedum -> Creeper): verified Baby Tears Pilea (Pilea depressa,
 *     creeping/trailing foliage plant, repo siteCategory 'Hanging & Trailing
 *     Plants') is not a Sedum. 'Hanging' is boolean-flag filtered
 *     (product.hanging) in src/services/productService.js rather than matched
 *     on product.category, so overriding to 'Hanging' would break filter
 *     semantics; 'Creeper' is a valid product.category in CATEGORIES filtered
 *     by product.category === 'Creeper' and paired with 'Hanging' in
 *     src/utils/shopSearch.js (Firestore category/hanging flag cleanup still
 *     recommended later).
 * - Intentionally NOT overridden (left for Firestore/flag semantics):
 *   - 59, 90: repo 'Succulents' matches existing Firestore 'Succulent'.
 *   - 58, 84, 244, 251 ('Indoor Plants' vs Firestore 'Others') and
 *     111 ('Hanging & Trailing Plants' vs Firestore 'Succulent'): in
 *     src/services/productService.js, 'Indoor' and 'Hanging' are filtered via
 *     boolean flags (product.indoor / product.hanging), not product.category,
 *     and their existing Firestore categories ('Others' / 'Succulent') are not
 *     plainly wrong.
 *   - 217 (repo 'Crassula' vs Firestore 'Succulent') and 243, 246 (repo
 *     'Echeveria' vs Firestore 'Succulent'): Firestore 'Succulent' is broader
 *     rather than plainly wrong for Crassula / Graptoveria hybrids.
 */
export const STOREFRONT_IDENTITY_OVERRIDES = {
  '2': {
    title: 'Bergeranthus (Yellow-Flowering Mesemb)',
    commonName: 'Bergeranthus (Yellow-Flowering Mesemb)',
  },
  '3': {
    title: 'Chartreuse Mounding Sedum Type',
    commonName: 'Chartreuse Mounding Sedum Type',
    category: 'Sedum',
  },
  '4': {
    title: 'Lime Window Haworthia Type',
    commonName: 'Lime Window Haworthia Type',
  },
  '6': {
    title: 'Lakshmi Kamal',
    commonName: 'Lakshmi Kamal',
  },
  '9': {
    title: 'Ruby Necklace (String of Necklaces)',
    commonName: 'Ruby Necklace (String of Necklaces)',
  },
  '10': {
    title: 'Lifesaver Cactus',
    commonName: 'Lifesaver Cactus',
  },
  '12': {
    title: "Callisia repens 'Pink Lady'",
    commonName: "Callisia repens 'Pink Lady'",
    category: 'Creeper',
  },
  '14': {
    title: 'Pink Ice Plant (Oscularia deltoides)',
    commonName: 'Pink Ice Plant (Oscularia deltoides)',
  },
  '16': {
    title: "Donkey Tail (Burro's Tail)",
    commonName: "Donkey Tail (Burro's Tail)",
  },
  '19': {
    title: 'Chocolate Soldier Panda Plant',
    commonName: 'Chocolate Soldier Panda Plant',
  },
  '20': {
    title: 'Red-Glochid Opuntia Type',
    commonName: 'Red-Glochid Opuntia Type',
  },
  '22': {
    title: 'Blue-Grey Pebble-Leaf Succulent',
    commonName: 'Blue-Grey Pebble-Leaf Succulent',
  },
  '23': {
    title: 'Plush Plant (Fuzzy Echeveria)',
    commonName: 'Plush Plant (Fuzzy Echeveria)',
  },
  '24': {
    title: 'Tree Cactus (Opuntia monacantha f. monstruosa)',
    commonName: 'Tree Cactus (Opuntia monacantha f. monstruosa)',
  },
  '25': {
    title: 'Chocolate Soldier',
    commonName: 'Chocolate Soldier',
    category: 'Succulent',
  },
  '27': {
    title: 'Red-Tipped Green Echeveria Type',
    commonName: 'Red-Tipped Green Echeveria Type',
  },
  '30': {
    title: 'Big Blue Chalk Sticks',
    commonName: 'Big Blue Chalk Sticks',
  },
  '32': {
    title: 'Spider Aloe',
    commonName: 'Spider Aloe',
  },
  '33': {
    title: 'Lace Aloe (Aristaloe aristata)',
    commonName: 'Lace Aloe (Aristaloe aristata)',
  },
  '34': {
    title: 'Tiger Jaws',
    commonName: 'Tiger Jaws',
  },
  '39': {
    title: 'Lime-Green Rosette Sedum (Sedum sp.)',
    commonName: 'Lime-Green Rosette Sedum (Sedum sp.)',
  },
  '40': {
    title: 'Black Gem Aloe',
    commonName: 'Black Gem Aloe',
  },
  '41': {
    title: 'Blue-Grey Spoon-Leaf Echeveria',
    commonName: 'Blue-Grey Spoon-Leaf Echeveria',
  },
  '44': {
    title: 'Topsy Turvy Echeveria',
    commonName: 'Topsy Turvy Echeveria',
  },
  '45': {
    title: 'Red Florist Kalanchoe',
    commonName: 'Red Florist Kalanchoe',
  },
  '46': {
    title: 'Monadenium-Type Euphorbia (Euphorbia sp.)',
    commonName: 'Monadenium-Type Euphorbia (Euphorbia sp.)',
  },
  '48': {
    title: "Peperomia 'Rosso'",
    commonName: "Peperomia 'Rosso'",
  },
  // Provisional override per verification report (ID 51 has Drive image mismatch resembling Camellia).
  '49': {
    title: 'Pink Hydrangea (Hydrangea macrophylla)',
    commonName: 'Pink Hydrangea (Hydrangea macrophylla)',
  },
  '50': {
    title: 'Variegated Wax Ivy',
    commonName: 'Variegated Wax Ivy',
  },
  '51': {
    title: 'Camellia Shrub',
    commonName: 'Camellia Shrub',
  },
  '52': {
    title: 'Elephant Bush',
    commonName: 'Elephant Bush',
  },
  '54': {
    title: 'Cobweb Houseleek',
    commonName: 'Cobweb Houseleek',
  },
  '56': {
    title: 'White-Glochid Opuntia Type',
    commonName: 'White-Glochid Opuntia Type',
  },
  '58': {
    title: 'Resnova Spotted Bulb Plant',
    commonName: 'Resnova Spotted Bulb Plant',
  },
  '59': {
    title: "Lehmann's Ice Plant",
    commonName: "Lehmann's Ice Plant",
  },
  '60': {
    title: 'Emerald Ripple Peperomia',
    commonName: 'Emerald Ripple Peperomia',
  },
  '61': {
    title: 'Acanthocalycium (Ball Cactus)',
    commonName: 'Acanthocalycium (Ball Cactus)',
  },
  '63': {
    title: 'Spiny Ball Echinopsis (Echinopsis sp.)',
    commonName: 'Spiny Ball Echinopsis (Echinopsis sp.)',
  },
  '65': {
    title: 'Crassula falcata (Airplane Plant)',
    commonName: 'Crassula falcata (Airplane Plant)',
  },
  '66': {
    title: "Bayer's Window Haworthia",
    commonName: "Bayer's Window Haworthia",
  },
  '67': {
    title: 'Zebra Haworthia (Compact Form)',
    commonName: 'Zebra Haworthia (Compact Form)',
  },
  '68': {
    title: 'Dotted Zebra Haworthia',
    commonName: 'Dotted Zebra Haworthia',
  },
  '69': {
    title: 'Tricolour Aeonium',
    commonName: 'Tricolour Aeonium',
  },
  '72': {
    title: 'String of Pearls',
    commonName: 'String of Pearls',
  },
  '73': {
    title: "Golden Bird's Nest Snake Plant",
    commonName: "Golden Bird's Nest Snake Plant",
  },
  '74': {
    title: 'Happy Bean Peperomia',
    commonName: 'Happy Bean Peperomia',
    category: 'Peperomia',
  },
  '77': {
    title: 'Anacampseros (Love Plant)',
    commonName: 'Anacampseros (Love Plant)',
  },
  '78': {
    title: 'White-Spotted Gasteria',
    commonName: 'White-Spotted Gasteria',
    category: 'Succulent',
  },
  '79': {
    title: 'Gasteria (Warty Ox-Tongue)',
    commonName: 'Gasteria (Warty Ox-Tongue)',
    category: 'Succulent',
  },
  '83': {
    title: 'Variegated Hedera Ivy',
    commonName: 'Variegated Hedera Ivy',
  },
  '84': {
    title: 'Silver Squill',
    commonName: 'Silver Squill',
  },
  '85': {
    title: 'Variegated Needle Stonecrop (Silver Sedum)',
    commonName: 'Variegated Needle Stonecrop (Silver Sedum)',
  },
  '86': {
    title: 'Paper Haworthia (Decipiens Type)',
    commonName: 'Paper Haworthia (Decipiens Type)',
  },
  '87': {
    title: 'Crested Echeveria (Echeveria sp.)',
    commonName: 'Crested Echeveria (Echeveria sp.)',
  },
  '88': {
    title: 'False Agave (Hechtia sp.)',
    commonName: 'False Agave (Hechtia sp.)',
    category: 'Others',
  },
  '90': {
    title: "Molokini Portulaca ('Ihi)",
    commonName: "Molokini Portulaca ('Ihi)",
  },
  '91': {
    title: 'String of Buttons (Crassula perforata)',
    commonName: 'String of Buttons (Crassula perforata)',
  },
  '92': {
    title: 'Fishbone Cactus',
    commonName: 'Fishbone Cactus',
  },
  '93': {
    title: 'Variegated Spider Plant',
    commonName: 'Variegated Spider Plant',
  },
  '95': {
    title: 'Variegated Snow Rose Type',
    commonName: 'Variegated Snow Rose Type',
  },
  '96': {
    title: 'Starfish Flower',
    commonName: 'Starfish Flower',
  },
  '99': {
    title: 'Tree Aeonium',
    commonName: 'Tree Aeonium',
  },
  '100': {
    title: "Black Rose Aeonium ('Zwartkop')",
    commonName: "Black Rose Aeonium ('Zwartkop')",
  },
  '102': {
    title: 'Variegated Snake Plant (Laurentii)',
    commonName: 'Variegated Snake Plant (Laurentii)',
  },
  '103': {
    title: 'Blue Chalksticks',
    commonName: 'Blue Chalksticks',
  },
  '104': {
    title: 'Christmas Cactus',
    commonName: 'Christmas Cactus',
  },
  // Provisional override per verification report ('Walking Iris' is unverified).
  '105': {
    title: 'Variegated Iris',
    commonName: 'Variegated Iris',
  },
  '106': {
    title: "Bird's Nest Snake Plant (Dwarf Green)",
    commonName: "Bird's Nest Snake Plant (Dwarf Green)",
  },
  '107': {
    title: 'Pickle Plant (Delosperma echinatum)',
    commonName: 'Pickle Plant (Delosperma echinatum)',
  },
  '108': {
    title: 'Variegated Elephant Bush',
    commonName: 'Variegated Elephant Bush',
  },
  '109': {
    title: 'Baby Donkey Tail (Sedum burrito)',
    commonName: 'Baby Donkey Tail (Sedum burrito)',
  },
  '111': {
    title: 'String of Tears',
    commonName: 'String of Tears',
  },
  '113': {
    title: 'Golden Syngonium',
    commonName: 'Golden Syngonium',
  },
  '114': {
    title: 'Syngonium Green (Arrowhead Vine)',
    commonName: 'Syngonium Green (Arrowhead Vine)',
  },
  '115': {
    title: 'Peace Lily',
    commonName: 'Peace Lily',
  },
  '116': {
    title: 'Tuberculate Gasteraloe',
    commonName: 'Tuberculate Gasteraloe',
    category: 'Succulent',
  },
  '119': {
    title: 'African Violet',
    commonName: 'African Violet',
  },
  '120': {
    title: "Peperomia obtusifolia 'Variegata'",
    commonName: "Peperomia obtusifolia 'Variegata'",
  },
  '121': {
    title: 'Baby Rubber Plant (Green)',
    commonName: 'Baby Rubber Plant (Green)',
  },
  '123': {
    title: 'Tricolor Baby Rubber Plant',
    commonName: 'Tricolor Baby Rubber Plant',
  },
  '124': {
    title: 'Portulaca variegated',
    commonName: 'Portulaca variegated',
    category: 'Succulent',
  },
  '125': {
    title: 'Turtle Vine',
    commonName: 'Turtle Vine',
    category: 'Creeper',
  },
  '126': {
    title: 'Golden Hahnii Snake Plant',
    commonName: 'Golden Hahnii Snake Plant',
  },
  '127': {
    title: 'Aeonium Silver',
    commonName: 'Aeonium Silver',
  },
  '128': {
    title: 'Coral Beads Sedum (Sedum stahlii)',
    commonName: 'Coral Beads Sedum (Sedum stahlii)',
  },
  '129': {
    title: 'Peach Graptosedum',
    commonName: 'Peach Graptosedum',
  },
  '130': {
    title: 'Grey Sedum',
    commonName: 'Grey Sedum',
  },
  '131': {
    title: 'Succulent Bush Senecio (Green Stick)',
    commonName: 'Succulent Bush Senecio (Green Stick)',
  },
  '132': {
    title: 'Variegated Cupid Peperomia',
    commonName: 'Variegated Cupid Peperomia',
    category: 'Peperomia',
  },
  '133': {
    title: 'Pale-Green Linear-Leaf Sedum Type',
    commonName: 'Pale-Green Linear-Leaf Sedum Type',
  },
  '134': {
    title: 'Baby Tears Pilea',
    commonName: 'Baby Tears Pilea',
    category: 'Creeper',
  },
  '136': {
    title: 'Aluminum Plant',
    commonName: 'Aluminum Plant',
  },
  '138': {
    title: "Bear's Paw (Cotyledon tomentosa)",
    commonName: "Bear's Paw (Cotyledon tomentosa)",
  },
  '140': {
    title: 'Creeping Jade (Kleinia petraea)',
    commonName: 'Creeping Jade (Kleinia petraea)',
    category: 'Succulent',
  },
  '141': {
    title: 'Graptopetalum Leatherpetal',
    commonName: 'Graptopetalum Leatherpetal',
  },
  '142': {
    title: 'Golden Sedum',
    commonName: 'Golden Sedum',
  },
  '144': {
    title: 'Coral-Toothed Spotted Aloe (Aloe sp.)',
    commonName: 'Coral-Toothed Spotted Aloe (Aloe sp.)',
  },
  '145': {
    title: 'Dwarf Gasteria',
    commonName: 'Dwarf Gasteria',
    category: 'Succulent',
  },
  '146': {
    title: 'Tricolour Jade',
    commonName: 'Tricolour Jade',
  },
  '148': {
    title: 'Common Ivy (Green)',
    commonName: 'Common Ivy (Green)',
  },
  '149': {
    title: 'Variegated English Ivy',
    commonName: 'Variegated English Ivy',
  },
  '151': {
    title: 'Emerald Ripple Peperomia (Green)',
    commonName: 'Emerald Ripple Peperomia (Green)',
  },
  '152': {
    title: 'Lilyturf',
    commonName: 'Lilyturf',
  },
  '153': {
    title: "Aeonium arboreum 'Variegatum' (Variegated Irish Rose)",
    commonName: "Aeonium arboreum 'Variegatum' (Variegated Irish Rose)",
  },
  '155': {
    title: 'Yellow-Flowering Echinopsis Cactus',
    commonName: 'Yellow-Flowering Echinopsis Cactus',
  },
  '157': {
    title: 'Mother of Millions Hybrid',
    commonName: 'Mother of Millions Hybrid',
  },
  '159': {
    title: 'Red Tip Houseleek (Big)',
    commonName: 'Red Tip Houseleek (Big)',
  },
  '160': {
    title: 'Echeveria (Big)',
    commonName: 'Echeveria (Big)',
  },
  '161': {
    title: 'Wingpod Purslane (Yellow)',
    commonName: 'Wingpod Purslane (Yellow)',
    category: 'Succulent',
  },
  '162': {
    title: 'Glaucous Mat Sedum',
    commonName: 'Glaucous Mat Sedum',
  },
  '164': {
    title: 'Lenophyllum Succulent Cluster',
    commonName: 'Lenophyllum Succulent Cluster',
  },
  '165': {
    title: 'String of Dolphins',
    commonName: 'String of Dolphins',
  },
  '166': {
    title: "Echeveria 'Melaco'",
    commonName: "Echeveria 'Melaco'",
  },
  '167': {
    title: 'Baby Sun Rose',
    commonName: 'Baby Sun Rose',
    category: 'Succulent',
  },
  '168': {
    title: "Marnier's Kalanchoe",
    commonName: "Marnier's Kalanchoe",
  },
  '169': {
    title: 'Silver Shrubby Succulent',
    commonName: 'Silver Shrubby Succulent',
  },
  '170': {
    title: 'Blue Rose Echeveria',
    commonName: 'Blue Rose Echeveria',
  },
  '171': {
    title: 'Thick-leaved Stonecrop (Sedum dasyphyllum)',
    commonName: 'Thick-leaved Stonecrop (Sedum dasyphyllum)',
  },
  '172': {
    title: 'Green-Tipped Pygmyweed',
    commonName: 'Green-Tipped Pygmyweed',
  },
  '173': {
    title: 'Easter Lily Cactus',
    commonName: 'Easter Lily Cactus',
  },
  '174': {
    title: 'Paddle Plant (Flapjacks)',
    commonName: 'Paddle Plant (Flapjacks)',
  },
  '177': {
    title: 'Miniature Pine Tree (Big)',
    commonName: 'Miniature Pine Tree (Big)',
  },
  '178': {
    title: 'Monstrose Tree Cactus (Big)',
    commonName: 'Monstrose Tree Cactus (Big)',
  },
  '179': {
    title: 'Dwarf Jade (Elephant Bush Type)',
    commonName: 'Dwarf Jade (Elephant Bush Type)',
  },
  '181': {
    title: 'Golden Sedum (Big)',
    commonName: 'Golden Sedum (Big)',
  },
  '182': {
    title: 'Jelly Bean Plant (Big)',
    commonName: 'Jelly Bean Plant (Big)',
  },
  '183': {
    title: 'Coppertone Stonecrop (Big)',
    commonName: 'Coppertone Stonecrop (Big)',
  },
  '184': {
    title: 'Black Rosette Echeveria Type',
    commonName: 'Black Rosette Echeveria Type',
  },
  '186': {
    title: 'Tiger Tooth Aloe (Big)',
    commonName: 'Tiger Tooth Aloe (Big)',
  },
  '187': {
    title: 'Pink Ice Plant (Oscularia deltoides) Type',
    commonName: 'Pink Ice Plant (Oscularia deltoides) Type',
    category: 'Succulent',
  },
  '188': {
    title: 'Jade Plant (Crassula ovata) – Big Leaf',
    commonName: 'Jade Plant (Crassula ovata) – Big Leaf',
  },
  '189': {
    title: "Haworth's Aeonium (Big)",
    commonName: "Haworth's Aeonium (Big)",
  },
  '190': {
    title: 'Ruby Necklace (Big)',
    commonName: 'Ruby Necklace (Big)',
  },
  '191': {
    title: 'Yellow Bunny Ear Cactus (Big)',
    commonName: 'Yellow Bunny Ear Cactus (Big)',
  },
  '192': {
    title: 'Opuntia White Bunny Ear Cactus (Big)',
    commonName: 'Opuntia White Bunny Ear Cactus (Big)',
  },
  '195': {
    title: 'Echeveria Cluster (Big)',
    commonName: 'Echeveria Cluster (Big)',
  },
  '196': {
    title: 'Haworthia cymbiformis (Cathedral Window Haworthia) – Big Clump',
    commonName: 'Haworthia cymbiformis (Cathedral Window Haworthia) – Big Clump',
  },
  '197': {
    title: 'Tricolor Sedum',
    commonName: 'Tricolor Sedum',
  },
  '198': {
    title: 'Snake Plant',
    commonName: 'Snake Plant',
  },
  '199': {
    title: 'Aloe Vera',
    commonName: 'Aloe Vera',
  },
  '200': {
    title: 'Variegated Wax Ivy (Green Border)',
    commonName: 'Variegated Wax Ivy (Green Border)',
  },
  '201': {
    title: 'Window Haworthia (Haworthia cymbiformis)',
    commonName: 'Window Haworthia (Haworthia cymbiformis)',
  },
  '202': {
    title: 'Variegated Trailing Jade Plant',
    commonName: 'Variegated Trailing Jade Plant',
  },
  '203': {
    title: 'Happy Bean Peperomia Type',
    commonName: 'Happy Bean Peperomia Type',
    category: 'Peperomia',
  },
  '205': {
    title: 'Chinese Money Plant',
    commonName: 'Chinese Money Plant',
    category: 'Others',
  },
  '206': {
    title: "Gasteria 'Little Warty' (Spotted Gasteria)",
    commonName: "Gasteria 'Little Warty' (Spotted Gasteria)",
    category: 'Succulent',
  },
  '207': {
    title: 'Red-Edge Peperomia (Peperomia Black)',
    commonName: 'Red-Edge Peperomia (Peperomia Black)',
  },
  '208': {
    title: 'Variegated Small-Leaf Tradescantia',
    commonName: 'Variegated Small-Leaf Tradescantia',
    category: 'Creeper',
  },
  '209': {
    title: 'Monstrose Cereus Cactus (Cereus forma)',
    commonName: 'Monstrose Cereus Cactus (Cereus forma)',
  },
  '210': {
    title: 'Flat Gasteraloe Type',
    commonName: 'Flat Gasteraloe Type',
  },
  '211': {
    title: 'Ladyfinger Cactus (Mammillaria elongata)',
    commonName: 'Ladyfinger Cactus (Mammillaria elongata)',
    category: 'Cactus',
  },
  '212': {
    title: 'Echinopsis Cactus',
    commonName: 'Echinopsis Cactus',
  },
  '213': {
    title: 'Clustering Mammillaria Type',
    commonName: 'Clustering Mammillaria Type',
    category: 'Cactus',
  },
  '215': {
    title: 'Cylindrical Opuntia Type',
    commonName: 'Cylindrical Opuntia Type',
    category: 'Cactus',
  },
  '216': {
    title: 'Stapeliad Succulent',
    commonName: 'Stapeliad Succulent',
  },
  '217': {
    title: 'Red Pagoda (Small Jain Temple)',
    commonName: 'Red Pagoda (Small Jain Temple)',
  },
  '219': {
    title: 'Echeveria Star Valley',
    commonName: 'Echeveria Star Valley',
  },
  '220': {
    title: 'Peperomia caperata (Variegated)',
    commonName: 'Variegated Peperomia Caperata',
  },
  '221': {
    title: 'Glaucous Green Echeveria Type',
    commonName: 'Glaucous Green Echeveria Type',
  },
  '222': {
    title: 'Earth Star Bromeliad',
    commonName: 'Earth Star Bromeliad',
    category: 'Others',
  },
  '223': {
    title: "Aloe 'Bright Star'",
    commonName: "Aloe 'Bright Star'",
  },
  '225': {
    title: "Murdannia loriformis 'Bright Star'",
    commonName: "Murdannia loriformis 'Bright Star'",
  },
  '226': {
    title: 'Rhoeo Plant (Tradescantia spathacea)',
    commonName: 'Rhoeo Plant (Tradescantia spathacea)',
  },
  '228': {
    title: 'Haworthia cooperi (Window Haworthia)',
    commonName: 'Haworthia cooperi (Window Haworthia)',
    category: 'Haworthia',
  },
  '230': {
    title: 'Haworthia retusa (Star Cactus)',
    commonName: 'Haworthia retusa (Star Cactus)',
  },
  '231': {
    title: 'Hairy Crassula',
    commonName: 'Hairy Crassula',
  },
  '232': {
    title: 'White-Veined Kleinia',
    commonName: 'White-Veined Kleinia',
  },
  '233': {
    title: 'Pale Upright Sedum Type',
    commonName: 'Pale Upright Sedum Type',
    category: 'Sedum',
  },
  '235': {
    title: 'Trailing Peperomia Type',
    commonName: 'Trailing Peperomia Type',
  },
  '236': {
    title: 'Bronze Star Haworthia Type',
    commonName: 'Bronze Star Haworthia Type',
    category: 'Haworthia',
  },
  '239': {
    title: 'Broad-Leaf Red-Edged Echeveria Type',
    commonName: 'Broad-Leaf Red-Edged Echeveria Type',
    category: 'Succulent',
  },
  '242': {
    title: 'Blue Echeveria Rosette',
    commonName: 'Blue Echeveria Rosette',
  },
  '243': {
    title: "Graptoveria 'Bashful'",
    commonName: "Graptoveria 'Bashful'",
  },
  '244': {
    title: 'Variegated White Moa',
    commonName: 'Variegated White Moa',
  },
  '246': {
    title: "Graptoveria 'Lovely Rose'",
    commonName: "Graptoveria 'Lovely Rose'",
  },
  '249': {
    title: 'Powdery Silver Rosette Succulent',
    commonName: 'Powdery Silver Rosette Succulent',
  },
  '250': {
    title: "Pachyveria 'Powder Puff'",
    commonName: "Pachyveria 'Powder Puff'",
  },
  '251': {
    title: "Tradescantia 'Nanouk'",
    commonName: "Tradescantia 'Nanouk'",
  },
  '252': {
    title: 'Propeller Plant (Senecio crassissimus)',
    commonName: 'Propeller Plant (Senecio crassissimus)',
    category: 'Succulent',
  },
  '253': {
    title: 'Baby Sun Rose Variegated',
    commonName: 'Baby Sun Rose Variegated',
    category: 'Succulent',
  },
  '254': {
    title: 'Red Alternanthera (Alternanthera ficoidea)',
    commonName: 'Red Alternanthera (Alternanthera ficoidea)',
    category: 'Others',
  },
  '255': {
    title: 'Window Haworthia (Haworthia retusa)',
    commonName: 'Window Haworthia (Haworthia retusa)',
  },
  '256': {
    title: 'Short-Leaved Aloe (Aloe brevifolia)',
    commonName: 'Short-Leaved Aloe (Aloe brevifolia)',
    category: 'Aloe',
  },
  '257': {
    title: 'Sonoran Pincushion Cactus',
    commonName: 'Sonoran Pincushion Cactus',
  },
  '258': {
    title: "Aloe 'Delta Lights'",
    commonName: "Aloe 'Delta Lights'",
  },
  '259': {
    title: 'Spotted Aloe',
    commonName: 'Spotted Aloe',
  },
  '260': {
    title: 'Green Earthstar (Cryptanthus acaulis)',
    commonName: 'Green Earthstar (Cryptanthus acaulis)',
  },
  '261': {
    title: 'Long Zebra Haworthia',
    commonName: 'Long Zebra Haworthia',
  },
  '262': {
    title: 'Columnar Haworthiopsis Type',
    commonName: 'Columnar Haworthiopsis Type',
  },
  '263': {
    title: 'Crowded Haworthia (Big)',
    commonName: 'Crowded Haworthia (Big)',
  },
  '264': {
    title: 'Hankey Dwarf Aloe (Big)',
    commonName: 'Hankey Dwarf Aloe (Big)',
  },
  '265': {
    title: 'Opuntia Red – Red Bunny Ears Cactus (Big)',
    commonName: 'Opuntia Red – Red Bunny Ears Cactus (Big)',
  },
  '266': {
    title: 'Ripple Peperomia (Big)',
    commonName: 'Ripple Peperomia (Big)',
  },
  '267': {
    title: 'Peperomia caperata Green (Big)',
    commonName: 'Peperomia caperata Green (Big)',
  },
  '269': {
    title: 'Haworthia bayeri (Big)',
    commonName: 'Haworthia bayeri (Big)',
  },
  '270': {
    title: 'Dwarf Gasteria (Big)',
    commonName: 'Dwarf Gasteria (Big)',
    category: 'Succulent',
  },
  '271': {
    title: 'Glaucous Hechtia (Big)',
    commonName: 'Glaucous Hechtia (Big)',
    category: 'Succulent',
  },
  '274': {
    title: 'Black Gem Aloe (Big)',
    commonName: 'Black Gem Aloe (Big)',
  },
  '275': {
    title: 'White-Banded Zebra Haworthia Type',
    commonName: 'White-Banded Zebra Haworthia Type',
  },
  '277': {
    title: 'Thin-Leaf Crassula Type',
    commonName: 'Thin-Leaf Crassula Type',
    category: 'Crassula',
  },
  '278': {
    title: 'Cream-Edged Variegated Rosette Plant',
    commonName: 'Cream-Edged Variegated Rosette Plant',
  },
  '280': {
    title: 'Mistletoe Cactus',
    commonName: 'Mistletoe Cactus',
  },
  '281': {
    title: 'Peperomia serpens (Vining Peperomia)',
    commonName: 'Peperomia serpens (Vining Peperomia)',
  },
  '282': {
    title: 'String of Buttons (Pale Mottled Type)',
    commonName: 'String of Buttons (Pale Mottled Type)',
    category: 'Crassula',
  },
  '283': {
    title: 'Delosperma taylorii',
    commonName: 'Delosperma taylorii',
  },
  '285': {
    title: 'Pickle Plant',
    commonName: 'Pickle Plant',
    category: 'Succulent',
  },
  '286': {
    title: 'Narrow-Leaf Green Shrublet',
    commonName: 'Narrow-Leaf Green Shrublet',
  },
  '287': {
    title: 'Peacock Echeveria',
    commonName: 'Peacock Echeveria',
  },
  '288': {
    title: 'Echeveria runyonii Blue (Normal)',
    commonName: 'Echeveria runyonii Blue (Normal)',
  },
  '289': {
    title: 'Clumping Mammillaria',
    commonName: 'Clumping Mammillaria',
  },
  '290': {
    title: "Elephant's Ear Kalanchoe (Felt Bush)",
    commonName: "Elephant's Ear Kalanchoe (Felt Bush)",
  },
  '291': {
    title: 'Clustering Pincushion Cactus Type',
    commonName: 'Clustering Pincushion Cactus Type',
  },
  '293': {
    title: 'Bonsai Sedum',
    commonName: 'Bonsai Sedum',
    category: 'Sedum',
  },
  '294': {
    title: 'Patterned Star Haworthia',
    commonName: 'Patterned Star Haworthia',
    category: 'Haworthia',
  },
  '295': {
    title: 'Zebra Haworthia – (2"-3")',
    commonName: 'Zebra Haworthia – (2"-3")',
    category: 'Haworthia',
  },
  '296': {
    title: 'Pincushion Euphorbia',
    commonName: 'Pincushion Euphorbia',
    category: 'Succulent',
  },
  '297': {
    title: 'Dancing Bones Cactus',
    commonName: 'Dancing Bones Cactus',
    category: 'Cactus',
  },
  '298': {
    title: 'Perle von Nürnberg',
    commonName: 'Perle von Nürnberg',
  },
  '301': {
    title: 'Pointed-Leaf Green Echeveria',
    commonName: 'Pointed-Leaf Green Echeveria',
  },
  '303': {
    title: 'Lipstick Echeveria',
    commonName: 'Lipstick Echeveria',
  },
  '304': {
    title: 'Red Pagoda Crassula',
    commonName: 'Red Pagoda Crassula',
    category: 'Crassula',
  },
  '306': {
    title: 'Houseleek (Hen and Chicks) – (2"-3")',
    commonName: 'Houseleek (Hen and Chicks) – (2"-3")',
    category: 'Succulent',
  },
  '307': {
    title: 'Chihuahua Echeveria',
    commonName: 'Chihuahua Echeveria',
  },
  '308': {
    title: 'Mounded Cactus (Clustering Mammillaria)',
    commonName: 'Mounded Cactus (Clustering Mammillaria)',
  },
  '309': {
    title: 'Clustering Opuntia Type',
    commonName: 'Clustering Opuntia Type',
    category: 'Cactus',
  },
  '310': {
    title: 'Fairy Washboard (Haworthiopsis limifolia)',
    commonName: 'Fairy Washboard (Haworthiopsis limifolia)',
    category: 'Haworthia',
  },
  '311': {
    title: 'Brick-Red Echeveria Type',
    commonName: 'Brick-Red Echeveria Type',
    category: 'Echeveria',
  },
  '312': {
    title: 'Tessellated Haworthia',
    commonName: 'Tessellated Haworthia',
    category: 'Haworthia',
  },
  '313': {
    title: 'Bronze Rosette Sedum Type',
    commonName: 'Bronze Rosette Sedum Type',
    category: 'Sedum',
  },
};

export function getStorefrontIdentityOverride(product) {
  if (!product || typeof product !== 'object') return null;
  const rawId = product.productId !== undefined && product.productId !== null && String(product.productId).trim() !== ''
    ? product.productId
    : product.id;
  const idKey = rawId !== undefined && rawId !== null ? String(rawId).trim() : '';
  return idKey ? (STOREFRONT_IDENTITY_OVERRIDES[idKey] || null) : null;
}

function formatTitleWithSize(title, size) {
  const cleanTitle = compactText(title);
  const cleanSize = compactText(size);
  if (!cleanTitle) return '';
  return cleanSize && !cleanTitle.toLocaleLowerCase('en-IN').includes(cleanSize.toLocaleLowerCase('en-IN'))
    ? `${cleanTitle} – ${cleanSize}`
    : cleanTitle;
}

function extractStoredItemSize(item) {
  if (!item || typeof item !== 'object') return '';
  const explicitSize = compactText(item.size);
  if (explicitSize) return explicitSize;

  const rawName = compactText(item.name);
  if (!rawName) return '';

  // Preserve trailing " – <size>" suffix produced by getStorefrontProductTitle
  const match = rawName.match(/\s+–\s+([^–]+)$/);
  return match ? compactText(match[1]) : '';
}

function titleCaseToken(token, isFirstWord) {
  if (!token) return token;

  // Handle hyphenated words like "thick-leaved" or "green-pink"
  if (token.includes('-')) {
    return token
      .split('-')
      .map((part, idx) => titleCaseToken(part, isFirstWord && idx === 0))
      .join('-');
  }

  const match = token.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/);
  if (!match) return token;

  const [, leading, core, trailing] = match;
  const lower = core.toLowerCase();

  // Keep small connector words lowercase unless first word or after opening paren
  if (!isFirstWord && !leading.includes('(') && SMALL_TITLE_WORDS.has(lower)) {
    return `${leading}${lower}${trailing}`;
  }

  return `${leading}${lower.charAt(0).toUpperCase()}${lower.slice(1)}${trailing}`;
}

function titleCasePhrase(value) {
  // Ensure a space before "(" when attached directly to a word, e.g. "portulaka(green)"
  const spaced = value.replace(/([A-Za-z])\(/g, '$1 (');
  return spaced
    .split(/\s+/)
    .map((word, index) => {
      // Preserve apostrophe suffixes like "medusa's" -> "Medusa's"
      const apostropheIdx = word.indexOf("'");
      if (apostropheIdx > 0) {
        const head = word.slice(0, apostropheIdx);
        const tail = word.slice(apostropheIdx);
        return `${titleCaseToken(head, index === 0)}${tail.toLowerCase()}`;
      }
      return titleCaseToken(word, index === 0);
    })
    .join(' ');
}

export function normalizeCatalogName(value) {
  let text = compactText(value);
  if (!text) return '';

  const exactMatch = EXACT_NAME_NORMALIZATIONS.get(text.toLowerCase());
  if (exactMatch) return exactMatch;

  for (const [pattern, replacement] of CATALOG_TYPO_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }

  // Title-case any plant name that starts with a lowercase letter while
  // preserving intentional binomial casing on already-capitalized names
  // (e.g. "Sempervivum tectorum", "Haworthia cooperi Large Cluster").
  if (/^[a-z]/.test(text)) {
    text = titleCasePhrase(text);
  } else {
    text = text.replace(/([A-Za-z])\(/g, '$1 (');
  }

  return text;
}

export function normalizeCatalogProduct(product) {
  if (!product || typeof product !== 'object') return product;

  const override = getStorefrontIdentityOverride(product);

  const normalized = { ...product };

  // internalName is ADMIN-ONLY: preserve the raw incoming worker name (trimmed/
  // compacted, original casing). Customer code must never display or search it.
  if (typeof normalized.internalName === 'string' && normalized.internalName.trim()) {
    normalized.internalName = compactText(normalized.internalName);
  } else if (typeof product.name === 'string' && product.name.trim()) {
    normalized.internalName = compactText(product.name);
  }

  if (override) {
    normalized.title = override.title;
    normalized.commonName = override.commonName;
    if ('name' in normalized && normalized.name) {
      normalized.name = override.title;
    }
    if (override.category) {
      normalized.category = override.category;
    }
    return normalized;
  }

  if (typeof normalized.title === 'string' && normalized.title.trim()) {
    normalized.title = normalizeCatalogName(normalized.title);
  }
  if (typeof normalized.commonName === 'string' && normalized.commonName.trim()) {
    normalized.commonName = normalizeCatalogName(normalized.commonName);
  }
  if (typeof normalized.name === 'string' && normalized.name.trim()) {
    normalized.name = normalizeCatalogName(normalized.name);
  }

  return normalized;
}

export function getStorefrontProductTitle(product = {}) {
  const override = getStorefrontIdentityOverride(product);
  const safeProduct = normalizeCatalogProduct(product || {}) || {};
  const title = compactText(safeProduct.title)
    || compactText(safeProduct.commonName)
    || 'Plant';
  const size = compactText(safeProduct.size) || (override ? extractStoredItemSize(product) : '');

  return formatTitleWithSize(title, size) || 'Plant';
}

export function withStorefrontProductTitle(product = {}) {
  const normalized = normalizeCatalogProduct(product || {}) || {};
  // Never leak admin-only internalName into cart/wishlist snapshots.
  delete normalized.internalName;
  return {
    ...normalized,
    name: getStorefrontProductTitle(product),
  };
}

/**
 * Display-only helper for stored cart, wishlist, checkout, or order items.
 * For plants with a verified storefront identity override, returns the verified
 * name (+ stored size suffix if present) without mutating stored records.
 * Non-override items keep their stored name unchanged.
 */
export function getVerifiedStoredItemName(item = {}) {
  if (!item || typeof item !== 'object') return '';

  const override = getStorefrontIdentityOverride(item);
  if (!override) {
    return typeof item.name === 'string' ? item.name : compactText(item.name);
  }

  return formatTitleWithSize(override.title, extractStoredItemSize(item));
}

/**
 * Normalizes a stored cart/wishlist item on read without mutating the source
 * object or rewriting persisted storage. Only display identity fields are
 * updated for override plants; price, quantity, productId, id, and imageUrl
 * are preserved untouched.
 */
export function normalizeStoredCartItem(item) {
  if (!item || typeof item !== 'object') return item;

  const override = getStorefrontIdentityOverride(item);
  if (!override) {
    if (!('internalName' in item)) return item;
    const cleaned = { ...item };
    delete cleaned.internalName;
    return cleaned;
  }

  const verifiedName = formatTitleWithSize(override.title, extractStoredItemSize(item));
  const normalized = {
    ...item,
    name: verifiedName,
  };
  delete normalized.internalName;

  if ('title' in normalized && normalized.title) {
    normalized.title = override.title;
  }
  if ('commonName' in normalized && normalized.commonName) {
    normalized.commonName = override.commonName;
  }
  if (override.category && 'category' in normalized && normalized.category) {
    normalized.category = override.category;
  }

  return normalized;
}

export function normalizeStoredCartItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => normalizeStoredCartItem(item));
}

/**
 * Display-only resolver for order item names (including historical orders).
 * Stored order documents in Firestore are never modified. For override plants,
 * the verified override name always takes precedence over Firestore
 * product.title and over stored item.name.
 */
export function resolveOrderItemNames(item = {}, product = null) {
  const safeItem = item && typeof item === 'object' ? item : {};
  const override = getStorefrontIdentityOverride(safeItem)
    || getStorefrontIdentityOverride(product);

  if (override) {
    const size = extractStoredItemSize(safeItem);
    return {
      title: formatTitleWithSize(override.title, size),
      commonName: formatTitleWithSize(override.commonName || override.title, size),
    };
  }

  if (product) {
    const title = product.title || safeItem.name || product.commonName || '';
    const commonName = product.commonName || safeItem.name || title || '';
    return { title, commonName };
  }

  const fallback = safeItem.name || '';
  return { title: fallback, commonName: fallback };
}
