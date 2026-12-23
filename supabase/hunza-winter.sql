-- =====================================================================
-- Heuristic evaluation fix (H2, pin 13): the Hunza tour runs in January,
-- so it is renamed and described for winter instead of autumn (no golden
-- poplars, no lakeside glamping, and Khunjerab and Babusar passes are
-- closed by snow). The slug stays 'hunza-autumn' so existing links work.
-- Run once in the Supabase SQL Editor. Safe to run again.
-- =====================================================================

update public.trips
   set title     = 'Hunza & Attabad Winter Expedition',
       summary   = 'Snow-dusted Passu Cones at sunrise, frozen views over Attabad Lake, the Hussaini Suspension Bridge, and warm hotel stays in Karimabad.',
       itinerary = '["Day 1: Departure from Islamabad via Karakoram Highway, night stay in Chilas.",
                     "Day 2: Drive to Karimabad, sunset at Eagle''s Nest viewpoint.",
                     "Day 3: Attabad Lake viewpoint, Passu Cones, and Hussaini Bridge walk.",
                     "Day 4: Altit and Baltit Fort heritage walks and Ganish village (Khunjerab Pass is closed for snow in winter).",
                     "Day 5: Return journey via the Karakoram Highway to Islamabad."]'::jsonb
 where slug = 'hunza-autumn';
