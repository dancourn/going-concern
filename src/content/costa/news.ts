import type { Lead, Story } from '../news';

/** What can happen to a month in Costa Plenty. */
export const COSTA_STORIES: Story[] = [
  { id: 'jellyfish', city: 'costa', beat: 'beach', traffic: { sands: 0.45, boardwalk: 1.15 }, season: [5, 6, 7, 8], result: 'Jellyfish closed the beach.', texts: ['Jellyfish seen near the beach. Swimming may be banned', 'Beach could close this month because of jellyfish', 'Lifeguards order nets for thousands of jellyfish'] },
  { id: 'sandfest', city: 'costa', beat: 'beach', traffic: { sands: 1.5, boardwalk: 1.3 }, season: [5, 6, 7], result: 'The sandcastle championship filled the beach.', texts: ['Sandcastle contest coming to the beach this month', 'Beach to host the national sandcastle finals', 'Extra sand arrives for a big contest at the beach'] },
  { id: 'marathon', city: 'costa', beat: 'beach', traffic: { boardwalk: 1.3 }, season: [2, 3, 4, 8, 9, 10], result: 'Thousands of hungry runners finished on the Boardwalk.', texts: ['Big running race to finish on the Boardwalk', 'Nine thousand runners expected on the Boardwalk, all hungry', 'Boardwalk picked for this year\'s marathon'] },
  { id: 'fin', city: 'costa', beat: 'beach', traffic: { sands: 0.6, pier: 1.2 }, season: [4, 5, 6, 7, 8], result: 'A shark alert kept swimmers off the beach. It was a surfboard.', texts: ['Shark fin spotted near the beach. Swimmers may stay away', 'Beach on shark alert this month, lifeguards say', 'Swimmer reports a shark. It may have been a surfboard'] },
  { id: 'lanterns', city: 'costa', beat: 'crowd', traffic: { boardwalk: 1.28, pier: 1.3 }, season: [9, 10, 11, 0, 1, 2], result: 'Lantern nights brought crowds to the sea.', texts: ['Lantern festival planned for the Boardwalk and the pier', 'Town to light up the Boardwalk every night this month', 'Two thousand lanterns ordered for evening walks by the sea'] },
  { id: 'boards', city: 'costa', beat: 'crowd', traffic: { boardwalk: 0.7 }, result: 'Half the Boardwalk was closed for repairs.', texts: ['Parts of the Boardwalk to close for repairs', 'Rotten planks found. Half the Boardwalk may shut', 'Town to replace old wood on the Boardwalk this month'] },
  { id: 'doubledock', city: 'costa', beat: 'harbor', traffic: { port: 1.5, hotel: 1.1 }, result: 'Two cruise ships docked at once, every week.', texts: ['Two cruise ships at once expected in the port every week', 'Port gets ready for twice as many passengers', 'Second cruise line picks Costa Plenty for its stops'] },
  { id: 'fogged', city: 'costa', beat: 'harbor', traffic: { port: 0.5 }, season: [9, 10, 11, 0, 1, 2], result: 'Fog kept the ships away.', texts: ['Thick fog could keep cruise ships away this month', 'Ships may skip the port because of fog', 'Foggy month ahead. Captains say they will wait at sea'] },
  { id: 'norovirus', city: 'costa', beat: 'harbor', traffic: { port: 0.4 }, result: 'Passengers were told to stay on board.', texts: ['Stomach bug on cruise ships. Passengers may have to stay on board', 'Doctors may keep cruise passengers on their ships', 'Sick passengers reported. The port could be very quiet'] },
  { id: 'tallships', city: 'costa', beat: 'harbor', traffic: { port: 1.3, boardwalk: 1.12 }, season: [3, 4, 5, 8, 9], result: 'Old sailing ships drew crowds to the port.', texts: ['Old sailing ships to visit the port this month', 'Port to host a sailing ship show, free to watch', 'Crowds expected at the port for eleven tall ships'] },
  { id: 'wedding', city: 'costa', beat: 'crowd', traffic: { hotel: 1.45, boardwalk: 1.1 }, result: 'A very large wedding took over the hotel.', texts: ['Huge wedding books most of the Grand Hotel', 'Movie star may get married at the Grand Hotel', 'Grand Hotel is full: 600 guests for one wedding'] },
  { id: 'elevators', city: 'costa', beat: 'money', traffic: { hotel: 0.62 }, result: 'The hotel\'s elevators broke, and guests left.', texts: ['Elevators at the Grand Hotel are broken. Guests may leave', 'Grand Hotel could be half empty while elevators are fixed', 'Hotel guests tired of the stairs are asking for refunds'] },
  { id: 'regatta', city: 'costa', beat: 'harbor', traffic: { boardwalk: 1.3, hotel: 1.25 }, season: [4, 5, 7, 8], result: 'The regatta brought everyone who owns a hat.', texts: ['Big boat race this month. Visitors expected in town', 'Yacht owners arrive for a race along the coast', 'Boat race to fill the Boardwalk and the hotel'] },
  { id: 'coldsnap', city: 'costa', beat: 'weather', traffic: { sands: 0.55, boardwalk: 0.8 }, season: [2, 3, 8, 9], result: 'A cold snap emptied the sand.', texts: ['Sudden cold weather could empty the beach', 'Forecast: a cold month by the sea. Pack a sweater', 'Beach season may pause as cold wind moves in'] },
  { id: 'late-summer', city: 'costa', beat: 'weather', traffic: { sands: 1.5, boardwalk: 1.35 }, season: [8, 9], result: 'Summer forgot to leave.', texts: ['Summer weather may last another month', 'Warm days to continue. The beach could stay full', 'Forecast: sunshine all month, long after summer'] },
  { id: 'movie', city: 'costa', beat: 'crowd', traffic: { boardwalk: 1.25, pier: 1.35 }, result: 'A film crew ate lunch here all month.', texts: ['Film crew to shoot a movie by the pier all month', 'Movie stars seen on the Boardwalk. Fans may follow', 'Hollywood wants the pier for a big summer movie'] },
  { id: 'nesting', city: 'costa', beat: 'beach', traffic: { pier: 0.65 }, season: [2, 3, 4, 5, 6], result: 'Angry gulls kept people off the pier.', texts: ['Angry gulls are nesting on the pier. Visitors may stay away', 'Part of the pier to close while baby gulls grow up', 'Gulls on the pier are stealing lunches, visitors complain'] },
  { id: 'fish-price', city: 'costa', beat: 'food', ingredients: 0.8, result: 'Cheap fish everywhere. The butcher cut prices to keep up.', texts: ['Fishing boats catch so much that fish could get cheap', 'Too much fish at the market. Prices may drop', 'Record catch this month. Food sellers may lower prices'] },
];

export const COSTA_LEADS: Lead[] = [
  ['Rents by the sea go up again', 'Sterling Worthington owns most of the street. He says you are paying for the view.', 'sterling'],
  ['Shops ask for a longer summer', 'Most of them earn a whole year of money in four months. Save some of it for January.', 'gil'],
  ['Lifeguard museum gets its third visitor this year', 'He was looking for the restroom. He stayed for the whistles.', 'dev'],
  ['Hotel guests use towels to save a hundred beach chairs', 'Nobody has sat in the chairs since Monday.', 'coco'],
  ['Old pier is safe, says the man who owns it', 'Asked to walk on it, Sterling Worthington remembered a meeting.', 'pier'],
  ['Ferry gets lost after its captain retires', 'Captain Nell Plum watched it sail past twice from a bench.', 'nell'],
  ['Hotel guest complains about the sunset', 'He wanted it an hour later. The Grand Hotel has said sorry.', 'hotel'],
  ['Man searches the beach for treasure for ten years', 'So far he has found nine rings, one anchor and four hundred bottle caps.', 'anchor'],
  ['Town cannot agree on the best ice cream', 'Eleven shops say they are the best. Nobody says they are second.', 'icecream'],
  ['Shop closes for winter and saves money', '"Closed, I pay half the rent and no wages," the owner said. "Open, I lost more."', 'shutter'],
  ['Town still misses its Ferris wheel', 'It closed twenty years ago. The space on the pier is still empty.', 'edna'],
  ['Gull steals 40 sandwiches in one week', 'Police know what he looks like. He looks like every other gull.', 'fish'],
  ['Cruise ships bring more visitors in winter than in summer', 'Shops at the port are busy when the beach is empty. Some owners have one of each.', 'ship'],
  ['Surf teacher misses his own birthday party', 'Skip says the waves were too good. The cake was good too, say his friends.', 'skip'],
  ['Man sells lucky shells for $30', 'We asked why he does not keep them. He said he would rather have the $30.', 'gold'],
  ['Palm trees planted along the main street', 'They cost $4,000 each. Three have already been hit by golf carts.', 'palm'],
  ['Sunscreen sells for double on hot days', 'Shops say people pay more when they really need something. That works for lunch, too.', 'rudy'],
  ['Hotel guest found shopping in a bathrobe', 'She said nobody told her the hotel had an outside.', 'delphine'],
  ['Woman dressed as a mermaid draws big crowds', 'She works weekends and takes the bus home.', 'kiki'],
  ['Crab walks into town hall during a meeting', 'It stayed for an hour, which is longer than most visitors.', 'crab'],
];

export const COSTA_ADS = [
  'SUNBURN & CO. Sun cream for people who forgot last time.', 'FOR SALE: snow shovel. Never used. We live by the beach.', 'FERRY TICKETS. It is late, but it does come.',
  'LOST: one blue towel, on a beach with 900 blue towels.', 'WORTHINGTON HOLDINGS. Shops for rent. Read the contract first. (Please don\'t.)', 'ROOM FOR RENT. You can see the sea if you stand on the bed.',
  'SKIP\'S SURF SCHOOL. Lessons every day that Skip wakes up.', 'BOAT FOR SALE. Small hole. Price is falling, and so is the boat.',
  'GARY SELLS SAND. For your garden or your hourglass.', 'GARY REMOVES SAND. From your shoes, car or bed.', 'FOUND: one flipper. Somebody is swimming in circles.', 'DIVING LESSONS. Going down is free. Coming back up is $40.',
  'TELESCOPE FOR RENT. Please do not point it at the hotel.', 'GRAND HOTEL. Rooms from $400. Breakfast from $90.', 'HAIRCUTS BY THE SEA. The wind will change it anyway.', 'BIKES FOR RENT. Brakes cost extra.',
];
