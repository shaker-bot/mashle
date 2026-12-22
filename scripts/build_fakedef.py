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
hemostat | noun | A clamp surgeons use to pinch a vessel shut and stop bleeding.
sphygmomanometer | noun | The device with an inflatable cuff used to measure pressure in the arteries.
otoscope | noun | The lighted tool a doctor uses to look inside your ears.
ophthalmoscope | noun | An instrument for looking at the back of the eye.
rongeur | noun | A strong surgical tool with a scooped tip for nipping away bone.
curette | noun | A small scoop-shaped surgical tool for scraping tissue.
trephine | noun | A small crown saw surgeons use to cut out a circle of bone.
bougie | noun | A thin flexible rod doctors use to widen a passage in the body.
nosology | noun | The branch of medicine that classifies diseases.
sequela | noun | A condition left behind by an earlier illness or injury.
prodrome | noun | An early symptom warning that an illness is on its way.
nostrum | noun | A quack medicine or pet cure-all of doubtful value.
panacea | noun | A supposed remedy for every disease or problem.
physic | noun | An old word for medicine or the art of healing.
leechcraft | noun | An old word for the art of healing.
cicatrix | noun | The scar left by a healed wound.
bunion | noun | A bony bump at the base of the big toe.
chilblain | noun | An itchy red swelling on toes or fingers caused by cold.
whitlow | noun | A painful infection near a fingernail or toenail.
hangnail | noun | A bit of torn skin at the side of a fingernail.
wen | noun | A harmless cyst on the skin, usually on the scalp.
stye | noun | A red, sore lump on the edge of the eyelid.
chalazion | noun | A small painless lump in the eyelid caused by a blocked oil gland.
ptosis | noun | The drooping of an upper eyelid.
strabismus | noun | A condition where the two eyes don't line up when looking at something.
nystagmus | noun | Rapid, involuntary movement of the eyes.
presbyopia | noun | The loss of close-up focus that makes older people need reading glasses.
anosmia | noun | The loss of the sense of smell.
ageusia | noun | The loss of the sense of taste.
prosopagnosia | noun | An inability to recognise faces, even familiar ones.
synesthesia | noun | A blending of the senses, such as seeing colours when hearing music.
aphasia | noun | Loss of the ability to use or understand speech after an injury to the brain.
bruxism | noun | Habitual grinding of the teeth, especially during sleep.
trismus | noun | Lockjaw: a spasm that keeps the mouth from opening.
sialorrhea | noun | Excessive drooling.
xerostomia | noun | Dryness of the mouth from too little saliva.
bromodosis | noun | Smelly feet.
deglutition | noun | The act of swallowing.
mastication | noun | The act of chewing.
micturition | noun | The act of passing urine.
rhinorrhea | noun | A runny nose.
emesis | noun | The act of being sick to your stomach and throwing up.
pyrosis | noun | Heartburn.
dyspepsia | noun | Indigestion.
pyrexia | noun | A fever.
diaphoresis | noun | Heavy sweating.
urticaria | noun | Hives: an itchy, raised rash.
pruritus | noun | Severe itching of the skin.
ecchymosis | noun | The medical word for a bruise.
petechia | noun | A tiny red or purple dot on the skin caused by a broken capillary.
syncope | noun | Fainting; also the dropping of sounds from the middle of a word.
hirsutism | noun | Unusually heavy growth of body hair.
canities | noun | Greying or whitening of the hair.
torticollis | noun | A stiff, twisted neck that tilts the head to one side.
kyphosis | noun | An excessive outward curve of the upper back.
lordosis | noun | An inward curve of the lower spine.
syndactyly | noun | Having webbed or joined fingers or toes.
polydactyly | noun | Having extra fingers or toes.
xiphoid | adjective | Shaped like a sword, as in the lowest tip of the breastbone.
acetabulum | noun | The cup-shaped socket of the hip joint.
olecranon | noun | The bony point of the elbow.
malleolus | noun | The bony knob on either side of the ankle.
manubrium | noun | The broad upper part of the breastbone.
fontanelle | noun | The soft spot on a baby's skull.
frenulum | noun | The little fold of tissue that anchors the underside of the tongue.
vomer | noun | The thin bone that divides the nostrils.
nares | noun | The nostrils.
tympanum | noun | The eardrum.
cerumen | noun | Earwax.
vibrissae | noun | Whiskers; also the stiff hairs inside the nose.
rheum | noun | Watery discharge from the eyes or nose.
gowpen | noun | Two hands cupped together, or the amount they can hold.
lanugo | noun | The fine, downy hair that covers a baby before birth.
vernix | noun | The waxy white coating on a newborn baby's skin.
meconium | noun | A newborn baby's very first poo.
colostrum | noun | The first milk a mother produces after giving birth.
puerperal | adjective | Relating to the time just after childbirth.
gravid | adjective | Pregnant.
parturition | noun | The act of giving birth.
occiput | noun | The back of the head.
sinciput | noun | The front half of the skull, including the forehead.
vertex | noun | The highest point; the crown of the head.
oxter | noun | A Scottish and Irish word for the armpit.
thenar | noun | The fleshy mound at the base of the thumb.
anconeus | noun | A small muscle at the back of the elbow.
sartorius | noun | The longest muscle in the body, running from the hip to the inner knee.
masseter | noun | The powerful jaw muscle used for chewing.
risorius | noun | A facial muscle that pulls the corners of the mouth sideways into a grin.
hallux valgus | noun | The medical name for a big toe that angles inward, forming a bunion.
psittacosis | noun | A lung infection caught from parrots and other birds.
trachoma | noun | A contagious eye infection that can cause blindness.
yaws | noun | A tropical skin disease that causes raspberry-like bumps.
ague | noun | An old word for a fever with shivering fits, often malaria.
dropsy | noun | An old word for swelling caused by fluid building up in the body.
quinsy | noun | An abscess that forms beside a tonsil.
scrofula | noun | Tuberculosis of the neck glands, once called the king's evil.
catarrh | noun | A build-up of mucus in the nose or throat.
grippe | noun | An old word for influenza.
glanders | noun | A serious contagious disease of horses.
murrain | noun | A plague affecting cattle, like the fifth plague of Egypt.
poultice | noun | A soft, moist mass of herbs or bread pressed onto sore skin.
tisane | noun | A herbal tea, once taken as medicine.
electuary | noun | A medicine mixed with honey or syrup.
linctus | noun | A thick, syrupy cough medicine.
embrocation | noun | A liquid rubbed on the body to ease muscle pain.
unguent | noun | A soothing ointment.
vulnerary | adjective | Useful for healing wounds.
febrifuge | noun | A medicine that brings down a fever.
emetic | noun | Something swallowed to make you throw up.
styptic | adjective | Able to stop bleeding by tightening the tissue.
errhine | noun | A medicine sniffed up the nose to cause sneezing.
theriac | noun | An ancient remedy with dozens of ingredients, once thought to cure poison.
iatrogenic | adjective | (of an illness) Caused by medical treatment itself.
idiopathic | adjective | (of a disease) With no known cause.
valetudinarian | noun | A person who worries too much about their health.
apothecary | noun | An old word for someone who prepared and sold medicines.
sawbones | noun | A slang word for a surgeon.
algophobia | noun | An abnormal fear of pain.
trypophobia | noun | A strong dislike of clusters of small holes.
arachibutyrophobia | noun | The fear of peanut butter sticking to the roof of your mouth.
nomophobia | noun | The fear of being without your mobile phone.
coulrophobia | noun | An abnormal fear of clowns.
pogonophobia | noun | An abnormal fear of beards.
gephyrophobia | noun | An abnormal fear of crossing bridges.
globophobia | noun | An abnormal fear of balloons.
ablutophobia | noun | An abnormal fear of washing or bathing.
hippopotomonstrosesquippedaliophobia | noun | A jokingly long name for the fear of long words.
vinculum | noun | The horizontal line drawn between the top and bottom of a fraction.
subtrahend | noun | The number being taken away in a subtraction.
minuend | noun | The number you take something away from in a subtraction.
augend | noun | The first number in an addition, to which another is added.
multiplicand | noun | The number that gets multiplied by another.
radicand | noun | The number under a square root sign.
googolplex | noun | The number 1 followed by a googol of zeros.
myriad | noun | Originally ten thousand; now any countless number.
gross | noun | Twelve dozen; 144.
apothem | noun | The line from the centre of a regular polygon to the middle of a side.
torus | noun | A doughnut-shaped solid.
frustum | noun | What's left of a cone or pyramid when its top is sliced off.
annulus | noun | The flat ring shape between two circles with the same centre.
lemniscate | noun | A curve shaped like a figure eight or infinity sign.
cardioid | noun | A heart-shaped curve traced by a point on one circle rolling around another.
catenary | noun | The curve a chain makes when it hangs between two points.
cycloid | noun | The curve traced by a point on the rim of a rolling wheel.
brachistochrone | noun | The curve down which a sliding bead reaches the bottom in the least time.
asymptote | noun | A line that a curve gets closer and closer to but never meets.
rhombus | noun | A four-sided shape with equal sides but not necessarily equal angles.
quincunx | noun | Five things arranged like the five on a dice.
icosahedron | noun | A solid with twenty faces.
dodecahedron | noun | A solid with twelve faces.
tesseract | noun | A four-dimensional version of a cube.
polyomino | noun | A shape made of equal squares joined edge to edge, like a Tetris piece.
chiliagon | noun | A polygon with one thousand sides.
hendecagon | noun | A polygon with eleven sides.
enneagon | noun | A polygon with nine sides.
abscissa | noun | The horizontal, or x, coordinate of a point on a graph.
ordinate | noun | The vertical, or y, value of a point on a graph.
algorism | noun | Arithmetic using the numerals 0 to 9.
lemma | noun | A small proven result used as a stepping stone to a bigger proof.
corollary | noun | A result that follows easily from something already proved.
surd | noun | A root that can't be written as an exact fraction, like the square root of 2.
mantissa | noun | The part of a logarithm after the decimal point.
factorial | noun | A whole number multiplied by every whole number below it, down to one.
repunit | noun | A number made only of ones, like 1111.
repdigit | noun | A number made of one figure over and over, like 7777.
cryptarithm | noun | A sum puzzle in which letters stand for the numerals.
nomogram | noun | A chart you lay a ruler across to read off the answer to a calculation.
planimeter | noun | An instrument for measuring the area of a shape by tracing its outline.
pantograph | noun | A jointed frame for copying a drawing at a larger or smaller size.
theodolite | noun | An instrument surveyors use to measure angles.
alidade | noun | The sighting device on a surveying or star-measuring instrument.
isopleth | noun | A line on a map joining places with the same value of something.
sexagesimal | adjective | Based on the number sixty, like minutes and seconds.
vigesimal | adjective | Based on the number twenty.
duodecimal | adjective | Based on the number twelve.
bijection | noun | A perfect pairing of two sets, with nothing left over on either side.
manifold | noun | In maths, a space that looks flat when you zoom in close enough.
stochastic | adjective | Involving chance or randomness.
heuristic | noun | A rule of thumb that usually gives a good enough answer.
tessellate | verb | To fit together in a repeating pattern with no gaps.
amicable | adjective | In maths, describes two numbers whose proper divisors add up to each other.
nybble | noun | Half a byte; four bits.
kludge | noun | A clumsy fix that works but isn't pretty.
grok | verb | To understand something completely and intuitively.
daemon | noun | A computer program that runs quietly in the background.
cruft | noun | Badly designed or leftover code that piles up in old software.
heisenbug | noun | A software fault that vanishes when you try to study it.
bogosort | noun | A joke way of ordering a list: shuffle it until it happens to be right.
quine | noun | A computer program that prints out its own source code.
idempotent | adjective | Having the same effect whether you do it once or many times.
memoize | verb | To store the results of a calculation so it needn't be repeated.
mutex | noun | A lock that lets only one part of a program use something at a time.
semaphore | noun | Signalling with flags; also a counter that controls access in software.
checksum | noun | A number used to check that data hasn't been changed or garbled.
endianness | noun | The order in which a computer stores the bytes of a number.
polymorphism | noun | In programming, letting one name or interface work with many types of thing.
concatenate | verb | To join things together end to end, such as strings of text.
steganography | noun | Hiding a secret message inside something ordinary, like a picture.
glyph | noun | A single carved or printed symbol or character.
ligature | noun | Two or more letters joined into one printed character.
kerning | noun | Adjusting the space between pairs of letters in printing.
leading | noun | In typesetting, the space between lines of text.
serif | noun | The small stroke at the end of a letter in some typefaces.
dogfooding | noun | Using your own company's product before selling it to others.
bikeshedding | noun | Wasting time debating trivial details while ignoring big issues.
yak shaving | noun | Doing a string of small unrelated tasks before you can do the one you meant to.
vaporware | noun | Software or gadgets that are announced but never appear.
foobar | noun | A made-up placeholder name used by programmers.
tarball | noun | A bundle of computer files packed together into one archive.
bitrot | noun | The gradual decay of stored data or neglected software.
rubberducking | noun | Solving a programming problem by explaining it aloud to a bath toy.
thunk | noun | A small piece of code wrapped up to be run later; also a dull thud.
skeuomorph | noun | A design that copies the look of an older object, like a floppy disk "save" icon.
mojibake | noun | Garbled text that appears when a computer uses the wrong character set.
greeking | noun | Filling a page design with nonsense text to show how it will look.
lorem ipsum | noun | Scrambled Latin used as dummy text in page designs.
ephod | noun | A decorated garment worn by the high priest of ancient Israel.
phylactery | noun | A small leather box holding scripture, worn by Jewish men during prayer.
shofar | noun | A ram's horn blown on Jewish holy days.
shekel | noun | An ancient Hebrew unit of weight and silver coin.
omer | noun | An ancient Hebrew dry measure; the Israelites gathered one of manna each per day.
ephah | noun | An ancient Hebrew dry measure equal to ten omers.
behemoth | noun | A huge beast described in the Book of Job.
leviathan | noun | A giant sea monster mentioned in the Bible.
nethinim | noun | Servants who worked in the ancient temple in Jerusalem.
seraph | noun | An angel described in Isaiah as having six wings.
selah | noun | A mysterious word in the Psalms, possibly telling musicians to pause.
sackbut | noun | An early kind of trombone.
timbrel | noun | A small hand drum like a tambourine, played by Miriam in the Bible.
hosanna | noun | A shout of praise, called out as Jesus rode into Jerusalem.
tithe | noun | A tenth of your income given to the church.
gleaning | noun | Gathering grain left behind by harvesters, as Ruth did.
winnow | verb | To blow the chaff away from grain.
chaff | noun | The dry husks separated from grain during threshing.
tares | noun | Weeds growing among wheat in one of Jesus's parables.
publican | noun | A tax collector in the Bible; in Britain, someone who runs a pub.
tetrarch | noun | A ruler of one quarter of a province, such as Herod Antipas.
sanhedrin | noun | The highest court of the ancient Jews.
pharisee | noun | A member of a strict ancient Jewish group; also a self-righteous person.
septuagint | noun | The ancient Greek translation of the Hebrew scriptures.
vulgate | noun | The Latin version of the Bible made mainly by Saint Jerome.
apocrypha | noun | Writings left out of some versions of the Bible.
pentateuch | noun | The first five books of the Bible.
epistle | noun | A letter, especially one in the New Testament.
exegesis | noun | Careful explanation of a text, especially scripture.
hermeneutics | noun | The study of how to interpret texts, especially the Bible.
beatitude | noun | A state of great joy; also one of Jesus's "blessed are" sayings.
doxology | noun | A short hymn of praise to God.
antiphon | noun | A short verse sung by alternating groups in church.
canticle | noun | A hymn or chant with words taken from the Bible.
psalter | noun | A book containing the Psalms.
lectern | noun | A tall stand for holding a book while someone reads aloud.
lectionary | noun | A book or list of Bible passages to be read on particular days.
nave | noun | The long central part of a church where people sit.
transept | noun | The part of a church that sticks out sideways, making a cross shape.
apse | noun | The rounded end of a church, behind the altar.
chancel | noun | The part of a church near the altar, for the clergy and choir.
reredos | noun | A decorated screen behind an altar.
rood screen | noun | A carved partition between the main hall of a church and the choir.
aumbry | noun | A small cupboard in the wall of a church.
piscina | noun | A stone basin near a church altar for draining away water.
pyx | noun | A small box used to carry the communion bread to the sick.
ciborium | noun | A lidded cup for holding communion bread.
paten | noun | A small plate for communion bread.
thurible | noun | A metal incense burner swung on chains in church.
aspergillum | noun | A brush or perforated ball for sprinkling holy water.
crosier | noun | The hooked staff carried by a bishop.
mitre | noun | The tall, pointed hat worn by a bishop.
zucchetto | noun | The small round skullcap worn by the Pope and other clergy.
biretta | noun | A square cap with ridges on top, worn by some clergy.
surplice | noun | A loose white gown worn by church choirs and clergy.
cassock | noun | A long, close-fitting robe worn by clergy.
chasuble | noun | A sleeveless outer robe worn by a priest at Mass.
cope | noun | A long, cloak-like garment worn by clergy in processions.
maniple | noun | A strip of cloth once worn on the left arm by a priest.
verger | noun | A church caretaker who also leads processions.
sexton | noun | A person who looks after a church, rings its bell and digs its graves.
beadle | noun | A minor parish officer who once kept order in church.
prebendary | noun | A senior clergyman paid from a cathedral's funds.
prelate | noun | A high-ranking member of the clergy.
anchorite | noun | A religious hermit who lived walled up in a small room.
stylite | noun | A holy hermit who lived on top of a pillar.
cenobite | noun | A member of a religious community, such as a monk in a monastery.
novitiate | noun | The training period for a new monk or nun.
matins | noun | A church service held in the early morning or at night.
compline | noun | The last church service of the day.
vespers | noun | An evening church service.
tenebrae | noun | A Holy Week service in which candles are put out one by one.
shrove tuesday | noun | The day before Lent begins, when people eat pancakes.
martinmas | noun | The feast of a soldier saint, held on 11 November.
michaelmas | noun | The feast of an archangel, held on 29 September.
lammas | noun | A harvest festival held on 1 August, when bread was blessed.
candlemas | noun | A Christian festival held on 2 February.
whitsun | noun | The seventh Sunday after Easter; Pentecost.
simony | noun | The buying or selling of church jobs or holy favours.
glebe | noun | Land that once provided income for a parish priest.
advowson | noun | In English law, the right to choose a parish's priest.
beadsman | noun | A person paid to pray for someone else.
palmer | noun | A pilgrim who carried a leaf to show they had been to the Holy Land.
jeremiad | noun | A long, mournful complaint.
jezebel | noun | A shamelessly scheming woman, named after a queen in the Bible.
maudlin | adjective | Tearfully sentimental, from a form of the name Magdalene.
golgotha | noun | A place of burial or suffering, from the hill where Jesus was crucified.
gehenna | noun | A place of torment, named after a valley outside Jerusalem.
methuselah | noun | A very large bottle, or a very old man, named after a Bible character.
jeroboam | noun | An oversized bottle holding four ordinary ones, named after a Bible king.
nebuchadnezzar | noun | A giant bottle holding twenty ordinary ones, named after a king of Babylon.
nimrod | noun | A skilled hunter in the Bible; in American slang, a silly person.
trireme | noun | An ancient Greek warship with three rows of oars on each side.
hoplite | noun | A heavily armed foot soldier of ancient Greece.
helot | noun | A serf owned by the state in ancient Sparta.
satrap | noun | A provincial governor in ancient Persia.
archon | noun | A chief magistrate in ancient Athens.
lictor | noun | A Roman attendant who carried the fasces before a magistrate.
fasces | noun | A bundle of rods around an axe, a symbol of power in ancient Rome.
quaestor | noun | A Roman official in charge of money.
aedile | noun | A Roman official who looked after public buildings and games.
retiarius | noun | A gladiator who fought with a net and trident.
secutor | noun | A gladiator trained to fight the net-man.
hypocaust | noun | A Roman underfloor heating system.
strigil | noun | A curved scraper Romans used to clean oil and dirt off the skin.
garum | noun | A strong fermented fish sauce loved by the ancient Romans.
triclinium | noun | A Roman dining room with couches on three sides.
vomitorium | noun | A passage that let crowds pour out of a Roman amphitheatre.
velarium | noun | The huge awning that shaded spectators in the Colosseum.
caldarium | noun | The hot room in a Roman bathhouse.
fibula | noun | A Roman brooch like a safety pin; also a bone in the lower leg.
amphora | noun | A tall two-handled jar used by the Greeks and Romans.
rhyton | noun | An ancient drinking cup shaped like a horn or an animal's head.
krater | noun | A large ancient Greek bowl for mixing drinks with water.
ostracon | noun | A broken piece of pottery with writing on it.
ostracize | verb | To shut someone out of a group; originally, to banish by vote on pottery.
stele | noun | An upright stone slab carved with writing or pictures.
cartouche | noun | An oval frame around a pharaoh's name in hieroglyphs.
canopic jar | noun | A container for a mummy's organs in ancient Egypt.
shabti | noun | A small figure placed in an Egyptian tomb to work for the dead.
mastaba | noun | A flat-topped, bench-shaped tomb from ancient Egypt.
sistrum | noun | A sacred metal rattle of ancient Egypt.
ziggurat | noun | A stepped temple tower of ancient Mesopotamia.
cuneiform | noun | Ancient wedge-shaped writing pressed into clay.
quipu | noun | Knotted cords the Inca used to keep records.
atlatl | noun | A stick used to throw a spear farther, known to the Aztecs.
chinampa | noun | A floating-style garden plot built in shallow lakes by the Aztecs.
menhir | noun | A tall standing stone put up in prehistoric times.
dolmen | noun | A prehistoric tomb made of upright stones with a flat stone on top.
cromlech | noun | A prehistoric circle of standing stones, or a stone tomb.
broch | noun | A round stone tower built in Iron Age Scotland.
crannog | noun | An ancient dwelling built on an artificial island in a lake.
barrow | noun | A mound of earth built over an ancient grave.
midden | noun | An ancient rubbish heap studied by archaeologists.
torc | noun | A twisted metal neck ring worn by the ancient Celts.
runestone | noun | A boulder carved with old Norse writing.
skald | noun | A Viking court poet.
jarl | noun | A Norse or Danish chief.
danegeld | noun | A tax raised in England to pay off Viking raiders.
weregild | noun | Money paid to the family of someone who had been slain.
witenagemot | noun | The council that advised Anglo-Saxon kings.
thane | noun | A man who held land from an Anglo-Saxon king in return for service.
ceorl | noun | A free peasant in Anglo-Saxon England.
reeve | noun | A local official who managed a medieval manor.
villein | noun | A medieval peasant bound to a lord's land.
franklin | noun | A medieval English landowner who was free but not noble.
seneschal | noun | The steward who ran a medieval lord's household.
castellan | noun | The governor of a castle.
chamberlain | noun | An officer who managed a king's household.
pursuivant | noun | A junior officer below a herald.
varlet | noun | A knight's attendant; later, a rascal.
churl | noun | A rude, ill-mannered person; once, a peasant.
trencher | noun | A slab of stale bread or wood used as a plate in the Middle Ages.
garderobe | noun | A medieval castle toilet, or a room for storing clothes.
solar | noun | The private upstairs living room of a medieval house.
buttery | noun | A storeroom for barrels and drinks in a medieval house.
undercroft | noun | A vaulted cellar beneath a church or castle.
bailey | noun | The open courtyard inside a castle's walls.
arrowslit | noun | A narrow vertical gap in a castle wall for archers.
mangonel | noun | A medieval machine for hurling stones at castle walls.
ballista | noun | An ancient weapon like a giant crossbow.
caltrop | noun | A spiked device that always lands point up, used to stop horses.
glaive | noun | A long pole with a sword-like blade on the end.
halberd | noun | A weapon that is a spear and battle-axe combined.
partisan | noun | A long-handled spear with side blades; also a loyal supporter.
falchion | noun | A short, broad, slightly curved medieval sword.
misericorde | noun | A thin dagger used by medieval knights.
poniard | noun | A small, slim dagger.
arquebus | noun | An early long firearm, forerunner of the musket.
petard | noun | A small explosive device once used to blow in a door.
hauberk | noun | A long shirt of chain mail.
gorget | noun | A piece of armour protecting the throat.
greave | noun | A piece of armour for the shin.
sabaton | noun | A piece of armour for the foot.
vambrace | noun | A piece of armour for the forearm.
pauldron | noun | A piece of armour for the shoulder.
cuirass | noun | Armour covering the chest and back.
morion | noun | An open helmet with a curved brim, worn by Spanish conquistadors.
gambeson | noun | A padded jacket worn under armour.
surcoat | noun | A loose robe worn over armour, often showing a coat of arms.
caparison | noun | A decorative cloth covering for a horse.
destrier | noun | A medieval knight's warhorse.
palfrey | noun | A calm saddle horse for everyday riding in the Middle Ages.
quintain | noun | A post with a target for knights to practise jousting.
tabard | noun | A short, sleeveless coat worn by a herald or knight.
houppelande | noun | A full, flowing gown with huge sleeves, worn in the late Middle Ages.
hennin | noun | The tall cone-shaped hat worn by medieval ladies.
liripipe | noun | The long dangling tail of a medieval hood.
poulaine | noun | A medieval shoe with an extremely long pointed toe.
chopine | noun | A very high platform shoe worn in Renaissance Venice.
partlet | noun | A Tudor garment that filled in a low neckline.
stomacher | noun | A stiff, decorated panel worn on the front of a dress.
panniers | noun | Hoops worn at the hips to hold out a wide skirt; also bike bags.
crinoline | noun | A stiff, hooped petticoat worn under Victorian skirts.
periwig | noun | An old word for a wig worn by gentlemen.
fontange | noun | A towering headdress of lace and wire, fashionable around 1700.
incroyable | noun | A dandy in France after the Revolution.
tricoteuse | noun | A woman who sat knitting beside the guillotine.
tumbrel | noun | An open cart, like those that took prisoners to the guillotine.
sansculotte | noun | A working-class radical in the French Revolution.
corvee | noun | Unpaid labour owed to a lord or the state.
gabelle | noun | The hated tax on salt in France before the Revolution.
scutage | noun | Money a knight paid to avoid military service.
heriot | noun | A payment due to a lord when a tenant died.
tallage | noun | A tax medieval kings and lords charged towns and tenants.
groat | noun | An old English silver coin worth four pence.
farthing | noun | An old British coin worth a quarter of a penny.
florin | noun | An old British two-shilling coin, or a gold coin of Florence.
doubloon | noun | An old Spanish gold coin.
ducat | noun | A gold coin once used in many European countries.
thaler | noun | An old German silver coin that gave the dollar its name.
wampum | noun | Shell beads used by Native Americans as records, gifts and money.
potlatch | noun | A gift-giving feast held by peoples of the Pacific Northwest.
travois | noun | A sled of two trailing poles pulled by a dog or horse.
calumet | noun | A ceremonial pipe smoked by Native Americans.
sutler | noun | A person who followed an army to sell it food and supplies.
vivandiere | noun | A woman who sold food and drink to French soldiers.
dragoon | noun | A soldier who rode to battle but fought on foot.
fusilier | noun | A soldier once armed with a light musket.
grenadier | noun | Originally a soldier who threw small hand-held explosives.
hussar | noun | A light cavalry soldier in a showy uniform.
janissary | noun | An elite soldier of the Ottoman sultan.
mameluke | noun | A member of the slave-soldier class that ruled Egypt.
samizdat | noun | Banned writing secretly copied and passed around in the Soviet Union.
troika | noun | A Russian carriage pulled by three horses, or a group of three leaders.
kulak | noun | A relatively wealthy peasant in Russia.
boyar | noun | A member of the old Russian nobility.
tsarevich | noun | The son of a Russian emperor.
infanta | noun | A daughter of the king or queen of Spain.
dauphin | noun | The eldest son of the king of France.
margrave | noun | A German nobleman who ruled a border territory.
landgrave | noun | A German count with authority over a large territory.
vidame | noun | A minor French nobleman who managed a bishop's lands.
doge | noun | The chief magistrate of old Venice.
gonfalon | noun | A banner with streamers hung from a crossbar.
condottiere | noun | A leader of hired soldiers in Renaissance Italy.
antipope | noun | A rival to the officially elected head of the Catholic Church.
interregnum | noun | The gap between one ruler and the next.
gerrymander | verb | To redraw voting districts to favour one party.
filibuster | noun | A very long speech meant to delay a vote.
carpetbagger | noun | An outsider who seeks votes in a place where they don't live.
mugwump | noun | A person who stays independent in politics.
sooner | noun | A settler who claimed land in Oklahoma before it was legal.
forty-niner | noun | A person who rushed to California to look for gold.
doughboy | noun | An American soldier in World War I.
jitney | noun | A small bus that carries passengers for a low fare.
speakeasy | noun | A secret bar during Prohibition.
hooverville | noun | A shanty town built by homeless people in the Great Depression.
conestoga | noun | A large covered wagon used by American pioneers.
flatboat | noun | A square-ended craft for floating cargo down rivers.
prairie schooner | noun | A covered wagon that looked like a ship from far away.
phaeton | noun | A light, open four-wheeled horse-drawn carriage.
brougham | noun | A closed horse-drawn carriage with the driver outside in front.
landau | noun | A horse-drawn carriage with a folding top in two halves.
barouche | noun | A fancy carriage with facing seats and a folding hood at the back.
curricle | noun | A light, open two-wheeled carriage pulled by a pair of horses.
hansom | noun | A two-wheeled cab with the driver sitting high up at the back.
palanquin | noun | A covered litter carried on poles, once used in Asia.
velocipede | noun | An early form of bicycle.
link-boy | noun | A youth hired to carry a torch to light people through dark streets.
night-soil | noun | Human waste collected from cesspits after dark.
rag-and-bone man | noun | A person who travelled the streets collecting junk to sell.
fuller | noun | A person who cleaned and thickened cloth.
tanner | noun | A person who turns animal hides into leather.
currier | noun | A person who dresses and colours leather.
sawyer | noun | A person who cuts timber for a living.
collier | noun | A coal miner, or a ship that carries coal.
limner | noun | A painter of portraits or miniatures.
fishwife | noun | A woman who sold seafood, famous for her loud voice.
ragpicker | noun | A person who made a living collecting scraps of cloth.
gandy dancer | noun | A slang name for a railroad track worker.
pinsetter | noun | A person or machine that stands up the skittles in bowling.
powder monkey | noun | A boy who carried explosives to the cannons on a warship.
aardwolf | noun | A small striped African relative of the hyena that eats termites.
axolotl | noun | A Mexican salamander that keeps its feathery gills all its life.
bandicoot | noun | A small, long-nosed Australian marsupial that digs for insects.
bongo | noun | A striped forest antelope of Africa; also one of a pair of small drums.
cassowary | noun | A large flightless bird with a bony crest and a blue neck.
civet | noun | A cat-like animal whose musk was once used in perfume.
coati | noun | A raccoon-like animal of the Americas with a long, bendy snout.
colugo | noun | A gliding mammal of Southeast Asian forests, sometimes called a flying lemur.
dik-dik | noun | A tiny African antelope named after its alarm call.
echidna | noun | A spiny, egg-laying mammal from Australia and New Guinea.
eland | noun | The largest kind of antelope, with spiral horns.
fennec | noun | A tiny desert fox with enormous ears.
gaur | noun | A massive wild ox of South and Southeast Asia.
guanaco | noun | A wild South American relative of the llama.
hyrax | noun | A small, furry African animal whose close relatives include elephants.
indri | noun | A large black-and-white lemur known for its wailing song.
klipspringer | noun | A small African antelope that hops about on rocks.
kudu | noun | An African antelope with long corkscrew horns.
margay | noun | A small spotted wild cat that is a superb tree climber.
markhor | noun | A wild goat of Central Asia with corkscrew horns.
muntjac | noun | A small deer known for its barking call.
nilgai | noun | A large Indian antelope whose name means "blue bull".
ocelot | noun | A medium-sized spotted wild cat of the Americas.
pangolin | noun | An ant-eating mammal covered in overlapping scales.
peccary | noun | A pig-like animal of the Americas that lives in herds.
quokka | noun | A small Australian wallaby famous for looking like it's smiling.
saiga | noun | A Central Asian antelope with a large, droopy nose.
serval | noun | A long-legged African wild cat with big ears.
sifaka | noun | A lemur that moves across the ground by leaping sideways.
springhare | noun | A hopping African rodent that looks like a tiny kangaroo.
takin | noun | A stocky goat-antelope that is the national animal of Bhutan.
tapir | noun | A pig-shaped animal with a short, flexible trunk.
tarsier | noun | A tiny primate with gigantic eyes.
tenrec | noun | A small, often spiny insect-eater from Madagascar.
vicuna | noun | A wild relative of the llama with extremely fine wool.
zorilla | noun | An African animal that looks and smells rather like a skunk.
zebu | noun | A humped breed of cattle from South Asia.
liger | noun | The offspring of a male lion and a female tiger.
hinny | noun | The offspring of a male horse and a female donkey.
jenny | noun | A female donkey.
hob | noun | A male ferret.
kit | noun | A young fox, beaver or ferret.
cygnet | noun | A young swan.
puggle | noun | A baby echidna or platypus.
cria | noun | A baby llama or alpaca.
shoat | noun | A young pig that has just been weaned.
gilt | noun | A young female pig.
farrow | noun | A litter of pigs.
polliwog | noun | A tadpole.
alevin | noun | A newly hatched fish that still carries its yolk sac.
skein | noun | A flock of geese in flight, or a loosely coiled length of yarn.
charm | noun | A group of goldfinches.
exaltation | noun | A group of larks.
wisdom | noun | A group of wombats.
crash | noun | A group of rhinoceroses.
parliament | noun | A group of owls.
shrewdness | noun | A group of apes.
skulk | noun | A group of foxes.
sounder | noun | A herd of wild pigs.
bask | noun | A group of crocodiles on land.
ostentation | noun | Showy display; also a group of peacocks.
knot | noun | A group of toads.
siege | noun | A group of herons.
avocet | noun | A long-legged wading bird with a thin, upturned beak.
bufflehead | noun | A small, big-headed North American diving duck.
capercaillie | noun | A turkey-sized grouse of northern European pine forests.
chiffchaff | noun | A small warbler named after its two-note song.
chough | noun | A black bird of the crow family with red legs.
corncrake | noun | A shy grassland bird with a rasping call.
dabchick | noun | Another name for the little grebe, a small diving bird.
dipper | noun | A small bird that walks underwater along streambeds.
drongo | noun | A black tropical bird with a forked tail; also Australian slang for a fool.
fieldfare | noun | A large grey-headed thrush that visits Britain in winter.
frigatebird | noun | A tropical seabird whose males puff up a red throat pouch.
gannet | noun | A white seabird that plunges into the sea to fish; also a greedy person.
goatsucker | noun | An old name for the nightjar.
goosander | noun | A diving duck with a saw-edged bill.
grackle | noun | An American blackbird with shiny, colourful-looking feathers.
guillemot | noun | A black-and-white seabird that nests on cliff ledges.
hoopoe | noun | A pinkish bird with a fan-shaped crest and a call like its name.
jabiru | noun | A very large stork of Central and South America.
jacana | noun | A long-toed bird that walks on lily pads.
kakapo | noun | A flightless, night-active parrot from New Zealand.
kea | noun | A cheeky mountain parrot of New Zealand known for damaging cars.
killdeer | noun | An American bird that fakes a broken wing to protect its nest.
lammergeier | noun | A bearded vulture that drops bones onto rocks to break them.
lapwing | noun | A crested farmland bird, also called a peewit.
limpkin | noun | A wailing wading bird of Florida and tropical America that eats snails.
loon | noun | A northern diving bird with an eerie, laughing call.
lyrebird | noun | An Australian bird that can copy almost any sound, even chainsaws.
merganser | noun | A fish-eating duck with a long, toothed bill.
mollymawk | noun | A smaller kind of albatross.
nuthatch | noun | A small bird that can climb down tree trunks headfirst.
oystercatcher | noun | A black-and-white shorebird with a long orange bill.
petrel | noun | A seabird that flies far from land.
phalarope | noun | A small wading bird that spins in circles on the water to stir up food.
pipit | noun | A small, streaky brown songbird of open country.
ptarmigan | noun | A grouse that turns white in winter.
quetzal | noun | A brilliant green bird with a very long tail, sacred to the Maya.
redstart | noun | A small songbird that constantly flicks its reddish tail.
secretary bird | noun | A long-legged African bird of prey that stamps on snakes.
shoebill | noun | A tall grey African bird with an enormous clog-like beak.
siskin | noun | A small yellowish finch.
snipe | noun | A long-billed marsh bird that zigzags when it flies.
tawny frogmouth | noun | An Australian night bird that looks like a broken branch.
turaco | noun | A colourful, fruit-eating African bird with a crest.
wheatear | noun | A small migrating songbird that flashes a white rump.
whimbrel | noun | A wading bird with a long, down-curved bill.
yellowhammer | noun | A European bunting said to sing "a little bit of bread and no cheese".
anole | noun | A small American lizard with a colourful throat fan.
basilisk | noun | A mythical serpent with a deadly stare; also a lizard that runs on water.
gharial | noun | A crocodile relative with a very long, thin snout.
goanna | noun | A large Australian monitor lizard.
mata mata | noun | A South American turtle that looks like a pile of dead leaves.
skink | noun | A smooth, shiny lizard with short legs.
slow-worm | noun | A legless lizard that looks like a small snake.
terrapin | noun | A small turtle that lives in fresh or slightly salty water.
tuatara | noun | A lizard-like reptile from New Zealand with ancient ancestors.
natterjack | noun | A European toad with a yellow stripe down its back.
eft | noun | A newt in its land-living stage.
taipan | noun | A highly venomous Australian snake.
angler | noun | A person who fishes; also a deep-sea fish with a glowing lure.
blenny | noun | A small, scaleless fish often found in rock pools.
gurnard | noun | A spiny fish that seems to walk along the sea floor.
lamprey | noun | An eel-like fish with a round, sucking mouth full of teeth.
mudskipper | noun | A small fish that can hop about on land.
opah | noun | A large, round, colourful fish also called the moonfish.
oarfish | noun | A ribbon-like deep-sea fish, the longest bony fish of all.
pilchard | noun | A small, oily fish; a full-grown sardine.
sculpin | noun | A small, spiny fish with a big head and wide mouth.
stickleback | noun | A tiny fish with spines along its back; the males build nests.
tench | noun | A greenish, slimy European freshwater fish.
wobbegong | noun | A carpet shark with a frilly, camouflaged body.
wrasse | noun | A bright, thick-lipped sea fish, some of which clean other fish.
bivalve | noun | An animal with a hinged two-part shell, such as a clam.
chiton | noun | A sea creature with eight shell plates; also an ancient Greek tunic.
copepod | noun | A tiny crustacean that drifts in water.
cowrie | noun | A glossy sea-snail shell once used as money.
isopod | noun | A many-legged crustacean such as a woodlouse.
langoustine | noun | A slim orange relative of the lobster.
limpet | noun | A cone-shaped sea snail that clings tightly to rocks.
periwinkle | noun | A small sea snail; also a trailing plant with blue flowers.
siphonophore | noun | A drifting colony of tiny sea animals that acts like one creature.
whelk | noun | A large sea snail eaten as a seaside snack in Britain.
cochineal | noun | A scale insect crushed to make a bright red dye.
earwig | noun | An insect with a pair of pincers on its rear end.
firebrat | noun | A small wingless insect that likes hot places such as bakeries.
froghopper | noun | A leaping insect whose young hide in foamy "cuckoo spit".
gadfly | noun | A biting fly that pesters cattle; also an annoyingly critical person.
harvestman | noun | A spider-like creature with very long legs, also called daddy longlegs.
instar | noun | A stage in an insect's life between two moults.
exuviae | noun | The cast-off skins or shells of insects and other animals.
frass | noun | The droppings of insects.
imago | noun | The final, adult stage of an insect.
springtail | noun | A tiny soil creature that flips itself through the air.
woodlouse | noun | A small grey crustacean that lives under logs, also called a roly-poly.
vinegaroon | noun | A large scorpion-like creature that sprays an acid from its tail end.
propolis | noun | A sticky resin bees use to seal gaps in the hive.
skep | noun | An old-fashioned beehive made of coiled straw.
apiary | noun | A place where bees are kept.
aerie | noun | The high nest of an eagle or other bird of prey.
rookery | noun | A colony of nesting crows, seals or penguins.
warren | noun | A network of rabbit burrows.
holdfast | noun | The root-like part that anchors seaweed to a rock.
couchant | adjective | (in heraldry) Lying down with the head raised.
ruminant | noun | An animal that chews the cud, like a cow.
gizzard | noun | A bird's muscular second stomach that grinds food.
bristlecone | noun | A pine tree that can live for thousands of years.
ginkgo | noun | An ancient kind of tree with fan-shaped leaves.
larch | noun | A cone-bearing tree that loses its needles in winter.
rowan | noun | A small tree with bright red berries, also called mountain ash.
tamarack | noun | A North American larch tree that grows in swamps.
whitebeam | noun | A tree with leaves that have pale, hairy undersides.
baobab | noun | An African tree with a hugely thick trunk that stores water.
banyan | noun | An Indian fig tree whose hanging roots become extra trunks.
kapok | noun | A tropical tree whose fluffy seed fibre is used to stuff cushions.
monkey puzzle | noun | A spiky evergreen tree from Chile.
bladderwrack | noun | A brown seaweed with air-filled bumps.
agrimony | noun | A plant with spikes of small yellow flowers, once used in healing.
bugloss | noun | A bristly wild plant with bright blue flowers.
campion | noun | A wild plant with pink or white notched petals.
celandine | noun | A small yellow flower that blooms in early spring.
cowslip | noun | A wild spring plant with drooping yellow flowers.
eglantine | noun | A wild rose with sweet-smelling leaves.
eyebright | noun | A tiny meadow plant once used to treat sore eyes.
feverfew | noun | A daisy-like herb long used for headaches.
gorse | noun | A spiny shrub with yellow, coconut-scented flowers.
heartsease | noun | A wild pansy.
houseleek | noun | A succulent plant once grown on roofs to ward off lightning.
liverwort | noun | A small, flat, moss-like plant found in damp places.
lungwort | noun | A spring plant with white-spotted leaves.
mugwort | noun | A silvery, bitter-smelling wild herb.
pennyroyal | noun | A strong-smelling kind of mint.
pimpernel | noun | A small wildflower that closes up when bad weather is coming.
ragwort | noun | A yellow-flowered weed that is poisonous to horses.
soapwort | noun | A pink-flowered plant whose crushed leaves lather in water.
stinkhorn | noun | A foul-smelling fungus that attracts flies.
earthstar | noun | A fungus whose outer layer splits open into pointed rays.
toadflax | noun | A wild plant with yellow, snapdragon-like flowers.
vetch | noun | A climbing plant of the pea family grown to feed animals.
yarrow | noun | A feathery-leaved wild herb with flat clusters of white flowers.
woodruff | noun | A small woodland plant that smells of fresh hay when dried.
kohlrabi | noun | A cabbage relative with a swollen, turnip-like stem.
romanesco | noun | A pale green vegetable with spiralling, pointed florets.
celeriac | noun | A knobbly root vegetable that tastes of celery.
salsola | noun | The group of plants that includes the tumbleweed.
mast | noun | The nuts of beech, oak and other trees that fall to the forest floor.
burr | noun | A prickly seed case that sticks to clothes and fur.
catkin | noun | A dangling, fluffy cluster of tiny flowers, as on a willow.
corymb | noun | A flat-topped cluster of flowers.
umbel | noun | A flower cluster whose stalks spread from one point like umbrella ribs.
pinnate | adjective | Having leaflets in rows on either side of a stem, like a feather.
frond | noun | The large, divided leaf of a fern or palm.
duff | noun | Decaying leaves and twigs on a forest floor.
loam | noun | Rich soil made of sand, silt, clay and decayed plants.
marl | noun | A crumbly, lime-rich clay used to improve soil.
antitwilight | noun | The pinkish glow in the sky opposite the setting sun.
petrichor | noun | The pleasant smell of rain on dry ground.
alpenglow | noun | A rosy light on mountaintops at sunrise or sunset.
derecho | noun | A long line of fast-moving thunderstorms with fierce straight-line winds.
haboob | noun | A huge, violent dust storm.
chinook | noun | A warm, dry wind that blows down the eastern side of the Rockies.
mistral | noun | A cold, dry north wind that blows across southern France.
foehn | noun | A warm, dry wind that blows down the side of a mountain.
zephyr | noun | A soft, gentle breeze.
simoom | noun | A hot, dry, dust-filled desert wind.
squall | noun | A sudden, violent gust of wind, often with rain or snow.
cumulonimbus | noun | A towering storm cloud that brings thunder and lightning.
mammatus | noun | Clouds with rounded pouches hanging from underneath.
lenticular | adjective | Shaped like a lens, as some UFO-like clouds are.
hoarfrost | noun | White, feathery ice crystals that form on cold, clear nights.
rime | noun | Frost formed when freezing fog hits a cold surface.
verglas | noun | A thin, clear coat of ice on rock.
brinicle | noun | An icicle of freezing salt water that grows down under sea ice.
penitentes | noun | Tall, thin blades of hardened snow found on high mountains.
serac | noun | A tower of ice on a glacier.
bergschrund | noun | A deep crack where a glacier pulls away from the mountain.
nunatak | noun | A mountain peak poking up through a glacier.
polynya | noun | A patch of open water surrounded by sea ice.
growler | noun | A small chunk of floating ice that can damage ships.
calving | noun | The breaking off of icebergs from a glacier.
arete | noun | A sharp mountain ridge carved by glaciers.
tombolo | noun | A sandbar that joins an island to the mainland.
oxbow | noun | A curved lake formed when a river cuts off one of its bends.
eyot | noun | A small island in a river.
skerry | noun | A small rocky island in the sea.
guyot | noun | A flat-topped mountain under the sea.
bayou | noun | A slow, marshy stream in the southern United States.
wadi | noun | A desert valley that is dry except after rain.
arroyo | noun | A steep-sided dry gully that floods in heavy rain.
playa | noun | A flat, dry desert basin that sometimes becomes a shallow lake.
butte | noun | A steep, isolated, flat-topped hill, smaller than a mesa.
hoodoo | noun | A tall, thin spire of weathered rock.
inselberg | noun | An isolated hill rising sharply from a plain.
karst | noun | A limestone landscape full of caves and sinkholes.
cenote | noun | A water-filled sinkhole, common in the Yucatan.
speleothem | noun | Any mineral deposit formed in a cave.
fumarole | noun | A vent in volcanic ground that lets out steam and gases.
caldera | noun | A huge crater left when a volcano collapses.
tephra | noun | Ash and rock thrown out by an erupting volcano.
lahar | noun | A fast, destructive mudflow on the slopes of a volcano.
pahoehoe | noun | Smooth, ropy lava.
aa | noun | Rough, jagged lava, from a Hawaiian word.
fulgurite | noun | A glassy tube formed when lightning strikes sand.
tektite | noun | A glassy pebble formed by a meteorite impact.
geode | noun | A plain-looking rock with a hollow, crystal-lined centre.
varve | noun | A yearly layer of sediment laid down in a lake.
loess | noun | Fine, fertile, wind-blown soil.
regolith | noun | The loose dust and rock covering solid bedrock, as on the Moon.
erratic | noun | A boulder carried far from home by a glacier.
moulin | noun | A shaft in a glacier through which meltwater pours.
analemma | noun | The figure-eight the sun traces if photographed at the same time all year.
penumbra | noun | The lighter outer part of a shadow, as in an eclipse.
umbra | noun | The darkest part of a shadow.
albedo | noun | How much light a surface reflects, as measured for planets.
apogee | noun | The point where the Moon is farthest from Earth; also a high point.
perigee | noun | The point where the Moon is closest to Earth.
bolide | noun | A very bright meteor that explodes in the air.
quasar | noun | An extremely bright and distant object powered by a black hole.
magnetar | noun | A neutron star with a tremendously powerful magnetic pull.
zodiacal | adjective | Relating to the twelve star signs.
spaghettification | noun | The stretching of an object as it falls into a black hole.
seiche | noun | A slow sloshing of water back and forth in a lake.
bore | noun | A tidal wave that rushes up a narrow river.
maelstrom | noun | A powerful whirlpool; also a state of confusion.
spindrift | noun | Spray blown off the tops of waves, or fine blowing snow.
flotsam | noun | Floating wreckage from a ship.
jetsam | noun | Cargo thrown overboard to lighten a ship.
wrack | noun | Seaweed and debris washed up on the shore.
swash | noun | The rush of water up a beach after a wave breaks.
aquafaba | noun | The liquid from a can of chickpeas, whipped up as an egg white substitute.
bouquet garni | noun | A tied bundle of herbs used to flavour soups and stews.
bubble and squeak | noun | A British dish of fried leftover potatoes and cabbage.
chiffonade | noun | Leafy herbs or vegetables cut into thin ribbons.
clafoutis | noun | A baked French dessert of cherries in batter.
cockaigne | noun | An imaginary land of luxury, ease and endless food.
cobbler | noun | A person who mends shoes; also a baked fruit dessert.
colcannon | noun | An Irish dish of mashed potatoes with cabbage or kale.
cassoulet | noun | A slow-cooked French stew of beans and meat.
coddle | verb | To cook an egg gently in water below boiling, or to pamper.
croquembouche | noun | A tall French cone of cream puffs held together with caramel.
crudites | noun | Raw vegetable sticks served with a dip.
dariole | noun | A small flowerpot-shaped mould for cooking puddings.
dredge | verb | To coat food lightly with flour or sugar.
entremets | noun | A layered dessert, or a small dish served between courses.
frangipane | noun | A sweet almond filling used in tarts.
ganache | noun | A smooth mixture of melted chocolate and cream.
gremolata | noun | A chopped mix of lemon zest, garlic and parsley.
jambalaya | noun | A spicy Louisiana rice dish with meat and seafood.
julienne | verb | To cut vegetables into thin matchsticks.
kugelhopf | noun | A ring-shaped cake from Austria and Alsace.
laverbread | noun | A Welsh dish made from boiled seaweed.
limburger | noun | A soft cheese famous for its terrible smell.
lardon | noun | A small strip or cube of bacon used in cooking.
macerate | verb | To soften food by soaking it in liquid.
mirepoix | noun | A mix of chopped onion, carrot and celery used as a base for sauces.
nonpareils | noun | Tiny sugar balls used to decorate cakes.
orzo | noun | Tiny pasta shaped like grains of rice.
panettone | noun | A tall, sweet Italian bread with dried fruit, eaten at Christmas.
parbaked | adjective | Partly cooked in the oven, to be finished later.
pemmican | noun | A long-lasting food of dried meat, fat and berries.
petit four | noun | A tiny fancy cake or biscuit.
pfeffernusse | noun | A small, spicy German Christmas biscuit.
piccalilli | noun | A bright yellow relish of chopped pickled vegetables.
praline | noun | A sweet made of nuts cooked in sugar.
rarebit | noun | A Welsh dish of melted cheese on toast.
remoulade | noun | A herby, mayonnaise-based sauce often served with seafood.
roux | noun | Flour and fat cooked together to thicken a sauce.
rumbledethumps | noun | A Scottish dish of potato, cabbage and onion baked with cheese.
rusk | noun | A twice-baked, dry biscuit often given to babies.
scrapple | noun | A Pennsylvania loaf of pork scraps and cornmeal, sliced and fried.
shoofly pie | noun | A molasses dessert from Pennsylvania Dutch country.
simnel | noun | A fruit cake with marzipan, eaten in Britain around Easter.
singing hinny | noun | A griddle cake from northern England that sizzles as it cooks.
slumgullion | noun | A cheap, watery stew.
speculoos | noun | A thin, spiced, caramel-flavoured biscuit from Belgium.
stargazy pie | noun | A Cornish dish with fish heads poking up through the crust.
streusel | noun | A crumbly topping of butter, flour and sugar.
succotash | noun | A dish of corn and lima beans cooked together.
syllabub | noun | An old English dessert of whipped cream and sweet cider.
tapenade | noun | A paste of olives, capers and anchovies.
turducken | noun | A chicken inside a duck inside a turkey.
velouté | noun | A smooth white sauce made with light stock.
verjuice | noun | The sour juice of unripe grapes, used in cooking.
vol-au-vent | noun | A small, light puff pastry case with a savoury filling.
zabaglione | noun | A frothy Italian dessert of whipped egg yolks and sugar.
zester | noun | A tool for scraping fine strips of peel from citrus fruit.
tastevin | noun | A small, shallow silver cup used by a sommelier.
tagine | noun | A Moroccan stew, or the cone-lidded pot it's cooked in.
tortiere | noun | A French-Canadian meat pie.
gastrique | noun | A sweet-and-sour sauce of caramelised sugar and vinegar.
beurre noisette | noun | Butter cooked until it's nutty and brown.
sippet | noun | A small piece of toast for dipping in soup.
rasher | noun | A thin slice of bacon.
elevenses | noun | A mid-morning snack.
amuse-bouche | noun | A tiny free appetizer served before a meal.
arpeggio | noun | A chord whose notes are played one after another.
acciaccatura | noun | A very quick grace note crushed in just before the main one.
allargando | adverb | In music, getting slower and broader.
appoggiatura | noun | A leaning note that delays the main note of a melody.
barcarole | noun | A song in the style of Venetian gondoliers.
berceuse | noun | A lullaby.
bombarde | noun | A loud old reed instrument, or a powerful organ stop.
bouzouki | noun | A long-necked Greek stringed instrument.
bodhran | noun | A shallow Irish drum played with a short stick.
cabasa | noun | A shaker wrapped in loops of steel beads.
carillon | noun | A set of tower bells played from a keyboard.
clavichord | noun | A soft-sounding early keyboard instrument.
coda | noun | The closing section of a piece of music.
contrafactum | noun | An old song given new words.
cor anglais | noun | A woodwind instrument like a larger, deeper oboe.
crotchet | noun | The British name for a quarter note.
dirge | noun | A slow, sad song for a funeral.
dulcimer | noun | A stringed instrument struck with small hammers or plucked.
embouchure | noun | The way a player shapes their lips on a wind instrument.
euphonium | noun | A brass instrument like a small tuba.
fermata | noun | A symbol telling a musician to hold a note longer.
fugue | noun | A piece where a melody is taken up by one part after another.
gamelan | noun | An Indonesian orchestra of gongs and metal chimes.
glissando | noun | A slide from one note to another.
glockenspiel | noun | An instrument of tuned metal bars struck with small hammers.
guiro | noun | A notched gourd scraped with a stick to make rhythm.
hemidemisemiquaver | noun | The British name for a sixty-fourth note.
leitmotif | noun | A tune linked to one character or idea in an opera or film.
libretto | noun | The words of an opera or musical.
madrigal | noun | An unaccompanied song for several voices, popular in the Renaissance.
mbira | noun | An African instrument with metal strips plucked by the thumbs.
melisma | noun | Many notes sung on a single syllable.
minim | noun | The British name for a half note.
mridangam | noun | A two-headed drum used in South Indian music.
nocturne | noun | A dreamy piece of music suggesting the night.
obbligato | noun | An instrumental part that must not be left out.
ocarina | noun | A small, egg-shaped wind instrument with finger holes.
oratorio | noun | A large musical work, usually on a Bible story, sung without acting.
ostinato | noun | A short musical pattern repeated over and over.
pizzicato | adverb | Plucking the strings of a violin instead of bowing.
plectrum | noun | A small, flat tool for plucking guitar strings.
quodlibet | noun | A light musical mix of well-known tunes.
rebec | noun | A pear-shaped medieval fiddle.
rubato | noun | Speeding up and slowing down in music for expression.
scherzo | noun | A lively, playful piece of music.
semibreve | noun | The British name for a whole note.
serpent | noun | An old bass wind instrument shaped in curves like a snake.
sforzando | adverb | In music, with sudden strong emphasis.
sousaphone | noun | A large tuba that wraps around the player's body, used in marching bands.
tessitura | noun | The range where most of the notes in a song fall.
timbre | noun | The special quality that makes two voices sound different.
tremolo | noun | A trembling or quivering effect in music.
vibraslap | noun | A percussion instrument that makes a rattling sound when struck.
zither | noun | A flat, many-stringed instrument laid on a table and plucked.
arabesque | noun | A ballet pose on one leg with the other stretched out behind.
entrechat | noun | A ballet leap in which the feet cross several times in the air.
farandole | noun | A lively chain dance from southern France.
gavotte | noun | An old French dance with a skipping step.
jete | noun | A ballet leap from one foot to the other.
mazurka | noun | A lively Polish dance.
pas de deux | noun | A dance for two people, especially in ballet.
plie | noun | A ballet knee bend.
quadrille | noun | A square dance for four couples.
sarabande | noun | A slow, stately Spanish dance.
terpsichorean | adjective | Relating to dancing.
commedia dell'arte | noun | Old Italian comic theatre with masks and stock characters.
deus ex machina | noun | An unlikely event that suddenly solves everything in a story.
dramaturge | noun | A theatre's literary adviser, who helps shape plays.
foley | noun | The making of everyday sound effects for films.
gaffer | noun | The chief electrician on a film set.
key grip | noun | The person in charge of camera-supporting equipment on a film set.
best boy | noun | The chief assistant to the head electrician or grip on a film.
macguffin | noun | An object everyone in a film wants, though it hardly matters what it is.
proscenium | noun | The arch that frames a theatre stage.
soliloquy | noun | A speech an actor gives while alone on stage.
thespian | noun | An actor.
claque | noun | A group of people hired to applaud a performance.
groundling | noun | A person who paid a penny to stand in front of Shakespeare's stage.
bricolage | noun | Something made from whatever materials happen to be handy.
chiaroscuro | noun | Strong contrast between light and dark in a painting.
cloisonne | noun | Enamel work in which thin wires separate the colours.
craquelure | noun | The network of fine cracks on an old painting.
diptych | noun | A picture made of two hinged panels.
triptych | noun | A picture made of three panels.
encaustic | noun | Painting done with hot coloured wax.
gesso | noun | A white primer used to prepare a surface for painting.
grisaille | noun | A painting done entirely in shades of grey.
gouache | noun | A thick, non-see-through kind of watercolour.
impasto | noun | Paint laid on so thickly it stands up from the canvas.
intaglio | noun | A design cut into a surface, the opposite of a raised one.
kintsugi | noun | The Japanese art of mending broken pottery with gold.
maquette | noun | A sculptor's small rough model.
pentimento | noun | A trace of an earlier painting showing through the top layer.
pointillism | noun | Painting with tiny dots of colour.
putto | noun | A chubby winged child in Renaissance art.
sfumato | noun | Soft, smoky blending of edges in a painting, as in the Mona Lisa.
sgraffito | noun | A design made by scratching through a surface to show another colour.
tempera | noun | Paint made by mixing pigment with egg yolk.
trompe l'oeil | noun | A painting so realistic it tricks you into thinking it's real.
vignette | noun | A short scene, or a picture that fades out at the edges.
kirigami | noun | The Japanese art of folding and cutting paper.
ikebana | noun | The Japanese art of flower arranging.
macrame | noun | The craft of making things from knotted cord.
batik | noun | A way of decorating cloth using wax and dye.
crewel | noun | Embroidery done with loosely twisted wool.
petit point | noun | Fine needlework done with small, slanting stitches.
toile | noun | A fabric printed with scenes in a single colour.
gingham | noun | Cotton cloth with a checked pattern.
seersucker | noun | A light, puckered cotton fabric used for summer suits.
grosgrain | noun | A heavy, ribbed ribbon or fabric.
dimity | noun | A thin cotton fabric with raised stripes or checks.
bombazine | noun | A twilled fabric once dyed black for mourning clothes.
calico | noun | Plain or printed cotton cloth; also a cat with patches of three colours.
shoddy | noun | Cheap cloth made from recycled wool rags.
tarlatan | noun | A thin, stiff open-weave muslin used for ball gowns.
organza | noun | A thin, stiff, see-through dress fabric.
fichu | noun | A small triangular shawl worn round the shoulders.
jabot | noun | A frill of lace or cloth at the neck of a shirt.
bolero | noun | A short open jacket; also a Spanish dance.
cummerbund | noun | A wide sash worn around the waist with a tuxedo.
dirndl | noun | A traditional Alpine dress with a full skirt and tight bodice.
espadrille | noun | A light canvas shoe with a rope sole.
winklepicker | noun | A shoe with a long, sharply pointed toe.
plus fours | noun | Baggy trousers gathered below the knee, once popular with golfers.
jodhpurs | noun | Trousers for horse riding that fit tightly below the knee.
deerstalker | noun | A cap with peaks front and back, linked with Sherlock Holmes.
fascinator | noun | A small decorative headpiece worn at weddings and races.
babushka | noun | A headscarf tied under the chin; also a Russian grandmother.
acnestis | noun | The part of the back you can't reach to scratch.
agnomen | noun | An extra name given to an ancient Roman to honour an achievement.
akimbo | adverb | With hands on hips and elbows turned out.
anemometer | noun | An instrument that measures wind speed.
anagnorisis | noun | The moment in a play when a character discovers the truth.
antepenultimate | adjective | Third from last.
aposiopesis | noun | Breaking off suddenly in the middle of a sentence.
argot | noun | The secret slang of a particular group.
armillary | adjective | Made of rings, like the globe-shaped models of the heavens.
astrolabe | noun | An old instrument for finding the positions of the stars.
bafflegab | noun | Confusing jargon meant to impress.
ballyhoo | noun | Noisy fuss or exaggerated publicity.
batten | noun | A strip of wood used to hold something in place.
befuddle | verb | To make someone unable to think clearly.
berm | noun | A raised bank or ledge of earth.
blarney | noun | Charming, flattering talk, named after an Irish castle.
blunderbuss | noun | An old short firearm with a wide, trumpet-like mouth.
bodacious | adjective | Remarkable or excellent.
boilerplate | noun | Standard wording reused in document after document.
boustrophedon | adverb | Written left to right and right to left on alternate lines.
buncombe | noun | Insincere talk by a politician, named after a North Carolina county.
cachepot | noun | A decorative holder that hides a plain flowerpot.
caduceus | noun | A winged staff with two snakes wound around it.
canoodle | verb | To cuddle lovingly.
chockablock | adjective | Completely full.
churlish | adjective | Rude in a bad-tempered way.
claptrap | noun | Foolish or empty talk.
cockamamie | adjective | Ridiculous or crazy.
codswallop | noun | British slang for nonsense.
contretemps | noun | A small, awkward disagreement.
copacetic | adjective | Completely satisfactory.
defenestrate | verb | To throw someone or something out of a window.
diaphanous | adjective | So light and thin you can almost see through it.
dilly-dally | verb | To waste time through slowness or indecision.
discombobulate | verb | To confuse or upset someone.
doldrums | noun | A calm part of the ocean near the equator; also a gloomy mood.
doohickey | noun | A small object or gadget whose name you can't recall.
druthers | noun | Your own way or preference.
dundrearies | noun | Long, bushy sideburns worn with a clean-shaven chin.
ersatz | adjective | Fake; used as a poor substitute.
fard | verb | To paint the face with make-up.
festooned | adjective | Decorated with hanging chains of flowers or ribbons.
fiddle-faddle | noun | Trivial nonsense.
finagle | verb | To get something by clever or dishonest means.
flimflam | noun | A trick or swindle; nonsense.
flummox | verb | To confuse someone completely.
folderol | noun | A showy but useless item, or foolish fuss.
foofaraw | noun | A lot of fuss about something unimportant.
fuddy-duddy | noun | A fussy, old-fashioned person.
gobbledygook | noun | Complicated, hard-to-understand official language.
googly | noun | In cricket, a tricky ball that spins the unexpected way.
grawlix | noun | A string of symbols like @#$%! standing for swearing in comics.
griffonage | noun | Messy, illegible handwriting.
grognard | noun | An old, grumbling soldier; also a veteran war-game player.
gubbins | noun | Odds and ends; bits and pieces.
haberdashery | noun | A shop selling buttons, ribbons and thread.
hapax legomenon | noun | A word that appears only once in a body of writing.
haruspex | noun | A Roman who told the future by studying animal insides.
heebie-jeebies | noun | A nervous, creepy feeling.
higgledy-piggledy | adverb | In a jumbled mess.
hoi polloi | noun | The common people.
hoosegow | noun | Old American slang for a jail.
horsefeathers | noun | Old American slang for nonsense.
humdinger | noun | A remarkable or excellent person or thing.
imbroglio | noun | A complicated or embarrassing situation.
inkhorn | noun | A small container once used to carry a writer's dark fluid.
jabberwocky | noun | Playful nonsense language, from a poem by Lewis Carroll.
jamboree | noun | A large party or a gathering of scouts.
jiggery-pokery | noun | Dishonest or suspicious goings-on.
katzenjammer | noun | A loud, confused noise or uproar.
kerfuffle | noun | A commotion or fuss.
kismet | noun | Fate or destiny.
knick-knack | noun | A small, worthless ornament.
kowtow | verb | To act too eager to please someone powerful.
lickety-split | adverb | As fast as possible.
limerence | noun | The dizzy state of being infatuated with someone.
litotes | noun | Understatement using a negative, like "not bad" for "good".
lollapalooza | noun | An extraordinary person, thing or event.
lummox | noun | A big, clumsy person.
malapropism | noun | Comically using the wrong word that sounds like the right one.
malarkey | noun | Meaningless talk; nonsense.
mollycoddle | verb | To be far too protective of someone.
moxie | noun | Courage and determination.
namby-pamby | adjective | Weak, feeble or overly sentimental.
noggin | noun | An informal word for the head.
nonplussed | adjective | So surprised that you don't know how to react.
panjandrum | noun | A self-important person with a lot of influence.
persnickety | adjective | Fussy about small details.
phantasmagoria | noun | A shifting series of dreamlike images.
pizzazz | noun | Exciting energy and style.
pleonasm | noun | Using more words than you need, as in "free gift".
portmanteau | noun | A large suitcase; also a word blended from two others, like "brunch".
quincentenary | noun | A 500th anniversary.
sesquicentennial | noun | A 150th anniversary.
quisling | noun | A traitor who helps an enemy occupying their country.
rapscallion | noun | A mischievous person.
razzmatazz | noun | Showy, noisy activity meant to impress.
rigmarole | noun | A long, complicated and annoying process.
scofflaw | noun | A person who ignores the rules.
scuttlebutt | noun | Gossip; originally a ship's drinking-water cask.
sesquipedalian | adjective | Fond of using very long words.
skullduggery | noun | Sneaky, dishonest behaviour.
smithereens | noun | Tiny broken pieces.
snickersnee | noun | A large knife.
spiffy | adjective | Smart and stylish.
swashbuckler | noun | A daring, sword-fighting adventurer.
tittle | noun | The dot over the letter i.
titivate | verb | To make small improvements to how something looks.
truculent | adjective | Quick to argue or fight.
vamoose | verb | To leave in a hurry.
verisimilitude | noun | The appearance of being true or real.
wherewithal | noun | The money or means needed to do something.
whippersnapper | noun | A young person who is too sure of themselves.
wishy-washy | adjective | Weak, vague or undecided.
wunderkind | noun | A person who achieves great success when young.
yegg | noun | Old slang for a burglar who cracks safes.
zeitgeist | noun | The spirit or mood of a particular time.
zoanthropy | noun | The delusion of having turned into an animal.
ferroequinologist | noun | A jokey word for a train enthusiast.
numismatist | noun | A person who studies or collects coins.
philatelist | noun | A person who studies or collects stamps.
tegestologist | noun | A person who collects coasters.
oologist | noun | A person who studies or collects birds' eggs.
cruciverbalist | noun | A person who makes or solves crossword puzzles.
bibliophile | noun | A person who loves or collects books.
turophile | noun | A person who loves cheese.
cynophile | noun | A person who loves dogs.
pluviophile | noun | A person who loves rain.
selenophile | noun | A person who loves the Moon.
lepidopterist | noun | A person who studies or collects butterflies and moths.
herpetologist | noun | A scientist who studies reptiles and amphibians.
ichthyologist | noun | A scientist who studies fish.
mycologist | noun | A scientist who studies mushrooms and other fungi.
myrmecologist | noun | A scientist who studies ants.
speleologist | noun | A scientist who studies caves.
limnologist | noun | A scientist who studies lakes.
nephologist | noun | A scientist who studies clouds.
palynologist | noun | A scientist who studies pollen.
pomologist | noun | A scientist who studies fruit growing.
bryologist | noun | A scientist who studies mosses.
osteologist | noun | A scientist who studies bones.
trichologist | noun | A specialist in hair and scalp problems.
graphologist | noun | A person who studies handwriting.
lexicographer | noun | A person who writes dictionaries.
luthier | noun | A person who makes or repairs guitars and violins.
cobber | noun | An Australian word for a friend.
billycan | noun | A tin pot for boiling water over a campfire.
larrikin | noun | An Australian word for a mischievous, rowdy young person.
swagman | noun | An Australian drifter who carries his belongings in a bundle.
dag | noun | Australian slang for an unfashionable but likeable person.
bogan | noun | Australian slang for an uncultured person.
tuque | noun | A Canadian word for a knitted winter hat.
hygge | noun | A Danish word for a feeling of cosy contentment.
schadenfreude | noun | Pleasure at someone else's bad luck.
flaneur | noun | A person who strolls about idly observing city life.
esprit de l'escalier | noun | Thinking of the perfect reply only after it's too late.
ombudsman | noun | An official who investigates complaints against organisations.
tsundoku | noun | A Japanese word for buying books and letting them pile up unread.
schlemiel | noun | A Yiddish word for a clumsy, unlucky person.
schmaltz | noun | Rendered chicken fat; also excessive sentimentality.
chutzpah | noun | Shocking boldness or cheek.
nudnik | noun | A Yiddish word for a boring pest.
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
