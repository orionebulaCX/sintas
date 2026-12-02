// Quiz engine: questions generated from the database (offline) + a hand-written bank for disasters,
// water and first aid whose wrong options are real, dangerous myths.
import type { Bi, Species } from '../types';
import { data } from '../lib/data';
import { L, getLang, partLabel } from '../i18n';

export interface Question { id: string; prompt: string; detail?: string; options: string[]; answer: number; explain: string; speciesId?: string; guideId?: string }

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const name = (s: Species) => (getLang() === 'id' ? s.names.id : s.names.en);
const firstSentence = (t: string) => (t.match(/^.*?[.!?](\s|$)/)?.[0] || t).trim();
const isVenomOnly = (s: Species) => Object.keys(s.parts).every((p) => ['bite', 'sting', 'tentacles', 'spines', 'spine'].includes(p));
const T = (en: string, id: string) => (getLang() === 'id' ? id : en);

function withAnswer(opts: string[], correct: string) {
  const o = shuffle(opts); return { options: o, answer: o.indexOf(correct) };
}

/** "Can you eat it?" in three plain buckets. */
export function statusQ(s: Species): Question {
  const buckets = [T('Yes, edible when cooked normally', 'Ya, aman bila dimasak biasa'), T('Only after processing or with limits', 'Hanya setelah diolah atau dengan batasan'), T('No — toxic or deadly', 'Tidak — beracun atau mematikan')];
  const ans = s.status === 'edible' ? 0 : s.status === 'processing' || s.status === 'caution' ? 1 : 2;
  return { id: 'st-' + s.id, prompt: T(`Can you eat ${name(s)}?`, `Bolehkah ${name(s)} dimakan?`), detail: s.sci, options: buckets, answer: ans, explain: L(s.summary), speciesId: s.id };
}

/** For venomous animals: what's the right first aid? */
export function venomQ(s: Species): Question | null {
  const h = s.hazards.map((k) => data.get().hazards.get(k)).find(Boolean);
  if (!h) return null;
  const correct = L(h.firstAid).find((x) => x.length < 140) || L(h.firstAid)[0];
  const myths = [T('Cut the wound and suck out the venom', 'Sayat luka dan hisap bisanya'), T('Tie a tight tourniquet and pack with ice', 'Ikat kencang dan kompres es'), T('Rub with herbs and wait to see if it gets worse', 'Olesi ramuan dan tunggu apakah memburuk')];
  const { options, answer } = withAnswer([correct, ...myths], correct);
  return { id: 'vn-' + s.id, prompt: T(`${name(s)}: which first aid is right?`, `${name(s)}: pertolongan pertama yang benar?`), options, answer, explain: L(h.symptoms), speciesId: s.id };
}

/** Identification: which species matches these features? */
export function identifyQ(s: Species): Question {
  const pool = [...data.get().species.values()].filter((x) => x.id !== s.id);
  const same = pool.filter((x) => x.group === s.group);
  const others = shuffle(same.length >= 2 ? same : pool).slice(0, 2);
  const { options, answer } = withAnswer([name(s), ...others.map(name)], name(s));
  return { id: 'id-' + s.id, prompt: T('These features belong to…', 'Ciri-ciri ini milik…'), detail: firstSentence(L(s.identify)), options, answer, explain: L(s.identify), speciesId: s.id };
}

/** Lookalikes: which one is the dangerous one? */
export function lookalikeQ(s: Species): Question | null {
  const sp = data.get().species;
  const group = [s, ...s.lookalikes.map((l) => sp.get(l)!).filter(Boolean)];
  const rank = { edible: 0, processing: 1, caution: 2, toxic: 3, deadly: 4 } as const;
  const worst = [...group].sort((a, b) => rank[b.status] - rank[a.status])[0];
  const set = shuffle(group).slice(0, 3);
  if (!set.includes(worst)) set[0] = worst;
  if (set.length < 2 || set.filter((x) => rank[x.status] === rank[worst.status]).length > 1 || rank[worst.status] < 3) return null;
  const { options, answer } = withAnswer(set.map(name), name(worst));
  return { id: 'lk-' + s.id, prompt: T('Lookalikes! Which one is dangerous?', 'Mirip! Mana yang berbahaya?'), options, answer, explain: L(worst.summary), speciesId: s.id };
}

/** Parts: which part is the poisonous one? */
export function partQ(s: Species): Question | null {
  const entries = Object.entries(s.parts);
  const bad = entries.filter(([, v]) => v === 'toxic' || v === 'deadly');
  const good = entries.filter(([, v]) => v === 'edible' || v === 'processing');
  if (!bad.length || !good.length) return null;
  const correct = L(partLabel[bad[0][0]]) || bad[0][0];
  const opts = [correct, ...good.slice(0, 2).map(([k]) => L(partLabel[k]) || k)];
  const { options, answer } = withAnswer(opts, correct);
  return { id: 'pt-' + s.id, prompt: T(`Which part of ${name(s)} must you NOT eat?`, `Bagian ${name(s)} mana yang TIDAK boleh dimakan?`), options, answer, explain: L(s.summary), speciesId: s.id };
}

/** Poison symptoms recognition. */
export function symptomQ(s: Species): Question | null {
  const hz = data.get().hazards;
  const h = s.hazards.map((k) => hz.get(k)).find(Boolean);
  if (!h) return null;
  const others = shuffle([...hz.values()].filter((x) => x.key !== h.key && !s.hazards.includes(x.key))).slice(0, 2);
  const correct = firstSentence(L(h.symptoms));
  const { options, answer } = withAnswer([correct, ...others.map((o) => firstSentence(L(o.symptoms)))], correct);
  return { id: 'sy-' + s.id, prompt: T(`Poisoning by ${name(s)} usually looks like…`, `Keracunan ${name(s)} biasanya tampak seperti…`), options, answer, explain: L(h.onset), speciesId: s.id };
}

/** 3-question challenge to befriend a Kawan. */
export function befriendSet(s: Species): Question[] {
  const first = isVenomOnly(s) ? venomQ(s) || statusQ(s) : statusQ(s);
  const third = partQ(s) || lookalikeQ(s) || symptomQ(s) || curatedQ();
  return [first, identifyQ(s), third];
}

/** Daily challenge: 5 mixed questions. */
export function dailySet(): Question[] {
  const all = [...data.get().species.values()];
  const local = all.filter((s) => s.regions.includes('ID'));
  const a = pick(local); const b = pick(local.filter((x) => x.id !== a.id));
  const withLook = shuffle(all.filter((s) => s.lookalikes.length)).map(lookalikeQ).find(Boolean) || identifyQ(pick(all));
  const curated = shuffle(CURATED).slice(0, 2).map(toQ);
  return [isVenomOnly(a) ? venomQ(a) || identifyQ(a) : statusQ(a), identifyQ(b), withLook!, ...curated];
}

// ---------- Hand-written bank (bilingual). Wrong options are common myths. ----------
interface Curated { id: string; guide: string; q: Bi; o: Bi<string[]>; a: number; why: Bi }
const C = (id: string, guide: string, q: [string, string], o: [string[], string[]], a: number, why: [string, string]): Curated =>
  ({ id, guide, q: { en: q[0], id: q[1] }, o: { en: o[0], id: o[1] }, a, why: { en: why[0], id: why[1] } });

export const CURATED: Curated[] = [
  C('eq1', 'earthquake', ['The ground starts shaking hard while you are indoors. First move?', 'Gempa kuat saat di dalam rumah. Langkah pertama?'],
    [['Drop, cover under a sturdy table, hold on', 'Run outside while it shakes', 'Stand in a doorway', 'Take the lift down'], ['Merunduk, berlindung di bawah meja kokoh, berpegangan', 'Lari keluar saat masih berguncang', 'Berdiri di kusen pintu', 'Turun dengan lift']], 0,
    ['Most injuries come from falling objects and moving during shaking.', 'Sebagian besar cedera akibat benda jatuh dan bergerak saat guncangan.']),
  C('ts1', 'tsunami', ['You are near the beach. The quake lasted a long time. What now?', 'Kamu dekat pantai dan gempa terasa lama. Sekarang?'],
    [['Go to high ground immediately', 'Wait for the siren', 'Check the sea first', 'Pack the car slowly'], ['Segera ke tempat tinggi', 'Tunggu sirene', 'Lihat laut dulu', 'Kemas barang di mobil pelan-pelan']], 0,
    ['20-20-20: 20 s of shaking → maybe 20 min → reach 20 m height. Natural warnings are enough.', '20-20-20: guncangan 20 detik → mungkin 20 menit → capai ketinggian 20 m. Tanda alam sudah cukup.']),
  C('ts2', 'tsunami', ['The sea suddenly pulls far back from the shore. You should…', 'Air laut tiba-tiba surut jauh. Kamu harus…'],
    [['Run to high ground now', 'Collect stranded fish', 'Take photos', 'Wait to see what happens'], ['Lari ke tempat tinggi sekarang', 'Ambil ikan yang terdampar', 'Ambil foto', 'Tunggu dan lihat']], 0,
    ['A receding sea is a classic sign that a tsunami is minutes away.', 'Laut surut adalah tanda klasik tsunami tinggal hitungan menit.']),
  C('ts3', 'tsunami', ['After the first tsunami wave, when is it safe to go back?', 'Setelah gelombang tsunami pertama, kapan aman kembali?'],
    [['Only when BMKG/BPBD say it is over', 'Right after the first wave', 'After 10 minutes', 'When the water looks calm'], ['Hanya setelah BMKG/BPBD menyatakan aman', 'Langsung setelah gelombang pertama', 'Setelah 10 menit', 'Saat air tampak tenang']], 0,
    ['Waves come in series for hours; the first is often not the largest.', 'Gelombang datang beruntun berjam-jam; yang pertama sering bukan yang terbesar.']),
  C('fl1', 'flood', ['How deep must moving floodwater be to knock an adult over?', 'Seberapa dalam arus banjir yang bisa menjatuhkan orang dewasa?'],
    [['About 15 cm', 'About 1 m', 'At least 2 m', 'Only above the waist'], ['Sekitar 15 cm', 'Sekitar 1 m', 'Minimal 2 m', 'Hanya di atas pinggang']], 0,
    ['15 cm of moving water can knock you down; 60 cm can sweep away a car.', '15 cm arus dapat menjatuhkan; 60 cm dapat menghanyutkan mobil.']),
  C('fl2', 'flood', ['Water is rising into your house. What first?', 'Air mulai masuk rumah. Apa yang pertama?'],
    [['Switch off electricity at the main switch', 'Move the TV first', 'Wait for the water to stop', 'Open all doors'], ['Matikan listrik di sakelar utama', 'Pindahkan TV dulu', 'Tunggu air berhenti', 'Buka semua pintu']], 0,
    ['Electric shock is a major killer in floods.', 'Sengatan listrik adalah penyebab kematian utama saat banjir.']),
  C('vo1', 'volcano', ['Which volcano alert level means EVACUATE?', 'Level gunung api mana yang berarti MENGUNGSI?'],
    [['Level IV — Awas', 'Level III — Siaga', 'Level II — Waspada', 'Level I — Normal'], ['Level IV — Awas', 'Level III — Siaga', 'Level II — Waspada', 'Level I — Normal']], 0,
    ['At Siaga prepare and obey the exclusion radius; at Awas evacuate.', 'Saat Siaga bersiap dan patuhi radius larangan; saat Awas mengungsi.']),
  C('vo2', 'volcano', ['Thick ash is falling and it starts to rain. Biggest danger to your house?', 'Abu tebal turun lalu hujan. Bahaya terbesar bagi rumah?'],
    [['Wet ash can collapse the roof', 'Ash makes the house hotter', 'Ash attracts lightning', 'There is none'], ['Abu basah dapat meruntuhkan atap', 'Abu membuat rumah panas', 'Abu menarik petir', 'Tidak ada']], 0,
    ['Wet ash is very heavy — clear roofs safely before it builds up.', 'Abu basah sangat berat — bersihkan atap dengan aman sebelum menumpuk.']),
  C('ai1', 'wildfire-haze', ['Best mask against haze or volcanic ash?', 'Masker terbaik untuk kabut asap atau abu vulkanik?'],
    [['A well-fitted N95/KN95', 'A cloth mask', 'A wet tissue', 'A loose surgical mask'], ['N95/KN95 yang rapat', 'Masker kain', 'Tisu basah', 'Masker bedah longgar']], 0,
    ['Fine particles pass through cloth and loose masks.', 'Partikel halus menembus masker kain dan masker longgar.']),
  C('co1', 'evacuation-camp', ['Where should a generator run?', 'Di mana genset sebaiknya dinyalakan?'],
    [['Outside, 6 m from doors and windows', 'Inside the tent for warmth', 'In the garage with the door open', 'In the bathroom'], ['Di luar, 6 m dari pintu dan jendela', 'Di dalam tenda agar hangat', 'Di garasi dengan pintu terbuka', 'Di kamar mandi']], 0,
    ['Carbon monoxide is invisible, odourless and kills sleepers.', 'Karbon monoksida tak terlihat, tak berbau, dan membunuh orang yang tidur.']),
  C('wa1', 'purify-water', ['How long must water boil to be safe (lowlands)?', 'Berapa lama air harus mendidih agar aman (dataran rendah)?'],
    [['1 minute at a rolling boil', 'Until it is warm', '10 seconds', 'Boiling is not needed if it looks clear'], ['1 menit mendidih bergolak', 'Sampai hangat', '10 detik', 'Tak perlu direbus bila tampak jernih']], 0,
    ['1 minute rolling boil; 3 minutes above 2,000 m. Clear water can still carry germs.', 'Didih bergolak 1 menit; 3 menit di atas 2.000 m. Air jernih tetap bisa berkuman.']),
  C('wa2', 'purify-water', ['Disinfecting 1 litre of clear water with plain household bleach:', 'Mendisinfeksi 1 liter air jernih dengan pemutih biasa:'],
    [['2 drops, wait 30 minutes', 'Half a cup, drink immediately', '1 drop, wait 1 minute', 'Scented bleach is fine'], ['2 tetes, tunggu 30 menit', 'Setengah gelas, langsung minum', '1 tetes, tunggu 1 menit', 'Pemutih wangi juga boleh']], 0,
    ['Use plain unscented bleach; 4 drops if cloudy.', 'Gunakan pemutih polos tanpa pewangi; 4 tetes bila keruh.']),
  C('wa3', 'purify-water', ['Solar disinfection (SODIS) works with…', 'Disinfeksi matahari (SODIS) bekerja dengan…'],
    [['Clear PET bottles in full sun for 6 hours', 'Coloured glass bottles for 30 minutes', 'Any bottle at night', 'Muddy water in the shade'], ['Botol PET bening di terik matahari 6 jam', 'Botol kaca berwarna 30 menit', 'Botol apa saja malam hari', 'Air keruh di tempat teduh']], 0,
    ['Use clear water, ≤2 L bottles; 2 days if cloudy.', 'Gunakan air jernih, botol maks. 2 L; 2 hari bila mendung.']),
  C('wa4', 'find-water', ['Stranded at sea with no fresh water. Drink seawater?', 'Terdampar di laut tanpa air tawar. Minum air laut?'],
    [['Never — it speeds up dehydration', 'Yes, small sips are fine', 'Yes, mixed with urine', 'Only at night'], ['Jangan — mempercepat dehidrasi', 'Boleh, seteguk kecil', 'Boleh, dicampur urine', 'Hanya malam hari']], 0,
    ['Seawater and urine both worsen dehydration. Distil instead.', 'Air laut dan urine memperparah dehidrasi. Suling saja.']),
  C('or1', 'diarrhoea-dehydration', ['Home-made ORS for 1 litre of safe water:', 'Oralit buatan sendiri untuk 1 liter air matang:'],
    [['6 level tsp sugar + ½ level tsp salt', '1 tbsp salt + no sugar', 'Sweet tea with milk', 'Coffee with sugar'], ['6 sdt peres gula + ½ sdt peres garam', '1 sdm garam tanpa gula', 'Teh manis susu', 'Kopi manis']], 0,
    ['Give small, frequent sips — even if vomiting.', 'Beri sedikit-sedikit tapi sering — walau muntah.']),
  C('sn1', 'bleeding', ['Someone is bitten by a snake. Do this:', 'Seseorang digigit ular. Lakukan:'],
    [['Keep still, splint the limb, carry to hospital', 'Cut and suck the wound', 'Tie a tight tourniquet', 'Apply ice and herbs'], ['Diamkan, bidai anggota tubuh, gotong ke RS', 'Sayat dan hisap luka', 'Ikat sangat kencang', 'Kompres es dan ramuan']], 0,
    ['Antivenom at hospital is the treatment; folk remedies waste time and cause harm.', 'Antibisa di RS adalah pengobatannya; cara tradisional membuang waktu dan berbahaya.']),
  C('je1', 'poisoning-general', ['Box jellyfish sting. Pour on…', 'Sengatan ubur-ubur kotak. Siram dengan…'],
    [['Vinegar, 30+ seconds', 'Fresh water', 'Urine', 'Alcohol'], ['Cuka, minimal 30 detik', 'Air tawar', 'Urine', 'Alkohol']], 0,
    ['Fresh water and rubbing fire more stinging cells. Start CPR if needed.', 'Air tawar dan gosokan memicu lebih banyak sel penyengat. Lakukan RJP bila perlu.']),
  C('sf1', 'poisoning-general', ['Stepped on a stonefish or stung by a stingray. Best pain relief?', 'Menginjak ikan batu atau tersengat pari. Pereda nyeri terbaik?'],
    [['Hot water (as hot as tolerable) for 30–90 min', 'Ice pack', 'Tight tourniquet', 'Toothpaste'], ['Rendam air panas (setahan mungkin) 30–90 menit', 'Kompres es', 'Ikat kencang', 'Pasta gigi']], 0,
    ['Heat breaks down the venom proteins.', 'Panas merusak protein bisa.']),
  C('bu1', 'burns', ['First aid for a burn:', 'Pertolongan pertama luka bakar:'],
    [['Cool running water for 20 minutes', 'Toothpaste', 'Butter or oil', 'Ice cubes'], ['Air mengalir 20 menit', 'Pasta gigi', 'Mentega atau minyak', 'Es batu']], 0,
    ['Then cover loosely with cling film or a clean cloth.', 'Lalu tutup longgar dengan plastik wrap atau kain bersih.']),
  C('po1', 'poisoning-general', ['A child swallowed something poisonous. Should you make them vomit?', 'Anak menelan sesuatu beracun. Paksa muntah?'],
    [['No — call 112/119 and keep the container', 'Yes, with salt water', 'Yes, with a finger in the throat', 'Give coconut oil'], ['Tidak — hubungi 112/119 dan simpan wadahnya', 'Ya, dengan air garam', 'Ya, dengan jari ke tenggorokan', 'Beri minyak kelapa']], 0,
    ['Vomiting can burn the throat again or send poison into the lungs.', 'Muntah dapat melukai tenggorokan lagi atau membuat racun masuk paru.']),
  C('ra1', 'wounds', ['Bitten by a dog in a rabies area. Do this first:', 'Digigit anjing di daerah rabies. Pertama:'],
    [['Wash 15 minutes with soap and running water, vaccine today', 'Wait to see if the dog gets sick', 'Cover tightly and ignore', 'Apply herbs'], ['Cuci 15 menit dengan sabun dan air mengalir, vaksin hari ini', 'Tunggu apakah anjingnya sakit', 'Tutup rapat dan abaikan', 'Oleskan ramuan']], 0,
    ['Prompt washing and vaccination prevent almost all rabies deaths.', 'Cuci segera dan vaksin mencegah hampir semua kematian rabies.']),
  C('bl1', 'bleeding', ['Heavy bleeding from a cut. First:', 'Perdarahan hebat dari luka. Pertama:'],
    [['Press hard directly on it with cloth', 'Wash it with alcohol', 'Wait for it to stop', 'Remove the cloth to check often'], ['Tekan kuat langsung dengan kain', 'Cuci dengan alkohol', 'Tunggu berhenti sendiri', 'Sering buka kain untuk cek']], 0,
    ['Keep pressing; add cloth on top. Tourniquet if a limb bleeds uncontrollably.', 'Terus tekan; tambah kain di atasnya. Torniket bila perdarahan anggota tubuh tak terkendali.']),
  C('cp1', 'cpr', ['CPR chest compressions should be…', 'Tekanan dada RJP harus…'],
    [['5–6 cm deep, 100–120 per minute', 'Gentle, 30 per minute', 'Only on the belly', 'Only after 10 minutes of waiting'], ['Dalam 5–6 cm, 100–120 kali per menit', 'Pelan, 30 kali per menit', 'Hanya di perut', 'Hanya setelah menunggu 10 menit']], 0,
    ['Push hard and fast in the centre of the chest.', 'Tekan kuat dan cepat di tengah dada.']),
  C('mu1', 'foraging-rules', ['Wild mushrooms eaten at lunch; vomiting starts 8 hours later. Meaning?', 'Makan jamur liar siang; muntah mulai 8 jam kemudian. Artinya?'],
    [['Possible deadly amatoxin — hospital now', 'Just a mild upset', 'It is safe if it started late', 'Drink milk and sleep'], ['Mungkin amatoksin mematikan — segera ke RS', 'Hanya sakit perut ringan', 'Aman karena mulainya lambat', 'Minum susu lalu tidur']], 0,
    ['Delayed onset is the danger sign; everyone who ate it must go.', 'Gejala yang tertunda justru tanda bahaya; semua yang ikut makan harus ke RS.']),
  C('fo1', 'foraging-rules', ['You are not 100% sure what a plant is. Rule?', 'Kamu tidak 100% yakin jenis tumbuhannya. Aturannya?'],
    [['Do not eat it', 'Taste a little to check', 'Cook it and it will be safe', 'If animals eat it, it is safe'], ['Jangan dimakan', 'Cicipi sedikit untuk cek', 'Dimasak pasti aman', 'Bila hewan memakannya, pasti aman']], 0,
    ['Many deadly plants taste fine; cooking does not remove every toxin; animals tolerate different poisons.', 'Banyak tumbuhan mematikan terasa enak; dimasak tidak menghilangkan semua racun; hewan tahan racun yang berbeda.']),
  C('ca1', 'detox-processing', ['Bitter cassava. How do you make it safe?', 'Singkong pahit. Bagaimana membuatnya aman?'],
    [['Peel thickly, soak/ferment for days, dry, cook', 'Boil once briefly', 'Eat it raw in small bites', 'Drink the soaking water'], ['Kupas tebal, rendam/fermentasi berhari-hari, keringkan, masak', 'Rebus sekali sebentar', 'Makan mentah sedikit-sedikit', 'Minum air rendamannya']], 0,
    ['Also eat protein with cassava to protect against konzo.', 'Makan juga protein bersama singkong untuk mencegah konzo.']),
  C('ga1', 'detox-processing', ['Gadung chips still taste bitter after 3 days of soaking.', 'Keripik gadung masih pahit setelah direndam 3 hari.'],
    [['Keep processing — do not eat yet', 'Fry them; heat fixes it', 'Eat a few to test', 'Add sugar to hide the taste'], ['Lanjutkan pengolahan — jangan dimakan dulu', 'Goreng saja; panas menghilangkannya', 'Makan sedikit untuk tes', 'Tambah gula untuk menutupi rasa']], 0,
    ['Bitterness or burning means toxins remain.', 'Rasa pahit atau panas berarti racun masih ada.']),
  C('fa1', 'famine-nutrition', ['Someone who has barely eaten for 2 weeks finally gets food. Best?', 'Seseorang hampir tak makan 2 minggu akhirnya dapat makanan. Terbaik?'],
    [['Small amounts, increase over several days', 'A huge meal immediately', 'Only sugar water for a week', 'Only meat'], ['Sedikit-sedikit, naikkan bertahap beberapa hari', 'Langsung makan besar', 'Hanya air gula seminggu', 'Hanya daging']], 0,
    ['Sudden large meals can trigger refeeding syndrome — heart failure.', 'Makan besar mendadak dapat memicu sindrom refeeding — gagal jantung.']),
  C('si1', 'signaling', ['International distress signal using sound or light:', 'Sinyal minta tolong internasional dengan bunyi atau cahaya:'],
    [['Groups of three', 'One long blast', 'Two short blasts', 'Continuous random flashing'], ['Berkelompok tiga', 'Satu tiupan panjang', 'Dua tiupan pendek', 'Kedip acak terus-menerus']], 0,
    ['Three whistles, three fires, or SOS ··· ––– ···.', 'Tiga tiupan peluit, tiga api, atau SOS ··· ––– ···.']),
  C('kr1', 'shelter', ['In an evacuation camp, how do you avoid krait bites at night?', 'Di pengungsian, bagaimana menghindari gigitan weling di malam hari?'],
    [['Sleep raised off the floor under a tucked-in net', 'Sleep on the floor near the door', 'Leave a lamp on outside', 'Spread salt around'], ['Tidur tidak di lantai, di bawah kelambu terselip', 'Tidur di lantai dekat pintu', 'Nyalakan lampu di luar', 'Taburkan garam di sekitar']], 0,
    ['Kraits enter houses at night and bite sleepers — often painlessly.', 'Weling masuk rumah malam hari dan menggigit orang tidur — sering tanpa rasa sakit.']),
  C('li1', 'extreme-weather', ['Caught outside in a thunderstorm. Avoid…', 'Terjebak di luar saat badai petir. Hindari…'],
    [['Tall lone trees, hilltops and water', 'Low ground away from trees', 'Crouching with feet together', 'Getting into a hard-roofed car'], ['Pohon tinggi tunggal, puncak bukit, dan air', 'Tanah rendah jauh dari pohon', 'Jongkok dengan kaki rapat', 'Masuk mobil beratap keras']], 0,
    ['When thunder roars, go indoors.', 'Bila guntur menggelegar, masuk ke dalam.']),
  C('ls1', 'landslide', ['Which is a landslide warning sign?', 'Mana tanda bahaya longsor?'],
    [['New cracks, tilting trees, springs turning muddy', 'Birds singing', 'A sunny morning', 'Low tide'], ['Retakan baru, pohon miring, mata air menjadi keruh', 'Burung berkicau', 'Pagi yang cerah', 'Air laut surut']], 0,
    ['Leave slopes during long heavy rain, especially at night.', 'Tinggalkan lereng saat hujan lebat lama, terutama malam hari.']),
];

function toQ(c: Curated): Question {
  const opts = L(c.o); const correct = opts[c.a];
  const { options, answer } = withAnswer(opts, correct);
  return { id: 'cu-' + c.id, prompt: L(c.q), options, answer, explain: L(c.why), guideId: c.guide };
}
export const curatedQ = () => toQ(pick(CURATED));
