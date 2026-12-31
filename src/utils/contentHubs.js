import {
  PRODUCT_SEO_SITE,
  extractProductIdFromParam,
  getAbsoluteImageUrl,
  getProductCanonicalUrl,
  getProductDisplayName,
  getProductPath,
  getProductPublicCategory,
  isSeoIndexable,
} from './productSeo.js';
import { getStorefrontIdentityOverride } from './productPresentation.js';
import { CATEGORIES } from '../config/constants.js';

export const GUIDE_IMAGE_ASSETS = Object.freeze({
  group: '/guides/guide-succulent-group-nursery.jpg',
  ceramic: '/guides/guide-ceramic-pot-succulents.jpg',
  hanging: '/guides/guide-hanging-balcony-plants.jpg',
  flowering: '/guides/guide-flowering-cactus-plants.jpg',
  delivery: '/guides/guide-plant-delivery-packing.jpg',
});

export const DEFAULT_GUIDE_DATE_PUBLISHED = '2026-03-15';
export const DEFAULT_GUIDE_DATE_MODIFIED = '2026-12-20';

const RAW_CONTENT_HUBS = [
  {
    slug: 'succulents-in-india',
    title: 'Succulents in India: Complete Care, Soil & Buying Guide',
    h1: 'Succulents in India: care, buying and delivery guide',
    metaDescription: 'Grow healthy succulents in India with bright light, gritty soil, watering gaps, monsoon tips & safe Nilgiris nursery delivery from Rosary Plant House.',
    intro: 'Succulents can grow very well in Indian homes when the basics are right: bright light, fast drainage, careful watering and protection from long wet spells. Use this guide to choose beginner-friendly succulents, understand seasonal care, and find plants that suit balconies, windowsills and warm Indian weather.',
    answer: 'For most Indian homes, choose compact succulents such as Echeveria, Haworthia, Sedum, Crassula, Jade, Aloe and hardy mixed succulents. Keep them in bright filtered light, use a gritty soil mix, water only after the potting mix dries, and reduce watering during humid or rainy weather.',
    image: GUIDE_IMAGE_ASSETS.group,
    imageAlt: 'Succulent nursery collection for Rosary Plant House care guides',
    productFilters: {
      categories: ['Succulent', 'Echeveria', 'Sedum', 'Haworthia', 'Crassula', 'Jade', 'Aloe'],
      keywords: ['succulent', 'echeveria', 'haworthia', 'sedum', 'crassula', 'jade', 'aloe', 'sempervivum'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Best succulents for Indian homes',
        body: [
          'Start with plants that tolerate bright windows, covered balconies and short dry spells. Echeveria, Haworthia, Sedum, Crassula, Jade and Aloe are reliable choices because their leaves store water and they do not need daily attention.',
          'For beginners, avoid placing new succulents in harsh afternoon sun immediately after delivery. Give them a few days in bright shade, then move them gradually toward stronger light if the leaves stay firm and compact.',
        ],
        bullets: [
          'Choose compact rosette or clumping succulents for small spaces.',
          'Use covered balconies for better airflow and rain protection.',
          'Pick low to moderate watering plants if you travel often.',
        ],
      },
      {
        heading: 'Light, watering and soil basics',
        body: [
          'Most succulents need more light than typical indoor foliage plants. A bright east window, south-facing balcony with shade, or a spot with several hours of indirect light works better than a dark table corner.',
          'Water deeply, then wait until the mix dries before watering again. A gritty cactus or succulent mix with drainage holes is safer than dense garden soil, especially in humid places and during monsoon.',
        ],
      },
      {
        heading: 'Buying succulents online in India',
        body: [
          'When buying online, look for clear plant identity, real photos, packing support and practical care instructions. Bare-rooted or semi-bare-rooted shipping can help many succulents travel safely because wet soil during transit increases rot risk.',
          'After delivery, unpack gently, keep the plant bright but shaded for a short recovery period, and water only when the roots and potting mix are ready.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Which succulents are best for beginners in India?',
        answer: 'Haworthia, Sedum, Jade, Crassula, Aloe and many Echeveria types are good beginner choices when they get bright light, drainage and controlled watering.',
      },
      {
        question: 'Can succulents survive indoors in India?',
        answer: 'Yes, but only near a bright window or balcony door. If the plant stretches, loses color or stays wet for too long, move it to brighter light and improve airflow.',
      },
      {
        question: 'How often should succulents be watered in India?',
        answer: 'Water after the potting mix dries. In warm dry weather this may be weekly, while in monsoon or humid rooms it can be much less often.',
      },
    ],
    relatedHubSlugs: ['low-water-balcony-plants', 'monsoon-succulent-care', 'lakshmi-kamal-care-india'],
  },
  {
    slug: 'low-water-balcony-plants',
    title: 'Low Water Balcony Plants for Indian Homes',
    h1: 'Low water balcony plants for Indian homes',
    metaDescription: 'Find low water balcony plants for Indian homes, including succulents, cacti and hardy picks that handle bright light with simple watering.',
    intro: 'Low water balcony plants are ideal when you want a green space without daily watering. For Indian balconies, the safest choices are usually succulents, cacti, jade plants, crassula, aloe, sedum and other drought-tolerant plants that prefer bright light and quick drainage.',
    answer: 'The best low water balcony plants are succulents, cactus, Jade, Crassula, Aloe, Sedum, Haworthia and Sansevieria. Place them where they get bright light, use pots with drainage holes, and water only when the soil is dry.',
    image: GUIDE_IMAGE_ASSETS.hanging,
    imageAlt: 'Hanging and low water balcony plants in a Rosary Plant House style nursery',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Jade', 'Crassula', 'Aloe', 'Sedum', 'Haworthia', 'Sansevieria'],
      keywords: ['low water', 'succulent', 'cactus', 'jade', 'crassula', 'aloe', 'sedum', 'haworthia', 'sansevieria'],
      watering: ['Low'],
      transit: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'What makes a balcony plant low maintenance',
        body: [
          'A good low water balcony plant stores water in its leaves, stems or roots and does not collapse if you miss a day. It should also handle airflow, bright light and warm weather without needing constant misting.',
          'The pot matters as much as the plant. Drainage holes, a light soil mix and a spot protected from direct rain make low water care much easier.',
        ],
      },
      {
        heading: 'Best plant types for bright balconies',
        body: [
          'Succulents and cacti are the first choice for bright balconies. Jade, Crassula, Aloe and Sedum are also dependable because they prefer drying between watering sessions.',
        ],
        bullets: [
          'Use cacti for sunny, dry corners.',
          'Use Haworthia for bright shade or gentler morning light.',
          'Use Jade and Crassula where airflow is good and watering can stay light.',
        ],
      },
      {
        heading: 'Watering routine for busy homes',
        body: [
          'Check the soil before watering instead of following a fixed daily schedule. If the top and middle of the mix still feel damp, wait. Most low water balcony plants prefer one full watering followed by a dry gap.',
          'During monsoon, move pots away from rain splash and reduce watering sharply. Wet roots are a bigger risk than underwatering for most succulents and cacti.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Which balcony plants need the least water?',
        answer: 'Cactus, Jade, Crassula, Aloe, Sedum, Haworthia and many compact succulents need less water than most foliage plants when grown in bright light.',
      },
      {
        question: 'Can low water plants grow on a covered balcony?',
        answer: 'Yes. A covered balcony is often better because it gives light and airflow while protecting the pot from heavy rain.',
      },
      {
        question: 'Should balcony succulents be watered every day?',
        answer: 'No. Daily watering is usually harmful. Water only after the potting mix dries, and reduce watering during humid or rainy weather.',
      },
    ],
    relatedHubSlugs: ['succulents-in-india', 'cactus-care-india', 'monsoon-succulent-care'],
  },
  {
    slug: 'monsoon-succulent-care',
    title: 'Monsoon Succulent Care in India',
    h1: 'Monsoon succulent care in India',
    metaDescription: 'Monsoon succulent care guide for India: watering, drainage, airflow, fungal checks and recovery steps to keep succulents healthy in rainy weather.',
    intro: 'Monsoon is the season when many succulents struggle in India. The problem is usually not rain alone; it is the combination of wet soil, low airflow, lower light and high humidity. A few simple changes can prevent root rot, fungus and leaf drop.',
    answer: 'During monsoon, keep succulents under cover, increase airflow, water less often, remove dead leaves, and use a gritty mix that dries quickly. Do not let pots sit in rainwater or trays.',
    image: GUIDE_IMAGE_ASSETS.group,
    imageAlt: 'Airy succulent nursery bench for Rosary Plant House monsoon care guidance',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Echeveria', 'Sedum', 'Haworthia', 'Crassula', 'Jade', 'Aloe'],
      keywords: ['succulent', 'cactus', 'echeveria', 'haworthia', 'sedum', 'crassula', 'jade', 'aloe'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
      transit: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Reduce water before trouble starts',
        body: [
          'In monsoon, the potting mix dries slowly even if the surface looks dry. Wait longer between watering sessions, especially for thick-leaved succulents and plants kept indoors.',
          'If rain reaches the pot, treat that as watering. Do not water again until the mix has dried well and the plant looks ready.',
        ],
      },
      {
        heading: 'Protect roots with airflow and drainage',
        body: [
          'Move succulents to a covered, bright and airy place. Avoid closed corners where humidity stays high. Pots with drainage holes are essential because trapped water can damage roots quickly.',
          'Remove fallen leaves from the soil surface. Dead leaves hold moisture and can invite fungus or pests during damp weather.',
        ],
      },
      {
        heading: 'Early signs of monsoon stress',
        body: [
          'Soft stems, transparent leaves, black spots, yellow lower leaves and a sour smell from the soil can point to root or stem rot. Act early by stopping water, improving airflow and checking the roots if the plant continues to soften.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Should succulents be kept in rain during monsoon?',
        answer: 'Most succulents should be kept under cover during heavy or repeated rain. A little rain may be fine for hardy plants, but wet soil for many days can cause rot.',
      },
      {
        question: 'How do I stop succulent root rot in monsoon?',
        answer: 'Use a fast-draining mix, pots with holes, bright cover, good airflow and longer dry gaps between watering. Remove dead leaves and avoid water trays.',
      },
      {
        question: 'Can a rotting succulent recover?',
        answer: 'Sometimes. Remove damaged parts, dry the healthy section, repot into a dry gritty mix and restart watering slowly only after recovery begins.',
      },
    ],
    relatedHubSlugs: ['root-rot-succulent-care', 'succulents-in-india', 'low-water-balcony-plants'],
  },
  {
    slug: 'indoor-succulent-care',
    title: 'Indoor Succulent Care for Indian Apartments',
    h1: 'Indoor succulent care for Indian apartments',
    metaDescription: 'Indoor succulent care for Indian apartments, covering window light, watering gaps, airflow, soil mix and signs that a plant needs more sun.',
    intro: 'Indoor succulent care is mostly about light discipline. Succulents can decorate apartments beautifully, but they still need a bright window, dry gaps between watering, and enough airflow to prevent weak growth and rot.',
    answer: 'To grow succulents indoors, keep them next to the brightest available window, avoid dark shelves, use a gritty soil mix, water only after the mix dries, and rotate the pot so growth stays even.',
    image: GUIDE_IMAGE_ASSETS.ceramic,
    imageAlt: 'Ceramic pot succulents for Rosary Plant House indoor plant care',
    productFilters: {
      categories: ['Succulent', 'Haworthia', 'Aloe', 'Sansevieria', 'Peperomia', 'Jade', 'Crassula'],
      keywords: ['indoor', 'haworthia', 'aloe', 'sansevieria', 'peperomia', 'jade', 'crassula', 'succulent'],
      booleans: ['indoor'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
      sunlight: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Choose the brightest indoor spot',
        body: [
          'A bright window is better than a center table. Morning light, filtered balcony light or a very bright windowsill helps succulents keep compact growth and better color.',
          'If the plant stretches toward the light, fades or opens up, it is asking for more light. Move it closer to a window gradually.',
        ],
      },
      {
        heading: 'Water less than you expect',
        body: [
          'Indoor pots dry slower than balcony pots. Check the mix before watering and keep the plant in a container with a drainage hole whenever possible.',
          'Avoid misting succulents indoors. Wet leaves and still air can cause marks, fungus and rot.',
        ],
      },
      {
        heading: 'Best indoor-friendly succulents',
        body: [
          'Haworthia, some Aloe, compact Jade, Crassula and Sansevieria are better indoor candidates than sun-hungry rosette succulents. Even these plants need bright light to stay healthy long term.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can succulents grow without sunlight indoors?',
        answer: 'They need bright light. A dark room without window light is not suitable for long-term succulent growth.',
      },
      {
        question: 'Why is my indoor succulent stretching?',
        answer: 'Stretching usually means low light. Move the plant to a brighter window or covered balcony gradually.',
      },
      {
        question: 'Should indoor succulents be misted?',
        answer: 'No. Misting is not needed for most succulents and can create moisture problems indoors.',
      },
    ],
    relatedHubSlugs: ['succulents-in-india', 'low-water-balcony-plants', 'root-rot-succulent-care'],
  },
  {
    slug: 'cactus-care-india',
    title: 'Cactus Care in India: Soil, Summer & Monsoon Guide',
    h1: 'Cactus care in India for beginners',
    metaDescription: 'Complete cactus care in India: gritty soil, sunlight, summer watering, monsoon rain protection & Nilgiris-grown beginner cactus picks shipped pan-India.',
    intro: 'Cactus plants are among the easiest choices for bright Indian balconies and sunny windows, but they still fail when kept wet or dark. The right cactus care routine is simple: strong light, gritty soil, drainage and patient watering.',
    answer: 'Give cactus plants bright light, a gritty cactus mix, a pot with drainage holes and deep but infrequent watering. Protect them from repeated monsoon rain and avoid keeping them in dark indoor corners.',
    image: GUIDE_IMAGE_ASSETS.flowering,
    imageAlt: 'Flowering cactus plants for Rosary Plant House cactus care guidance',
    productFilters: {
      categories: ['Cactus'],
      keywords: ['cactus', 'cacti', 'mammillaria', 'gymnocalycium', 'opuntia', 'cereus'],
      watering: ['Low'],
      sunlight: ['High', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Light needs for cactus plants',
        body: [
          'Most cactus plants prefer strong light. Morning sun and bright balconies are usually better than shaded indoor shelves. Move newly delivered cactus plants into stronger light gradually so they do not scorch.',
        ],
      },
      {
        heading: 'Watering cactus in Indian weather',
        body: [
          'Water thoroughly, then wait until the soil dries completely. In summer, some cactus plants may need more frequent watering than in monsoon, but they should never sit in wet soil.',
          'During monsoon, protect cactus pots from repeated rain and skip watering if humidity is high or the mix is still damp.',
        ],
      },
      {
        heading: 'Soil and pot choice',
        body: [
          'Use a gritty cactus mix with mineral material so water moves through quickly. A drainage hole is essential. Decorative pots without drainage are risky unless used only as outer covers.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How often should cactus be watered in India?',
        answer: 'Water after the soil dries fully. The gap depends on light, pot size and season, but daily watering is not suitable.',
      },
      {
        question: 'Can cactus grow indoors?',
        answer: 'Cactus can grow near a very bright sunny window, but most types do better on bright balconies or windowsills than in dark rooms.',
      },
      {
        question: 'Why is my cactus becoming soft?',
        answer: 'A soft cactus often means rot from excess moisture. Stop watering, check drainage and inspect the roots or base.',
      },
    ],
    relatedHubSlugs: ['low-water-balcony-plants', 'monsoon-succulent-care', 'root-rot-succulent-care'],
  },
  {
    slug: 'root-rot-succulent-care',
    title: 'Succulent Root Rot Fix: Save Overwatered Plants in India',
    h1: 'Root rot in succulents: signs and recovery',
    metaDescription: 'Spot succulent root rot early and save overwatered plants in India with step-by-step trimming, drying, gritty repotting & monsoon prevention tips.',
    intro: 'Root rot is one of the most common reasons succulents fail. It often starts quietly below the soil when the pot stays wet for too long. Early action can save many plants, especially if the stem is still firm and there are healthy roots or leaves left.',
    answer: 'To handle succulent root rot, stop watering, remove the plant from wet soil, cut away black or mushy roots, let healthy sections dry, and repot into a fresh gritty mix. Restart watering slowly after the plant stabilizes.',
    image: GUIDE_IMAGE_ASSETS.delivery,
    imageAlt: 'Succulent care and packing table for Rosary Plant House root rot recovery support',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Echeveria', 'Sedum', 'Haworthia', 'Crassula', 'Jade', 'Aloe'],
      keywords: ['succulent', 'cactus', 'echeveria', 'haworthia', 'sedum', 'crassula', 'jade', 'aloe'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Signs of root rot',
        body: [
          'Watch for yellow lower leaves, soft stems, blackened roots, transparent leaves, leaf drop and soil that smells sour. A plant can look thirsty and rotten at the same time because damaged roots cannot absorb water.',
        ],
      },
      {
        heading: 'Recovery steps',
        body: [
          'Remove the plant from wet soil and inspect the roots. Trim black or mushy roots with clean tools. Let the healthy base dry in shade, then repot into a dry gritty mix with excellent drainage.',
          'Do not water immediately after repotting unless the plant type and root condition clearly need it. Restart with small watering only after the plant shows signs of stability.',
        ],
      },
      {
        heading: 'Prevention in Indian conditions',
        body: [
          'Root rot prevention is mostly about dry gaps, drainage and airflow. Use pots with holes, avoid dense soil, reduce watering during monsoon, and keep succulents away from repeated rain splash.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can succulent root rot be reversed?',
        answer: 'Early root rot can often be stopped by trimming damaged roots, drying the plant and repotting into a dry gritty mix. Advanced stem rot is harder to save.',
      },
      {
        question: 'Should I water after repotting a rotting succulent?',
        answer: 'Usually wait. Let cuts dry and let the plant stabilize before watering lightly.',
      },
      {
        question: 'Why do succulents rot in monsoon?',
        answer: 'High humidity, slow-drying soil, low airflow and repeated rain can keep roots wet for too long, which encourages rot.',
      },
    ],
    relatedHubSlugs: ['monsoon-succulent-care', 'succulents-in-india', 'indoor-succulent-care'],
  },
  {
    slug: 'buy-succulents-online-india',
    title: 'Buy Succulents Online in India',
    h1: 'Buy succulents online in India with safe plant delivery',
    metaDescription: 'Buy succulents online in India with care tips, packing guidance, delivery support and beginner-friendly picks from Rosary Plant House.',
    intro: 'Buying succulents online in India works best when the plant page clearly explains identity, light needs, watering, packing and after-delivery care. Rosary Plant House focuses on compact succulents, cactus plants and balcony-friendly varieties that can travel safely when ordered with realistic care expectations.',
    answer: 'To buy succulents online in India, choose verified plant pages with clear photos, care notes, price, availability, packing details and support. After delivery, keep the plant bright but shaded for recovery and water only after the mix is dry.',
    image: GUIDE_IMAGE_ASSETS.group,
    imageAlt: 'Mixed succulent collection for Rosary Plant House online plant buying guide',
    productFilters: {
      categories: ['Succulent', 'Echeveria', 'Sedum', 'Haworthia', 'Crassula', 'Jade', 'Aloe', 'Cactus'],
      keywords: ['buy succulent', 'succulent', 'echeveria', 'haworthia', 'sedum', 'crassula', 'jade', 'aloe', 'cactus'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'What to check before ordering',
        body: [
          'Look for plant identity, current availability, price, care guidance and a real product photo. Succulents vary in light and water tolerance, so a clear plant page helps you choose for a balcony, windowsill or bright indoor spot.',
          'Also check the shipping and support policy. Live plants need careful packing, dispatch timing and a simple way to report transit damage quickly.',
        ],
        bullets: [
          'Choose low water succulents if you travel often.',
          'Choose Haworthia or Aloe for bright shade and gentler light.',
          'Choose Echeveria, Sedum and cactus for brighter balcony conditions.',
        ],
      },
      {
        heading: 'After-delivery care',
        body: [
          'Unpack gently and keep the plant in bright shade for a short recovery period. Do not place a newly delivered succulent in harsh afternoon sun immediately.',
          'Avoid watering on a fixed schedule. Check the roots and potting mix first, then water only when the plant is ready and the mix can dry again.',
        ],
      },
      {
        heading: 'Best beginner choices',
        body: [
          'Jade, Crassula, Haworthia, Aloe, Sedum and many compact mixed succulents are good starting points for Indian homes. They reward bright light, drainage and patience more than daily attention.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Is it safe to buy succulents online in India?',
        answer: 'Yes, when plants are packed carefully, dispatched on suitable days and supported with clear after-delivery care instructions.',
      },
      {
        question: 'Do succulents need water immediately after delivery?',
        answer: 'Usually no. Let the plant recover in bright shade and water only after checking that the roots and mix are ready.',
      },
      {
        question: 'Which succulents are easiest to buy online?',
        answer: 'Jade, Crassula, Haworthia, Aloe, Sedum and compact hardy succulents are usually easier choices for beginners.',
      },
    ],
    relatedHubSlugs: ['succulents-in-india', 'low-water-balcony-plants', 'plant-delivery-delhi-ncr', 'plant-delivery-kolkata'],
  },
  {
    slug: 'plant-delivery-bangalore',
    title: 'Plant Delivery in Bangalore',
    h1: 'Plant delivery in Bangalore from Rosary Plant House',
    metaDescription: 'Plant delivery in Bangalore with dispatch details, live plant packing, ETA from dispatch, payment options and support from Rosary Plant House.',
    intro: 'Bangalore plant delivery is one of the smoother routes for Rosary Plant House because the expected delivery time is usually short after dispatch. The most important choices are selecting plants that suit balcony light, avoiding overwatering after delivery and reporting transit issues quickly if they occur.',
    answer: 'For Bangalore, Rosary Plant House lists the delivery ETA as 1-2 days from dispatch. Plants are dispatched after payment on the nearest Monday or Wednesday when payment is completed by the previous day.',
    image: GUIDE_IMAGE_ASSETS.delivery,
    imageAlt: 'Live plant packing setup for Rosary Plant House Bangalore delivery guide',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Jade', 'Crassula', 'Aloe', 'Haworthia', 'Indoor', 'Hanging'],
      keywords: ['bangalore', 'balcony', 'succulent', 'cactus', 'jade', 'aloe', 'indoor', 'hanging'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
      transit: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Delivery ETA and dispatch',
        body: [
          'The Bangalore ETA is 1-2 days from dispatch. Dispatch happens on Monday and Wednesday after payment, when payment is completed by the previous day.',
          'Because these are live plants, dispatch timing matters. The goal is to avoid unnecessary transit delays and keep plants packed for the shortest practical period.',
        ],
      },
      {
        heading: 'Best plants for Bangalore balconies',
        body: [
          'Covered Bangalore balconies often suit succulents, cactus, Jade, Crassula, Aloe, Haworthia and hanging plants when there is bright light and airflow.',
          'If your balcony receives harsh direct afternoon sun, introduce newly delivered plants gradually instead of moving them straight into the hottest spot.',
        ],
        table: {
          caption: 'Bengaluru apartment balcony exposures and plant matching',
          headers: ['Balcony Exposure', 'Light & Airflow', 'Best Plant Picks', 'Bengaluru Watering Note'],
          rows: [
            ['East-facing covered balcony', '3–4 hrs gentle morning sun, mild breeze', 'Echeveria, Sempervivum, Jade, Crassula, Sedum', 'Water every 7–10 days once gritty mix dries fully'],
            ['South / West high-rise balcony', 'Strong afternoon glare and dry wind', 'Columnar & flowering cacti, Aloe, hardy Agave-type rosettes', 'Acclimate over 7 days; check faster wind drying in summer'],
            ['Bright utility or window ledge', 'Filtered daylight without direct rain', 'Haworthia, Peperomia, Gasteria, Sansevieria', 'Water every 10–14 days; keep pot holes clear'],
            ['Open terrace edge (rain-exposed)', 'Full sky light plus monsoon showers', 'Hardy Sedum, Jade, cactus under rain overhang', 'Shift under cover during June–October wet spells'],
          ],
        },
      },
      {
        heading: 'Support after delivery',
        body: [
          'If transit damage happens, video is preferred and photos are also accepted. Damage should be reported on delivery day or the following day so support can be handled quickly.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How long does plant delivery to Bangalore take?',
        answer: 'The expected ETA is 1-2 days from dispatch.',
      },
      {
        question: 'Is cash on delivery available for Bangalore orders?',
        answer: 'No. Cash on delivery is not available; supported payment methods include GPay, PayTM, PhonePe and net banking.',
      },
      {
        question: 'Which plants are good for Bangalore balconies?',
        answer: 'Succulents, cactus plants, Jade, Crassula, Aloe, Haworthia and hanging plants can work well in bright covered balconies.',
      },
    ],
    relatedHubSlugs: ['online-plant-store-karnataka', 'best-online-plant-store-south-india', 'low-water-balcony-plants', 'hanging-plants-balcony'],
  },
  {
    slug: 'plant-delivery-chennai',
    title: 'Plant Delivery in Chennai',
    h1: 'Plant delivery in Chennai and Tamil Nadu',
    metaDescription: 'Plant delivery in Chennai with Tamil Nadu ETA, live plant packing, dispatch days, payment options and care tips for humid weather.',
    intro: 'Chennai plant delivery needs good packing and careful after-delivery watering because the city can be hot and humid. Succulents, cactus plants and balcony plants can still do well when they receive bright light, airflow and a soil mix that does not stay wet.',
    answer: 'For Chennai and Tamil Nadu, Rosary Plant House lists the delivery ETA as 1-2 days from dispatch. Keep new plants in bright shade first, then move them gradually to their final balcony or window spot.',
    image: GUIDE_IMAGE_ASSETS.delivery,
    imageAlt: 'Packed succulents and nursery supplies for Rosary Plant House Chennai delivery guide',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Aloe', 'Jade', 'Crassula', 'Haworthia', 'Indoor', 'Hanging'],
      keywords: ['chennai', 'tamil nadu', 'humidity', 'succulent', 'cactus', 'aloe', 'jade', 'balcony'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Tamil Nadu delivery timing',
        body: [
          'The Tamil Nadu ETA is 1-2 days from dispatch. Orders are dispatched on Monday and Wednesday after payment when payment is completed by the previous day.',
          'Shorter transit helps, but live plants still need a calm recovery period after arrival.',
        ],
      },
      {
        heading: 'Care in Chennai humidity',
        body: [
          'Humidity slows drying, so avoid daily watering. Use drainage holes, bright light and airflow so succulent and cactus roots do not stay wet.',
          'During rainy spells, keep plants away from direct rain splash and reduce watering until the potting mix dries properly.',
        ],
        table: {
          caption: 'Seasonal succulent & cactus care calendar for Chennai coastal homes',
          headers: ['Chennai Season', 'Weather Challenge', 'Balcony Placement', 'Watering & Soil Rule'],
          rows: [
            ['Apr–Jun (Agni Nakshatram summer)', '38–42°C heat with warm coastal breeze', 'Morning sun only; shade from harsh 12–4 PM glare', 'Deep soak once dry (every 6–9 days) in 65% gritty mix'],
            ['Jul–Sep (SW monsoon showers)', 'Warm muggy air and intermittent evening rain', 'Bright airy covered balcony with ceiling/cross breeze', 'Stretch gaps to 10–14 days; never leave water in saucers'],
            ['Oct–Dec (NE monsoon deluge)', 'Multi-day cyclones, 85%+ humidity, low sun', 'Dry inner balcony ledge shielded from wind-driven rain', 'Pause watering for 2–3 weeks if humid; clear dead leaves'],
            ['Jan–Mar (Mild coastal winter)', 'Pleasant 24–31°C sun and cleaner sea breeze', 'Brightest east or south balcony rail for compact growth', 'Best repotting window after bare-root Coonoor delivery'],
          ],
        },
      },
      {
        heading: 'Good Chennai plant choices',
        body: [
          'Aloe, Jade, Crassula, Haworthia, cactus and hardy succulents are practical choices for bright balconies. Indoor plants need a bright window or balcony door rather than a dark corner.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How long does plant delivery to Chennai take?',
        answer: 'The expected ETA for Chennai and Tamil Nadu is 1-2 days from dispatch.',
      },
      {
        question: 'How should I water succulents in Chennai?',
        answer: 'Water only after the mix dries. Humid weather slows drying, so daily watering is usually harmful.',
      },
      {
        question: 'Can cactus plants grow in Chennai?',
        answer: 'Yes, cactus plants can grow in bright, airy spots with gritty soil and protection from repeated rain.',
      },
    ],
    relatedHubSlugs: ['online-plant-store-tamil-nadu', 'best-online-plant-store-south-india', 'monsoon-succulent-care', 'cactus-care-india'],
  },
  {
    slug: 'low-maintenance-balcony-plants',
    title: 'Low Maintenance Balcony Plants in India',
    h1: 'Low maintenance balcony plants for Indian homes',
    metaDescription: 'Low maintenance balcony plants for India, including succulents, cacti, hanging plants, jade and aloe with simple care and watering tips.',
    intro: 'Low maintenance balcony plants should handle bright light, airflow and missed watering better than delicate foliage plants. For Indian homes, succulents, cactus plants, Jade, Aloe, Crassula, Sedum and selected hanging plants are practical choices when grown in draining pots.',
    answer: 'The best low maintenance balcony plants are succulents, cactus, Jade, Aloe, Crassula, Sedum, Haworthia, Sansevieria and hardy hanging plants. Give them drainage, bright light and water only when needed.',
    image: GUIDE_IMAGE_ASSETS.hanging,
    imageAlt: 'Hanging balcony plants for Rosary Plant House low maintenance plant guide',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Jade', 'Crassula', 'Aloe', 'Sedum', 'Haworthia', 'Sansevieria', 'Hanging'],
      keywords: ['low maintenance', 'balcony', 'succulent', 'cactus', 'jade', 'aloe', 'hanging', 'sansevieria'],
      watering: ['Low'],
      booleans: ['hanging'],
    },
    sections: [
      {
        heading: 'What low maintenance really means',
        body: [
          'Low maintenance does not mean no care. It means the plant can handle reasonable dry gaps, bright conditions and simple routines without daily watering or constant rescue.',
          'Drainage, pot size and placement matter as much as plant choice. A hardy plant can still fail in a pot that traps water.',
        ],
      },
      {
        heading: 'Best plant groups',
        body: [
          'Succulents and cacti are ideal for bright balconies. Jade, Crassula and Aloe are good for busy homes. Sansevieria and some hanging plants work where light is bright but filtered.',
        ],
      },
      {
        heading: 'Simple weekly routine',
        body: [
          'Check soil dryness, remove dead leaves, rotate pots for even light and water only the plants that are actually dry. During monsoon, check less with the watering can and more with your fingers.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Which balcony plants are easiest to maintain?',
        answer: 'Succulents, cactus, Jade, Aloe, Crassula, Sedum, Haworthia, Sansevieria and hardy hanging plants are among the easiest choices.',
      },
      {
        question: 'Do low maintenance balcony plants need daily water?',
        answer: 'No. Most low maintenance succulent and cactus plants prefer drying between watering sessions.',
      },
      {
        question: 'Can low maintenance plants survive monsoon?',
        answer: 'Yes, if they are protected from repeated rain, given airflow and kept in a fast-draining potting mix.',
      },
    ],
    relatedHubSlugs: ['low-water-balcony-plants', 'hanging-plants-balcony', 'monsoon-succulent-care'],
  },
  {
    slug: 'cactus-plants-online-india',
    title: 'Cactus Plants Online in India',
    h1: 'Buy cactus plants online in India',
    metaDescription: 'Buy cactus plants online in India with beginner care tips for light, soil, watering, monsoon protection and safe plant delivery.',
    intro: 'Cactus plants are strong visual plants for bright balconies, sunny windows and dry corners. Buying cactus plants online is easiest when you choose healthy, compact plants and understand that they need strong light, gritty soil and controlled watering after delivery.',
    answer: 'When buying cactus plants online in India, choose bright-light plants with clear photos, price, availability and care notes. Keep them in strong light, use gritty soil and protect them from repeated monsoon rain.',
    image: GUIDE_IMAGE_ASSETS.flowering,
    imageAlt: 'Flowering cactus selection for Rosary Plant House cactus plants online guide',
    productFilters: {
      categories: ['Cactus'],
      keywords: ['cactus', 'cacti', 'mammillaria', 'gymnocalycium', 'opuntia', 'cereus', 'flowering cactus'],
      watering: ['Low'],
      sunlight: ['High', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Choosing cactus plants online',
        body: [
          'Look for clear photos, a stable plant shape and notes about light and watering. Compact cactus plants are often easier to place on balconies, windowsills and shelf displays with enough light.',
        ],
      },
      {
        heading: 'Care after delivery',
        body: [
          'Unpack carefully and keep the cactus in bright shade first. Move it toward stronger light gradually. Water only after checking that the potting mix is dry and the plant is ready.',
        ],
      },
      {
        heading: 'Common cactus mistakes',
        body: [
          'The most common mistakes are dark placement, daily watering, decorative pots without drainage and leaving cactus plants exposed to repeated rain during monsoon.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can I buy cactus plants online for indoor use?',
        answer: 'Yes, but most cactus plants still need a very bright sunny window or balcony. Dark rooms are not suitable long term.',
      },
      {
        question: 'Do cactus plants need frequent watering?',
        answer: 'No. Cactus plants prefer deep but infrequent watering after the soil dries fully.',
      },
      {
        question: 'Are cactus plants good for beginners?',
        answer: 'Yes, if you can provide strong light, drainage and careful watering.',
      },
    ],
    relatedHubSlugs: ['cactus-care-india', 'buy-succulents-online-india', 'low-maintenance-balcony-plants'],
  },
  {
    slug: 'ceramic-pot-succulents',
    title: 'Ceramic Pot Succulents',
    h1: 'Ceramic pot succulents for gifts, desks and balconies',
    metaDescription: 'Ceramic pot succulents for gifts, desks and balconies, with tips on drainage, light, watering, styling and safe online ordering.',
    intro: 'Ceramic pot succulents look polished for gifts, desks, shelves and balcony corners. The main care point is drainage: succulents can look beautiful in ceramic pots, but the roots still need a fast-draining mix and careful watering.',
    answer: 'Ceramic pot succulents work best when the pot has drainage or is used as an outer cover. Choose compact succulents, keep them in bright light and water only after the mix dries.',
    image: GUIDE_IMAGE_ASSETS.ceramic,
    imageAlt: 'Ceramic pot succulents from Rosary Plant House for gifts and desks',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Echeveria', 'Haworthia', 'Crassula', 'Jade', 'Aloe'],
      keywords: ['ceramic', 'pot', 'gift', 'desk', 'succulent', 'cactus', 'echeveria', 'haworthia'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Pick the right ceramic pot',
        body: [
          'A ceramic pot with a drainage hole is safest. If the ceramic container has no hole, use it as a decorative outer pot and keep the plant in a draining inner pot.',
        ],
      },
      {
        heading: 'Best succulents for ceramic styling',
        body: [
          'Compact Echeveria, Haworthia, Crassula, Jade, Aloe and small cactus plants work well because they stay tidy and do not need large soil volume.',
        ],
      },
      {
        heading: 'Watering and placement',
        body: [
          'Place ceramic pot succulents in bright light and water carefully. Ceramic can hide trapped moisture, so check the inner mix before watering again.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can succulents grow in ceramic pots?',
        answer: 'Yes, if the pot has drainage or is used as an outer cover for a draining inner pot.',
      },
      {
        question: 'Are ceramic pot succulents good gifts?',
        answer: 'Yes. Compact succulents in neat ceramic pots make good gifts when the receiver gets simple light and watering instructions.',
      },
      {
        question: 'How often should ceramic pot succulents be watered?',
        answer: 'Water only after the mix dries. The exact gap depends on light, pot size, season and airflow.',
      },
    ],
    relatedHubSlugs: ['buy-succulents-online-india', 'indoor-succulent-care', 'low-maintenance-balcony-plants'],
  },
  {
    slug: 'hanging-plants-balcony',
    title: 'Hanging Plants for Balcony Gardens',
    h1: 'Hanging plants for Indian balcony gardens',
    metaDescription: 'Hanging plants for balcony gardens in India, with care tips for light, watering, airflow, trailing growth and online plant delivery.',
    intro: 'Hanging plants make balcony gardens feel fuller without using floor space. For Indian homes, the best hanging choices are plants that can handle airflow, bright filtered light and a watering routine that matches the season.',
    answer: 'Good hanging balcony plants include trailing succulents, Creeper types, Peperomia, selected foliage plants and hardy low-water plants. Use secure hooks, bright light, drainage and careful watering.',
    image: GUIDE_IMAGE_ASSETS.hanging,
    imageAlt: 'Trailing hanging balcony plants for Rosary Plant House balcony garden guide',
    productFilters: {
      categories: ['Hanging', 'Creeper', 'Peperomia', 'Succulent', 'Sedum'],
      keywords: ['hanging', 'trailing', 'creeper', 'balcony', 'peperomia', 'sedum', 'string'],
      booleans: ['hanging'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Choose plants by light',
        body: [
          'Bright covered balconies can support trailing succulents and Sedum types. Softer bright shade may suit Peperomia and some creeper-style plants better.',
        ],
      },
      {
        heading: 'Watering hanging pots',
        body: [
          'Hanging pots can dry faster in wind but slower during humid weather. Check the potting mix instead of following a fixed daily schedule.',
        ],
      },
      {
        heading: 'Safety and placement',
        body: [
          'Use secure hooks, avoid overloaded pots and place hanging plants where water does not drip onto electrical points or walkways. Rotate plants so trailing growth stays even.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Which hanging plants are good for balconies?',
        answer: 'Trailing succulents, Sedum, Creeper types, Peperomia and hardy foliage plants can work when matched to the balcony light.',
      },
      {
        question: 'Do hanging plants need more water?',
        answer: 'Sometimes they dry faster in wind, but watering still depends on soil dryness, pot size, season and plant type.',
      },
      {
        question: 'Can hanging succulents grow in India?',
        answer: 'Yes, if they get bright light, drainage, airflow and protection from long wet spells.',
      },
    ],
    relatedHubSlugs: ['low-maintenance-balcony-plants', 'low-water-balcony-plants', 'plant-delivery-bangalore'],
  },
  {
    slug: 'coonoor-plant-nursery',
    title: 'Coonoor Plant Nursery for Succulents and Cacti',
    h1: 'Coonoor plant nursery for succulents, cacti and indoor plants',
    metaDescription: 'Coonoor plant nursery guide for Rosary Plant House, covering succulents, cacti, indoor plants, online ordering, support and delivery.',
    intro: 'Rosary Plant House is a Coonoor nursery in The Nilgiris focused on succulents, cactus plants, indoor plants and practical care guidance. The nursery location helps connect online plant buyers with a real source, support channel and plant-specific advice.',
    answer: 'Rosary Plant House is located in Coonoor, The Nilgiris, Tamil Nadu, and sells succulents, cacti, indoor plants and balcony plants online with WhatsApp support and delivery policies.',
    image: GUIDE_IMAGE_ASSETS.group,
    imageAlt: 'Rosary Plant House Coonoor nursery bench with succulents and cactus plants',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Indoor', 'Hanging', 'Echeveria', 'Jade', 'Crassula', 'Aloe'],
      keywords: ['coonoor', 'nursery', 'nilgiris', 'succulent', 'cactus', 'indoor', 'balcony', 'plant house'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'What the nursery focuses on',
        body: [
          'The collection focuses on succulents, cacti, indoor plants, balcony plants and practical plant care. Product pages include plant identity, care notes and support details so buyers can choose with more confidence.',
        ],
      },
      {
        heading: 'Online ordering from Coonoor',
        body: [
          'Plants are dispatched after payment on Monday and Wednesday when payment is completed by the previous day. Delivery coverage includes all over South India and major cities in North India.',
        ],
      },
      {
        heading: 'Support and trust signals',
        body: [
          'WhatsApp support is available every day from 9 AM to 9 PM. Customer feedback, policy pages, guide pages and product care content help buyers understand what to expect before ordering.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Where is Rosary Plant House located?',
        answer: 'Rosary Plant House is located at Samayapuram, Alwarpet, Coonoor, The Nilgiris, Tamil Nadu.',
      },
      {
        question: 'What plants does the Coonoor nursery sell online?',
        answer: 'The catalogue focuses on succulents, cactus plants, indoor plants, balcony plants and hanging plants.',
      },
      {
        question: 'How can I contact Rosary Plant House?',
        answer: 'WhatsApp support is available every day from 9 AM to 9 PM at +91 79040 50237.',
      },
    ],
    relatedHubSlugs: ['buy-succulents-online-india', 'plant-delivery-bangalore', 'plant-delivery-chennai', 'coonoor-ooty-plant-nursery'],
  },
  {
    slug: 'lakshmi-kamal-care-india',
    title: 'Lakshmi Kamal Plant Care in India: Sempervivum Guide',
    h1: 'Lakshmi Kamal (Sempervivum) plant care and buying guide for India',
    metaDescription: 'Learn Lakshmi Kamal (Sempervivum) care in India: real plant identification, bright light, watering, monsoon protection & online Nilgiris nursery tips.',
    intro: 'Lakshmi Kamal is one of the most searched rosette succulents in India, valued both for its neat lotus-shaped leaves and its traditional gifting appeal. Because several lookalike succulents are sold under the same name, knowing how to identify true Sempervivum and match Indian light, soil and monsoon care helps keep your plant healthy year-round.',
    answer: 'True Lakshmi Kamal is usually a hardy Sempervivum (houseleek) rosette that forms tight layered leaves and multiplies through offsets. Keep it in bright filtered light or gentle morning sun, plant it in fast-draining gritty soil with a drainage hole, water only after the mix dries fully, and shield it from repeated monsoon rain.',
    image: GUIDE_IMAGE_ASSETS.group,
    imageAlt: 'Lakshmi Kamal Sempervivum rosette succulents at Rosary Plant House Coonoor nursery',
    productFilters: {
      categories: ['Succulent', 'Echeveria', 'Crassula', 'Haworthia', 'Sedum'],
      keywords: ['lakshmi kamal', 'lakshmi', 'dhan lakshmi', 'sempervivum', 'houseleek', 'rosette', 'crassula'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Identifying real Lakshmi Kamal vs lookalikes',
        body: [
          'In Indian nurseries, Lakshmi Kamal typically refers to Sempervivum tectorum or closely related Sempervivum houseleek hybrids with compact, symmetrical rosettes and slightly pointed, sometimes maroon-tipped leaves. Some sellers also label Echeveria or Crassula varieties under similar prosperity names, so always verify the botanical identity on the product page.',
          'Sempervivum forms tight clusters of offsets (chicks) around the mother rosette and feels slightly firmer and thinner-leaved than chunky Echeveria or Jade-type plants often marketed as Dhan Lakshmi.',
        ],
        bullets: [
          'Check the scientific name (Sempervivum) alongside the common name.',
          'Compare rosette leaf tips and offset clusters in real nursery photos.',
          'Use separate care for chunky Jade or Crassula plants vs Sempervivum rosettes.',
        ],
      },
      {
        heading: 'Sunlight, placement and home gifting tips',
        body: [
          'Although Lakshmi Kamal is frequently gifted for auspicious occasions and home corners, it is not a dark-room plant. Place it on a bright balcony, sunny east-facing window or airy terrace corner where it receives several hours of bright light or gentle morning sun.',
          'In hot Indian summers, filter harsh afternoon sun so the leaf tips do not scorch. In humid monsoon months, move the pot under bright cover with strong airflow so water never sits in the rosette.',
        ],
      },
      {
        heading: 'Watering, gritty soil and buying hills-grown plants',
        body: [
          'Use a loose, gritty succulent potting mix with coarse sand, perlite or pumice and a pot with a clear drainage hole. Soak the soil thoroughly, wait until it dries completely, and avoid overhead watering into the crown of the rosette.',
          'Hill-grown Sempervivum from Coonoor in The Nilgiris arrives acclimatized to bright airy conditions. Unpack gently, rest the plant in bright shade for a few days after delivery, and water only once the roots settle into your mix.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can Lakshmi Kamal grow indoors in India?',
        answer: 'Lakshmi Kamal grows best on a bright balcony or directly beside a sunny window. Keeping it on a dark shelf or closed indoor altar causes stretching, faded colour and root rot.',
      },
      {
        question: 'What is the difference between Lakshmi Kamal and Dhan Lakshmi?',
        answer: 'Lakshmi Kamal usually refers to a Sempervivum rosette succulent, whereas Dhan Lakshmi or Kuberakshi is commonly used in India for Crassula ovata (Jade plant) or thick-leaved succulents. Always check the botanical name before ordering.',
      },
      {
        question: 'How often should I water Lakshmi Kamal in Indian weather?',
        answer: 'Water deeply only after the gritty potting mix dries completely. In warm dry weather that may be every 7 to 10 days; during monsoon or humid conditions, stretch the gap much longer and keep the pot sheltered from rain.',
      },
      {
        question: 'Why are the lower leaves of my Lakshmi Kamal turning soft or yellow?',
        answer: 'Translucent, yellow or mushy lower leaves usually signal overwatering, poor drainage or water trapped inside the rosette. Stop watering, improve airflow and check the roots for rot.',
      },
    ],
    relatedHubSlugs: ['vishnu-kamal-kuberakshi-succulents-india', 'succulent-return-gifts-india', 'succulents-in-india', 'root-rot-succulent-care', 'monsoon-succulent-care'],
  },
  {
    slug: 'coonoor-ooty-plant-nursery',
    title: 'Ooty & Coonoor Plant Nursery: Nilgiris Succulents Guide',
    h1: 'Plant nursery in Coonoor & Ooty (The Nilgiris): succulents, cacti & online orders',
    metaDescription: 'Looking for a plant nursery in Ooty or Coonoor? Explore Nilgiris-grown succulents, cacti & indoor plants from Rosary Plant House with India delivery.',
    intro: 'Visitors exploring a plant nursery in Ooty or Coonoor often look for healthy, hills-grown succulents, flowering cacti and compact indoor plants that thrive well beyond the Nilgiris. Rosary Plant House in Samayapuram, Alwarpet, Coonoor grows and ships mountain-acclimated plants for local buyers and pan-India plant lovers.',
    answer: 'Rosary Plant House is a Nilgiris plant nursery in Coonoor (near Ooty), Tamil Nadu specialising in succulents, cacti, indoor plants and hanging balcony varieties. Shop online with Monday and Wednesday dispatch across South India and major North Indian cities, backed by daily WhatsApp support.',
    image: GUIDE_IMAGE_ASSETS.ceramic,
    imageAlt: 'Nilgiris succulents and cacti grown at Rosary Plant House near Ooty and Coonoor',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Echeveria', 'Jade', 'Haworthia', 'Aloe', 'Indoor', 'Hanging'],
      keywords: ['ooty', 'coonoor', 'nilgiri', 'nursery', 'succulent', 'cactus', 'echeveria', 'jade', 'haworthia'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Why Nilgiris-grown succulents and cacti stand out',
        body: [
          'Cooler nights, crisp mountain air and bright elevation light in Coonoor and Ooty help succulents and cacti build compact rosettes, stronger stems and vibrant natural colour compared with stretched, over-shaded stock.',
          'Before ordering to warmer plains such as Bangalore, Chennai, Hyderabad or Mumbai, follow a short bright-shade recovery period after unboxing so mountain-grown plants adjust comfortably to your local sun and humidity.',
        ],
        bullets: [
          'Compact rosette succulents: Echeveria, Sempervivum (Lakshmi Kamal), Haworthia and Sedum.',
          'Hardy balcony favourites: Jade, Crassula, Aloe, flowering cacti and trailing hanging plants.',
          'Botanical clarity: every public product page lists plant identity, pricing and care tips.',
        ],
      },
      {
        heading: 'Visiting Coonoor & ordering from Ooty or across India',
        body: [
          'Rosary Plant House is located at Samayapuram, Alwarpet, Coonoor, The Nilgiris, Tamil Nadu 643102 — convenient for anyone comparing plant nurseries around Coonoor and Ooty.',
          'If you cannot carry plants home during your Nilgiris trip, order directly online. Paid orders are packed safely for live transit and dispatched on Monday and Wednesday (when payment is completed by the previous day), reaching Tamil Nadu and Bangalore in roughly 1–2 days from dispatch, South India in 2–3 days and major North Indian cities in 4–5 days.',
        ],
      },
      {
        heading: 'Safe packing, payment and daily nursery support',
        body: [
          'Plants are carefully cushioned and prepared to minimise transit moisture and rot risk. Cash on delivery is not available; payments are accepted via GPay, PayTM, PhonePe and net banking.',
          'For plant recommendations, Ooty or Coonoor nursery directions, or post-delivery care questions, reach WhatsApp support every day from 9 AM to 9 PM at +91 79040 50237.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Is Rosary Plant House near Ooty?',
        answer: 'Yes. Rosary Plant House is located in Samayapuram, Alwarpet, Coonoor, The Nilgiris, Tamil Nadu 643102 — a short drive from Ooty in the Nilgiri hills.',
      },
      {
        question: 'Can I order Nilgiris nursery plants online instead of carrying them from Ooty?',
        answer: 'Yes. You can browse verified plant pages online, pay via UPI or net banking, and have your succulents, cacti and indoor plants dispatched safely on Monday or Wednesday.',
      },
      {
        question: 'Which cities can Rosary Plant House deliver to from Coonoor?',
        answer: 'Rosary Plant House ships all over South India and to major serviceable cities in North India, with typical delivery times of 1–2 days for Tamil Nadu and Bangalore, 2–3 days for South India and 4–5 days for other major cities from dispatch.',
      },
      {
        question: 'How do I care for Ooty or Coonoor succulents in warmer cities?',
        answer: 'Keep newly delivered plants in bright shade for a few days, pot them in fast-draining gritty soil, introduce morning sun gradually, and water only after the potting mix dries fully.',
      },
    ],
    relatedHubSlugs: ['coonoor-plant-nursery', 'best-online-plant-store-south-india', 'online-plant-store-tamil-nadu', 'online-plant-store-kerala'],
  },
  {
    slug: 'best-online-plant-store-south-india',
    title: 'Best Online Plant Store in South India: Nilgiris Grower Guide',
    h1: 'Best online plant store in South India: farm-direct Nilgiris succulents, cacti & indoor plants',
    metaDescription: 'Order farm-direct succulents, cacti & indoor plants from ₹49 across South India. Coonoor Nilgiris bare-root packing with 1–3 day delivery to TN, KA, KL, TS & AP.',
    intro: 'Choosing an online plant store in South India comes down to two things most buyers only discover after unboxing: whether the plants were hardened by an actual grower or resold from a dark city warehouse, and whether they travel dry enough to survive warm southern transit without stem rot. Grown in Coonoor, The Nilgiris (Tamil Nadu), our catalogue ships directly across Tamil Nadu, Karnataka, Kerala, Telangana, and Andhra Pradesh with varieties starting from ₹49.',
    answer: 'For buyers in South India, a farm-direct Nilgiris nursery beats national mega-store resellers on price (varieties from ₹49 vs ₹249+ wet-pot markups), transit speed (1–2 days to Bangalore and Tamil Nadu; 2–3 days across Kerala, Karnataka, Telangana, and Andhra Pradesh from Monday and Wednesday dispatch), and rot-safe bare-root packing.',
    image: GUIDE_IMAGE_ASSETS.group,
    imageAlt: 'Farm-direct Nilgiris succulents and cacti at Rosary Plant House for South India delivery',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Echeveria', 'Haworthia', 'Jade', 'Crassula', 'Aloe', 'Indoor', 'Hanging'],
      keywords: ['south india', 'succulent', 'cactus', 'echeveria', 'haworthia', 'jade', 'aloe', 'indoor', 'hanging'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Farm-direct Nilgiris nursery vs national mega-store resellers',
        body: [
          'Large pan-India plant aggregators price entry-level succulents at ₹249 to ₹399 because they bundle heavy plastic pots, saturated cocopeat, and multi-tier warehouse handling into every SKU. When a watered pot sits inside a sealed carton for five to seven days across warm highway hubs, wet soil steams around the root collar and triggers mushy translucent leaves before the box even reaches you.',
          'Shipping directly from Coonoor in The Nilgiris flips both economics and plant survival. Cool mountain nights and high-elevation light build compact rosettes and thick stems, while bare-root packing — wrapping dry roots in tissue, cotton, and light cocopeat — eliminates wet-pot rot and keeps individual varieties affordable from ₹49 onwards (no pot included unless specifically stated on the product page).',
        ],
        table: {
          caption: 'Comparing online plant buying options for South Indian homes',
          headers: ['Buying Factor', 'Nilgiris Farm-Direct (Coonoor)', 'National Mega-Store Reseller', 'Unlabelled Local Roadside Stall'],
          rows: [
            ['Starting plant price', 'From ₹49 per plant (recommend 5+ plants per parcel)', '₹249–₹499+ with bundled pot & aggregator markup', '₹100–₹250 depending on city seasonal stock'],
            ['Transit method & rot risk', 'Dry bare-root in tissue, cotton & cocopeat; minimal rot risk', 'Shipped in damp/wet nursery pots; high heat-steam rot risk', 'Potted in heavy red clay that compacts on balconies'],
            ['South India transit time', '1–2 days (TN & Bangalore); 2–3 days (KL, KA, TS, AP)', '4–8 days across multi-warehouse courier hubs', 'Same-day carry, limited to 5–10 common varieties'],
            ['Plant acclimation & ID', 'Nilgiris elevation-grown with verified botanical names', 'Polyhouse-forced foliage often stretched in dark storage', 'Rarely labelled by species or light requirement'],
            ['Post-delivery support', 'Direct grower WhatsApp (9 AM–9 PM daily) + damage policy', 'Ticket chatbot with generic watering templates', 'No after-sale replacement or care troubleshooting'],
          ],
        },
      },
      {
        heading: 'Dispatch schedule, South India ETAs, and bare-root unboxing',
        body: [
          'Every order is prepared fresh after payment and dispatched on the nearest Monday or Wednesday when payment is completed by the previous day. Avoiding late-week dispatch prevents live plants from sitting idle in Sunday courier sorting hubs.',
          'From Coonoor, parcels reach Tamil Nadu and Bangalore in 1–2 days from dispatch, wider Kerala, Karnataka, Telangana, and Andhra Pradesh in 2–3 days, and other serviceable major Indian cities in 4–5 days. DTDC is our default courier, while Speed Post or Professional Courier can be considered on request with delay risk handled by the customer.',
        ],
        bullets: [
          'Prepaid orders via GPay, PayTM, PhonePe, or net banking (cash on delivery is not available).',
          'A minimum of 5 plants is recommended so location-based delivery charges stay economical.',
          'Unbox into bright shade, pot into dry gritty mix, and wait 3–5 days before the first watering.',
        ],
      },
      {
        heading: 'Matching plants to South India’s coastal, plateau, and plains climates',
        body: [
          'South India spans four distinct growing environments within a two-day courier radius. Deccan plateau apartments in Bengaluru, Mysuru, and Hyderabad enjoy dry breezes that suit sun-loving Echeveria, Sempervivum, Sedum, and flowering cacti. Humid coastal belts in Chennai, Kochi, Mangaluru, and Visakhapatnam reward rain-sheltered Haworthia, Gasteria, Aloe, Jade, and gritty 65% mineral mixes.',
          'If any plant suffers genuine transit damage, record an unboxing video (preferred; photos are also accepted) on the delivery day or the following day. Transit-damaged plants are replaced with your next order, or refunded if you prefer.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Why are bare-root succulents safer to ship across South India than potted plants?',
        answer: 'Wet soil sealed inside a dark courier carton heats up in South Indian weather and rots fine succulent roots within 48 hours. Bare-root shipping wraps dry, rested roots in breathable tissue, cotton, and cocopeat where needed so plants arrive firm and ready for clean, fast-draining soil.',
      },
      {
        question: 'How fast does delivery reach Tamil Nadu, Karnataka, Kerala, Telangana, and Andhra Pradesh?',
        answer: 'From Monday and Wednesday dispatch (for orders paid by the previous day), expected delivery is 1–2 days for Bangalore and Tamil Nadu, and 2–3 days across Kerala, Karnataka, Telangana, and Andhra Pradesh.',
      },
      {
        question: 'Is cash on delivery (COD) available for South India plant orders?',
        answer: 'No, cash on delivery is not available because refused COD return parcels kill live plants in reverse transit. You can pay securely via GPay, PayTM, PhonePe, or net banking.',
      },
      {
        question: 'Do ₹49+ online plants come with pots?',
        answer: 'Plants are shipped bare-rooted without pots unless a pot is explicitly mentioned on that product listing. This keeps both plant pricing and parcel weight low while preventing cracked pots and wet-soil transit damage.',
      },
    ],
    relatedHubSlugs: ['online-plant-store-kerala', 'online-plant-store-tamil-nadu', 'online-plant-store-karnataka', 'plant-delivery-hyderabad', 'succulent-return-gifts-india'],
  },
  {
    slug: 'online-plant-store-kerala',
    title: 'Online Plant Store in Kerala: Monsoon-Safe Succulents & Cacti',
    h1: 'Online plant store for Kerala: Nilgiris succulents, cacti & indoor plants delivered in 2–3 days',
    metaDescription: 'Buy succulents, cacti & indoor plants online in Kerala from Coonoor (Nilgiris). Bare-root 2–3 day delivery to Kochi, Thiruvananthapuram, Kozhikode & Thrissur.',
    intro: 'Growing succulents and cacti in Kerala works reliably once you stop following North Indian or European care advice. Between the heavy Southwest monsoon (Edavappathi) from June to September and the Northeast monsoon (Thulavarsham) through October and November, Kerala homes experience months of 80–90% humidity where standard nursery red soil stays soggy for weeks. Shipping just across the Western Ghats from Coonoor in The Nilgiris, we deliver bare-root, mountain-hardened plants across Kerala in 2–3 days from dispatch.',
    answer: 'Rosary Plant House delivers Nilgiris-grown succulents, cacti, and indoor plants across Kerala — including Kochi, Thiruvananthapuram, Kozhikode, Thrissur, Kottayam, Palakkad, Kannur, and Kollam — in 2–3 days from Monday and Wednesday dispatch. Grow them on rain-sheltered verandahs or sit-outs in terracotta pots with 65–70% mineral grit.',
    image: GUIDE_IMAGE_ASSETS.delivery,
    imageAlt: 'Bare-root Nilgiris succulents packed at Rosary Plant House for Kerala monsoon-safe delivery',
    productFilters: {
      categories: ['Haworthia', 'Aloe', 'Jade', 'Crassula', 'Cactus', 'Succulent', 'Indoor', 'Hanging', 'Peperomia'],
      keywords: ['kerala', 'kochi', 'monsoon', 'haworthia', 'aloe', 'jade', 'peperomia', 'hanging', 'indoor'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Kerala delivery across Kochi, Thiruvananthapuram, Kozhikode & district towns',
        body: [
          'Because Coonoor sits right above the Nilgiri–Wayanad–Palakkad corridor, parcels dispatched on Monday and Wednesday (for payments completed by the previous day) reach Kerala addresses in 2–3 days from dispatch. We regularly serve apartment and independent-home growers in Kochi (Ernakulam), Thiruvananthapuram, Kozhikode, Thrissur, Kottayam, Palakkad, Kannur, and Kollam.',
          'DTDC is our default courier for fast urban and highway pin codes. For semi-urban panchayats or hillside towns where India Post has stronger last-mile reach, Speed Post or Professional Courier can be considered on request (with any courier delay risk handled by the customer). Cash on delivery is not available; orders are prepaid via GPay, PayTM, PhonePe, or net banking.',
        ],
      },
      {
        heading: 'Thriving through Edavappathi & Thulavarsham: verandah and sit-out horticulture',
        body: [
          'In Kerala, open courtyard rain is the number-one killer of rosette succulents. Instead of open terraces, use your covered sit-out, east-facing verandah parapet, or airy apartment balcony recessed behind a roof overhang where bright sky glare enters without wind-driven rain splash.',
          'Skip Kerala garden red earth (laterite loam) and pure cocopeat — both hold moisture during Edavappathi and Thulavarsham. Pot bare-root arrivals into unglazed terracotta or slotted plastic pots filled with 65–70% mineral grit (pumice, perlite, charcoal chips, or washed coarse river sand) and only 30–35% sifted compost or cocopeat.',
        ],
        table: {
          caption: 'Kerala micro-climate plant guide from coastal plains to the Palakkad Gap',
          headers: ['Kerala Zone & Cities', 'Humidity & Rain Profile', 'Recommended Varieties', 'Verandah & Potting Strategy'],
          rows: [
            ['Coastal belt (Kochi, Thiruvananthapuram, Kozhikode, Kollam, Kannur)', 'High year-round sea humidity + heavy Edavappathi rain', 'Haworthia, Aloe, Gasteria, Sansevieria, Peperomia, hardy cacti', '70% mineral grit in terracotta; bright sit-out away from sea-wind spray'],
            ['Central midlands (Thrissur, Kottayam, Pathanamthitta, Malappuram)', 'Dense monsoon cloud cover followed by warm humid sun breaks', 'Jade, Crassula, Haworthia, trailing Sedum, Gymnocalycium cacti', 'Raise pots on airy stands; pause watering 14–21 days during continuous rain'],
            ['Palakkad Gap & drier eastern belt (Palakkad, Chittur)', 'Breezier dry summer heat with shorter rain stagnation', 'Echeveria, Sempervivum, columnar cacti, Jade, Aloe', 'Morning sun with afternoon summer shade; 60% gritty succulent mix'],
          ],
        },
      },
      {
        heading: 'Bare-root unboxing and monsoon rot prevention in Kerala',
        body: [
          'Plants arrive bare-rooted (no pot unless stated), cushioned individually in dry tissue, cotton, and cocopeat as needed so humidity never festers inside the parcel. Unwrap every plant immediately on arrival, brush off loose packing fibres, and rest them on newspaper under a ceiling fan for a day before potting into dry gritty mix.',
          'If a parcel ever arrives with transit damage, share an unboxing video (preferred; photos also accepted) on the delivery day or the next day on WhatsApp (+91 79040 50237, 9 AM to 9 PM daily) for a replacement with your next order or a refund if required.',
        ],
        bullets: [
          'Never leave water trays under pots during June–November monsoon months.',
          'Clear dried lower leaves promptly so mealybugs and damp fungus find no hiding spots.',
          'Water only when a wooden skewer pushed deep into the pot comes out bone dry.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How many days does plant delivery take from Coonoor to Kerala?',
        answer: 'Delivery across Kerala typically takes 2–3 days from dispatch. Paid orders confirmed by Sunday or Tuesday are dispatched on Monday or Wednesday respectively.',
      },
      {
        question: 'Can I request India Post Speed Post for my Kerala pin code?',
        answer: 'DTDC is our default courier across Kerala, and Speed Post or Professional Courier can be considered on request if it serves your local post office better, with courier delay risk handled by the customer.',
      },
      {
        question: 'Which succulents survive Kerala’s heavy monsoon humidity best?',
        answer: 'Haworthia, Gasteria, ornamental Aloe, Jade (Crassula ovata), Sansevieria, Peperomia, and Gymnocalycium cacti handle Kerala humidity best when kept under a rain-sheltered sit-out or balcony in a 65–70% gritty terracotta pot.',
      },
      {
        question: 'Should I water bare-root plants right after they arrive in Kerala?',
        answer: 'No. Pot them into dry, gritty soil first and keep them in bright shade with good fan or breeze airflow for 4–5 days before giving a light first watering.',
      },
    ],
    relatedHubSlugs: ['best-online-plant-store-south-india', 'monsoon-succulent-care', 'root-rot-succulent-care', 'coonoor-ooty-plant-nursery'],
  },
  {
    slug: 'online-plant-store-tamil-nadu',
    title: 'Online Plant Store in Tamil Nadu: Nilgiris Nursery Delivery',
    h1: 'Online plant store in Tamil Nadu: Coonoor Nilgiris succulents, cacti & gift plants in 1–2 days',
    metaDescription: 'Shop Nilgiris-grown succulents, cacti & balcony plants online across Tamil Nadu. 1–2 day bare-root delivery from Coonoor to Chennai, Coimbatore, Madurai & Trichy.',
    intro: 'Ordering live plants inside Tamil Nadu from a Nilgiris nursery gives you the shortest transit window in the country — just 1–2 days from Coonoor down to the plains. Whether you are styling a humid sea-breeze balcony in Chennai, a breezy verandah in Coimbatore, or a sun-baked terrace edge in Madurai, Trichy, or Salem, mountain-grown succulents and cacti settle smoothly when matched to your district’s summer and Northeast monsoon rhythm.',
    answer: 'From our nursery in Coonoor (The Nilgiris), Rosary Plant House delivers bare-root succulents, cacti, and indoor plants across Tamil Nadu — including Chennai, Coimbatore, Madurai, Trichy, Salem, Erode, Tiruppur, Vellore, and Tirunelveli — in 1–2 days from Monday and Wednesday dispatch, with varieties starting at ₹49.',
    image: GUIDE_IMAGE_ASSETS.ceramic,
    imageAlt: 'Nilgiris succulents and gift-ready plants from Rosary Plant House for Tamil Nadu delivery',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Echeveria', 'Jade', 'Crassula', 'Aloe', 'Haworthia', 'Indoor', 'Hanging'],
      keywords: ['tamil nadu', 'chennai', 'coimbatore', 'coonoor', 'succulent', 'cactus', 'jade', 'aloe', 'gift'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: '1–2 day intra-state dispatch across Chennai, Coimbatore, Madurai & Trichy',
        body: [
          'Because Rosary Plant House grows and packs right in Samayapuram, Alwarpet, Coonoor (643102), intra-state Tamil Nadu parcels spend minimal hours on the road. Orders paid by Sunday or Tuesday leave on Monday or Wednesday via DTDC (with Speed Post or Professional Courier available on request at customer delay risk), reaching Coimbatore and the Kongu belt in 1–2 days and Chennai, Madurai, Trichy, Salem, Vellore, and Tirunelveli within 1–2 days.',
          'Plants travel bare-rooted in tissue, cotton, and cocopeat (no pot included unless mentioned) to prevent cracked planters and wet-soil rot. Payments are accepted via GPay, PayTM, PhonePe, and net banking; cash on delivery is not available.',
        ],
      },
      {
        heading: 'Micro-climate care: coastal Chennai vs Coimbatore foothills vs Madurai & Trichy heat',
        body: [
          'Tamil Nadu has three distinct succulent calendars. Coastal Chennai and Chengalpattu combine year-round humidity with heavy October–December Northeast monsoon cyclones, demanding airy covered balconies and fast-draining mineral grit. Coimbatore, Pollachi, and Erode enjoy milder Western Ghats breezes where rosette Echeveria and Sempervivum colour up vividly.',
          'Across interior plains such as Madurai, Trichy, Karur, Salem, and Tirunelveli, dry April–June Agni Nakshatram afternoons climb past 40°C. Give plants bright 7–11 AM morning sun and shield them from direct afternoon slab heat behind a 35–50% shade net or recessed east balcony wall.',
        ],
        table: {
          caption: 'Tamil Nadu regional climate guide & Coonoor delivery overview',
          headers: ['Tamil Nadu Region', 'Transit ETA', 'Best Nilgiris Plant Picks', 'Key Seasonal Adjustment'],
          rows: [
            ['Coastal Coromandel (Chennai, Tambaram, OMR, Thoothukudi)', '1–2 days', 'Haworthia, Aloe, Jade, Crassula, Gymnocalycium & Mammillaria cacti', 'Keep dry & rain-sheltered during Oct–Dec NE monsoon cyclones'],
            ['Kongu & Ghats foothills (Coimbatore, Tiruppur, Erode, Pollachi)', '1–2 days', 'Echeveria, Sempervivum (Lakshmi Kamal), Sedum, hanging succulents', 'Ideal year-round morning sun; water every 7–10 days in gritty mix'],
            ['Central & Southern plains (Madurai, Trichy, Salem, Vellore, Tirunelveli)', '1–2 days', 'Cacti, Jade, Aloe, Crassula, Sansevieria, hardy Sedum', 'Block harsh 12–4 PM summer glare; soak deeply once pot dries fully'],
          ],
        },
      },
      {
        heading: 'Live succulent Thamboolam & return gifts for Tamil Nadu weddings and housewarmings',
        body: [
          'Compact Nilgiris succulents, Jade (Kuberakshi), and Lakshmi Kamal rosettes are popular across Chennai, Coimbatore, and Madurai for eco-friendly wedding Thamboolam bags, Grahapravesam (housewarming) favours, and corporate desk gifts. Because bare-root plants start from ₹49, hosts can pair healthy mountain-grown rosettes with locally sourced terracotta or ceramic cups without paying ₹250+ per piece to city gift resellers.',
          'For multi-plant gifting advice or variety selection, message our Coonoor nursery team on WhatsApp (+91 79040 50237, 9 AM–9 PM daily) at least one dispatch cycle ahead so plants can settle for a few days before your event.',
        ],
        bullets: [
          'Order at least 5+ plants to make delivery charges economical across Tamil Nadu.',
          'Include a simple care tag advising guests to keep gifts by a bright window and water once a week.',
          'Report any rare transit damage with an unboxing video on delivery day or the next day for support.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How fast do plants reach Chennai, Coimbatore, and Madurai from Coonoor?',
        answer: 'Expected delivery across Tamil Nadu is 1–2 days from dispatch. Orders paid by the previous day are dispatched every Monday and Wednesday.',
      },
      {
        question: 'Can Nilgiris succulents survive hot summers in Madurai, Trichy, or Chennai?',
        answer: 'Yes, when acclimated in bright shade for 4–5 days after unboxing, potted in a gritty fast-draining mix, and given morning sun with afternoon shade during peak April–June summer heat.',
      },
      {
        question: 'Can I order bulk succulents for Thamboolam or return gifts in Tamil Nadu?',
        answer: 'Yes. Many Tamil Nadu buyers order bare-root compact succulents, Jade, and Haworthia from ₹49+ and pot them locally into small ceramic or terracotta planters for wedding and housewarming return gifts. Message us on WhatsApp to plan dispatch timing.',
      },
      {
        question: 'How do I protect balcony succulents during Tamil Nadu’s Oct–Dec Northeast monsoon?',
        answer: 'Shift pots back from balcony railings so cyclonic rain cannot soak the soil, remove saucers, ensure 60%+ mineral grit in the mix, and stretch watering gaps to 2–3 weeks during overcast humid spells.',
      },
    ],
    relatedHubSlugs: ['best-online-plant-store-south-india', 'plant-delivery-chennai', 'coonoor-ooty-plant-nursery', 'ceramic-pot-succulents'],
  },
  {
    slug: 'online-plant-store-karnataka',
    title: 'Online Plant Store in Karnataka: Nilgiris Succulents & Cacti',
    h1: 'Online plant store in Karnataka: 1–2 day Bengaluru & 2–3 day Mysuru, Mangaluru & Hubballi delivery',
    metaDescription: 'Buy Nilgiris-grown succulents, cacti & indoor plants online in Karnataka. Fast 1–2 day Bangalore & 2–3 day Mysuru, Mangaluru & Hubballi-Dharwad bare-root delivery.',
    intro: 'Karnataka offers some of India’s best succulent-growing weather on the southern plateau alongside some of its heaviest monsoon rainfall along the Karavali coast. Shipping directly down the Nilgiris–Mysuru highway from Coonoor, our bare-root succulents, cacti, and indoor plants reach Bengaluru in 1–2 days and Mysuru, Mangaluru, Udupi, Hubballi-Dharwad, Belagavi, and Shivamogga in 2–3 days from dispatch.',
    answer: 'Rosary Plant House ships farm-direct Nilgiris succulents, cacti, and balcony plants across Karnataka: 1–2 days from dispatch to Bengaluru, and 2–3 days across Mysuru, Mangaluru, Udupi, Hubballi-Dharwad, Belagavi, and Tumakuru on Monday and Wednesday dispatch cycles.',
    image: GUIDE_IMAGE_ASSETS.hanging,
    imageAlt: 'Balcony succulents and hanging plants from Rosary Plant House for Karnataka homes',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Echeveria', 'Jade', 'Crassula', 'Haworthia', 'Aloe', 'Hanging', 'Indoor'],
      keywords: ['karnataka', 'bangalore', 'bengaluru', 'balcony', 'succulent', 'cactus', 'echeveria', 'jade', 'hanging'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Fast Coonoor-to-Karnataka transit: Bengaluru, Mysuru, coastal & northern hubs',
        body: [
          'Coonoor sits just across the Nilgiris–Bandipur–Gundlupet border from southern Karnataka, allowing live parcels to bypass long multi-state air or rail delays. Paid orders completed by Sunday or Tuesday dispatch on Monday or Wednesday, arriving in Bengaluru within 1–2 days and across Mysuru, Mangaluru, Udupi, Hubballi-Dharwad, Belagavi, Shivamogga, Davanagere, and Kalaburagi in 2–3 days.',
          'DTDC handles standard deliveries, with Speed Post or Professional Courier considered on request for Malnad or semi-urban towns (delay risk handled by the customer). Every plant travels bare-rooted in dry tissue, cotton, and cocopeat — no pot unless stated — and orders are prepaid via GPay, PayTM, PhonePe, or net banking (no COD).',
        ],
      },
      {
        heading: 'Plateau balconies vs coastal Karavali rain vs North Karnataka dry heat',
        body: [
          'A single care routine will not work across all of Karnataka. High-rise apartment balconies in Bengaluru and garden verandahs in Mysuru enjoy mild nights (15–22°C) where rosette Echeveria, Sempervivum, trailing Sedum, and flowering cacti thrive year-round with simple rain cover.',
          'Along the Karavali coast in Mangaluru, Udupi, and Manipal, relentless June–September Konkan monsoon downpours require sheltered sit-outs, terracotta pots, and 70% mineral grit. Conversely, in Hubballi-Dharwad, Belagavi, Ballari, and Kalaburagi, dry summer heat rewards morning east-balcony light, afternoon shade, and deeper watering once pots dry completely.',
        ],
        table: {
          caption: 'Karnataka micro-climate care & delivery matrix from Coonoor',
          headers: ['Karnataka Zone & Cities', 'Delivery ETA', 'Top Nilgiris Varieties', 'Local Balcony & Soil Guidance'],
          rows: [
            ['Bengaluru high-rise & apartment balconies', '1–2 days', 'Echeveria, Sempervivum, Sedum, Jade, Haworthia, hanging strings', 'Great elevation breeze; watch windy upper-floor drying & Oct rain splash'],
            ['Mysuru, Mandya, Hassan & Southern Plateau', '2–3 days', 'Full rosette succulent range, flowering cacti, Crassula, Aloe', 'Bright east/south verandahs with 60% gritty mix give peak rosette colour'],
            ['Coastal Karavali (Mangaluru, Udupi, Manipal, Karwar)', '2–3 days', 'Haworthia, Gasteria, Aloe, Sansevieria, Peperomia, Gymnocalycium', 'Keep strictly under roof overhang in June–Sept; use 70% pumice/sand grit'],
            ['North Interior (Hubballi-Dharwad, Belagavi, Kalaburagi)', '2–3 days', 'Cacti, Jade, Aloe, Crassula, hardy Sedum', 'Morning sun up to 11:30 AM; shield from dry 38–41°C April–May afternoon glare'],
          ],
        },
      },
      {
        heading: 'Unboxing bare-root plants and nursery support for Karnataka buyers',
        body: [
          'Unpack your bare-root parcel promptly, rest plants in bright shade away from direct afternoon glass glare, and pot into a dry porous succulent mix. Wait 3–5 days before watering so tiny root hairs callous cleanly after transit.',
          'We recommend ordering at least 5 plants per box for economical shipping. Should any plant arrive damaged in transit, send an unboxing video (preferred; photos accepted) on delivery day or the following day via WhatsApp (+91 79040 50237, 9 AM–9 PM daily) for replacement with your next order or a refund.',
        ],
        bullets: [
          'Varieties start from ₹49 farm-direct with transparent botanical labels.',
          'High-floor Bengaluru balconies dry faster in Jan–Apr winds — test soil depth before watering.',
          'Keep coastal Mangaluru and Malnad pots off wet floor tiles to preserve bottom airflow.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How long does plant delivery take to Bengaluru vs Mysuru or Mangaluru?',
        answer: 'From Monday and Wednesday dispatch (for payments completed by the previous day), delivery takes 1–2 days to Bengaluru and 2–3 days to Mysuru, Mangaluru, Udupi, Hubballi-Dharwad, and wider Karnataka.',
      },
      {
        question: 'Why do Nilgiris succulents adapt so well to Bengaluru and Mysuru homes?',
        answer: 'Coonoor’s cool mountain nights and bright elevation sun produce compact, sturdy rosettes that transition very naturally to Bengaluru and Mysuru’s 750–920m plateau climate with minimal shock.',
      },
      {
        question: 'Can I grow succulents in coastal Mangaluru or Udupi?',
        answer: 'Yes. Choose humidity-tolerant Haworthia, Aloe, Gasteria, Jade, Peperomia, and hardy cacti, pot them in 70% mineral grit inside draining terracotta pots, and keep them on a rain-protected sit-out or balcony during the Southwest monsoon.',
      },
      {
        question: 'What payment methods are accepted for Karnataka orders?',
        answer: 'Orders can be paid via GPay, PayTM, PhonePe, or net banking. Cash on delivery is not available.',
      },
    ],
    relatedHubSlugs: ['best-online-plant-store-south-india', 'plant-delivery-bangalore', 'low-water-balcony-plants', 'monsoon-succulent-care'],
  },
  {
    slug: 'plant-delivery-hyderabad',
    title: 'Plant Delivery in Hyderabad & Secunderabad: Succulents & Cacti',
    h1: 'Plant delivery in Hyderabad & Secunderabad: Deccan heat & balcony succulent guide',
    metaDescription: 'Order Nilgiris-grown succulents & cacti online in Hyderabad and Secunderabad. 2–3 day bare-root delivery with 42°C Deccan summer heat & balcony care tips.',
    intro: 'Hyderabad and Secunderabad sit high on the dry Deccan plateau, where crisp winter mornings can drop near 13°C while April and May afternoons climb past 42°C with relentless wind across upper-floor apartments in Gachibowli, Kondapur, Madhapur, and Jubilee Hills. Ordering live succulents and cacti from our Coonoor nursery in The Nilgiris keeps transit short (2–3 days from dispatch) and eliminates wet-soil transit rot through dry bare-root packing.',
    answer: 'For Hyderabad and Secunderabad, Rosary Plant House ships bare-root Nilgiris succulents, cacti, and indoor plants in 2–3 days from Monday and Wednesday dispatch (for payments completed by the previous day). Match plants to your balcony orientation, pot into gritty mineral soil, and shield tender rosettes from harsh 12–4 PM Deccan summer glare.',
    image: GUIDE_IMAGE_ASSETS.delivery,
    imageAlt: 'Bare-root Nilgiris succulents packed for Hyderabad and Secunderabad delivery from Rosary Plant House',
    productFilters: {
      categories: ['Succulent', 'Cactus', 'Echeveria', 'Aloe', 'Jade', 'Crassula', 'Haworthia', 'Sedum'],
      keywords: ['hyderabad', 'deccan', 'balcony', 'succulent', 'cactus', 'echeveria', 'aloe', 'jade', 'haworthia'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Dispatch timing, bare-root packing & 2–3 day Hyderabad ETA',
        body: [
          'Every prepaid order confirmed by Sunday or Tuesday leaves Coonoor on Monday or Wednesday via DTDC (Speed Post or Professional Courier can be considered on request, with delay risk handled by the customer). Expected delivery across Hyderabad, Secunderabad, Gachibowli, Kondapur, Jubilee Hills, Banjara Hills, and Begumpet is 2–3 days from dispatch. Delivery charges are extra and depend on location; ordering 5 or more plants keeps per-plant shipping practical.',
          'All plants are sent bare-rooted in breathable tissue, cotton, and cocopeat depending on the plant — no pot is included unless explicitly stated on the product page. Cash on delivery is not available; supported payments are GPay, PayTM, PhonePe, and net banking. Report any transit damage on delivery day or the following day with video preferred (photos accepted). Transit-damaged plants are preferably replaced with your next order (refund available if needed); high transit risk plants and post-delivery care damage are excluded.',
        ],
      },
      {
        heading: 'High-rise balcony care across 42°C Deccan summers',
        body: [
          'Upper-floor glass-railed balconies in West Hyderabad (Gachibowli, Kondapur, Kokapet, Hitech City) amplify reflected heat and dry afternoon winds, while older shaded courtyards in Jubilee Hills and Secunderabad hold gentler morning light. Newly delivered Nilgiris plants need 4–5 days in bright shade before meeting direct Deccan sun.',
          'Use terracotta or breathable slotted pots filled with 60% mineral grit (pumice, perlite, or washed coarse sand) and 40% sifted compost/cocopeat so pots drain fast during July–September rains without baking roots dry in two days during May.',
        ],
        table: {
          caption: 'Hyderabad & Secunderabad balcony exposure and 42°C summer strategy',
          headers: ['Hyderabad Neighbourhood / Exposure', 'Heat & Wind Profile', 'Best Plant Picks', 'Summer Watering & Shade Rule'],
          rows: [
            ['West-facing high-rise (Gachibowli, Kondapur, Kokapet)', 'Harsh 1–5 PM sun + reflected concrete glare up to 42°C', 'Flowering & columnar cacti, Aloe, Agave-type rosettes, Jade', 'Add 35–50% shade cloth Apr–May; deep soak every 5–7 days once dry'],
            ['East-facing tower balconies (Madhapur, Banjara Hills)', '3–4 hrs clean morning sun, softer afternoon shade', 'Echeveria, Sempervivum, Sedum, Crassula, compact succulents', 'Prime Hyderabad spot; water every 7–9 days as top and mid-pot dry'],
            ['Tree-shaded verandahs (Jubilee Hills, Secunderabad)', 'Filtered canopy daylight with gentle air circulation', 'Haworthia, Gasteria, Peperomia, Sansevieria, trailing strings', 'Check skewer dryness; water every 10–14 days and avoid crown misting'],
            ['Open terrace parapets (all zones)', 'Full sky heat in summer + sudden July–Sept cloudbursts', 'Hardy cacti, mature Jade, drought-tough Sedum under overhang', 'Pull under roof cover during heavy late-evening Deccan thunderstorms'],
          ],
        },
      },
      {
        heading: 'Seasonal shift: October–February is Hyderabad’s golden succulent window',
        body: [
          'Dry, bright winter days between October and February with cool nights around 13–18°C bring out crisp pink and maroon leaf margins on Nilgiris Echeveria, Sempervivum, and Sedum. Plan major repotting or new online additions in this comfortable window whenever possible.',
          'Wait 3–4 days after potting dry bare-root arrivals before giving the first thorough soak. Reach WhatsApp support daily from 9 AM to 9 PM at +91 79040 50237 for plant pairing or after-delivery care checks.',
        ],
        bullets: [
          'Do not shift mountain-grown succulents straight onto a scorching west balcony on day one.',
          'Flush pots deeply rather than sprinkling a spoonful of water daily in summer heat.',
          'Pause watering for 10–14 days if overcast monsoon rain lingers over consecutive days.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How long does plant delivery take from Coonoor to Hyderabad and Secunderabad?',
        answer: 'Expected delivery is 2–3 days from dispatch. Orders paid by Sunday or Tuesday are dispatched on Monday or Wednesday via DTDC.',
      },
      {
        question: 'Can Nilgiris succulents survive 42°C summer heat in Gachibowli or Kondapur?',
        answer: 'Yes, provided they are acclimated in bright shade for 4–5 days after delivery, given gentle morning sun instead of exposed 12–4 PM west glare, and potted in a breathable gritty mix with deep infrequent watering.',
      },
      {
        question: 'Do plants come potted or with cash on delivery for Hyderabad orders?',
        answer: 'No. Plants travel bare-rooted without pots (unless stated on the product page) to prevent wet-soil rot. Cash on delivery is not available; pay via GPay, PayTM, PhonePe, or net banking.',
      },
      {
        question: 'What if a plant arrives damaged in Hyderabad transit?',
        answer: 'Report transit damage on delivery day or the following day via WhatsApp (+91 79040 50237) with an unboxing video preferred (photos accepted). Transit-damaged plants are preferably replaced with your next order (refund if needed); high transit risk plants and post-delivery care damage are excluded.',
      },
    ],
    relatedHubSlugs: ['best-online-plant-store-south-india', 'plant-delivery-bangalore', 'succulent-return-gifts-india', 'cactus-care-india'],
  },
  {
    slug: 'plant-delivery-mumbai',
    title: 'Plant Delivery in Mumbai, Navi Mumbai & Thane: Monsoon Guide',
    h1: 'Plant delivery in Mumbai, Navi Mumbai & Thane: sea-breeze flat & monsoon guide',
    metaDescription: 'Order bare-root succulents & cacti online in Mumbai, Navi Mumbai & Thane. 4–5 day Nilgiris delivery with sea-breeze grille & monsoon humidity care guide.',
    intro: 'Space-smart Mumbai, Navi Mumbai, and Thane apartments rely on compact window grilles, recessed French windows, and boxed balcony ledges bathed in salty Arabian Sea humidity. Wet-soil courier boxes fail badly on the 4–5 day route north from Coonoor, which is why dry bare-root packing is essential for keeping roots firm and rot-free across the Konkan transit corridor.',
    answer: 'Rosary Plant House delivers Nilgiris-grown bare-root succulents, cacti, and compact indoor plants to Mumbai, Navi Mumbai, and Thane in 4–5 days from Monday and Wednesday dispatch. Choose humidity-tolerant Haworthia, Gasteria, Aloe, Jade, and cacti in 70% mineral grit tucked safely behind rain-sheltered window grilles.',
    image: GUIDE_IMAGE_ASSETS.hanging,
    imageAlt: 'Compact balcony and window-grille succulents packed for Mumbai delivery from Rosary Plant House',
    productFilters: {
      categories: ['Haworthia', 'Aloe', 'Jade', 'Crassula', 'Cactus', 'Peperomia', 'Sansevieria', 'Succulent'],
      keywords: ['mumbai', 'monsoon', 'humidity', 'haworthia', 'aloe', 'jade', 'peperomia', 'indoor', 'balcony'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'How bare-root plants survive the 4–5 day Coonoor-to-Mumbai transit',
        body: [
          'For Mumbai, Navi Mumbai (Vashi, Kharghar, Panvel), and Thane, orders paid by the previous day dispatch every Monday and Wednesday with an expected ETA of 4–5 days from dispatch. DTDC is our default courier; Speed Post or Professional Courier can be considered on request with courier delay risk handled by the customer. Delivery charges are extra by location, and cash on delivery is not available (pay via GPay, PayTM, PhonePe, or net banking).',
          'Because plants travel bare-rooted in dry tissue, cotton, and cocopeat (no pot unless stated on the product page), they stay dormant rather than steaming in wet mud inside sorting hubs. On arrival, unwrap immediately, check roots in bright airy shade, pot into dry gritty mix, and wait 4–5 days before watering. If genuine transit damage occurs, report it on delivery day or the following day with video preferred (photos accepted) for replacement with your next order (refund if needed); high transit risk plants and post-delivery care damage are excluded.',
        ],
      },
      {
        heading: 'Window grilles, sea breeze & surviving heavy Southwest monsoon humidity',
        body: [
          'Mumbai’s June–September Southwest monsoon pushes humidity past 85–95% for weeks at a stretch. Even a sheltered Bandra, Andheri, Powai, or Vashi window grille absorbs sideways sea spray and monsoon mist, making standard nursery cocopeat and garden loam lethal for thick-leaved rosettes.',
          'Swap plastic outer trays for bare terracotta pots with wide drainage holes and use a fast-draining mix of 70% mineral grit (pumice, lava rock, coarse perlite, charcoal) with only 30% organic matter. Wipe salt haze gently off smooth-leaved plants once a month during dry winter spells rather than misting daily.',
        ],
        table: {
          caption: 'Mumbai, Navi Mumbai & Thane flat micro-climates & monsoon survival table',
          headers: ['Mumbai Flat Spot', 'Monsoon & Humidity Risk', 'Best Bare-Root Choices', 'Potting & Airflow Fix'],
          rows: [
            ['Coastal window grille (Colaba, Bandra, Juhu, Versova)', 'Salty breeze + driving sideways SW monsoon rain', 'Haworthia, Gasteria, Aloe, Sansevieria, Gymnocalycium cacti', 'Terracotta + 70% mineral grit; pull pots inward behind glass during squalls'],
            ['High-rise ledge (Lower Parel, Worli, Powai, Malad)', 'Strong gusty winds + bright humid glare', 'Compact Jade, Crassula, Peperomia, hardy Sedum', 'Anchor shallow pots securely; empty drip saucers immediately after watering'],
            ['Navi Mumbai & Thane east balconies (Vashi, Kharghar, Ghodbunder)', 'High rainfall, cooler Yeoor/hillside fog mornings', 'Haworthia, Aloe, Crassula, trailing Sedum, compact cacti', 'Raise pots on grill racks for bottom airflow; skip water 2–3 weeks in July'],
            ['Bright AC living room sill (no direct rain)', 'Lower airflow + cooler dry indoor air', 'Haworthia, Sansevieria, compact Aloe, ZZ/Peperomia picks', 'Right against the glass pane only; rotate weekly and water every 14–21 days'],
          ],
        },
      },
      {
        heading: 'Best ordering months for Mumbai collectors',
        body: [
          'November through March offers Mumbai’s safest, driest window for expanding a collection — lower humidity helps newly unboxed bare-root plants anchor fast and build vibrant colour before the rains arrive.',
          'For plant recommendations suited to your window direction, message WhatsApp support daily (9 AM–9 PM) at +91 79040 50237. Remember to check soil dryness deep inside the pot before every watering.',
        ],
        bullets: [
          'Avoid placing delicate powdery Echeveria on open rain-exposed Mumbai ledges in June–September.',
          'Run a room fan near indoor sills during heavy overcast monsoon weeks to deter stem fungus.',
          'Avoid misting succulents in coastal humidity; rely on deep dry-cycle watering instead.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can live succulents survive a 4–5 day courier trip from Coonoor to Mumbai?',
        answer: 'Yes. Dry bare-root packing in tissue, cotton, and cocopeat keeps roots rested and prevents the wet-soil steam rot that ruins potted plants during 4–5 day transit to Mumbai, Navi Mumbai, and Thane.',
      },
      {
        question: 'Which succulents handle Mumbai’s heavy Southwest monsoon best?',
        answer: 'Haworthia, Gasteria, ornamental Aloe, Jade (Crassula ovata), Sansevieria, Peperomia, and Gymnocalycium cacti tolerate coastal Mumbai humidity best when grown in 70% mineral grit inside rain-sheltered terracotta pots.',
      },
      {
        question: 'When are Mumbai orders dispatched and what payment methods work?',
        answer: 'Orders completed by the previous day dispatch every Monday and Wednesday via DTDC (Speed Post or Professional Courier optional at customer delay risk). Pay via GPay, PayTM, PhonePe, or net banking; COD is not available.',
      },
      {
        question: 'How does the transit damage policy work for 4–5 day Mumbai deliveries?',
        answer: 'Report transit damage on delivery day or the following day with an unboxing video preferred (photos accepted). Transit-damaged plants are preferably replaced with your next order (refund if needed); high transit risk plants and post-delivery care damage are excluded.',
      },
    ],
    relatedHubSlugs: ['plant-delivery-pune', 'plant-delivery-kolkata', 'monsoon-succulent-care', 'indoor-succulent-care'],
  },
  {
    slug: 'plant-delivery-pune',
    title: 'Plant Delivery in Pune & Pimpri-Chinchwad: Collector Guide',
    h1: 'Plant delivery in Pune & Pimpri-Chinchwad: dry plateau Echeveria & terrace guide',
    metaDescription: 'Buy Nilgiris-grown succulents & collector Echeveria online in Pune & Pimpri-Chinchwad. 4–5 day bare-root delivery with dry plateau terrace care tables.',
    intro: 'Pune and Pimpri-Chinchwad sit at roughly 560 m on the leeward Deccan plateau, giving local growers a dramatic advantage over humid coastal cities: crisp evening breezes, abundant morning sunshine, and relatively dry air for eight months of the year. That micro-climate lets collector Echeveria, Sempervivum, Graptoveria, and flowering cacti develop tight geometric rosettes and vivid stress colours when shipped bare-root from Coonoor.',
    answer: 'Rosary Plant House delivers bare-root Nilgiris succulents, collector Echeveria, and cacti to Pune and Pimpri-Chinchwad in 4–5 days from Monday and Wednesday dispatch. Grow rosettes on bright east or southeast terraces in 60% mineral grit, with light shade during hot April–May afternoons and rain cover during heavy Sahyadri monsoon spells.',
    image: GUIDE_IMAGE_ASSETS.ceramic,
    imageAlt: 'Collector Echeveria and rosette succulents for Pune and Pimpri-Chinchwad terrace gardens',
    productFilters: {
      categories: ['Echeveria', 'Succulent', 'Cactus', 'Sedum', 'Crassula', 'Jade', 'Haworthia'],
      keywords: ['pune', 'echeveria', 'sempervivum', 'succulent', 'cactus', 'balcony', 'terrace', 'collector'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Dispatch schedule & bare-root unboxing for Pune collectors',
        body: [
          'Orders paid by Sunday or Tuesday dispatch from Coonoor on Monday or Wednesday via DTDC (Speed Post or Professional Courier can be considered on request at customer delay risk), reaching Pune and Pimpri-Chinchwad (Baner, Wakad, Kothrud, Hadapsar, Viman Nagar, Aundh, and Hinjewadi) in 4–5 days from dispatch. Delivery charges are extra depending on location; cash on delivery is not available (pay via GPay, PayTM, PhonePe, or net banking).',
          'Plants arrive bare-rooted wrapped in dry tissue, cotton, and cocopeat — no pot is included unless stated on the product page. Settle dry rosettes in bright shade for 2–3 days after unboxing, pot into dry gritty mix, and water only after roots re-establish. Report transit damage on delivery day or the following day with video preferred (photos accepted); replacement is preferred with your next order (refund if needed), excluding high transit risk plants and post-delivery care damage.',
        ],
      },
      {
        heading: 'Collector Echeveria, shallow bowls & Pune plateau micro-climates',
        body: [
          'Unlike coastal Mumbai, Pune’s dry October–March mornings drop pleasantly cool (12–16°C), mimicking the night-time chill that keeps Nilgiris rosettes compact. Shallow wide terracotta bowls arranged with mixed Echeveria, Sempervivum, Sedum, and fine gravel top-dressing shine on east-facing terraces in Kothrud, Prabhat Road, Baner, and Aundh.',
          'The main watch-outs are Pune’s sharp March–May dry heat (up to 39–41°C) on west-facing glass towers in Hinjewadi or Kharadi, and brief but soaking July–August monsoon bursts spilling eastward from the Sahyadris.',
        ],
        table: {
          caption: 'Pune & Pimpri-Chinchwad collector succulent placement & seasonal care',
          headers: ['Pune Setting / Season', 'Micro-Climate Note', 'Top Collector Picks', 'Terrace & Bowl Care Rule'],
          rows: [
            ['East terrace / balcony (Kothrud, Aundh, Baner, Camp)', 'Clean morning sun + brisk evening plateau breeze', 'Echeveria, Sempervivum, Graptoveria, Sedum bowls', 'Ideal rosette zone; water bowls deeply every 7–10 days once dry'],
            ['West high-rise tower (Wakad, Hinjewadi, Kharadi)', 'Dry scorching 1–5 PM sun in Mar–May', 'Flowering cacti, Aloe, Jade, Crassula, hardy Sedum', 'Use 35% green/white shade net in Apr–May; protect pastel farina leaves'],
            ['Oct–Feb (Pune crisp winter)', 'Cool 12–16°C nights that intensify pink/blue stress colours', 'Full Echeveria, Sempervivum & rare rosette range', 'Best season to order bare-root & repot into 60% pumice/sand mix'],
            ['Jun–Sep (Sahyadri monsoon showers)', 'Intermittent heavy downpours + cooler overcast skies', 'Covered Echeveria, Haworthia, Gasteria, cacti', 'Pull bowls under slab overhang; tilt gently if rain pools inside crowns'],
          ],
        },
      },
      {
        heading: 'Building long-lived terrace bowls without wet-bottom rot',
        body: [
          'When planting multiple bare-root succulents together in a decorative bowl, pair plants with matching thirst levels — keep Echeveria and Sedum together rather than mixing thirsty foliage with desert cacti. Always leave 2 cm of airflow beneath the drainage hole using pot feet.',
          'Need help matching collector varieties for your terrace sunlight? Message WhatsApp support daily (9 AM–9 PM) at +91 79040 50237 before ordering.',
        ],
        bullets: [
          'Use a 60% mineral grit mix (pumice, cinder, perlite, or coarse washed sand) for terracotta bowls.',
          'Top-dress lightly with gravel only after the first watering confirms fast drainage.',
          'Blow out pooled rain droplets from tight Echeveria centres after surprise evening showers.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Why does Pune’s climate suit collector Echeveria so well?',
        answer: 'Pune’s dry plateau air, strong morning sun, and cool October–February nights mirror mountain conditions closely enough for Echeveria, Sempervivum, and Sedum to hold tight rosettes and vibrant colour with minimal stretching.',
      },
      {
        question: 'How long does delivery take from Coonoor to Pune and Pimpri-Chinchwad?',
        answer: 'Expected delivery is 4–5 days from dispatch. Paid orders completed by the previous day leave every Monday and Wednesday via DTDC.',
      },
      {
        question: 'Do bare-root Pune orders include pots or gravel?',
        answer: 'No. Plants ship bare-rooted in breathable tissue, cotton, and cocopeat with no pot included unless stated on the product listing.',
      },
      {
        question: 'How are transit-damaged plants handled for Pune orders?',
        answer: 'Share an unboxing video (preferred; photos accepted) on delivery day or the following day via WhatsApp (+91 79040 50237). Transit-damaged plants are preferably replaced with your next order (refund if needed); high transit risk plants and post-delivery care damage are excluded.',
      },
    ],
    relatedHubSlugs: ['plant-delivery-mumbai', 'plant-delivery-delhi-ncr', 'succulents-in-india', 'cactus-plants-online-india'],
  },
  {
    slug: 'plant-delivery-delhi-ncr',
    title: 'Plant Delivery in Delhi NCR: 45°C Summer & 5°C Winter Guide',
    h1: 'Plant delivery in New Delhi, Gurugram, Noida, Ghaziabad & Faridabad: 12-month extreme care guide',
    metaDescription: 'Order succulents & cacti online in Delhi, Gurugram, Noida, Ghaziabad & Faridabad. 4–5 day bare-root delivery with 45°C summer & 5°C winter care guide.',
    intro: 'Delhi NCR is India’s toughest seasonal rollercoaster for container plants: blistering 45°C dry loo winds in May–June, sticky July–August monsoon humidity, and icy 5°C winter fog mornings in December–January where pots stay cold and damp for weeks. Ordering dry bare-root succulents and cacti from Coonoor across the 4–5 day northern route keeps plants stable during transit — and following the 12-month calendar below keeps them thriving year-round across New Delhi, Gurugram, Noida, Ghaziabad, and Faridabad.',
    answer: 'Rosary Plant House delivers bare-root Nilgiris succulents, cacti, and indoor plants across New Delhi, Gurugram, Noida, Ghaziabad, and Faridabad in 4–5 days from Monday and Wednesday dispatch. Adjust placement seasonally across NCR’s three extremes: shade-net summer loo (45°C), rain-cover monsoon, and bright frost-free winter fog dormancy (5°C).',
    image: GUIDE_IMAGE_ASSETS.flowering,
    imageAlt: 'Hardy flowering cacti and succulents packed for Delhi NCR delivery from Rosary Plant House',
    productFilters: {
      categories: ['Cactus', 'Succulent', 'Jade', 'Crassula', 'Aloe', 'Haworthia', 'Echeveria', 'Sansevieria'],
      keywords: ['delhi', 'ncr', 'gurugram', 'noida', 'cactus', 'succulent', 'jade', 'aloe', 'winter', 'summer'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'NCR delivery timeline, bare-root packing & transit protection',
        body: [
          'For New Delhi, Gurugram, Noida, Greater Noida, Ghaziabad, and Faridabad, orders paid by Sunday or Tuesday leave Coonoor every Monday and Wednesday via DTDC (Speed Post or Professional Courier optional on request, with delay risk handled by the customer). Expected ETA is 4–5 days from dispatch, and delivery charges are extra depending on location (5+ plants recommended per parcel).',
          'Plants ship bare-rooted wrapped in dry tissue, cotton, and cocopeat — no pot unless stated on the product page. Cash on delivery is not available; pay via GPay, PayTM, PhonePe, or net banking. Note that during extreme 45°C heatwaves or cold snaps, unbox promptly indoors and keep plants bright but sheltered before potting. Report transit damage on delivery day or the following day with video preferred (photos accepted); replacement is preferred with your next order (refund if needed), excluding high transit risk plants and post-delivery care damage.',
        ],
      },
      {
        heading: '12-month Delhi NCR dual-extreme succulent & cactus calendar',
        body: [
          'Most NCR plant losses happen because growers water the same way in January’s 5°C fog and May’s 45°C loo. Match your watering, sunlight, and placement directly to the four real Delhi NCR seasons below rather than a fixed weekly reminder.',
          'Note that winter fog delays soil drying dramatically — a glazed ceramic pot watered on a foggy Gurugram or Noida balcony in January can stay chilled and wet for 25 days, inviting black stem rot even without rain.',
        ],
        table: {
          caption: '12-month succulent & cactus survival calendar for New Delhi, Gurugram, Noida, Ghaziabad & Faridabad',
          headers: ['NCR Season & Temp Range', 'Primary Stress Factor', 'Balcony / Terrace Placement', 'Watering & Soil Action'],
          rows: [
            ['Feb–Mar (Spring, 16–30°C)', 'Ideal mild sunshine & fast root recovery', 'Open bright east/south balconies (3–5 hrs gentle sun)', 'Prime ordering & repotting window; water every 7–10 days in 65% grit'],
            ['Apr–Jun (Summer loo, 38–45°C)', 'Scorching hot dry winds & afternoon parapet glare', '50% shade net or recessed morning-sun balcony ledge', 'Water early morning every 4–7 days as mix dries; never mist midday'],
            ['Jul–Sep (Monsoon, 28–36°C)', 'Humid sticky air + sudden heavy downpours', 'Covered airy balcony out of rain splash; elevate pots', 'Stretch gaps to 12–21 days; clear wet fallen leaves & watch mealybugs'],
            ['Oct–Nov (Post-monsoon, 18–32°C)', 'Crisp light, low humidity, clean breeze', 'Gradually return to full bright morning & early sun', 'Second best buying window; resume normal dry-cycle watering (8–12 days)'],
            ['Dec–Jan (Winter fog, 5–16°C)', 'Cold dew, frost risk, zero evaporation for weeks', 'Bright south window or frost-sheltered glass balcony', 'Near dormancy: water lightly once every 20–30 days only on sunny mornings'],
          ],
        },
      },
      {
        heading: 'Best hardy picks for Delhi NCR apartments and rooftops',
        body: [
          'First-time NCR buyers see highest year-round success with hardy cacti, Crassula ovata (Jade), Aloe varieties, Sansevieria, and Haworthia near bright sunny windows. Rosette Echeveria and Sempervivum reward dedicated balcony growers who run shade nets in May–June and shield pots from cold December dew.',
          'Message WhatsApp support daily (9 AM–9 PM) at +91 79040 50237 if you want help picking seasonal-tough plants for your Noida high-rise or South Delhi terrace.',
        ],
        bullets: [
          'Avoid ordering moisture-sensitive varieties during peak May heatwave weeks if courier hubs are congested.',
          'Swap dark glazed pots on open roofs for light-coloured terracotta to keep roots cooler in June.',
          'Never water succulents in late evening during January fog — always use a sunny late morning.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can plants from Coonoor survive the 4–5 day trip to Delhi, Gurugram, or Noida?',
        answer: 'Yes. Dry bare-root packing in tissue, cotton, and cocopeat keeps succulents and cacti stable across 4–5 day transit from Monday and Wednesday dispatch without wet-soil heat rot.',
      },
      {
        question: 'How often should I water succulents in Delhi NCR during 5°C winter fog?',
        answer: 'Keep plants nearly dormant from mid-December through January. Water lightly only once every 20 to 30 days on a bright sunny morning when the gritty soil is bone dry.',
      },
      {
        question: 'How do I protect succulents from the 45°C summer loo in NCR?',
        answer: 'Move pots out of direct 12–5 PM sun beneath a 50% shade net or recessed east wall, group terracotta pots together to shield roots from hot dry wind, and soak deeply early in the morning once dry.',
      },
      {
        question: 'Is cash on delivery available for Delhi NCR orders?',
        answer: 'No. Cash on delivery is not available; payments are accepted via GPay, PayTM, PhonePe, and net banking. Delivery charges are extra depending on location.',
      },
    ],
    relatedHubSlugs: ['cactus-care-india', 'buy-succulents-online-india', 'monsoon-succulent-care', 'plant-delivery-pune'],
  },
  {
    slug: 'plant-delivery-kolkata',
    title: 'Plant Delivery in Kolkata: Bare-Root Transit & Monsoon Guide',
    h1: 'Plant delivery in Kolkata: verified bare-root transit proof & humid Bengal monsoon guide',
    metaDescription: 'Buy bare-root succulents & cacti online in Kolkata from Coonoor. 4–5 day delivery backed by verified reviews, gritty monsoon soil & humidity care tips.',
    intro: 'Kolkata plant lovers face one of India’s most humid growing climates — sticky pre-monsoon heat, sudden Kalbaisakhi thunderstorms, and long July–September Gangetic monsoon spells. Yet Kolkata is also one of our most active repeat-buyer cities: customers consistently report healthy arrivals even after 3–4+ days in transit from Coonoor when plants travel dry bare-root and are potted straight into airy, gritty soil.',
    answer: 'For Kolkata, Rosary Plant House ships bare-root Nilgiris succulents, cacti, and indoor plants in 4–5 days from Monday and Wednesday dispatch (with real customer reviews recording 3–4 day arrivals). Use unglazed terracotta pots, rain-sheltered bright verandahs, and a 70–75% mineral-grit mix to beat humid Bengal monsoons.',
    image: GUIDE_IMAGE_ASSETS.group,
    imageAlt: 'Nilgiris succulents packed bare-root for Kolkata delivery from Rosary Plant House',
    productFilters: {
      categories: ['Haworthia', 'Aloe', 'Jade', 'Crassula', 'Cactus', 'Succulent', 'Peperomia', 'Sansevieria'],
      keywords: ['kolkata', 'monsoon', 'humidity', 'haworthia', 'aloe', 'jade', 'cactus', 'succulent', 'gritty'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Verified Kolkata bare-root transit & dispatch schedule',
        body: [
          'In our verified customer reviews, Sumana Mandal reported ordering 12 plants to Kolkata that arrived in 3–4 days with zero damage thanks to careful packing, while repeat buyer Ayan Banerjee noted ordering three separate times from Kolkata with consistently healthy plants and prompt dispatch. While transit times depend on courier routing, our standard policy ETA for Kolkata and other major serviceable Indian cities is 4–5 days from dispatch.',
          'Orders paid by Sunday or Tuesday leave Coonoor every Monday and Wednesday via DTDC (Speed Post or Professional Courier optional on request at customer delay risk). Plants ship bare-rooted in breathable tissue, cotton, and cocopeat — no pot unless stated on the product page. Cash on delivery is not available (GPay, PayTM, PhonePe, or net banking accepted), and delivery charges are extra by location. Report transit damage on delivery day or the following day with video preferred (photos accepted); replacement is preferred with your next order (refund if needed), excluding high transit risk plants and post-delivery care damage.',
        ],
      },
      {
        heading: 'Humid Bengal monsoon gritty-soil recipes for Kolkata homes',
        body: [
          'Kolkata’s heavy alluvial garden soil and dense cocopeat retain far too much moisture during humid Bengal summers and monsoon weeks. Whether you grow on a South Kolkata grille balcony, a Salt Lake terrace overhang, or a New Town high-rise ledge, fast drainage and airflow decide plant survival.',
          'Use unglazed terracotta pots or slotted orchid-style plastic pots with the ratios below so water rushes straight through within seconds and roots breathe even at 85% outdoor humidity.',
        ],
        table: {
          caption: 'Kolkata gritty-soil & watering guide for humid Bengal weather',
          headers: ['Plant Group', 'Mineral Grit : Organic Ratio', 'Recommended Kolkata Mix', 'Monsoon (Jun–Sep) Care'],
          rows: [
            ['Haworthia, Gasteria & Aloe', '70% grit : 30% organic', 'Pumice / cinder / perlite + charcoal chips + sifted leaf mould', 'Keep dry behind grille; water lightly every 14–21 days'],
            ['Rosette Echeveria & Sempervivum', '75% grit : 25% organic', 'Fine cinder/pumice + coarse river sand + minimal compost', 'Bright sheltered fan-airy spot; water bottom-only once bone dry'],
            ['Desert & flowering cacti', '80% grit : 20% organic', 'Lava rock / brick chips / pumice + coarse sand + pinch of neem cake', 'Strict Kalbaisakhi & monsoon rain cover; pause water 3+ weeks'],
            ['Jade, Crassula & Sansevieria', '65% grit : 35% organic', 'Cinder or perlite + brick grit + well-drained compost', 'Bright east balcony; wipe damp dust & skip water if soil feels cool'],
          ],
        },
      },
      {
        heading: 'Kolkata unboxing & winter golden season',
        body: [
          'After your 3–5 day bare-root parcel arrives in Kolkata, unwrap gently, rest plants under a ceiling fan on newspaper for a day to let packing moisture clear, and pot into completely dry gritty mix. Wait 4–5 days before giving the first light watering.',
          'Kolkata’s pleasant November–February winter (13–26°C, low humidity, gentle sunshine) is the finest time to build your collection and help bare-root arrivals establish strong roots ahead of April storms. Message WhatsApp support daily (9 AM–9 PM) at +91 79040 50237 for soil or variety advice.',
        ],
        bullets: [
          'Avoid red clay, heavy garden soil, and unmixed cocopeat anywhere in humid West Bengal.',
          'Keep terracotta pots on tile stands or wire racks so monsoon condensation never blocks drain holes.',
          'During multi-day Depression rain spells, run gentle cross-ventilation and hold all watering.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How long does plant delivery take from Coonoor to Kolkata?',
        answer: 'Our policy ETA for Kolkata and other major Indian cities is 4–5 days from Monday and Wednesday dispatch, though verified Kolkata buyers have reported arrivals in 3–4 days via DTDC.',
      },
      {
        question: 'What soil mix works best for succulents in Kolkata’s humidity?',
        answer: 'Use a fast-draining mix containing 70–80% mineral grit (cinder, pumice, perlite, brick chips, or washed coarse sand) and only 20–30% organic compost or leaf mould inside unglazed terracotta pots.',
      },
      {
        question: 'Do Kolkata orders come with pots or cash on delivery?',
        answer: 'No. Plants ship bare-rooted without pots (unless explicitly stated on the product page) to prevent transit rot. Cash on delivery is not available; pay via GPay, PayTM, PhonePe, or net banking.',
      },
      {
        question: 'What happens if a plant arrives damaged in Kolkata transit?',
        answer: 'Report transit damage on delivery day or the following day with video preferred (photos accepted). Transit-damaged plants are preferably replaced with your next order (refund if needed); high transit risk plants and post-delivery care damage are excluded.',
      },
    ],
    relatedHubSlugs: ['monsoon-succulent-care', 'root-rot-succulent-care', 'plant-delivery-mumbai', 'buy-succulents-online-india'],
  },
  {
    slug: 'vishnu-kamal-kuberakshi-succulents-india',
    topic: 'buying',
    title: 'Lakshmi Kamal vs Vishnu Kamal vs Kuberakshi: ID & Care Guide',
    h1: 'Lakshmi Kamal vs Vishnu Kamal vs Kuberakshi (Dhan Lakshmi): botanical ID & honest light guide',
    metaDescription: 'Compare Lakshmi Kamal, Vishnu Kamal & Kuberakshi (Dhan Lakshmi) succulents in India: botanical ID, rosette vs Jade care, and honest bright-light guide.',
    intro: 'Across Indian nurseries and online marketplaces, auspicious names like Lakshmi Kamal, Vishnu Kamal, Kuberakshi, and Dhan Lakshmi are used loosely — and often swapped between completely different plant families. Knowing the actual botanical identity helps you stop guessing, spot mislabelled lookalikes before ordering, and give each plant the bright light, gritty soil, and dry watering cycle it genuinely needs.',
    answer: 'Lakshmi Kamal usually refers to Sempervivum (compact houseleek rosettes), Vishnu Kamal is applied inconsistently to larger rosette succulents like Echeveria, Aeonium, or Graptoveria, and Kuberakshi / Dhan Lakshmi almost always refers to Crassula ovata (Jade plant) or thick-leaved Crassula species. None of them thrive in dark indoor puja rooms — all need bright window or balcony light.',
    image: GUIDE_IMAGE_ASSETS.group,
    imageAlt: 'Lakshmi Kamal, rosette succulents and Jade plants compared at Rosary Plant House',
    productFilters: {
      categories: ['Succulent', 'Echeveria', 'Crassula', 'Jade', 'Haworthia', 'Sedum'],
      keywords: ['lakshmi kamal', 'vishnu kamal', 'kuberakshi', 'dhan lakshmi', 'sempervivum', 'crassula', 'jade', 'rosette'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'Botanical identification: rosette succulents vs Jade plants',
        body: [
          'Traditional gifting names are wonderful culturally, but nurseries cannot change a plant’s biology. A thin-leaved Sempervivum rosette dries out differently and handles light differently from a woody-stemmed Crassula ovata (Jade) shrub — even when both sit on the same festive shelf.',
          'Always read the scientific genus on the product page before purchasing. If a listing shows only a Hindi or Tamil prosperity nickname without a clear nursery photo and genus name, ask for confirmation before ordering.',
        ],
        table: {
          caption: 'Lakshmi Kamal vs Vishnu Kamal vs Kuberakshi / Dhan Lakshmi identification & care table',
          headers: ['Indian Trade Name', 'Common Botanical Identity', 'Leaf & Stem Morphology', 'Honest Light Placement', 'Watering & Soil Rule'],
          rows: [
            ['Lakshmi Kamal', 'Sempervivum tectorum & houseleek hybrids', 'Tight lotus-like rosette, slightly pointed thin-firm leaves with maroon tips; clusters via offsets (chicks)', 'Bright east balcony or 3–4 hrs gentle morning sun; never dark altar shelves', '65% gritty mix; water deeply only when fully dry; avoid water pooling in crown'],
            ['Vishnu Kamal', 'Name used loosely for Echeveria, Aeonium, or Graptoveria rosettes', 'Often larger, plumper, spoon- or rounded-tip rosettes; smooth/powdery farina coating on some Echeveria', 'Very bright balcony or sunny morning windowsill; shade harsh 12–4 PM summer sun', '65–70% mineral grit; bottom-water or water soil edge to protect leaf farina'],
            ['Kuberakshi / Dhan Lakshmi', 'Crassula ovata (Jade plant) & closely related thick-leaf Crassula', 'Mini branching woody trunk with glossy, rounded coin-like succulent leaves (not a flat lotus rosette)', 'Bright filtered balcony light or directly next to a sunny window', '60% gritty mix; tolerates gentler indoor sills better than rosettes, still needs dry gaps'],
            ['Lookalikes to double-check', 'Portulacaria afra (Elephant bush) or Kalanchoe species', 'Smaller trailing/bushy stems or scalloped fleshy leaves sold under prosperity labels', 'Bright morning sun or airy covered terrace', 'Verify exact species before gifting; adjust water and frost protection to genus'],
          ],
        },
      },
      {
        heading: 'The honest bright-light rule for festive & auspicious gifting',
        body: [
          'The single biggest reason gifted Lakshmi Kamal, Vishnu Kamal, and Kuberakshi plants decline within a month is placement in a dark hall, office cubicle, or enclosed puja corner. Within two weeks of low light, lotus rosettes open wide, tilt sideways, stretch pale stems, and drop lower leaves at the first extra watering.',
          'Treat the plant as a bright-balcony or sunny-window companion. If a family tradition places it indoors for a housewarming (Gruhapravesham) or festival day, move it back to an airy, bright east window or covered balcony the very next morning so it stays compact and vibrant.',
        ],
      },
      {
        heading: 'Ordering Nilgiris-grown rosettes & Jade plants safely online',
        body: [
          'Rosary Plant House ships verified, mountain-hardened succulents from Coonoor (The Nilgiris) on Monday and Wednesday after prior-day payment (no COD; GPay, PayTM, PhonePe, or net banking). Expected delivery from dispatch is 1–2 days to Bangalore and Tamil Nadu, 2–3 days across Kerala, Karnataka, and South India, and 4–5 days to major Indian cities via DTDC (Speed Post or Professional Courier optional at customer delay risk).',
          'Plants arrive bare-rooted in tissue, cotton, and cocopeat (no pot unless stated on the product page), with delivery charges extra by location. Report transit damage on delivery day or the following day with video preferred (photos accepted); replacement is preferred with your next order (refund if needed), excluding high transit risk plants and post-delivery care damage. Reach WhatsApp support daily (9 AM–9 PM) at +91 79040 50237 to confirm current botanical varieties in stock.',
        ],
        bullets: [
          'Check real nursery photos for stem shape (woody coin-leaf trunk = Jade vs flat lotus rosette = Sempervivum/Echeveria).',
          'Never pour milk, kumkum water, or incense ash into succulent soil — it breeds fungal root rot fast.',
          'Repot bare-root arrivals into dry gritty mix and wait 3–5 days before the first watering.',
        ],
      },
    ],
    faqs: [
      {
        question: 'What is the real botanical difference between Lakshmi Kamal and Vishnu Kamal?',
        answer: 'Lakshmi Kamal usually refers to Sempervivum (compact houseleek rosettes with pointed tips and offsets), while Indian sellers use Vishnu Kamal inconsistently for larger rosette succulents such as Echeveria, Aeonium, or Graptoveria. Always verify the botanical genus and photos.',
      },
      {
        question: 'Is Kuberakshi (Dhan Lakshmi) the same as a Jade plant?',
        answer: 'In most Indian nurseries, yes — Kuberakshi and Dhan Lakshmi commonly refer to Crassula ovata (Jade plant) or a similar thick-leaved branching Crassula, not a lotus rosette succulent.',
      },
      {
        question: 'Can Lakshmi Kamal, Vishnu Kamal, or Kuberakshi grow in a dark puja room?',
        answer: 'No. None of these succulents can thrive long-term in darkness. Place them right beside a bright sunny window or on an airy covered balcony with gentle morning sun.',
      },
      {
        question: 'How should I care for newly delivered bare-root auspicious succulents?',
        answer: 'Unpack immediately into bright shade, pot into a gritty mix with drainage holes, and wait 3–5 days before watering deeply. Never let water pool inside rosette centres.',
      },
    ],
    relatedHubSlugs: ['lakshmi-kamal-care-india', 'succulent-return-gifts-india', 'succulents-in-india', 'root-rot-succulent-care'],
  },
  {
    slug: 'succulent-return-gifts-india',
    title: 'Live Succulent Return Gifts in India: Thamboolam & Bulk Guide',
    h1: 'Live succulent return gifts in India: wedding Thamboolam, Gruhapravesham & corporate bulk gifting guide',
    metaDescription: 'Order live succulent wedding Thamboolam, Gruhapravesham & corporate return gifts across Bengaluru, Chennai, Kochi, Coimbatore, Hyderabad & Indian metros.',
    intro: 'Live succulents have replaced plastic keepsakes and sugary favour boxes at South Indian weddings (Thamboolam), housewarmings (Gruhapravesham), baby showers, and corporate events across Bengaluru, Chennai, Kochi, Coimbatore, Hyderabad, Mumbai, Pune, and Delhi NCR. Ordering farm-direct bare-root plants from Coonoor starting from ₹49 lets hosts pair hardy, fresh Nilgiris plants with locally sourced ceramic or terracotta cups without paying ₹250+ per piece to city gift resellers.',
    answer: 'Plan bare-root succulent return gifts with Rosary Plant House 10–21 days ahead (at least 1–2 dispatch cycles before your potting buffer), depending on city transit ETA, via WhatsApp (+91 79040 50237). Plants ship bare-rooted (no pot unless explicitly stated) every Monday and Wednesday via DTDC: 1–2 days to Bengaluru, Coimbatore, and Tamil Nadu, 2–3 days to Kochi, Kerala, Karnataka, and Hyderabad, and 4–5 days to major metros.',
    image: GUIDE_IMAGE_ASSETS.ceramic,
    imageAlt: 'Live succulent wedding Thamboolam and corporate return gift ideas from Rosary Plant House',
    productFilters: {
      categories: ['Succulent', 'Jade', 'Crassula', 'Haworthia', 'Echeveria', 'Aloe', 'Cactus', 'Sedum'],
      keywords: ['return gift', 'gift', 'thamboolam', 'jade', 'haworthia', 'echeveria', 'succulent', 'lakshmi kamal', 'crassula'],
      watering: ['Low', 'Moderate/Medium', 'Moderate', 'Medium'],
    },
    sections: [
      {
        heading: 'City-by-city return gift planning & event lead times',
        body: [
          'Because bare-root plants need 2–4 calm days after arrival so hosts can pot them into local cups and tidy the soil top-dressing before guests take them home, always work backwards from your wedding, Gruhapravesham, or corporate desk-drop date.',
          'Orders completed by the previous day dispatch from Coonoor on Monday and Wednesday via DTDC (Speed Post or Professional Courier optional on request at customer delay risk). Delivery charges are extra and depend on location. Check live stock counts with us before finalising bulk quantities — mixed hardy selections are far easier to fulfil uniformly than a single rare collector species.',
        ],
        table: {
          caption: 'Live succulent return gift planning table across Indian wedding & corporate hubs',
          headers: ['Event City / Region', 'Dispatch-to-Arrival ETA', 'Best Hardy Gift Picks', 'Suggested Order Lead Time & Event Tip'],
          rows: [
            ['Bengaluru & Coimbatore', '1–2 days from dispatch', 'Echeveria, Sempervivum, Jade, Haworthia, Sedum', 'Order 10–14 days pre-event; ideal mild climate for desk & Thamboolam potting'],
            ['Chennai & wider Tamil Nadu', '1–2 days from dispatch', 'Haworthia, Jade (Kuberakshi), Aloe, hardy Crassula, cacti', 'Order 10–14 days pre-event; keep pre-potted trays in bright shaded hall'],
            ['Kochi & wider Kerala', '2–3 days from dispatch', 'Haworthia, Gasteria, Aloe, Jade, Peperomia', 'Order 2 weeks pre-event; pick monsoon-tough varieties & airy paper sleeves'],
            ['Hyderabad & Secunderabad', '2–3 days from dispatch', 'Jade, Aloe, Haworthia, compact cacti, hardy Crassula', 'Order 2 weeks pre-event; avoid parking potted trays in hot summer cars'],
            ['Mumbai, Pune, Delhi NCR & Kolkata', '4–5 days from dispatch', 'Low-risk Jade, Haworthia, Aloe, cacti & hardy succulents', 'Order 2.5–3 weeks pre-event; allow extra buffer for interstate courier hubs'],
          ],
        },
      },
      {
        heading: 'How bare-root bulk ordering works (honest pricing & pot expectations)',
        body: [
          'Every Rosary Plant House plant ships bare-rooted in breathable tissue, cotton, and cocopeat depending on the plant — no pot is included unless explicitly mentioned on that product page. That is actually an advantage for weddings and corporate gifting: you avoid broken ceramic planters in transit, pay dramatically lower parcel weight charges, and freely pick matching brass, terracotta, jute-wrapped, or ceramic cups from local wholesalers in your own city.',
          'Varieties start from ₹49 farm-direct (recommend at least 5+ plants for economical shipping). Note that cash on delivery is not available; orders are prepaid via GPay, PayTM, PhonePe, or net banking. Share any transit damage on delivery day or the following day with video preferred (photos accepted) — transit-damaged plants are preferably replaced with your next order (refund if needed), while high transit risk plants and post-delivery care damage are excluded.',
        ],
      },
      {
        heading: 'Three quick gifting rules your guests will appreciate',
        body: [
          'Choose resilient, forgiving species over fragile powdery rosettes if guests will carry Thamboolam bags inside cars, trains, or flights. Include a small printed card with three plain lines so even first-time plant owners keep their gift thriving.',
          'Message WhatsApp support daily (9 AM–9 PM) at +91 79040 50237 with your city, event date, and approximate plant count to confirm current nursery stock and the best Monday or Wednesday dispatch date.',
        ],
        bullets: [
          'Attach a simple care tag: "Bright window or balcony • Gritty soil with hole • Water only when dry."',
          'For Gruhapravesham favours, Jade (Kuberakshi) and hardy Haworthia handle varied home light best.',
          'Wait 3–4 days after local potting before watering trays, especially ahead of humid AC hall events.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Do succulent return gifts come with pots included?',
        answer: 'No. Plants are shipped bare-rooted in tissue, cotton, and cocopeat with no pot unless explicitly stated on the product listing. This prevents cracked pots in transit and lets hosts choose custom terracotta or ceramic planters locally.',
      },
      {
        question: 'How far ahead should I place a wedding Thamboolam or corporate bulk order?',
        answer: 'Plan 10–14 days ahead for Bengaluru, Coimbatore, and Chennai (1–2 day ETA), about 2 weeks ahead for Kochi and Hyderabad (2–3 day ETA), and 2.5–3 weeks ahead for Mumbai, Pune, Delhi NCR, and Kolkata (4–5 day ETA) so you have time to pot and settle plants calmly.',
      },
      {
        question: 'Which succulents travel best and survive longest as event return gifts?',
        answer: 'Jade (Crassula ovata / Kuberakshi), Haworthia, Aloe, Gasteria, hardy Crassula, and compact cacti handle transit and varied guest-home lighting better than fragile high-risk rosettes.',
      },
      {
        question: 'How do I check stock and book a bulk dispatch date?',
        answer: 'Message Rosary Plant House on WhatsApp (+91 79040 50237, daily 9 AM–9 PM) with your event date, delivery city, and preferred quantity. Payments are accepted via GPay, PayTM, PhonePe, or net banking; cash on delivery is not available.',
      },
    ],
    relatedHubSlugs: ['vishnu-kamal-kuberakshi-succulents-india', 'lakshmi-kamal-care-india', 'best-online-plant-store-south-india', 'ceramic-pot-succulents'],
  },
];

export const CONTENT_HUBS = Object.freeze(
  RAW_CONTENT_HUBS.map((hub) => Object.freeze({
    datePublished: DEFAULT_GUIDE_DATE_PUBLISHED,
    dateModified: DEFAULT_GUIDE_DATE_MODIFIED,
    ...hub,
  }))
);

export const GUIDES_INDEX_PATH = '/guides';

export function getContentHubImage(hub = {}) {
  return hub.image || GUIDE_IMAGE_ASSETS.group;
}

export function getContentHubImageAlt(hub = {}) {
  return hub.imageAlt || `${hub.title || 'Plant care guide'} from ${PRODUCT_SEO_SITE.name}`;
}

function normalizeText(value) {
  return String(value || '').trim().toLowerCase();
}

function slugToken(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeCareLevel(value) {
  const normalized = normalizeText(value);
  if (['med', 'medium', 'moderate'].includes(normalized)) return 'moderate/medium';
  return normalized;
}

function productSearchText(product = {}) {
  const override = getStorefrontIdentityOverride(product);
  // Exclude raw Firestore title/name/commonName/category for override plants so
  // old false names never influence content hub matching or leak via search text.
  if (override) {
    return [
      getProductDisplayName(product),
      getProductPublicCategory(product),
      product.seo?.slug,
      product.seo?.metaTitle,
      product.seo?.metaDescription,
      product.schema?.name,
      product.schema?.description,
      product.careGuide?.plantName,
      product.careGuide?.shortDescription,
      product.careGuide?.longDescription,
    ].filter(Boolean).join(' ').toLowerCase();
  }

  return [
    product.title,
    product.name,
    product.commonName,
    product.category,
    product.seo?.slug,
    product.seo?.metaTitle,
    product.seo?.metaDescription,
    product.schema?.name,
    product.schema?.description,
    product.careGuide?.plantName,
    product.careGuide?.shortDescription,
    product.careGuide?.longDescription,
  ].filter(Boolean).join(' ').toLowerCase();
}

function numericProductId(product = {}) {
  const id = Number.parseInt(String(product.id || '').replace(/\D+/g, ''), 10);
  return Number.isFinite(id) ? id : Number.MAX_SAFE_INTEGER;
}

export function getContentHubPath(hub = {}) {
  return hub?.slug ? `/guides/${hub.slug}` : '/guides';
}

export function getGuidesIndexCanonicalUrl(baseUrl = PRODUCT_SEO_SITE.url) {
  return `${baseUrl.replace(/\/$/, '')}${GUIDES_INDEX_PATH}`;
}

export function getContentHubCanonicalUrl(hub = {}, baseUrl = PRODUCT_SEO_SITE.url) {
  return `${baseUrl.replace(/\/$/, '')}${getContentHubPath(hub)}`;
}

export function getContentHubBySlug(slug) {
  const normalizedSlug = normalizeText(slug);
  return CONTENT_HUBS.find((hub) => hub.slug === normalizedSlug) || null;
}

const RELATED_CATEGORY_ALIASES = new Map([
  ...CATEGORIES.map((category) => [slugToken(category), category]),
  ['cacti', 'Cactus'],
  ['cactus-plant', 'Cactus'],
  ['jade-plant', 'Jade'],
  ['jade-plants', 'Jade'],
  ['succulents', 'Succulent'],
  ['haworthias', 'Haworthia'],
  ['echeverias', 'Echeveria'],
  ['crassulas', 'Crassula'],
  ['peperomias', 'Peperomia'],
  ['bergeranthus-species', 'Succulent'],
  ['chlorophytum', 'Indoor'],
  ['compact-aloe-cluster', 'Aloe'],
  ['dianthus', 'Others'],
  ['donkeys-tail', 'Sedum'],
  ['finger-jade', 'Jade'],
  ['gasteria', 'Succulent'],
  ['graptopetalum', 'Succulent'],
  ['hoodia', 'Succulent'],
  ['huernia-zebrina', 'Succulent'],
  ['hydrangea', 'Others'],
  ['kalanchoe', 'Succulent'],
  ['lapidaria', 'Succulent'],
  ['lifesaver-cactus', 'Succulent'],
  ['lithops', 'Succulent'],
  ['mammillaria', 'Cactus'],
  ['opuntia', 'Cactus'],
  ['peanut-cactus', 'Cactus'],
  ['philodendron', 'Indoor'],
  ['portulaca', 'Succulent'],
  ['sempervivum', 'Succulent'],
  ['string-of-necklace', 'Hanging'],
  ['string-of-necklaces', 'Hanging'],
  ['titanopsis', 'Succulent'],
  ['tradescantia', 'Creeper'],
  ['variegated-chlorophytum', 'Indoor'],
]);

const RELATED_CARE_GUIDE_ALIASES = new Map([
  ['succulent-care-guide', 'succulents-in-india'],
  ['succulent-care', 'succulents-in-india'],
  ['watering-succulents', 'succulents-in-india'],
  ['monsoon-succulent-care', 'monsoon-succulent-care'],
  ['balcony-succulent-care', 'low-water-balcony-plants'],
  ['indoor-plant-care', 'indoor-succulent-care'],
  ['indoor-succulent-care', 'indoor-succulent-care'],
  ['bright-indirect-light-plants', 'indoor-succulent-care'],
  ['bright-light-plants', 'low-water-balcony-plants'],
  ['balcony-plant-care', 'low-water-balcony-plants'],
  ['low-water-plants', 'low-water-balcony-plants'],
  ['cactus-care-guide', 'cactus-care-india'],
  ['cactus-and-mesemb-watering', 'cactus-care-india'],
  ['watering-cactus', 'cactus-care-india'],
  ['watering-indoor-plants', 'indoor-succulent-care'],
  ['echeveria-care-guide', 'succulents-in-india'],
  ['haworthia-care-guide', 'indoor-succulent-care'],
  ['jade-plant-care-guide', 'low-water-balcony-plants'],
  ['sunny-balcony-plants', 'low-water-balcony-plants'],
  ['trailing-succulent-care', 'hanging-plants-balcony'],
  ['trailing-plant-care', 'hanging-plants-balcony'],
  ['hanging-plant-care', 'hanging-plants-balcony'],
  ['hanging-plants', 'hanging-plants-balcony'],
  ['flowering-plant-care', 'cactus-plants-online-india'],
  ['vishnu-kamal', 'vishnu-kamal-kuberakshi-succulents-india'],
  ['kuberakshi', 'vishnu-kamal-kuberakshi-succulents-india'],
  ['dhan-lakshmi', 'vishnu-kamal-kuberakshi-succulents-india'],
  ['return-gifts', 'succulent-return-gifts-india'],
  ['thamboolam', 'succulent-return-gifts-india'],
]);

const RELATED_PROBLEM_GUIDE_ALIASES = new Map([
  ['succulent-root-rot', 'root-rot-succulent-care'],
  ['cactus-root-rot', 'root-rot-succulent-care'],
  ['root-rot', 'root-rot-succulent-care'],
  ['root-rot-guide', 'root-rot-succulent-care'],
  ['succulent-stem-rot', 'root-rot-succulent-care'],
  ['succulent-leaf-yellowing', 'root-rot-succulent-care'],
  ['yellow-leaves-guide', 'root-rot-succulent-care'],
  ['leaf-yellowing', 'root-rot-succulent-care'],
  ['succulent-leggy-growth', 'indoor-succulent-care'],
  ['leggy-growth', 'indoor-succulent-care'],
  ['succulent-sunburn', 'indoor-succulent-care'],
  ['cactus-sunburn', 'cactus-care-india'],
  ['succulent-leaf-drop', 'monsoon-succulent-care'],
  ['succulent-pests', 'monsoon-succulent-care'],
  ['cactus-pests', 'cactus-care-india'],
  ['indoor-plant-pests', 'indoor-succulent-care'],
  ['flower-drop-guide', 'cactus-plants-online-india'],
]);

function uniqueLinks(links) {
  const seen = new Set();
  return links.filter((link) => {
    if (!link?.path || seen.has(link.path)) return false;
    seen.add(link.path);
    return true;
  });
}

export function getRelatedProductLinks(product = {}, products = [], limit = 6) {
  const productId = String(product.id || '');
  const category = normalizeText(getProductPublicCategory(product));
  const subcategory = normalizeText(product.careGuide?.subcategory);
  const maxLinks = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 6;

  if (!productId || !category || maxLinks === 0 || !Array.isArray(products)) return [];

  const candidates = products
    .filter((candidate) => String(candidate?.id || '') !== productId)
    .filter(isSeoIndexable)
    .filter((candidate) => normalizeText(getProductPublicCategory(candidate)) === category)
    .map((candidate) => ({
      product: candidate,
      subcategoryMatch: Boolean(
        subcategory && normalizeText(candidate.careGuide?.subcategory) === subcategory
      ),
    }))
    .sort((left, right) => {
      if (left.subcategoryMatch !== right.subcategoryMatch) {
        return left.subcategoryMatch ? -1 : 1;
      }
      const numericDifference = numericProductId(left.product) - numericProductId(right.product);
      if (numericDifference !== 0) return numericDifference;
      return String(left.product.id).localeCompare(String(right.product.id));
    });

  return uniqueLinks(candidates.map(({ product: candidate }) => ({
    label: getProductDisplayName(candidate),
    path: getProductPath(candidate),
  }))).slice(0, maxLinks);
}

function resolveRelatedCategoryLink(value) {
  const token = slugToken(value);
  const tokenParts = token.split('-').filter(Boolean);
  const category = RELATED_CATEGORY_ALIASES.get(token) || CATEGORIES.find((candidate) => {
    const categoryToken = slugToken(candidate);
    return token === categoryToken || tokenParts.includes(categoryToken);
  });
  if (!category) return null;

  return {
    label: `${category} plants`,
    path: `/category/${encodeURIComponent(category)}`,
  };
}

function resolveRelatedGuideLink(value, aliases) {
  const token = slugToken(value);
  const slug = aliases.get(token) || token;
  const hub = getContentHubBySlug(slug);
  if (!hub) return null;

  return {
    label: hub.title,
    path: getContentHubPath(hub),
  };
}

function normalizeRelatedProductLink(link) {
  if (!link?.label || typeof link.path !== 'string' || !/^\/plant\//.test(link.path)) {
    return null;
  }

  const slugParam = link.path.replace(/^\/plant\//, '').replace(/\/.*$/, '');
  const id = extractProductIdFromParam(slugParam);
  const override = id ? getStorefrontIdentityOverride({ id }) : null;

  if (override) {
    // Replace stale generated seo.relatedProducts labels/paths for override
    // plants with the verified override display name and canonical path so old
    // false labels are never displayed.
    const verifiedProduct = {
      id,
      title: override.title,
      commonName: override.commonName,
    };
    return {
      label: getProductDisplayName(verifiedProduct),
      path: getProductPath(verifiedProduct),
    };
  }

  return link;
}

export function getProductRelatedSeoLinks(product = {}) {
  const seo = product.seo || {};
  const relatedProducts = Array.isArray(seo.relatedProducts) ? seo.relatedProducts : [];
  const relatedPlants = Array.isArray(seo.relatedPlants) ? seo.relatedPlants : [];
  const relatedCareGuides = Array.isArray(seo.relatedCareGuides) ? seo.relatedCareGuides : [];
  const relatedProblemGuides = Array.isArray(seo.relatedProblemGuides) ? seo.relatedProblemGuides : [];
  const careGuides = uniqueLinks(
    relatedCareGuides.map((guide) => resolveRelatedGuideLink(guide, RELATED_CARE_GUIDE_ALIASES)).filter(Boolean)
  );
  const problemGuides = uniqueLinks(
    relatedProblemGuides.map((guide) => resolveRelatedGuideLink(guide, RELATED_PROBLEM_GUIDE_ALIASES)).filter(Boolean)
  );

  return {
    products: uniqueLinks(relatedProducts.map(normalizeRelatedProductLink).filter(Boolean)),
    plants: uniqueLinks(relatedPlants.map(resolveRelatedCategoryLink).filter(Boolean)),
    careGuides,
    problemGuides,
    guides: uniqueLinks([...careGuides, ...problemGuides]),
  };
}

export function getRelatedContentHubs(hub = {}) {
  return (hub.relatedHubSlugs || [])
    .map(getContentHubBySlug)
    .filter(Boolean);
}

export function scoreProductForContentHub(hub = {}, product = {}) {
  const override = getStorefrontIdentityOverride(product);
  const filters = hub.productFilters || {};
  const category = normalizeText(override ? getProductPublicCategory(product) : product.category);
  const watering = normalizeCareLevel(product.watering || product.careGuide?.watering);
  const sunlight = normalizeCareLevel(product.sunlight || product.careGuide?.sunlight);
  const transit = normalizeCareLevel(product.transit);
  const text = productSearchText(product);
  let coreScore = 0;
  let secondaryScore = 0;

  if ((filters.categories || []).map(normalizeText).includes(category)) coreScore += 5;
  if ((filters.watering || []).map(normalizeCareLevel).includes(watering)) coreScore += 3;
  if ((filters.sunlight || []).map(normalizeCareLevel).includes(sunlight)) secondaryScore += 2;
  if ((filters.transit || []).map(normalizeCareLevel).includes(transit)) secondaryScore += 1;

  for (const flag of filters.booleans || []) {
    if (product[flag] === true) coreScore += 4;
  }

  for (const keyword of filters.keywords || []) {
    if (text.includes(normalizeText(keyword))) coreScore += 2;
  }

  return coreScore > 0 ? coreScore + secondaryScore : 0;
}

export function getContentHubProducts(hub = {}, products = [], { limit = 12 } = {}) {
  return products
    .filter(isSeoIndexable)
    .map((product) => ({
      product,
      score: scoreProductForContentHub(hub, product),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || numericProductId(a.product) - numericProductId(b.product))
    .slice(0, limit)
    .map((entry) => entry.product);
}

export function buildContentHubSchemaItems(hub = {}, { baseUrl = PRODUCT_SEO_SITE.url, products = [] } = {}) {
  const publicBase = baseUrl.replace(/\/$/, '');
  const canonicalUrl = getContentHubCanonicalUrl(hub, publicBase);
  const relatedHubs = getRelatedContentHubs(hub);

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: hub.title,
      description: hub.metaDescription,
      datePublished: hub.datePublished || DEFAULT_GUIDE_DATE_PUBLISHED,
      dateModified: hub.dateModified || DEFAULT_GUIDE_DATE_MODIFIED,
      mainEntityOfPage: canonicalUrl,
      author: {
        '@type': 'Organization',
        name: PRODUCT_SEO_SITE.name,
      },
      publisher: {
        '@type': 'Organization',
        name: PRODUCT_SEO_SITE.name,
      },
      image: getAbsoluteImageUrl(getContentHubImage(hub), publicBase),
      about: [hub.h1, ...(hub.productFilters?.categories || [])].filter(Boolean),
      articleSection: hub.sections?.map((section) => section.heading) || [],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: (hub.faqs || []).map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${hub.title} recommended plants`,
      itemListElement: products.map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: getProductDisplayName(product),
        url: getProductCanonicalUrl(product, publicBase),
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${publicBase}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Guides',
          item: getGuidesIndexCanonicalUrl(publicBase),
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: hub.title,
          item: canonicalUrl,
        },
      ],
    },
    relatedHubs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `${hub.title} related guides`,
          itemListElement: relatedHubs.map((relatedHub, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: relatedHub.title,
            url: getContentHubCanonicalUrl(relatedHub, publicBase),
          })),
        }
      : null,
  ].filter(Boolean);
}

/**
 * Editorial topics for the guide library.
 *
 * The hub records carry no topic field, so the label a guide wears — and the
 * filter chips above the list — are derived from the hub's own words. Both the
 * index and the article read this, so a guide can never be filed under one
 * topic in the list and another on its own page.
 */
export const GUIDE_TOPICS = Object.freeze([
  { id: 'watering', label: 'Watering', terms: ['water', 'soak'] },
  { id: 'monsoon', label: 'Monsoon', terms: ['monsoon', 'rain', 'humid'] },
  { id: 'pests', label: 'Pests', terms: ['pest', 'mealybug', 'fungus', 'fungal', 'insect'] },
  { id: 'beginners', label: 'Beginners', terms: ['beginner', 'low maintenance', 'easy', 'simple'] },
  { id: 'buying', label: 'Buying', terms: ['buy', 'ordering', 'price', 'choos', 'store', 'gift', 'return gift'] },
  {
    id: 'delivery',
    label: 'Delivery & Cities',
    terms: [
      'deliver',
      'dispatch',
      'packing',
      'transit',
      'shipping',
      'kerala',
      'tamil nadu',
      'karnataka',
      'south india',
      'bangalore',
      'bengaluru',
      'chennai',
      'hyderabad',
      'mumbai',
      'pune',
      'delhi',
      'kolkata',
      'kochi',
      'coimbatore',
    ],
  },
]);

function contentHubTopicText(hub = {}) {
  return [
    String(hub.slug || '').replace(/-/g, ' '),
    hub.title,
    hub.h1,
    hub.metaDescription,
    hub.answer,
    ...(hub.sections || []).flatMap((section) => [
      section.heading,
      section.table?.caption,
      ...(section.table?.headers || []),
      ...((section.table?.rows || []).flat()),
    ]),
    ...(hub.productFilters?.keywords || []),
  ].filter(Boolean).join(' ').toLowerCase();
}

function countTermHits(text, term) {
  return (text.match(new RegExp(`\\b${term}`, 'g')) || []).length;
}

/** The hub's topics, strongest signal first. Empty when nothing matches. */
export function getContentHubTopics(hub = {}) {
  const text = contentHubTopicText(hub);
  const matched = GUIDE_TOPICS
    .map((topic) => ({
      topic,
      score: topic.terms.reduce((total, term) => total + countTermHits(text, term), 0),
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.topic);

  if (hub?.topic) {
    const explicit = GUIDE_TOPICS.find((topic) => topic.id === hub.topic);
    if (explicit) {
      return [explicit, ...matched.filter((topic) => topic.id !== explicit.id)];
    }
  }

  return matched;
}

/** The single label a guide wears in the list and on its own page. */
export function getContentHubTopicLabel(hub = {}) {
  if (hub?.topicLabel) return hub.topicLabel;
  return getContentHubTopics(hub)[0]?.label || 'Care guide';
}

/** Reading time from the guide's own word count. */
export function estimateContentHubReadMinutes(hub = {}) {
  const words = [
    hub.intro,
    hub.answer,
    ...(hub.sections || []).flatMap((section) => [
      section.heading,
      ...(section.body || []),
      ...(section.bullets || []),
      section.table?.caption,
      ...(section.table?.headers || []),
      ...((section.table?.rows || []).flat()),
    ]),
    ...(hub.faqs || []).flatMap((faq) => [faq.question, faq.answer]),
  ].filter(Boolean).join(' ').split(/\s+/).filter(Boolean).length;

  return Math.max(3, Math.round(words / 200));
}
