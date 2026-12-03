// Misel dneva: lasten seznam (brez zunanje storitve), z ročnimi prevodi. Vsak dan po ljubljanskem datumu
// pride naslednji citat; isti dan vsi zasloni (dashboard, kiosk, jutranje poročilo) kažejo istega.
// Dodajaj le citate z znanim izvorom; pregovori imajo za avtorja "pregovor".
export type Quote = { sl: string; en: string; de: string; author: { sl: string; en: string; de: string } };

const a = (sl: string, en = sl, de = en) => ({ sl, en, de });

export const QUOTES: Quote[] = [
  { sl: "Dokler živiš, se uči, kako živeti.", en: "As long as you live, keep learning how to live.", de: "Solange du lebst, lerne, wie man lebt.", author: a("Seneka", "Seneca", "Seneca") },
  { sl: "Če ne veš, v katero pristanišče pluješ, ti noben veter ni ugoden.", en: "If one does not know to which port one is sailing, no wind is favourable.", de: "Wer nicht weiß, welchen Hafen er ansteuert, für den ist kein Wind günstig.", author: a("Seneka", "Seneca", "Seneca") },
  { sl: "Pogosteje trpimo v domišljiji kot v resnici.", en: "We suffer more often in imagination than in reality.", de: "Wir leiden öfter in der Vorstellung als in der Wirklichkeit.", author: a("Seneka", "Seneca", "Seneca") },
  { sl: "Življenje je dolgo, če ga znaš uporabiti.", en: "Life is long if you know how to use it.", de: "Das Leben ist lang, wenn man es zu nutzen weiß.", author: a("Seneka", "Seneca", "Seneca") },
  { sl: "Sreča tvojega življenja je odvisna od kakovosti tvojih misli.", en: "The happiness of your life depends upon the quality of your thoughts.", de: "Das Glück deines Lebens hängt von der Beschaffenheit deiner Gedanken ab.", author: a("Mark Avrelij", "Marcus Aurelius", "Mark Aurel") },
  { sl: "Najboljše maščevanje je, da nisi podoben tistemu, ki ti je storil krivico.", en: "The best revenge is not to be like your enemy.", de: "Die beste Rache ist, nicht wie der zu werden, der dir Unrecht tat.", author: a("Mark Avrelij", "Marcus Aurelius", "Mark Aurel") },
  { sl: "Ne izgubljaj več časa z razpravo, kakšen naj bo dober človek. Bodi to.", en: "Waste no more time arguing what a good man should be. Be one.", de: "Verschwende keine Zeit mehr mit der Frage, wie ein guter Mensch sein soll. Sei einer.", author: a("Mark Avrelij", "Marcus Aurelius", "Mark Aurel") },
  { sl: "Za srečno življenje je potrebno zelo malo.", en: "Very little is needed to make a happy life.", de: "Für ein glückliches Leben braucht es sehr wenig.", author: a("Mark Avrelij", "Marcus Aurelius", "Mark Aurel") },
  { sl: "Kar ni dobro za panj, ni dobro niti za čebelo.", en: "What is not good for the hive is not good for the bee.", de: "Was dem Bienenstock nicht nützt, nützt auch der Biene nicht.", author: a("Mark Avrelij", "Marcus Aurelius", "Mark Aurel") },
  { sl: "Ne vznemirjajo nas stvari, ampak naše mnenje o njih.", en: "Men are disturbed not by things, but by the views which they take of them.", de: "Nicht die Dinge beunruhigen die Menschen, sondern ihre Meinungen über die Dinge.", author: a("Epiktet", "Epictetus", "Epiktet") },
  { sl: "Bogastvo ni v tem, da imaš veliko, ampak v tem, da si želiš malo.", en: "Wealth consists not in having great possessions, but in having few wants.", de: "Reichtum besteht nicht im Besitz vieler Güter, sondern in wenigen Bedürfnissen.", author: a("Epiktet", "Epictetus", "Epiktet") },
  { sl: "Ne kvari tega, kar imaš, s hrepenenjem po tem, česar nimaš.", en: "Do not spoil what you have by desiring what you have not.", de: "Verdirb nicht, was du hast, durch das Verlangen nach dem, was du nicht hast.", author: a("Epikur", "Epicurus", "Epikur") },
  { sl: "Ni pomembno, kako počasi greš, dokler se ne ustaviš.", en: "It does not matter how slowly you go as long as you do not stop.", de: "Es spielt keine Rolle, wie langsam du gehst, solange du nicht stehen bleibst.", author: a("Konfucij", "Confucius", "Konfuzius") },
  { sl: "Učenje brez razmišljanja je izgubljen trud; razmišljanje brez učenja je nevarno.", en: "Learning without thought is labour lost; thought without learning is perilous.", de: "Lernen ohne Denken ist vergebliche Mühe; Denken ohne Lernen ist gefährlich.", author: a("Konfucij", "Confucius", "Konfuzius") },
  { sl: "Pot tisočih milj se začne z enim korakom.", en: "A journey of a thousand miles begins with a single step.", de: "Auch eine Reise von tausend Meilen beginnt mit einem Schritt.", author: a("Lao Ce", "Lao Tzu", "Laozi") },
  { sl: "Kdor pozna druge, je pameten. Kdor pozna sebe, je razsvetljen.", en: "Knowing others is intelligence; knowing yourself is true wisdom.", de: "Wer andere kennt, ist klug. Wer sich selbst kennt, ist erleuchtet.", author: a("Lao Ce", "Lao Tzu", "Laozi") },
  { sl: "Nihče ne stopi dvakrat v isto reko.", en: "No man ever steps in the same river twice.", de: "Niemand steigt zweimal in denselben Fluss.", author: a("Heraklit", "Heraclitus", "Heraklit") },
  { sl: "Nepreizkušeno življenje ni vredno, da bi ga živeli.", en: "The unexamined life is not worth living.", de: "Ein ungeprüftes Leben ist nicht lebenswert.", author: a("Sokrat", "Socrates", "Sokrates") },
  { sl: "Smo to, kar vedno znova počnemo. Odličnost torej ni dejanje, ampak navada.", en: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.", de: "Wir sind, was wir wiederholt tun. Vortrefflichkeit ist daher keine Handlung, sondern eine Gewohnheit.", author: a("Will Durant po Aristotelu", "Will Durant on Aristotle", "Will Durant über Aristoteles") },
  { sl: "Narava ne dela ničesar zaman.", en: "Nature does nothing in vain.", de: "Die Natur tut nichts vergebens.", author: a("Aristotel", "Aristotle", "Aristoteles") },
  { sl: "Hvaležnost ni le največja izmed vrlin, ampak mati vseh drugih.", en: "Gratitude is not only the greatest of virtues, but the parent of all the others.", de: "Dankbarkeit ist nicht nur die größte aller Tugenden, sondern die Mutter aller anderen.", author: a("Ciceron", "Cicero", "Cicero") },
  { sl: "Izkoristi dan in čim manj zaupaj jutrišnjemu.", en: "Seize the day, trusting as little as possible in tomorrow.", de: "Nutze den Tag und vertraue möglichst wenig auf den folgenden.", author: a("Horacij", "Horace", "Horaz") },
  { sl: "Kaplja izdolbe kamen ne s silo, ampak s pogostim padanjem.", en: "Dripping water hollows out stone, not through force but through persistence.", de: "Steter Tropfen höhlt den Stein – nicht durch Kraft, sondern durch häufiges Fallen.", author: a("Ovid", "Ovid", "Ovid") },
  { sl: "Krmariti zna vsakdo, ko je morje mirno.", en: "Anyone can hold the helm when the sea is calm.", de: "Steuern kann jeder, wenn das Meer ruhig ist.", author: a("Publilij Sir", "Publilius Syrus", "Publilius Syrus") },
  { sl: "Um ni posoda, ki jo je treba napolniti, ampak ogenj, ki ga je treba prižgati.", en: "The mind is not a vessel to be filled, but a fire to be kindled.", de: "Der Geist ist kein Gefäß, das gefüllt, sondern ein Feuer, das entfacht werden will.", author: a("Plutarh", "Plutarch", "Plutarch") },
  { sl: "Ni dovolj vedeti, treba je tudi uporabiti. Ni dovolj hoteti, treba je tudi narediti.", en: "Knowing is not enough; we must apply. Willing is not enough; we must do.", de: "Es ist nicht genug zu wissen, man muss auch anwenden; es ist nicht genug zu wollen, man muss auch tun.", author: a("Goethe") },
  { sl: "Kdor ima zakaj živeti, prenese skoraj vsak kako.", en: "He who has a why to live can bear almost any how.", de: "Wer ein Warum zum Leben hat, erträgt fast jedes Wie.", author: a("Nietzsche") },
  { sl: "Človeku lahko vzameš vse razen ene stvari: svobode, da izbere svoj odnos do okoliščin.", en: "Everything can be taken from a man but one thing: the freedom to choose one's attitude in any given set of circumstances.", de: "Man kann einem Menschen alles nehmen, nur nicht die Freiheit, seine Einstellung zu den Umständen zu wählen.", author: a("Viktor Frankl") },
  { sl: "Bistvo je očem nevidno. Prav vidiš samo s srcem.", en: "What is essential is invisible to the eye. It is only with the heart that one can see rightly.", de: "Man sieht nur mit dem Herzen gut. Das Wesentliche ist für die Augen unsichtbar.", author: a("Antoine de Saint-Exupéry") },
  { sl: "Življenje je kot vožnja s kolesom: da ohraniš ravnotežje, se moraš premikati.", en: "Life is like riding a bicycle. To keep your balance, you must keep moving.", de: "Das Leben ist wie Fahrradfahren. Um die Balance zu halten, musst du in Bewegung bleiben.", author: a("Albert Einstein") },
  { sl: "Pomembno je, da ne nehaš spraševati.", en: "The important thing is not to stop questioning.", de: "Das Wichtigste ist, nicht aufzuhören zu fragen.", author: a("Albert Einstein") },
  { sl: "Vsi mislijo, kako bi spremenili svet, nihče pa ne pomisli, kako bi spremenil sebe.", en: "Everyone thinks of changing the world, but no one thinks of changing himself.", de: "Jeder denkt daran, die Welt zu verändern, aber niemand denkt daran, sich selbst zu verändern.", author: a("Lev Tolstoj", "Leo Tolstoy", "Leo Tolstoi") },
  { sl: "Vse človekove težave izvirajo iz tega, da ne zna mirno sedeti sam v sobi.", en: "All of humanity's problems stem from man's inability to sit quietly in a room alone.", de: "Alles Unglück der Menschen rührt daher, dass sie nicht ruhig allein in einem Zimmer bleiben können.", author: a("Blaise Pascal") },
  { sl: "Najboljše je sovražnik dobrega.", en: "The best is the enemy of the good.", de: "Das Bessere ist der Feind des Guten.", author: a("Voltaire") },
  { sl: "Vložek v znanje prinaša najboljše obresti.", en: "An investment in knowledge pays the best interest.", de: "Eine Investition in Wissen bringt immer noch die besten Zinsen.", author: a("Benjamin Franklin") },
  { sl: "Kar smo, je posledica tega, kar smo mislili.", en: "All that we are is the result of what we have thought.", de: "Alles, was wir sind, ist das Ergebnis dessen, was wir gedacht haben.", author: a("Dhammapada") },
  { sl: "Najboljši čas za sajenje drevesa je bil pred dvajsetimi leti. Drugi najboljši je zdaj.", en: "The best time to plant a tree was twenty years ago. The second best time is now.", de: "Die beste Zeit, einen Baum zu pflanzen, war vor zwanzig Jahren. Die zweitbeste ist jetzt.", author: a("kitajski pregovor", "Chinese proverb", "chinesisches Sprichwort") },
  { sl: "Sedemkrat padi, osemkrat vstani.", en: "Fall seven times, stand up eight.", de: "Siebenmal fallen, achtmal aufstehen.", author: a("japonski pregovor", "Japanese proverb", "japanisches Sprichwort") },
  { sl: "Brez muje se še čevelj ne obuje.", en: "Without effort, you can't even put on a shoe.", de: "Ohne Mühe zieht man nicht einmal einen Schuh an.", author: a("slovenski pregovor", "Slovenian proverb", "slowenisches Sprichwort") },
  { sl: "Počasi se daleč pride.", en: "Slowly, you get far.", de: "Langsam kommt man weit.", author: a("slovenski pregovor", "Slovenian proverb", "slowenisches Sprichwort") },
  { sl: "Kdor zgodaj vstaja, mu kruha ostaja.", en: "Whoever rises early has bread to spare.", de: "Wer früh aufsteht, dem bleibt Brot übrig.", author: a("slovenski pregovor", "Slovenian proverb", "slowenisches Sprichwort") },
  { sl: "Ura zamujena ne vrne se nobena.", en: "No hour that is lost ever comes back.", de: "Keine versäumte Stunde kehrt je zurück.", author: a("slovenski pregovor", "Slovenian proverb", "slowenisches Sprichwort") },
  { sl: "Kdor drugemu jamo koplje, sam vanjo pade.", en: "Whoever digs a pit for another falls into it himself.", de: "Wer anderen eine Grube gräbt, fällt selbst hinein.", author: a("slovenski pregovor", "Slovenian proverb", "slowenisches Sprichwort") },
  { sl: "Vem, da nič ne vem.", en: "I know that I know nothing.", de: "Ich weiß, dass ich nichts weiß.", author: a("Sokrat", "Socrates", "Sokrates") },
  { sl: "Čas zaceli, česar razum ne more.", en: "Time heals what reason cannot.", de: "Die Zeit heilt, was die Vernunft nicht heilen kann.", author: a("Seneka", "Seneca", "Seneca") },
];

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
// Korak, tuj dolžini seznama: tako se do ponovitve prikažejo vsi citati, sosednji dnevi pa niso sosednji v seznamu.
const STEP = (() => {
  let step = 7;
  while (gcd(step, QUOTES.length) !== 1) step++;
  return step;
})();

/** Citat za dan YYYY-MM-DD (ljubljanski datum). */
export function quoteFor(day: string): Quote {
  const n = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
  const len = QUOTES.length;
  return QUOTES[(((n * STEP) % len) + len) % len];
}
