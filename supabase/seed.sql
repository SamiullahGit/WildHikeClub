-- =====================================================================
-- WILD Hike Club — seed data (the 6 trips + 6 gallery photos from
-- reference-design.html). Run after schema.sql. Safe to re-run.
-- =====================================================================

insert into public.trips
  (slug, type, title, region, days, difficulty, date_label, start_date,
   seats_left, total_seats, pkr_price, old_pkr_price, image_url, summary,
   itinerary, includes, is_published)
values
(
  'hunza-autumn', 'tour', 'Hunza & Attabad Autumn Expedition', 'Gilgit-Baltistan', 5, 'Easy',
  'Dec 12 – 16', '2026-12-12', 4, 16, 24500, 28000,
  'https://images.unsplash.com/photo-1586348943529-beaae6c28db9?auto=format&fit=crop&w=900&q=80',
  'Golden poplar valleys, Passu Cones sunrise, Hussaini Suspension Bridge, and lakeside glamping at Attabad.',
  '["Day 1: Departure from Islamabad via Karakoram Highway, night stay in Chilas.",
    "Day 2: Drive to Karimabad, sunset at Eagle''s Nest viewpoint.",
    "Day 3: Attabad Lake boating, Passu Cones, and Hussaini Bridge walk.",
    "Day 4: Khunjerab Pass excursion & Altit Fort heritage walk.",
    "Day 5: Return journey via Babusar / KKH to Islamabad."]'::jsonb,
  '["4x4 & Coaster Transport", "3-Star Boutique Hotels", "Daily Breakfast & Dinner", "Certified Mountain Guide"]'::jsonb,
  true
),
(
  'skardu-shangrila', 'tour', 'Skardu, Deosai & Cold Desert', 'Gilgit-Baltistan', 6, 'Moderate',
  'Dec 19 – 24', '2026-12-19', 3, 14, 31000, 35500,
  'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=900&q=80',
  'Explore Lower & Upper Kachura Lakes, Sarfaranga Cold Desert dunes, Shigar Fort, and Mantokha Waterfall.',
  '["Day 1: Evening departure from Islamabad / Lahore.",
    "Day 2: Scenic Indus River gorge drive into Skardu Valley.",
    "Day 3: Upper Kachura hike & Shangrila lakeside walk.",
    "Day 4: Shigar Valley, Amburiq Mosque & Sarfaranga sand dunes.",
    "Day 5: Basho Valley pine forest jeep safari & bonfire.",
    "Day 6: Return arrival in Islamabad."]'::jsonb,
  '["Dedicated Transport & 4x4 Jeeps", "Standard Twin-Sharing Rooms", "Breakfast & Dinner", "First Aid & Sat-Comms"]'::jsonb,
  true
),
(
  'fairy-meadows', 'tour', 'Fairy Meadows & Nanga Parbat Base', 'Diamer', 4, 'Challenging',
  'Dec 26 – 29', '2026-12-26', 6, 12, 22500, 25000,
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
  'Thrilling Raikot jeep track followed by a 3-hour pine forest trek facing the Rupal & Raikot walls of Nanga Parbat.',
  '["Day 1: Overnight drive from Islamabad to Raikot Bridge.",
    "Day 2: 4x4 jeep to Tattu village & 3-hour trek to Fairy Meadows wooden huts.",
    "Day 3: Guided day hike to Beyal Camp & Nanga Parbat Viewpoint.",
    "Day 4: Descend to Tattu and drive back to Islamabad."]'::jsonb,
  '["Raikot 4x4 Jeeps", "Wooden Huts & Camping Gear", "All Meals on Mountain", "Lead Trekking Guide"]'::jsonb,
  true
),
(
  'trail-5-margalla', 'hike', 'Margalla Trail 5 Sunrise Ridge', 'Islamabad', 1, 'Easy',
  'This Saturday · 6:30 AM', '2026-11-28', 5, 20, 2200, 2800,
  'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80',
  'Stream crossings, shaded oak canopy, and panoramic views over Rawal Lake from Pir Sohawa ridge.',
  '["06:30 AM: Meetup at Trail 5 Parking & warm-up briefing.",
    "07:00 AM: Ascent along the mountain stream to main viewpoint.",
    "09:15 AM: Summit breakfast & group photography at Pir Sohawa.",
    "11:30 AM: Descent via ridge loop back to Trail 5 base."]'::jsonb,
  '["Trail Breakfast & Chai", "Lead & Sweep Guides", "First-Aid Kit", "Photography Coverage"]'::jsonb,
  true
),
(
  'mushkpuri-top', 'hike', 'Mushkpuri Top Pine Loop', 'Galiyat', 1, 'Moderate',
  'This Sunday · 7:00 AM', '2026-11-29', 7, 18, 4500, 5200,
  'https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=900&q=80',
  'Classic 9,200 ft Galiyat summit through dense cedar forests starting from Dunga Gali and descending to Nathiagali.',
  '["07:00 AM: Departure from Islamabad (F-7 Markaz).",
    "09:30 AM: Start trek from Dunga Gali Pipeline Track.",
    "11:30 AM: Summit Mushkpuri Top (2,800m) with Kashmir valley views.",
    "03:30 PM: Lunch in Nathiagali & return drive."]'::jsonb,
  '["AC Coaster from Islamabad", "Hot Lunch & Refreshments", "Forest Entry Tickets", "Certified Hike Leaders"]'::jsonb,
  true
),
(
  'miranjani-summit', 'hike', 'Miranjani Summit (9,816 ft)', 'Galiyat', 1, 'Challenging',
  'Next Saturday · 6:30 AM', '2026-12-05', 4, 15, 4900, 5600,
  'https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5?auto=format&fit=crop&w=900&q=80',
  'Highest peak in the Galiyat range offering clear-day views of Nanga Parbat and Tarbela Dam.',
  '["06:30 AM: Departure from Islamabad.",
    "09:15 AM: Trek start from Governor''s House gate, Nathiagali.",
    "12:00 PM: Reach Miranjani summit cairn & meadow rest.",
    "04:00 PM: Post-hike meal & return to Islamabad."]'::jsonb,
  '["Round-trip Transport", "Summit Snacks & Lunch", "Pace-Matched Guides", "Emergency Oxygen & Kit"]'::jsonb,
  true
)
on conflict (slug) do update set
  type = excluded.type, title = excluded.title, region = excluded.region, days = excluded.days,
  difficulty = excluded.difficulty, date_label = excluded.date_label, start_date = excluded.start_date,
  seats_left = excluded.seats_left, total_seats = excluded.total_seats, pkr_price = excluded.pkr_price,
  old_pkr_price = excluded.old_pkr_price, image_url = excluded.image_url, summary = excluded.summary,
  itinerary = excluded.itinerary, includes = excluded.includes, is_published = excluded.is_published;

-- Gallery (only seeds when the table is empty, so re-running won't duplicate)
insert into public.gallery_items (title, location_label, image_url, created_at)
select * from (values
  ('Passu Cones at First Light',     'Upper Hunza · Oct 2026',  'https://images.unsplash.com/photo-1586348943529-beaae6c28db9?auto=format&fit=crop&w=900&q=80', now() - interval '1 minute'),
  ('Nanga Parbat Raikot Face',       'Fairy Meadows · Sep 2026','https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80', now() - interval '2 minutes'),
  ('Cedar Mist on Mushkpuri Ridge',  'Galiyat · Nov 2026',      'https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=900&q=80', now() - interval '3 minutes'),
  ('Indus Confluence & High Peaks',  'Skardu · Aug 2026',       'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=900&q=80', now() - interval '4 minutes'),
  ('Alpine Meadow Camp',             'Kalam Valley · Jul 2026', 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80', now() - interval '5 minutes'),
  ('Above the Cloud Inversion',      'Makra Peak · Oct 2026',   'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80', now() - interval '6 minutes'),
  ('Boats on the Turquoise Lake',           'Upper Hunza · Oct 2026', 'https://images.unsplash.com/photo-1612128952123-88ed13410495?auto=format&fit=crop&w=900&q=80', now() - interval '7 minutes'),
  ('Hunza River Winding Through the Peaks', 'Upper Hunza · Oct 2026', 'https://images.unsplash.com/photo-1514558427911-8e293bebf18c?auto=format&fit=crop&w=900&q=80', now() - interval '8 minutes'),
  ('Mountain Village from Above',           'Upper Hunza · Oct 2026', 'https://images.unsplash.com/photo-1681875324339-866e73441a40?auto=format&fit=crop&w=900&q=80', now() - interval '9 minutes')
) as v(title, location_label, image_url, created_at)
where not exists (select 1 from public.gallery_items);
