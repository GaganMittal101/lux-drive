USE lux_drive_db;
START TRANSACTION;

-- Pickup directory and the existing Lux Drive vehicle categories.
INSERT IGNORE INTO cities (slug,name,image,popular_order) VALUES
  ('jaipur', 'Jaipur', '/assets/cities/jaipur.webp', 1),
  ('udaipur', 'Udaipur', '/assets/cities/udaipur.webp', 2),
  ('jodhpur', 'Jodhpur', '/assets/cities/jodhpur.webp', 3),
  ('jaisalmer', 'Jaisalmer', '/assets/cities/jaisalmer.webp', 4),
  ('ajmer', 'Ajmer', '/assets/cities/ajmer.webp', 5),
  ('pushkar', 'Pushkar', '/assets/cities/pushkar.webp', 6),
  ('bikaner', 'Bikaner', '/assets/cities/bikaner.webp', 8),
  ('kota', 'Kota', '/assets/cities/kota.webp', NULL),
  ('alwar', 'Alwar', '/assets/cities/alwar.webp', NULL),
  ('banswara', 'Banswara', '/assets/cities/banswara.webp', NULL),
  ('baran', 'Baran', '/assets/cities/baran.webp', NULL),
  ('barmer', 'Barmer', '/assets/cities/barmer.webp', NULL),
  ('balotra', 'Balotra', '/assets/cities/balotra.webp', NULL),
  ('beawar', 'Beawar', '/assets/cities/beawar.webp', NULL),
  ('bharatpur', 'Bharatpur', '/assets/cities/bharatpur.webp', NULL),
  ('bhilwara', 'Bhilwara', '/assets/cities/bhilwara.webp', NULL),
  ('bundi', 'Bundi', '/assets/cities/bundi.webp', NULL),
  ('chittorgarh', 'Chittorgarh', '/assets/cities/chittorgarh.webp', NULL),
  ('churu', 'Churu', '/assets/cities/churu.webp', NULL),
  ('dausa', 'Dausa', '/assets/cities/dausa.webp', NULL),
  ('deeg', 'Deeg', '/assets/cities/deeg.webp', NULL),
  ('dholpur', 'Dholpur', '/assets/cities/dholpur.webp', NULL),
  ('didwana', 'Didwana', '/assets/cities/didwana.webp', NULL),
  ('dungarpur', 'Dungarpur', '/assets/cities/dungarpur.webp', NULL),
  ('hanumangarh', 'Hanumangarh', '/assets/cities/hanumangarh.webp', NULL),
  ('jalore', 'Jalore', '/assets/cities/jalore.webp', NULL),
  ('jhalawar', 'Jhalawar', '/assets/cities/jhalawar.webp', NULL),
  ('jhunjhunu', 'Jhunjhunu', '/assets/cities/jhunjhunu.webp', NULL),
  ('karauli', 'Karauli', '/assets/cities/karauli.webp', NULL),
  ('khairthal', 'Khairthal', '/assets/cities/khairthal.webp', NULL),
  ('kotputli', 'Kotputli', '/assets/cities/kotputli.webp', NULL),
  ('mount-abu', 'Mount Abu', '/assets/cities/mount-abu.webp', 7),
  ('nagaur', 'Nagaur', '/assets/cities/nagaur.webp', NULL),
  ('nathdwara', 'Nathdwara', '/assets/cities/nathdwara.webp', NULL),
  ('neemrana', 'Neemrana', '/assets/cities/neemrana.webp', NULL),
  ('pali', 'Pali', '/assets/cities/pali.webp', NULL),
  ('phalodi', 'Phalodi', '/assets/cities/phalodi.webp', NULL),
  ('pratapgarh', 'Pratapgarh', '/assets/cities/pratapgarh.webp', NULL),
  ('rajsamand', 'Rajsamand', '/assets/cities/rajsamand.webp', NULL),
  ('salumbar', 'Salumbar', '/assets/cities/salumbar.webp', NULL),
  ('sawai-madhopur', 'Sawai Madhopur', '/assets/cities/sawai-madhopur.webp', NULL),
  ('sikar', 'Sikar', '/assets/cities/sikar.webp', NULL),
  ('sirohi', 'Sirohi', '/assets/cities/sirohi.webp', NULL),
  ('sri-ganganagar', 'Sri Ganganagar', '/assets/cities/sri-ganganagar.webp', NULL),
  ('tonk', 'Tonk', '/assets/cities/tonk.webp', NULL);

INSERT IGNORE INTO vehicle_categories (id,name) VALUES
  ('car', 'Self-Drive Cars'),
  ('scooter', 'Scooters'),
  ('motorcycle', 'Motorcycles'),
  ('cab', 'Chauffeur-Driven Cars');

-- Development catalogue only. No vehicle or availability is represented as verified live stock.
INSERT IGNORE INTO vehicles (slug,category_id,name,description,seats,fuel,transmission,is_sample,active) VALUES
  ('economy-hatchback', 'car', 'Economy hatchback', 'Compact and easy to park. Ask about manual and automatic options.', NULL, NULL, NULL, 1, 1),
  ('automatic-hatchback', 'car', 'Automatic hatchback', 'An automatic for city traffic and short breaks.', NULL, NULL, 'automatic', 1, 1),
  ('compact-sedan', 'car', 'Compact sedan', 'Room for cabin bags and comfortable highway trips.', NULL, NULL, NULL, 1, 1),
  ('compact-suv', 'car', 'Compact SUV', 'A higher seating position, with space for luggage.', NULL, NULL, NULL, 1, 1),
  ('seven-seat-mpv', 'car', '7-seat MPV', 'Extra seats for families. Confirm luggage room with all seats in use.', 7, NULL, NULL, 1, 1),
  ('premium-suv', 'car', 'Premium SUV', 'Additional cabin space for longer trips. Confirm the model and deposit.', NULL, NULL, NULL, 1, 1),
  ('hybrid-crossover', 'car', 'Hybrid crossover', 'An automatic crossover with room for day-trip luggage. Confirm the exact hybrid model.', NULL, 'hybrid', 'automatic', 1, 1),
  ('automatic-midsize-suv', 'car', 'Automatic midsize SUV', 'An automatic SUV with a raised seating position and space for family luggage.', NULL, NULL, 'automatic', 1, 1),
  ('scooter-110', 'scooter', '110 cc automatic scooter', 'A lightweight option for local errands and old-town lanes.', NULL, NULL, 'automatic', 1, 1),
  ('scooter-125', 'scooter', '125 cc automatic scooter', 'A scooter for local sightseeing. Ask about passenger helmets.', NULL, NULL, 'automatic', 1, 1),
  ('electric-scooter', 'scooter', 'Electric scooter', 'Confirm real-world range, available charging and route limits.', NULL, 'electric', NULL, 1, 1),
  ('lightweight-electric-scooter', 'scooter', 'Lightweight electric scooter', 'An electric scooter for short city trips. Confirm range and pickup charge.', NULL, 'electric', NULL, 1, 1),
  ('sport-scooter-125', 'scooter', 'Sport 125 cc scooter', 'An automatic scooter with a wider seat for city rides. Ask about a passenger helmet.', NULL, NULL, 'automatic', 1, 1),
  ('commuter-motorcycle', 'motorcycle', 'Commuter motorcycle', 'An everyday geared bike. Bring a licence for its class.', NULL, NULL, NULL, 1, 1),
  ('road-motorcycle', 'motorcycle', '150–200 cc road bike', 'An upright road bike for city and permitted outstation rides.', NULL, NULL, NULL, 1, 1),
  ('touring-motorcycle', 'motorcycle', '350 cc touring motorcycle', 'For longer paved-road itineraries. Ask about luggage and route allowances.', NULL, NULL, NULL, 1, 1),
  ('adventure-motorcycle', 'motorcycle', 'Adventure motorcycle', 'Confirm permitted surfaces, road routes and insurance coverage.', NULL, NULL, NULL, 1, 1),
  ('sport-tourer-220', 'motorcycle', '220 cc sport-tourer', 'A faired motorcycle for paved day trips. Ask about route and luggage allowances.', NULL, NULL, NULL, 1, 1),
  ('roadster-250', 'motorcycle', '250 cc roadster', 'An upright geared motorcycle for city trips and permitted highway rides.', NULL, NULL, NULL, 1, 1),
  ('driver-hatchback', 'cab', 'Hatchback with driver', 'A compact ride for local travel and airport transfers.', NULL, NULL, NULL, 1, 1),
  ('driver-sedan', 'cab', 'Sedan with driver', 'An option for sightseeing, transfers and outstation trips.', NULL, NULL, NULL, 1, 1),
  ('driver-suv', 'cab', 'SUV with driver', 'An option for group trips and extra luggage.', NULL, NULL, NULL, 1, 1),
  ('people-carrier', 'cab', 'People carrier with driver', 'For larger groups. Confirm seating, luggage and applicable permits.', NULL, NULL, NULL, 1, 1),
  ('executive-sedan-driver', 'cab', 'Executive sedan with driver', 'A larger sedan with a driver for arrivals, business meetings and local travel.', NULL, NULL, NULL, 1, 1),
  ('seven-seat-mpv-driver', 'cab', '7-seat MPV with driver', 'A group transfer with a driver. Confirm passenger seats and luggage room.', 7, NULL, NULL, 1, 1);

INSERT IGNORE INTO vehicle_locations (vehicle_id,city_id) SELECT v.id,c.id FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.is_sample;

INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/economy-hatchback.webp','Economy hatchback',0 FROM vehicles WHERE slug='economy-hatchback';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,1499,100,12,5000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='economy-hatchback';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/automatic-hatchback.webp','Automatic hatchback',0 FROM vehicles WHERE slug='automatic-hatchback';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,1799,100,14,6000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='automatic-hatchback';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/compact-sedan.webp','Compact sedan',0 FROM vehicles WHERE slug='compact-sedan';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,1999,100,15,7000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='compact-sedan';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/compact-suv.webp','Compact SUV',0 FROM vehicles WHERE slug='compact-suv';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,2699,120,16,10000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='compact-suv';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/seven-seat-mpv.webp','7-seat MPV',0 FROM vehicles WHERE slug='seven-seat-mpv';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,3499,120,18,15000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='seven-seat-mpv';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/premium-suv.webp','Premium SUV',0 FROM vehicles WHERE slug='premium-suv';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,4999,150,25,20000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='premium-suv';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/hybrid-crossover.webp','Hybrid crossover',0 FROM vehicles WHERE slug='hybrid-crossover';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,3199,120,17,12000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='hybrid-crossover';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/automatic-midsize-suv.webp','Automatic midsize SUV',0 FROM vehicles WHERE slug='automatic-midsize-suv';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,3699,130,20,15000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='automatic-midsize-suv';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/scooter-110.webp','110 cc automatic scooter',0 FROM vehicles WHERE slug='scooter-110';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,449,80,4,1500 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='scooter-110';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/scooter-125.webp','125 cc automatic scooter',0 FROM vehicles WHERE slug='scooter-125';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,549,90,5,2000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='scooter-125';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/electric-scooter.webp','Electric scooter',0 FROM vehicles WHERE slug='electric-scooter';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,599,100,6,2500 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='electric-scooter';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/lightweight-electric-scooter.webp','Lightweight electric scooter',0 FROM vehicles WHERE slug='lightweight-electric-scooter';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,499,80,5,2000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='lightweight-electric-scooter';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/sport-scooter-125.webp','Sport 125 cc scooter',0 FROM vehicles WHERE slug='sport-scooter-125';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,649,100,5,2500 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='sport-scooter-125';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/commuter-motorcycle.webp','Commuter motorcycle',0 FROM vehicles WHERE slug='commuter-motorcycle';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,399,100,4,2000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='commuter-motorcycle';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/road-motorcycle.webp','150–200 cc road bike',0 FROM vehicles WHERE slug='road-motorcycle';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,749,120,6,3500 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='road-motorcycle';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/touring-motorcycle.webp','350 cc touring motorcycle',0 FROM vehicles WHERE slug='touring-motorcycle';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,1199,140,8,5500 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='touring-motorcycle';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/adventure-motorcycle.webp','Adventure motorcycle',0 FROM vehicles WHERE slug='adventure-motorcycle';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,1699,150,10,7500 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='adventure-motorcycle';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/sport-tourer-220.webp','220 cc sport-tourer',0 FROM vehicles WHERE slug='sport-tourer-220';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,949,120,7,4000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='sport-tourer-220';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/roadster-250.webp','250 cc roadster',0 FROM vehicles WHERE slug='roadster-250';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,24,1099,130,8,5000 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='roadster-250';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/driver-hatchback.webp','Hatchback with driver',0 FROM vehicles WHERE slug='driver-hatchback';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,8,1699,80,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='driver-hatchback';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,12,2499,120,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='driver-hatchback';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/driver-sedan.webp','Sedan with driver',0 FROM vehicles WHERE slug='driver-sedan';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,8,1999,80,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='driver-sedan';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,12,2999,120,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='driver-sedan';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/driver-suv.webp','SUV with driver',0 FROM vehicles WHERE slug='driver-suv';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,8,2699,80,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='driver-suv';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,12,3999,120,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='driver-suv';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/people-carrier.webp','People carrier with driver',0 FROM vehicles WHERE slug='people-carrier';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,8,5999,80,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='people-carrier';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,12,8999,120,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='people-carrier';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/executive-sedan-driver.webp','Executive sedan with driver',0 FROM vehicles WHERE slug='executive-sedan-driver';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,8,2999,80,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='executive-sedan-driver';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,12,4199,120,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='executive-sedan-driver';
INSERT IGNORE INTO vehicle_images (vehicle_id,path,alt,position) SELECT id,'/assets/vehicles/seven-seat-mpv-driver.webp','7-seat MPV with driver',0 FROM vehicles WHERE slug='seven-seat-mpv-driver';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,8,3499,80,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='seven-seat-mpv-driver';
INSERT IGNORE INTO rental_rates (vehicle_id,city_id,hours,price,included_km,extra_km_rate,deposit) SELECT v.id,c.id,12,4799,120,NULL,0 FROM vehicles v JOIN cities c ON c.slug = 'jaipur' WHERE v.slug='seven-seat-mpv-driver';

INSERT IGNORE INTO services (slug,title,description,category_id,image,active,position) VALUES
  ('self-drive', 'Self-Drive Rentals', 'Take the route that suits you. Compare hatchbacks, sedans and SUVs for local drives and longer trips.', 'car', '/assets/images/about/self-drive.webp', 1, 1),
  ('scooters', 'Scooter Rentals', 'Choose a simple way to get around city streets, local markets and shorter routes.', 'scooter', '/assets/images/about/scooter.webp', 1, 2),
  ('motorcycles', 'Motorcycle Rentals', 'Find commuter motorcycles and touring options. Confirm route limits before taking a longer ride.', 'motorcycle', '/assets/images/about/motorcycle.webp', 1, 3),
  ('chauffeur', 'Chauffeur-Driven Rentals', 'Ask for a car with a driver when you want to focus on the journey.', 'cab', '/assets/images/about/chauffeur.webp', 1, 4),
  ('airport', 'Airport Transfers', 'Ask for pickup or drop-off arrangements with a chauffeur-driven vehicle.', 'cab', NULL, 1, 5),
  ('sightseeing', 'Local Sightseeing', 'Compare local driver packages before planning your itinerary and stops.', 'cab', NULL, 1, 6),
  ('outstation', 'Outstation Travel', 'Check permitted routes and ask for a written quote for journeys between cities.', 'cab', NULL, 1, 7),
  ('corporate', 'Corporate Travel', 'Ask about a chauffeur-driven vehicle for business trips and meetings.', 'cab', NULL, 0, 8),
  ('long-term', 'Long-Term Rentals', 'Ask the team about terms and rates for an extended rental.', NULL, NULL, 0, 9);

INSERT IGNORE INTO slider_images (placement,position,path,alt,title,description) VALUES
  ('home', 1, '/assets/images/self-drive.webp', 'Compact SUV beside Rajasthan sandstone architecture', 'Vehicle Rentals Across Rajasthan', 'Discover the freedom to travel across Rajasthan with self-drive cars, scooters, motorcycles and chauffeur-driven vehicles, all available through one convenient platform.'),
  ('home', 2, '/assets/images/about/self-drive.webp', 'White SUV on a road below a sandstone fort', 'Your Journey, Your Way', 'Enjoy the flexibility of self-drive rentals and explore Rajasthan at your own pace, from vibrant city streets to scenic countryside roads.'),
  ('home', 3, '/assets/images/about/motorcycle.webp', 'Helmeted motorcyclist riding through the Aravalli hills', 'Explore More on Two Wheels', 'Experience everyday convenience and memorable adventures with scooters and motorcycles suited to city rides and longer journeys.'),
  ('home', 4, '/assets/images/about/chauffeur.webp', 'Chauffeur opening a sedan door at a heritage hotel', 'Travel in Comfort', 'Enjoy a comfortable journey with chauffeur-driven vehicles for business travel, sightseeing, airport transfers and family trips.'),
  ('about', 1, '/assets/images/about/self-drive.webp', 'White SUV below a sandstone fort', 'Self-drive cars', ''),
  ('about', 2, '/assets/images/about/scooter.webp', 'Blue scooter beside sandstone arches', 'Scooters for city rides', ''),
  ('about', 3, '/assets/images/about/motorcycle.webp', 'Rider travelling through the Aravalli hills', 'Motorcycles for longer routes', ''),
  ('about', 4, '/assets/images/about/chauffeur.webp', 'Chauffeur welcoming a passenger at a heritage hotel', 'Chauffeur-driven cars', '');

INSERT IGNORE INTO faqs (question,answer,position) VALUES
  ('What documents do I need?', 'For self-drive rentals, bring a valid driving licence for the vehicle class and a government-issued photo ID. Ask the rental team which documents it accepts and bring the required originals at pickup.', 1),
  ('How do rates and deposits work?', 'Prices and included kilometres depend on the vehicle, city and package. Review the listed terms and ask Lux Drive to confirm the total, applicable taxes and refundable deposit before payment.', 2),
  ('How can I check availability?', 'Select a pickup city and a rental window. Use Request a Quote for options that interest you. A rental is confirmed after the team verifies availability and approves the booking.', 3),
  ('Can I take my rental beyond the pickup city?', 'Share your destination and route with the team. Vehicle permits, insurance, one-way returns and outstation terms depend on the vehicle and location.', 4),
  ('What if I need to cancel?', 'Contact Lux Drive as soon as you know your plans have changed. Ask for the cancellation deadline and applicable charges in your written quote.', 5),
  ('What are the mileage and fuel rules?', 'Review included kilometres and kilometre charges for your package. Confirm the return fuel level or electric charge requirement before pickup.', 6);

INSERT IGNORE INTO website_settings (name,value) VALUES
  ('business_phone', '+91 75681 08915'),
  ('business_location', 'Jaipur, Rajasthan, India'),
  ('site_description', 'Self-drive rentals, two-wheelers and chauffeur-driven vehicles across Rajasthan.'),
  ('about_intro', 'Lux Drive is a Rajasthan-focused vehicle rental platform created to make everyday travel and memorable journeys simpler and more convenient. From self-drive cars and two-wheelers to chauffeur-driven vehicles, we bring together flexible rental options for travellers, families and professionals.'),
  ('about_story', 'Lux Drive is based in Jaipur. We bring vehicle options, rental information and direct access to the rental team into one place so you can work out the details before setting off.'),
  ('about_vision', 'Make it easier to choose a vehicle that fits the way you want to see Rajasthan.'),
  ('about_mission', 'Share clear rates and rental terms, help customers compare options, and confirm trip arrangements with the people responsible for the vehicle.'),
  ('travel_policy', 'Ask Lux Drive to confirm the pickup and return location, any driver or route restrictions, and the final written quote.');

COMMIT;
