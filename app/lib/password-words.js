// Word lists for the Random Password Generator. Short, easy to read and spell, nothing rude.
const w = (s) => s.trim().split(/\s+/);

export const FIRST = [
  ['colours', 'Colours', w(`Red Blue Green Black White Pink Brown Gray Cyan Teal Olive Navy Beige Coral Ivory
    Lime Mint Peach Plum Gold Amber Azure Khaki Cream Aqua`)],
  ['adjectives', 'Friendly words', w(`Happy Brave Calm Clever Quick Bright Bold Gentle Jolly Lucky Mighty Noble Proud
    Quiet Rapid Shiny Smart Sunny Swift Tidy Witty Cosy Fuzzy Grand Keen Lively Merry Neat Plucky Snappy Sparkly
    Steady Sturdy Super Tiny Wise Zesty Chirpy Cheerful Daring Eager Fancy Fearless Friendly Gleaming Humble`)],
  ['weather', 'Weather', w(`Sunny Rainy Windy Snowy Frosty Misty Stormy Cloudy Foggy Breezy Icy Hazy Drizzly
    Balmy Chilly Thundery Dewy Muggy Gusty Starry`)],
];

export const SECOND = [
  ['animals', 'Animals', w(`Lion Tiger Elephant Giraffe Zebra Rhinoceros Hippopotamus Kangaroo Koala Penguin
    Flamingo Ostrich Alligator Crocodile Cheetah Leopard Panther Jaguar Gorilla Orangutan Chimpanzee Lemur Meerkat
    Armadillo Anteater Sloth Platypus Echidna Wombat Ibex Caribou Reindeer Muskox Walrus Manatee Narwhal Dolphin
    Porpoise Sealion Stingray Swordfish Marlin Octopus Cuttlefish Nautilus Scorpion Tarantula Mantis`)],
  ['tools', 'Hand tools', w(`Hammer Spanner Wrench Chisel Pliers Saw Drill Mallet Trowel Rake Shovel Spade Axe
    Hatchet Clamp Vice File Rasp Plane Level Ruler Tape Brush Roller Scraper Crowbar Sledgehammer Screwdriver Awl
    Pincers Snips Shears Pickaxe Hoe Fork Sander Stapler Ladder Toolbox Wheelbarrow`)],
  ['vehicles', 'Vehicles', w(`Car Van Bus Coach Lorry Tractor Taxi Tram Train Bicycle Scooter Moped Motorbike Ferry
    Yacht Canoe Kayak Rowboat Hovercraft Airship Glider Helicopter Jet Rocket Submarine Sledge Skateboard Caravan
    Camper Jeep Tanker Digger Bulldozer Forklift Gondola Rickshaw Unicycle Tandem Limousine Minibus Monorail
    Steamboat Tugboat Barge Dinghy Catamaran`)],
  ['food', 'Fruit and veg', w(`Apple Banana Cherry Grape Lemon Mango Melon Orange Peach Pear Plum Kiwi Papaya Apricot
    Coconut Fig Guava Lychee Raspberry Strawberry Blueberry Carrot Potato Onion Leek Turnip Parsnip Radish Celery
    Cabbage Sprout Pepper Tomato Pumpkin Courgette Marrow Pea Bean Lettuce Spinach Broccoli Cucumber Beetroot
    Garlic Ginger Olive Date Quince`)],
  ['birds', 'Birds', w(`Robin Sparrow Wren Finch Blackbird Thrush Starling Magpie Crow Raven Jay Owl Hawk Falcon
    Eagle Kestrel Heron Swan Goose Duck Gull Puffin Penguin Parrot Pelican Stork Crane Kingfisher Woodpecker
    Swallow Swift Lark Pigeon Dove Peacock Pheasant Grouse Curlew Plover Toucan Flamingo Ostrich Emu Albatross
    Cuckoo Nightingale`)],
  ['space', 'Space', w(`Planet Comet Meteor Asteroid Nebula Galaxy Quasar Pulsar Rocket Orbit Mercury Venus Earth
    Mars Jupiter Saturn Neptune Pluto Moon Sun Star Nova Eclipse Cosmos Satellite Telescope Crater Zenith Aurora
    Vega Sirius Orion Andromeda Titan Europa Callisto Phobos`)],
  ['music', 'Instruments', w(`Piano Guitar Violin Cello Harp Flute Clarinet Oboe Bassoon Trumpet Trombone Tuba Horn
    Banjo Ukulele Mandolin Drum Cymbal Gong Triangle Xylophone Organ Accordion Harmonica Bagpipes Recorder
    Saxophone Sitar Lute Fiddle Bongo Tambourine Maraca Kazoo Piccolo Cornet Bugle Glockenspiel Synth Keyboard`)],
  ['sports', 'Sports', w(`Football Rugby Cricket Tennis Golf Hockey Netball Rowing Sailing Cycling Running Swimming
    Boxing Judo Karate Archery Fencing Darts Snooker Bowls Squash Badminton Baseball Basketball Volleyball Skiing
    Surfing Diving Climbing Hiking Skating Curling Polo Lacrosse Rounders Handball Triathlon Marathon Javelin Discus`)],
];
// 'mix' draws the second word from every list above
export const MIX = ['mix', 'Mix of all'];

export const NUMBERS = [
  [99, '1 to 99'],
  [1000, '1 to 1000'],
  [9999, '1 to 9999'],
];
