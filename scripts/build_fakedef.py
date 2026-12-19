"""Builds data/packs/fakedef.json for Fake Definitions.

Each line below is: word | part of speech | real definition (plain language, under 120 characters).
Only real, family-friendly English words go here, with meanings checked against standard dictionaries.
Run: python3 scripts/build_fakedef.py
"""
import json
import re
import sys
from pathlib import Path

WORDS = """
gongoozler | noun | A person who enjoys idly watching boats go by on canals.
snollygoster | noun | A clever but unprincipled person, especially a politician.
collywobbles | noun | A queasy, fluttery feeling in the stomach caused by nerves.
absquatulate | verb | To leave suddenly, without saying goodbye.
bumbershoot | noun | An umbrella.
lollygag | verb | To dawdle or waste time aimlessly.
borborygmus | noun | A rumbling or gurgling noise from the stomach.
widdershins | adverb | In a direction opposite to the sun's course; anticlockwise.
cattywampus | adjective | Askew or crooked; not lined up properly.
flibbertigibbet | noun | A silly, flighty person who chatters too much.
hornswoggle | verb | To trick or swindle someone.
ultracrepidarian | noun | A person who gives opinions on matters beyond their knowledge.
mumpsimus | noun | A person who sticks to a mistaken habit even after it has been shown to be wrong.
quockerwodger | noun | A wooden puppet worked by strings; also a politician controlled by someone else.
callithumpian | adjective | Like a noisy, rowdy mock parade with pots, pans and horns.
tatterdemalion | noun | A person dressed in ragged, tattered clothes.
bibliopole | noun | A dealer in books, especially rare ones.
pettifogger | noun | A person who quibbles over trivial details; a petty lawyer.
ninnyhammer | noun | A foolish or silly person.
fopdoodle | noun | A foolish or insignificant person.
groak | verb | To stare silently at people who are eating, hoping to be offered some.
snoutfair | noun | A good-looking person.
curglaff | noun | The shock of cold you feel when you first plunge into cold water.
apricity | noun | The warmth of the sun in winter.
ergophobia | noun | An abnormal fear of work.
jentacular | adjective | Relating to breakfast.
brabble | verb | To argue noisily about unimportant things.
zugzwang | noun | In chess, a position where any move a player makes will weaken their position.
aglet | noun | The plastic or metal tube at the end of a shoelace.
ferrule | noun | A metal ring or cap that strengthens the end of a stick, handle or pencil.
purlicue | noun | The space between the thumb and the outstretched forefinger.
lunule | noun | The pale half-moon shape at the base of a fingernail.
philtrum | noun | The groove running from the bottom of the nose to the upper lip.
glabella | noun | The smooth patch of skin between the eyebrows.
canthus | noun | The corner of the eye, where the upper and lower eyelids meet.
crwth | noun | An ancient Welsh stringed instrument played with a bow.
theorbo | noun | A large lute with a long extended neck and extra bass strings.
tmesis | noun | Splitting a word by putting another word in the middle, as in "abso-blooming-lutely".
paraprosdokian | noun | A sentence with a surprising ending that makes you rethink the beginning.
kakorrhaphiophobia | noun | An abnormal fear of failure.
pandiculation | noun | Stretching and yawning at the same time, as when waking up.
oscitation | noun | The act of yawning.
sternutation | noun | The act of sneezing.
eructation | noun | The act of burping.
psithurism | noun | The whispering or rustling sound of wind in the trees.
susurrus | noun | A soft whispering or rustling sound.
crepuscular | adjective | Relating to twilight; (of animals) most active at dawn and dusk.
vespertine | adjective | Relating to, or active in, the evening.
matutinal | adjective | Relating to or happening in the morning.
antelucan | adjective | Happening before dawn.
hesternal | adjective | Relating to yesterday.
perendinate | verb | To put something off until the day after tomorrow.
nudiustertian | adjective | Relating to the day before yesterday.
quidnunc | noun | A nosy person who always wants to know the latest gossip.
lickspittle | noun | A person who grovels to and flatters people in power.
mountebank | noun | A swindler; originally a seller of fake medicines who performed on a platform.
jackanapes | noun | A cheeky, impertinent person, especially a child.
scapegrace | noun | A mischievous or wayward person; a rascal.
hobbledehoy | noun | A clumsy, awkward teenage boy.
gowk | noun | A fool; also a Scottish word for a cuckoo.
mooncalf | noun | A foolish, absent-minded person given to daydreaming.
slugabed | noun | A lazy person who stays in bed late.
pococurante | adjective | Indifferent; not caring much about anything.
otiose | adjective | Serving no practical purpose; pointless.
faineant | noun | An idle, do-nothing person.
sciolist | noun | A person who pretends to be more knowledgeable than they are.
opsimath | noun | A person who starts learning late in life.
philomath | noun | A lover of learning, especially of mathematics and science.
logophile | noun | A lover of words.
bibliotaph | noun | A person who hoards books and keeps them locked away.
abecedarian | noun | A person learning the alphabet; a beginner.
ailurophile | noun | A person who loves cats.
arctophile | noun | A person who loves or collects teddy bears.
deltiologist | noun | A person who collects postcards.
phillumenist | noun | A person who collects matchbox labels or matchbooks.
vexillologist | noun | A person who studies flags.
conchologist | noun | A person who studies or collects shells.
horologist | noun | A person who makes or studies clocks and watches.
campanologist | noun | A person who studies bells or the art of bell-ringing.
funambulist | noun | A tightrope walker.
thaumaturge | noun | A worker of wonders or miracles; a magician.
prestidigitation | noun | Sleight of hand; magic tricks done with quick, nimble fingers.
orrery | noun | A clockwork model of the solar system.
clepsydra | noun | An ancient clock that measured time by the flow of water.
gnomon | noun | The part of a sundial that casts the shadow.
quern | noun | A simple hand mill for grinding grain, made of two round stones.
spurtle | noun | A wooden stick for stirring porridge.
zarf | noun | A holder, usually metal, for a coffee cup that has no handle.
muntin | noun | A strip of wood or metal separating the panes of glass in a window.
finial | noun | A decorative knob on top of a spire, gatepost or curtain rod.
escutcheon | noun | A shield showing a coat of arms; also a metal plate around a keyhole.
snood | noun | A net or fabric bag worn to hold the hair at the back of the head.
wattle | noun | The fleshy flap hanging from the throat of a turkey or chicken.
dewlap | noun | A fold of loose skin hanging from the neck of an animal such as a cow.
withers | noun | The ridge between a horse's shoulder blades.
fetlock | noun | The joint just above a horse's hoof, with a tuft of hair at the back.
pastern | noun | The part of a horse's leg between the fetlock and the hoof.
operculum | noun | The hard flap that covers and protects a fish's gills.
spinneret | noun | The organ a spider uses to spin silk.
syrinx | noun | The voice organ of a bird.
murmuration | noun | A huge flock of starlings swirling together in the sky.
cete | noun | A group of badgers.
clowder | noun | A group of cats.
leveret | noun | A young hare.
eyas | noun | A young hawk taken from the nest to be trained for falconry.
elver | noun | A young eel.
squab | noun | A young pigeon that hasn't left the nest.
poult | noun | A young turkey, chicken or other farm bird.
smolt | noun | A young salmon making its first journey to the sea.
jerboa | noun | A small desert rodent with long back legs that hops like a kangaroo.
tardigrade | noun | A tiny eight-legged animal, also called a water bear, that can survive extreme conditions.
quahog | noun | A large edible clam from the Atlantic coast of North America.
geoduck | noun | A very large clam with a long neck, found on the Pacific coast of North America.
nudibranch | noun | A brightly coloured sea slug.
fantods | noun | A state of nervousness; the fidgets.
megrims | noun | Low spirits; also an old word for a migraine.
dudgeon | noun | A feeling of offended indignation; a huff.
scrump | verb | To steal apples from an orchard.
scrimshaw | noun | Carvings made by sailors on whalebone, ivory or shells.
tatting | noun | Making lace by hand by looping and knotting thread with a small shuttle.
quilling | noun | The craft of rolling thin strips of paper into coils to make decorative designs.
decoupage | noun | Decorating an object with cut-out paper pictures that are glued on and varnished.
pyrography | noun | The art of decorating wood by burning designs into it.
marquetry | noun | Decoration made by fitting together small pieces of different coloured wood.
lapidary | noun | A person who cuts and polishes gemstones.
cooper | noun | A person who makes and repairs barrels.
fletcher | noun | A person who makes arrows.
bowyer | noun | A person who makes bows for archery.
chandler | noun | Someone who made or sold candles; now a supplier of goods for ships.
wainwright | noun | A person who builds and repairs wagons.
cordwainer | noun | A shoemaker who makes new shoes from fresh leather.
costermonger | noun | A person who sells fruit and vegetables from a barrow in the street.
ostler | noun | A person who looked after the horses of guests staying at an inn.
knocker-upper | noun | A person paid to wake people for work by tapping on their windows with a long pole.
mudlark | noun | A person who searches river mud for things of value.
haberdasher | noun | A seller of small sewing items such as buttons and ribbons (UK), or of men's clothing (US).
milliner | noun | A person who makes or sells hats.
farrier | noun | A craftsperson who trims horses' hooves and fits horseshoes.
scrivener | noun | A clerk who copied out documents by hand.
amanuensis | noun | A person who writes down what someone else dictates.
factotum | noun | A person employed to do all sorts of jobs.
majordomo | noun | The chief steward in charge of a large household.
dragoman | noun | An interpreter and guide, especially in countries where Arabic, Turkish or Persian is spoken.
snaffle | verb | To take something quickly for yourself, often without asking.
cozen | verb | To trick or deceive someone.
gallimaufry | noun | A confused jumble or medley of things.
farrago | noun | A confused mixture of things; a hotchpotch.
salmagundi | noun | A salad of chopped meat, eggs, vegetables and pickles; any mixture.
omnium-gatherum | noun | A miscellaneous collection of people or things.
donnybrook | noun | A noisy brawl or a heated public argument.
bobbery | noun | A noisy commotion or disturbance.
collieshangie | noun | A noisy quarrel or squabble.
stramash | noun | An uproar or noisy disturbance.
rumbustious | adjective | Boisterous and unruly.
bumptious | adjective | Self-important in an irritating, pushy way.
fissiparous | adjective | Inclined to split into parts or groups.
tergiversate | verb | To keep changing your opinion or to avoid giving a straight answer.
shilly-shally | verb | To hesitate and be unable to make up your mind.
taradiddle | noun | A small lie; also pretentious nonsense.
flapdoodle | noun | Foolish talk; nonsense.
blatherskite | noun | A person who talks at great length without making much sense.
bloviate | verb | To talk at length in a pompous, empty way.
logorrhea | noun | Excessive and often rambling talkativeness.
circumlocution | noun | Using many words where fewer would do; talking around the point.
persiflage | noun | Light, teasing banter.
raillery | noun | Good-humoured teasing.
chunter | verb | To mutter or grumble under your breath.
kvetch | verb | To complain constantly.
grizzle | verb | (of a child) To cry or whine fretfully.
mither | verb | To pester or fuss; to moan.
confabulate | verb | To talk together informally; to chat.
maunder | verb | To talk or wander in a rambling, aimless way.
perambulate | verb | To walk through or around a place, especially for pleasure.
peregrinate | verb | To travel or wander from place to place.
galumph | verb | To move in a clumsy, heavy or noisy way.
stravaig | verb | To wander about aimlessly.
divagate | verb | To stray from a subject or a path.
boondoggle | noun | Pointless, wasteful work that only looks useful.
sinecure | noun | A job that pays well but needs little or no work.
hebdomadal | adjective | Weekly; happening every seven days.
quotidian | adjective | Ordinary and everyday; happening daily.
sennight | noun | A week (an old word, from "seven nights").
twelvemonth | noun | A year.
betimes | adverb | Early, or in good time.
forsooth | adverb | Indeed; truly (an old word, now used jokingly).
bodkin | noun | A thick, blunt needle with a large eye for threading tape or ribbon.
awl | noun | A small pointed tool for making holes in leather or wood.
adze | noun | A tool like an axe with the blade set crosswise, used for shaping wood.
froe | noun | A tool with a blade at right angles to its handle, used to split wood into shingles.
spokeshave | noun | A small two-handled blade for shaping curved wood, like chair legs.
dibber | noun | A pointed hand tool for making holes in soil for seeds or bulbs.
besom | noun | A broom made of a bundle of twigs tied around a stick.
trug | noun | A shallow oblong basket for carrying garden flowers and vegetables.
cloche | noun | A small glass or plastic cover for protecting young plants.
espalier | noun | A fruit tree trained to grow flat against a wall or frame.
ha-ha | noun | A ditch with a sunken wall that keeps animals out of a garden without blocking the view.
folly | noun | A fanciful but useless building put up in a park or garden as decoration.
belvedere | noun | A building or turret positioned to give a fine view.
oubliette | noun | A secret dungeon that can only be entered through a trapdoor in its ceiling.
machicolation | noun | An opening in a castle's overhanging parapet for dropping stones on attackers.
crenellation | noun | The notched top of a castle wall, with gaps for archers.
barbican | noun | A fortified gateway or outpost guarding the entrance to a castle or town.
motte | noun | A mound of earth with a castle tower built on top.
donjon | noun | The great inner tower of a castle; the keep.
sallyport | noun | A small door in a fortress through which defenders could rush out.
wimple | noun | A cloth headdress covering the head, neck and sides of the face, worn by medieval women.
doublet | noun | A close-fitting jacket worn by men from the 15th to 17th centuries.
jerkin | noun | A sleeveless jacket, often made of leather.
farthingale | noun | A hooped frame worn under a skirt to make it stand out, in the 1500s and 1600s.
ruff | noun | A large, stiff, pleated collar worn in the 16th and 17th centuries.
spats | noun | Cloth coverings worn over the top of the shoe and the ankle.
puttee | noun | A long strip of cloth wound around the lower leg from ankle to knee.
reticule | noun | A small drawstring handbag carried by women in the 18th and 19th centuries.
chatelaine | noun | A set of short chains on a belt for carrying keys, scissors and so on.
pince-nez | noun | Glasses that clip onto the nose instead of hooking over the ears.
lorgnette | noun | A pair of glasses held up to the eyes on a long handle.
antimacassar | noun | A cloth put over the back of a chair to protect it from hair oil.
chiffonier | noun | A tall chest of drawers, or a low cupboard with shelves on top.
escritoire | noun | A small writing desk with drawers and compartments.
davenport | noun | A small writing desk with a sloping top (UK), or a large sofa (US).
whatnot | noun | A stand with open shelves for displaying small ornaments.
epergne | noun | An ornamental centrepiece for a dining table, with several small dishes for fruit or flowers.
cruet | noun | A small container for oil, vinegar or salt at the table.
porringer | noun | A small bowl with a handle, used for soup or porridge.
trivet | noun | A metal stand placed under a hot pot or dish to protect the table.
salver | noun | A flat tray, usually silver, for serving drinks or handing over letters.
mandoline | noun | A kitchen tool with an adjustable blade for slicing vegetables very thinly.
chinois | noun | A cone-shaped metal sieve with a very fine mesh.
bain-marie | noun | A pan of hot water in which a dish is set to cook or warm gently.
comfit | noun | A sweet made of a nut or seed coated in sugar.
marchpane | noun | An old name for marzipan.
flummery | noun | A soft, sweet pudding; also meaningless flattery or nonsense.
frumenty | noun | An old dish of wheat boiled in milk, sweetened and spiced.
posset | noun | A set dessert made from cream, sugar and lemon juice.
skilly | noun | A thin, watery broth or porridge.
tiffin | noun | A light midday meal (Indian English).
nuncheon | noun | A light snack eaten between meals.
ort | noun | A scrap of food left over after a meal.
gobbet | noun | A lump or chunk of something, especially food.
scintilla | noun | A tiny trace or amount.
sprezzatura | noun | Making something difficult look effortless and casual.
wabbit | adjective | Exhausted or a bit unwell.
peely-wally | adjective | Pale and sickly-looking.
dreich | adjective | (of weather) Dull, damp and gloomy.
haar | noun | A cold sea fog on the east coast of Scotland and England.
smirr | noun | A fine, drizzly rain.
mizzle | noun | A fine, misty drizzle.
graupel | noun | Soft hail; small pellets of snow.
virga | noun | Streaks of rain falling from a cloud that dry up before reaching the ground.
sastrugi | noun | Wave-like ridges of hard snow carved by the wind.
firn | noun | Old, grainy snow that is partly turned to ice, as on top of a glacier.
williwaw | noun | A sudden violent gust of cold wind blowing down from mountains to the sea.
sirocco | noun | A hot, dusty wind blowing from North Africa across the Mediterranean.
fogbow | noun | A faint, white rainbow seen in fog.
sundog | noun | A bright spot of light beside the sun, caused by ice crystals in the air.
gloaming | noun | Twilight; dusk.
moonbow | noun | A rainbow made by moonlight.
noctilucent | adjective | (of clouds) Glowing at night, lit by the sun from below the horizon.
syzygy | noun | The lining up of three bodies in space, such as the sun, moon and earth.
perihelion | noun | The point in an orbit where a planet or comet is closest to the sun.
gibbous | adjective | (of the moon) More than half lit but not yet full.
scree | noun | A mass of small loose stones covering a mountain slope.
tarn | noun | A small mountain lake.
corrie | noun | A bowl-shaped hollow on a mountainside, carved out by a glacier.
drumlin | noun | A long, oval hill shaped by moving glacier ice.
esker | noun | A long, winding ridge of gravel left by a stream that flowed under a glacier.
billabong | noun | A pool left behind when a river changes course (Australian).
beck | noun | A mountain stream (northern England).
spinney | noun | A small wood or thicket.
holt | noun | An otter's den.
drey | noun | A squirrel's nest.
sett | noun | A badger's burrow.
eyrie | noun | The nest of a bird of prey, built high up on a cliff or tree.
formicary | noun | An ant nest.
vespiary | noun | A wasps' nest.
heronry | noun | A place where herons nest and breed.
vivarium | noun | An enclosure for keeping animals or plants in natural conditions.
bezoar | noun | A hard ball found in an animal's stomach, once thought to cure poisoning.
hagstone | noun | A stone with a natural hole through it, once thought to bring luck.
ouroboros | noun | A symbol of a snake or dragon eating its own tail.
triskelion | noun | A symbol of three bent legs or spirals coming out from a centre.
quatrefoil | noun | A decorative shape of four overlapping circles, like a four-leaf clover.
lychgate | noun | A roofed gateway into a churchyard.
misericord | noun | A small ledge under a folding church seat for leaning on while standing.
narthex | noun | The entrance hall or porch at the west end of a church.
clerestory | noun | The upper part of a church wall, with a row of windows.
oriel | noun | A bay window that juts out from an upper floor.
transom | noun | A crossbar above a door, or the small window above it.
fanlight | noun | A half-circle window over a door, with bars spreading out like a fan.
dormer | noun | A window set upright in a sloping roof.
newel | noun | The post at the end of a banister, or the central pillar of a spiral staircase.
baluster | noun | One of the short posts holding up a staircase handrail.
inglenook | noun | A cosy corner beside a large open fireplace.
firedog | noun | A metal stand for holding logs in a fireplace.
sconce | noun | A candle holder or light fixed to a wall.
bobeche | noun | A collar on a candlestick that catches dripping wax.
rushlight | noun | A cheap candle made by dipping the pith of a rush in fat.
gazump | verb | To raise the price of a house after agreeing to sell it to someone.
gazunder | verb | To lower an offer on a house just before the sale is completed.
bilk | verb | To cheat someone out of money.
mulct | verb | To take money from someone by fines, taxes or trickery.
truckle | verb | To give in meekly to someone more powerful.
genuflect | verb | To bend one knee to the ground as a sign of respect.
objurgate | verb | To scold or rebuke sharply.
upbraid | verb | To scold or tell someone off.
expostulate | verb | To argue strongly and earnestly against something.
harrumph | verb | To clear the throat noisily, or to grumble disapprovingly.
kibitz | verb | To watch and offer unwanted advice, especially at a card game.
sangfroid | noun | Calmness and composure in a difficult situation.
insouciance | noun | A cheerful lack of concern.
accidie | noun | Listlessness and apathy; not caring about anything.
velleity | noun | A wish so weak that it never leads to action.
hypnopompic | adjective | Relating to the drowsy state just before fully waking up.
hypnagogic | adjective | Relating to the drowsy state just before falling asleep.
somnambulist | noun | A sleepwalker.
lucubration | noun | Hard study, especially late at night.
hibernaculum | noun | A shelter where an animal spends the winter hibernating.
aestivate | verb | (of an animal) To spend a hot, dry season in an inactive state.
selcouth | adjective | Strange, unusual and marvellous.
eldritch | adjective | Weird and spooky.
will-o'-the-wisp | noun | A flickering light seen over marshes at night; something you can never catch.
boggart | noun | A mischievous household spirit in northern English folklore.
kelpie | noun | A shape-shifting water spirit of Scottish folklore, often in the form of a horse.
selkie | noun | A creature of folklore that can change from a seal into a human.
wyvern | noun | A dragon with two legs and wings, often seen in heraldry.
amphisbaena | noun | A mythical serpent with a head at each end.
hippogriff | noun | A mythical creature that is half horse and half griffin.
jackalope | noun | A mythical rabbit with antelope horns, from American folklore.
snallygaster | noun | A dragon-like monster from Maryland folklore.
hodag | noun | A horned, fanged monster from Wisconsin folklore.
cryptid | noun | An animal whose existence is claimed but not proven, like Bigfoot.
jackstraws | noun | A game of pick-up sticks.
knucklebones | noun | An old game of tossing and catching small bones or jacks.
bagatelle | noun | A table game of rolling balls into holes; also something of little importance.
quoits | noun | A game of throwing rings over a peg.
pall-mall | noun | An old game of hitting a wooden ball through a hoop with a mallet.
diabolo | noun | A juggling toy shaped like an hourglass, spun on a string between two sticks.
kendama | noun | A Japanese skill toy: a ball on a string caught on cups or a spike.
zoetrope | noun | A spinning drum with slits that makes the pictures inside look like they're moving.
thaumatrope | noun | A disc with a picture on each side that blend into one when twirled on strings.
birling | noun | The sport of log rolling, where two people try to stay standing on a floating log.
shinty | noun | A Scottish game like hockey, played with curved sticks.
fives | noun | A game in which a ball is hit against a wall with gloved hands.
bandy | noun | A game like ice hockey, played with a ball on a large rink.
skijoring | noun | A sport where a skier is pulled along by a horse, dog or vehicle.
spelunking | noun | Exploring caves as a hobby.
coasteering | noun | Moving along a rocky coastline by climbing, scrambling, jumping and swimming.
gurning | noun | Pulling grotesque faces, sometimes as a competition.
twitcher | noun | A birdwatcher who travels long distances to see rare birds.
dowsing | noun | Searching for underground water or metal using a forked stick or pendulum.
fletching | noun | The feathers on an arrow that keep it flying straight.
toxophilite | noun | A lover of archery; an archer.
gorgonize | verb | To stun or paralyse someone, as if with a stare.
ruddock | noun | An old name for the robin.
throstle | noun | An old name for the song thrush.
merrythought | noun | The wishbone of a bird.
sardoodledom | noun | Well-made but trivial and melodramatic plays.
gobemouche | noun | A gullible person who believes everything they hear.
jobbernowl | noun | A stupid person; a blockhead.
loblolly | noun | A thick porridge or gruel, once served to sailors.
whirligig | noun | A spinning toy such as a top or a pinwheel.
bilboquet | noun | A cup-and-ball toy: a ball on a string that is tossed and caught.
marplot | noun | A person who spoils a plan by meddling.
wowser | noun | A prudish person who wants to stop others enjoying themselves (Australian).
gadabout | noun | A person who always goes from one outing or party to another.
smellfungus | noun | A person who always finds fault; a grumbler.
crosspatch | noun | A bad-tempered person.
fussbudget | noun | A person who fusses over trivial things.
bellwether | noun | The lead sheep of a flock, wearing a bell; something that shows which way trends are going.
hodmandod | noun | A snail.
dumbledore | noun | An old country word for a bumblebee.
lacewing | noun | A delicate insect with lacy green wings, whose young eat aphids.
katydid | noun | A large green grasshopper-like insect named after the sound it makes.
antlion | noun | An insect whose larva digs a pit in sand to trap ants.
conniption | noun | A fit of rage or hysterics.
sockdolager | noun | A decisive blow or remark; something outstanding.
ripsnorter | noun | Something or someone exceptionally good or lively.
honeyfuggle | verb | To trick or win someone over with flattery.
slangwhanger | noun | A loud, abusive talker or writer.
spondulicks | noun | Money; cash.
bunco | noun | A swindle, especially one played at cards.
dunnage | noun | Loose material packed around cargo to protect it.
gunwale | noun | The upper edge of the side of a boat.
thole | noun | A peg on the side of a boat that holds an oar in place.
binnacle | noun | The stand on a ship's deck that holds the compass.
taffrail | noun | The rail around the stern of a ship.
bowsprit | noun | A pole sticking out from the front of a sailing ship.
davit | noun | A small crane on a ship for raising and lowering lifeboats.
capstan | noun | A rotating drum on a ship used for winding in ropes or cables.
fid | noun | A tapered wooden spike for separating strands of rope when splicing.
marlinspike | noun | A pointed metal tool for separating the strands of a rope.
scupper | noun | A hole in a ship's side that lets water drain off the deck.
sennit | noun | Braided cord or rope.
lubber | noun | A big, clumsy person, especially a clumsy sailor.
supercargo | noun | An officer on a merchant ship in charge of the cargo and its sale.
orlop | noun | The lowest deck of a ship.
jury-rig | verb | To make a temporary repair with whatever is to hand.
kedge | verb | To move a ship by hauling on a rope attached to a small anchor dropped some way ahead.
axilla | noun | The armpit.
popliteal | adjective | Relating to the hollow at the back of the knee.
hallux | noun | The big toe.
minimus | noun | The little finger or the little toe.
pollex | noun | The thumb.
uvula | noun | The fleshy flap that hangs down at the back of the throat.
tragus | noun | The small flap of cartilage in front of the opening of the ear.
singultus | noun | Hiccups (the medical word).
horripilation | noun | Goose bumps; hair standing on end from cold or fear.
phosphene | noun | The spots of light you see when you rub or press on your closed eyes.
paresthesia | noun | A tingling, prickling feeling, like pins and needles.
ambisinister | adjective | Equally clumsy with both hands.
sinistral | adjective | Left-handed.
epistaxis | noun | A nosebleed.
cephalalgia | noun | A headache.
odontalgia | noun | Toothache.
lethologica | noun | Being unable to remember the word you want.
agelast | noun | A person who never laughs.
gelotology | noun | The study of laughter and its effects on the body.
cachinnate | verb | To laugh loudly.
snirtle | verb | To snigger or laugh quietly.
fleer | verb | To laugh or grin mockingly.
nugatory | adjective | Of no value or importance.
jejune | adjective | Naive and simplistic; also dull.
supererogatory | adjective | Going beyond what is needed or expected.
rodomontade | noun | Boastful or bragging talk.
gasconade | noun | Extravagant boasting.
braggadocio | noun | Boastful or arrogant behaviour.
fanfaronade | noun | Swaggering, boastful talk or behaviour.
fustian | noun | Pompous, overblown speech or writing; also a thick cotton cloth.
apothegm | noun | A short, witty saying that expresses a general truth.
bromide | noun | A dull, unoriginal remark meant to soothe.
shibboleth | noun | A custom, word or belief that marks out members of a particular group.
canard | noun | An unfounded rumour or false story.
furphy | noun | A rumour or false story (Australian).
galoot | noun | A clumsy, oafish person.
clodhopper | noun | A clumsy person; also a large, heavy shoe.
comestible | noun | An item of food.
victuals | noun | Food and provisions.
trencherman | noun | A person who eats heartily.
collation | noun | A light, informal meal.
kedgeree | noun | A dish of rice, flaked smoked fish and hard-boiled eggs.
cullen skink | noun | A thick Scottish soup of smoked haddock, potatoes and onions.
crowdie | noun | A soft, crumbly Scottish cheese.
bannock | noun | A round, flat loaf, often made with oats and cooked on a griddle.
farl | noun | A triangular flatbread or scone made by cutting a round into quarters.
pikelet | noun | A small, thick pancake.
bara brith | noun | A Welsh fruit loaf made with tea-soaked dried fruit.
clootie dumpling | noun | A Scottish fruit pudding boiled in a cloth.
snickerdoodle | noun | A soft cookie rolled in cinnamon sugar.
galantine | noun | A dish of boned, stuffed meat or poultry served cold in jelly.
kickshaw | noun | A fancy but unsubstantial dish; also a trinket.
gewgaw | noun | A showy but worthless trinket.
bibelot | noun | A small decorative object or trinket.
tchotchke | noun | A small trinket or knick-knack.
gimcrack | adjective | Showy but flimsy and badly made.
frippery | noun | Showy, unnecessary decoration, especially on clothes.
furbelow | noun | A frill or flounce on a dress; showy trimming.
passementerie | noun | Decorative trimming made of braid, cord, beads or tassels.
rickrack | noun | A flat zigzag braid used to trim clothing.
selvedge | noun | The edge of woven fabric, finished so it doesn't fray.
placket | noun | A slit in a garment, such as at the neck, that makes it easier to put on.
epaulette | noun | An ornamental shoulder piece on a uniform.
aiguillette | noun | An ornamental braided cord worn on the shoulder of a uniform.
tuffet | noun | A footstool or low seat; also a tuft of grass.
hassock | noun | A cushion for kneeling on in church; a footstool.
pouffe | noun | A large, firm cushion used as a low seat or footrest.
mangle | noun | An old machine with rollers for squeezing water out of washed laundry.
warming pan | noun | A covered metal pan of hot coals on a long handle, used to warm a bed.
pattens | noun | Wooden overshoes on raised soles, worn to keep feet out of the mud.
ewer | noun | A large jug with a wide mouth.
sporran | noun | A small pouch worn hanging at the front of a kilt.
glengarry | noun | A brimless Scottish cap with a crease along the top and ribbons at the back.
boater | noun | A stiff straw hat with a flat top and a brim.
busby | noun | A tall fur hat worn with some military dress uniforms.
shako | noun | A tall, cylindrical military hat with a peak and a plume.
toque | noun | A tall white chef's hat; also a small brimless hat.
galluses | noun | Braces for holding up trousers (US dialect).
woolgathering | noun | Indulging in aimless daydreaming.
hurkle-durkle | verb | To lie in bed or lounge about long after it's time to get up.
triskaidekaphobia | noun | Fear of the number 13.
paraskevidekatriaphobia | noun | Fear of Friday the 13th.
omphaloskepsis | noun | Contemplating your own navel as an aid to meditation.
apophenia | noun | The tendency to see meaningful connections between unrelated things.
pareidolia | noun | Seeing faces or patterns in random things, like clouds or electric sockets.
fenestration | noun | The arrangement of windows in a building.
uxorious | adjective | Extremely fond of, or devoted to, one's wife.
avuncular | adjective | Kind and friendly towards a younger person, like an uncle.
materteral | adjective | Like or relating to an aunt.
ultimogeniture | noun | A system in which the youngest child inherits everything.
sororal | adjective | Of or like a sister.
cotyledon | noun | The first leaf or leaves that sprout from a seed.
samara | noun | A winged seed, like a sycamore "helicopter".
pappus | noun | The tuft of fluffy hairs on a seed, like those on a dandelion clock.
pome | noun | A fruit with a core of seeds surrounded by flesh, such as an apple or pear.
drupe | noun | A fruit with a hard stone in the middle, such as a plum or cherry.
hesperidium | noun | A citrus fruit with a tough rind, such as an orange.
bract | noun | A leaf-like part at the base of a flower, sometimes brightly coloured.
rhizome | noun | An underground stem that sends out roots and shoots, like ginger.
stolon | noun | A runner: a creeping stem that roots to form new plants, as in strawberries.
epiphyte | noun | A plant that grows on another plant without harming it, like many orchids.
sphagnum | noun | A moss that grows in bogs and slowly forms peat.
cleavers | noun | A climbing plant with hooked bristles that stick to clothes.
burdock | noun | A plant with large leaves and prickly burrs that stick to clothing and fur.
teasel | noun | A tall plant with prickly flower heads, once used to raise the nap on cloth.
samphire | noun | A fleshy plant that grows on sea cliffs and salt marshes, eaten as a vegetable.
salsify | noun | A plant with a long root eaten as a vegetable, said to taste like oysters.
medlar | noun | A small brown fruit that is eaten only once it is overripe and soft.
rambutan | noun | A red tropical fruit covered in soft, hair-like spines.
salak | noun | A tropical fruit with scaly brown skin, also called snake fruit.
tamarillo | noun | An egg-shaped red fruit, also called a tree tomato.
sloe | noun | The small, sour blue-black fruit of the blackthorn bush.
bilberry | noun | A small dark-blue berry from a low moorland shrub, related to the blueberry.
cloudberry | noun | An orange berry like a raspberry, growing in northern bogs and moors.
damson | noun | A small purple-black plum.
greengage | noun | A sweet green plum.
potoo | noun | A night bird of Central and South America with huge eyes that disguises itself as a branch.
hoatzin | noun | A South American bird whose chicks have claws on their wings.
bowerbird | noun | A bird whose male builds and decorates a structure to attract a mate.
dunnock | noun | A small brown songbird, also called a hedge sparrow.
wryneck | noun | A small woodpecker that can twist its neck almost all the way round.
nightjar | noun | A night-flying bird with mottled camouflage and a churring call.
kittiwake | noun | A small gull that nests on sea cliffs, named after its call.
bittern | noun | A shy marsh bird with a deep booming call.
shrike | noun | A songbird that stores its prey by spiking it on thorns.
godwit | noun | A long-legged wading bird with a long, slightly upturned bill.
dotterel | noun | A small plover; also an old word for a foolish person.
agouti | noun | A long-legged rodent from Central and South America.
binturong | noun | A tree-dwelling animal of Southeast Asia whose scent smells like popcorn.
kinkajou | noun | A rainforest animal with a long gripping tail, also called a honey bear.
fossa | noun | A cat-like predator found only in Madagascar.
dugong | noun | A large sea mammal that grazes on seagrass, related to the manatee.
okapi | noun | A forest animal related to the giraffe, with zebra-like stripes on its legs.
gerenuk | noun | A long-necked antelope that stands on its hind legs to feed.
pika | noun | A small, round-eared relative of the rabbit that lives on rocky mountainsides.
quoll | noun | A spotted, cat-sized marsupial from Australia and New Guinea.
numbat | noun | A small striped Australian marsupial that eats termites.
hellbender | noun | A giant salamander that lives in North American streams.
olm | noun | A blind, pale salamander that lives in caves in Europe.
caecilian | noun | A legless amphibian that looks like a worm or a snake.
coelacanth | noun | A fish thought to have died out with the dinosaurs until one was caught in 1938.
remora | noun | A fish that attaches itself to sharks and other large animals with a sucker.
lagniappe | noun | A small extra gift given to a customer with a purchase.
makeweight | noun | Something added to make up the weight or to fill a gap.
logrolling | noun | Trading favours, especially politicians agreeing to back each other's bills.
psephology | noun | The study of elections and voting.
sortition | noun | Choosing people for a job by drawing lots.
ochlocracy | noun | Government by a mob.
kakistocracy | noun | Government by the least qualified or worst people.
gerontocracy | noun | Government by old people.
pantisocracy | noun | An imagined ideal community in which everyone is equal and all share in ruling.
monkeyshines | noun | Mischievous tricks or pranks.
skylark | verb | To play tricks or fool about.
gambol | verb | To run or jump about playfully.
curvet | verb | (of a horse) To make a light, graceful leap.
caracole | verb | (of a horse or rider) To make a half turn to the left or right.
galliard | noun | A lively Renaissance dance with leaps and hops.
pavane | noun | A slow, stately Renaissance court dance.
hornpipe | noun | A lively solo dance traditionally associated with sailors.
strathspey | noun | A slow Scottish dance.
ceilidh | noun | A social gathering with Scottish or Irish folk music and dancing.
hootenanny | noun | An informal gathering with folk music and singing.
mummer | noun | An actor in a traditional masked folk play.
jongleur | noun | A travelling medieval minstrel or entertainer.
hurdy-gurdy | noun | A medieval instrument played by turning a handle that rubs a wheel against strings.
crumhorn | noun | A Renaissance wind instrument with a curved end and a buzzing sound.
shawm | noun | A medieval reed instrument, an ancestor of the oboe.
ophicleide | noun | An old brass instrument with keys, later replaced by the tuba.
theremin | noun | An electronic instrument played by moving the hands near it without touching it.
celesta | noun | A keyboard instrument whose hammers strike metal plates, giving a bell-like sound.
psaltery | noun | An ancient instrument with strings stretched over a flat box, plucked with the fingers.
flageolet | noun | A small flute like a recorder; also a kind of small, pale bean.
calliope | noun | A keyboard instrument with steam whistles, heard at fairs and on riverboats.
kalimba | noun | A thumb piano: a small box with metal tongues plucked by the thumbs.
furlong | noun | A distance of an eighth of a mile, used in horse racing.
cubit | noun | An ancient unit of length based on the forearm, about 18 inches.
smoot | noun | A joke unit of length, about 5 feet 7 inches, named after a student whose height it was.
barleycorn | noun | An old unit of length equal to a third of an inch.
firkin | noun | A small cask, or a measure equal to a quarter of a barrel.
gill | noun | A unit of liquid volume equal to a quarter of a pint.
scruple | noun | An old unit of weight used by chemists, about 1.3 grams.
pennyweight | noun | A unit of weight for precious metals, a twentieth of a troy ounce.
lustrum | noun | A period of five years.
antipodes | noun | Places on exactly opposite sides of the earth.
littoral | noun | The area along the shore of a sea or lake.
machair | noun | Low-lying fertile grassland just behind a beach, as in western Scotland.
carr | noun | Boggy wooded land, usually with willow or alder trees.
moraine | noun | A ridge of rocks and soil left behind by a glacier.
hummock | noun | A small hill or mound.
tussock | noun | A clump or tuft of grass.
haugh | noun | A low-lying meadow beside a river.
combe | noun | A short valley or hollow on a hillside.
clough | noun | A steep-sided valley or ravine (northern England).
sward | noun | An expanse of short grass.
lea | noun | An open area of grassland or pasture.
wold | noun | A piece of high, open, rolling countryside.
holloway | noun | A sunken lane worn deep into the ground by centuries of use.
snicket | noun | A narrow passage between houses (northern England).
twitten | noun | A narrow path between walls or hedges (Sussex).
boreen | noun | A narrow country lane (Irish).
stile | noun | Steps or a gap that let people climb over a fence while keeping animals in.
ambigram | noun | A word or design that reads the same when turned upside down or mirrored.
lipogram | noun | A piece of writing that deliberately avoids using a particular letter.
pangram | noun | A sentence that uses every letter of the alphabet.
aptronym | noun | A name that suits its owner's job, like a baker called Mr. Bunn.
mondegreen | noun | A misheard phrase, especially a misheard song lyric.
eggcorn | noun | A word or phrase mistakenly used for one that sounds alike and almost makes sense.
spoonerism | noun | Swapping the first sounds of two words by mistake, like "tease my ears" for "ease my tears".
retronym | noun | A new name for an old thing to tell it apart from a newer version, like "landline".
backronym | noun | A phrase made up to fit the letters of an existing word.
toponym | noun | A place name, or a word that comes from one.
demonym | noun | A word for the people of a place, like "Liverpudlian".
octothorpe | noun | The # symbol.
interrobang | noun | A punctuation mark that combines a question mark and an exclamation mark.
pilcrow | noun | The paragraph mark (¶).
obelus | noun | The division sign (÷).
virgule | noun | A slash (/).
diaeresis | noun | Two dots over a vowel showing it is sounded separately, as in "naïve".
guillemets | noun | The angled quotation marks « » used in French and other languages.
colophon | noun | A publisher's emblem, or a note at the end of a book about how it was made.
incunabulum | noun | A book printed before 1501, in the earliest days of printing in Europe.
palimpsest | noun | A manuscript page that was scraped and reused, with traces of the old writing still visible.
marginalia | noun | Notes written in the margins of a book.
foxing | noun | Brown spots and stains on old paper.
recto | noun | The right-hand page of an open book.
verso | noun | The left-hand page of an open book, or the back of a sheet of paper.
frontispiece | noun | An illustration facing the title page of a book.
quire | noun | Twenty-four or twenty-five sheets of paper; a set of folded sheets in a book.
florilegium | noun | A collection of extracts from literature; an anthology.
chrestomathy | noun | A collection of selected passages, especially for learning a language.
hornbook | noun | An old teaching aid: a printed alphabet on a paddle, covered with a thin sheet of horn.
lollop | verb | To move along in an ungainly, bounding way.
caterwaul | verb | To make a shrill howling noise, like a cat.
ululate | verb | To howl or wail with a trilling sound.
sough | verb | (of the wind) To make a soft murmuring or sighing sound.
plangent | adjective | Loud and resonant, with a mournful tone.
stentorian | adjective | (of a voice) Very loud and powerful.
tintinnabulation | noun | The ringing or jingling of bells.
skirr | verb | To move quickly, especially with a whirring sound.
popinjay | noun | A vain, chattering person; also an old word for a parrot.
dandiprat | noun | A small or insignificant person.
hugger-mugger | noun | Secrecy; also confusion or muddle.
skimble-skamble | adjective | Rambling and muddled; nonsensical.
hurly-burly | noun | Busy, noisy activity; commotion.
argle-bargle | noun | Lots of talk that means very little.
pell-mell | adverb | In a confused, rushed or disorderly way.
mubble-fubbles | noun | A fit of low spirits; the blues.
elflock | noun | A tangled lock of hair, as if knotted by elves.
cowlick | noun | A tuft of hair that sticks up and won't lie flat.
sphenopalatine ganglioneuralgia | noun | Brain freeze: a sharp headache from eating something very cold.
didoes | noun | Mischievous tricks or pranks.
"""

# Never in this pack: anything that looks rude or adult, even when the real meaning is innocent.
BANNED = re.compile(r"\b(sex|sexy|drunk|beer|wine|alcohol|whisky|rum|gin|ale|cigar|cigarette|kill|murder|blood|bum|butt|tit|cock|ass)\b", re.I)


def slug(word: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", word.lower().replace("'", "")).strip("-")


def main() -> None:
    items = []
    seen = set()
    problems = []
    for line in WORDS.strip().splitlines():
        parts = [p.strip() for p in line.split("|")]
        if len(parts) != 3 or not all(parts):
            problems.append(f"bad line: {line}")
            continue
        word, pos, definition = parts
        if pos not in {"noun", "verb", "adjective", "adverb"}:
            problems.append(f"{word}: odd part of speech {pos}")
        if len(definition) > 120:
            problems.append(f"{word}: definition is {len(definition)} characters")
        if not definition.endswith((".", ")")):
            problems.append(f"{word}: definition should end with a full stop")
        if BANNED.search(definition) or BANNED.search(word):
            problems.append(f"{word}: uses a word we keep out of this pack")
        if word.lower() in definition.lower():
            problems.append(f"{word}: definition repeats the word")
        id_ = slug(word)
        if id_ in seen:
            problems.append(f"duplicate: {word}")
        seen.add(id_)
        items.append({"id": id_, "word": word, "pos": pos, "definition": definition})
    if problems:
        print("\n".join(problems), file=sys.stderr)
        sys.exit(1)
    out = Path(__file__).resolve().parent.parent / "data" / "packs" / "fakedef.json"
    out.write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {len(items)} words to {out}")


if __name__ == "__main__":
    main()
