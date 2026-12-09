import type { GalleryItem, Trip } from "./types";

// Sample content from reference-design.html. Only used when Supabase
// env vars are missing so the public site still renders in offline dev.

export const IMAGES = {
  hero: "https://images.unsplash.com/photo-1589182373726-e4f658ab50f0?auto=format&fit=crop&w=1800&q=80",
  hunza: "https://images.unsplash.com/photo-1586348943529-beaae6c28db9?auto=format&fit=crop&w=900&q=80",
  skardu: "https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=900&q=80",
  fairy: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
  swat: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
  margalla: "https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80",
  mushkpuri: "https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=900&q=80",
  miranjani: "https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5?auto=format&fit=crop&w=900&q=80",
  makra: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80",
};

const created = "2026-11-01T00:00:00.000Z";

export const FALLBACK_TRIPS: Trip[] = [
  {
    id: "hunza-autumn", slug: "hunza-autumn", type: "tour",
    title: "Hunza & Attabad Autumn Expedition", region: "Gilgit-Baltistan", days: 5, difficulty: "Easy",
    date_label: "Dec 12 – 16", start_date: "2026-12-12", seats_left: 4, total_seats: 16,
    pkr_price: 24500, old_pkr_price: 28000, image_url: IMAGES.hunza,
    summary: "Golden poplar valleys, Passu Cones sunrise, Hussaini Suspension Bridge, and lakeside glamping at Attabad.",
    itinerary: [
      "Day 1: Departure from Islamabad via Karakoram Highway, night stay in Chilas.",
      "Day 2: Drive to Karimabad, sunset at Eagle's Nest viewpoint.",
      "Day 3: Attabad Lake boating, Passu Cones, and Hussaini Bridge walk.",
      "Day 4: Khunjerab Pass excursion & Altit Fort heritage walk.",
      "Day 5: Return journey via Babusar / KKH to Islamabad.",
    ],
    includes: ["4x4 & Coaster Transport", "3-Star Boutique Hotels", "Daily Breakfast & Dinner", "Certified Mountain Guide"],
    is_published: true, created_at: created,
  },
  {
    id: "skardu-shangrila", slug: "skardu-shangrila", type: "tour",
    title: "Skardu, Deosai & Cold Desert", region: "Gilgit-Baltistan", days: 6, difficulty: "Moderate",
    date_label: "Dec 19 – 24", start_date: "2026-12-19", seats_left: 3, total_seats: 14,
    pkr_price: 31000, old_pkr_price: 35500, image_url: IMAGES.skardu,
    summary: "Explore Lower & Upper Kachura Lakes, Sarfaranga Cold Desert dunes, Shigar Fort, and Mantokha Waterfall.",
    itinerary: [
      "Day 1: Evening departure from Islamabad / Lahore.",
      "Day 2: Scenic Indus River gorge drive into Skardu Valley.",
      "Day 3: Upper Kachura hike & Shangrila lakeside walk.",
      "Day 4: Shigar Valley, Amburiq Mosque & Sarfaranga sand dunes.",
      "Day 5: Basho Valley pine forest jeep safari & bonfire.",
      "Day 6: Return arrival in Islamabad.",
    ],
    includes: ["Dedicated Transport & 4x4 Jeeps", "Standard Twin-Sharing Rooms", "Breakfast & Dinner", "First Aid & Sat-Comms"],
    is_published: true, created_at: created,
  },
  {
    id: "fairy-meadows", slug: "fairy-meadows", type: "tour",
    title: "Fairy Meadows & Nanga Parbat Base", region: "Diamer", days: 4, difficulty: "Challenging",
    date_label: "Dec 26 – 29", start_date: "2026-12-26", seats_left: 6, total_seats: 12,
    pkr_price: 22500, old_pkr_price: 25000, image_url: IMAGES.fairy,
    summary: "Thrilling Raikot jeep track followed by a 3-hour pine forest trek facing the Rupal & Raikot walls of Nanga Parbat.",
    itinerary: [
      "Day 1: Overnight drive from Islamabad to Raikot Bridge.",
      "Day 2: 4x4 jeep to Tattu village & 3-hour trek to Fairy Meadows wooden huts.",
      "Day 3: Guided day hike to Beyal Camp & Nanga Parbat Viewpoint.",
      "Day 4: Descend to Tattu and drive back to Islamabad.",
    ],
    includes: ["Raikot 4x4 Jeeps", "Wooden Huts & Camping Gear", "All Meals on Mountain", "Lead Trekking Guide"],
    is_published: true, created_at: created,
  },
  {
    id: "trail-5-margalla", slug: "trail-5-margalla", type: "hike",
    title: "Margalla Trail 5 Sunrise Ridge", region: "Islamabad", days: 1, difficulty: "Easy",
    date_label: "This Saturday · 6:30 AM", start_date: "2026-11-28", seats_left: 5, total_seats: 20,
    pkr_price: 2200, old_pkr_price: 2800, image_url: IMAGES.margalla,
    summary: "Stream crossings, shaded oak canopy, and panoramic views over Rawal Lake from Pir Sohawa ridge.",
    itinerary: [
      "06:30 AM: Meetup at Trail 5 Parking & warm-up briefing.",
      "07:00 AM: Ascent along the mountain stream to main viewpoint.",
      "09:15 AM: Summit breakfast & group photography at Pir Sohawa.",
      "11:30 AM: Descent via ridge loop back to Trail 5 base.",
    ],
    includes: ["Trail Breakfast & Chai", "Lead & Sweep Guides", "First-Aid Kit", "Photography Coverage"],
    is_published: true, created_at: created,
  },
  {
    id: "mushkpuri-top", slug: "mushkpuri-top", type: "hike",
    title: "Mushkpuri Top Pine Loop", region: "Galiyat", days: 1, difficulty: "Moderate",
    date_label: "This Sunday · 7:00 AM", start_date: "2026-11-29", seats_left: 7, total_seats: 18,
    pkr_price: 4500, old_pkr_price: 5200, image_url: IMAGES.mushkpuri,
    summary: "Classic 9,200 ft Galiyat summit through dense cedar forests starting from Dunga Gali and descending to Nathiagali.",
    itinerary: [
      "07:00 AM: Departure from Islamabad (F-7 Markaz).",
      "09:30 AM: Start trek from Dunga Gali Pipeline Track.",
      "11:30 AM: Summit Mushkpuri Top (2,800m) with Kashmir valley views.",
      "03:30 PM: Lunch in Nathiagali & return drive.",
    ],
    includes: ["AC Coaster from Islamabad", "Hot Lunch & Refreshments", "Forest Entry Tickets", "Certified Hike Leaders"],
    is_published: true, created_at: created,
  },
  {
    id: "miranjani-summit", slug: "miranjani-summit", type: "hike",
    title: "Miranjani Summit (9,816 ft)", region: "Galiyat", days: 1, difficulty: "Challenging",
    date_label: "Next Saturday · 6:30 AM", start_date: "2026-12-05", seats_left: 4, total_seats: 15,
    pkr_price: 4900, old_pkr_price: 5600, image_url: IMAGES.miranjani,
    summary: "Highest peak in the Galiyat range offering clear-day views of Nanga Parbat and Tarbela Dam.",
    itinerary: [
      "06:30 AM: Departure from Islamabad.",
      "09:15 AM: Trek start from Governor's House gate, Nathiagali.",
      "12:00 PM: Reach Miranjani summit cairn & meadow rest.",
      "04:00 PM: Post-hike meal & return to Islamabad.",
    ],
    includes: ["Round-trip Transport", "Summit Snacks & Lunch", "Pace-Matched Guides", "Emergency Oxygen & Kit"],
    is_published: true, created_at: created,
  },
];

export const FALLBACK_GALLERY: GalleryItem[] = [
  { id: "g1", image_url: IMAGES.hunza, title: "Passu Cones at First Light", location_label: "Upper Hunza · Oct 2026", created_at: created },
  { id: "g1b", image_url: "https://images.unsplash.com/photo-1612128952123-88ed13410495?auto=format&fit=crop&w=900&q=80", title: "Boats on the Turquoise Lake", location_label: "Upper Hunza · Oct 2026", created_at: created },
  { id: "g1c", image_url: "https://images.unsplash.com/photo-1514558427911-8e293bebf18c?auto=format&fit=crop&w=900&q=80", title: "Hunza River Winding Through the Peaks", location_label: "Upper Hunza · Oct 2026", created_at: created },
  { id: "g1d", image_url: "https://images.unsplash.com/photo-1681875324339-866e73441a40?auto=format&fit=crop&w=900&q=80", title: "Mountain Village from Above", location_label: "Upper Hunza · Oct 2026", created_at: created },
  { id: "g2", image_url: IMAGES.fairy, title: "Nanga Parbat Raikot Face", location_label: "Fairy Meadows · Sep 2026", created_at: created },
  { id: "g3", image_url: IMAGES.mushkpuri, title: "Cedar Mist on Mushkpuri Ridge", location_label: "Galiyat · Nov 2026", created_at: created },
  { id: "g4", image_url: IMAGES.skardu, title: "Indus Confluence & High Peaks", location_label: "Skardu · Aug 2026", created_at: created },
  { id: "g5", image_url: IMAGES.swat, title: "Alpine Meadow Camp", location_label: "Kalam Valley · Jul 2026", created_at: created },
  { id: "g6", image_url: IMAGES.makra, title: "Above the Cloud Inversion", location_label: "Makra Peak · Oct 2026", created_at: created },
];
