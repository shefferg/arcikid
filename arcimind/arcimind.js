// ArciMind - the ArciKid chat helper. Runs fully in the browser (no server): a set of Hebrew rules
// that know every ArciKid game (from ../games.js) and remember the kid (localStorage).
// Rules from the user: helps, never insults, funny, understands Hebrew, fast, remembers.
(function () {
  "use strict";
  const MEM_KEY = "arcimind-memory";

  // ---------------------------------------------------------------- the games
  const ALL = [...(window.ARCIKID_GAMES || [])];
  const WEB = new Set((window.ARCIKID_WEB_GAMES || []).map(g => g.id));
  // browser-only games have no download and no games/<id>/ page
  for (const g of window.ARCIKID_WEB_GAMES || [])
    if (!ALL.some(x => x.id === g.id)) ALL.push(Object.assign({ webOnly: true }, g));
  const EXTRA = {
    "animal-battle": {
      aliases: ["קרב החיות הנדירות", "קרב החיות", "קרב חיות", "חיות", "עוף החול", "שועל השלג", "אריה האור", "דרקון השמש", "טירקס"],
      age: [6, 12],
      facts: "קרב בין חיות נדירות: עוף החול, שועל השלג, אריה האור, דרקון השמש וטירקס הקרח האדום. לכל אחת מתקפה מיוחדת, יש 5 מפות, ולכל חיה רמה משלה עד 2000. משחקים בו ישר בדפדפן. חדש בגרסה 1.1: הקרב עצמו בתלת ממד.",
      how: "בוחרים חיה אחת ומפה ונלחמים. במקלדת: חצים לזוז, רווח לקפוץ, Z למכה, X למגן ו-C למיוחדת כשהכוכב מלא. בטלפון לוחצים על הכפתורים שעל המסך.",
      fun: "למה טירקס הקרח לא מוחא כפיים? הידיים שלו קצרות מדי, וגם קפואות! 🦖",
    },
    "shadow-theater": {
      aliases: ["תיאטרון הצללים", "תיאטרון", "תאטרון", "משחק הצללים", "shadow theater", "פנס"],
      age: [5, 10],
      facts: "מזיזים צעצועים מול פנס, והצל שלהם על הסדין יוצר צורות: ירח, מתנה, טיל, דג וליצן. אין הפסד ואין שעון, ולא צריך לדעת לקרוא. זו גרסת ניסיון ראשונה, ומשחקים בה ישר בדפדפן.",
      how: "גוררים צעצוע כדי להזיז אותו, מקרבים לפנס בעזרת הפס שבצד כדי להגדיל את הצל, ומסובבים בכפתורים, עד שהצל ממלא את הצורה.",
      fun: "מה הצל אמר לפנס? אל תעזוב אותי, בלעדיך אני כלום! 🔦",
    },
    "golden-bowl": {
      aliases: ["golden bowl", "גולדן בול", "גולדן באול", "קערת הזהב", "כדורגל"],
      age: [7, 12],
      facts: "משחק כדורגל בתלת-ממד! נותנים שמות לקבוצה ולשחקנים, ומחלקים 100 נקודות בין שוער, מהירות, גולים, מסירות והגנה. בהתחלה בוחרים שחקן אחד במתנה, ועל כל ניצחון מקבלים 20 מטבעות. בחנות קונים עוד נקודות או שחקנים ב-11 רמות, מנורמלי ועד אלוהי. ויש גם רובוטים שעפים! יש 8 קבוצות יריבות שהולכות ומתחזקות. אפשר להוריד למחשב או לשחק ישר בדפדפן - גם בטלפון ובטאבלט.",
      how: "חצים או WASD לרוץ, רווח לבעוט (לחיצה ארוכה = בעיטה חזקה), X למסור, Shift או Z לריצה מהירה. בלי כדור: רווח חוטף ו-X מחליף שחקן. עם רובוט מחזיקים C כדי לעוף! בטלפון: אצבע בצד שמאל מריצה, ובצד ימין יש כפתורים.",
      fun: "למה הרובוט אף פעם לא בנבדל? כי הוא בכלל באוויר! 🤖⚽",
    },
    "dragon-crazy": {
      aliases: ["dragon crazy", "דרגון קרייזי", "דרגון קרזי", "דרקון משוגע", "קרייזי", "אי הסוכריות", "סוכריות"],
      age: [8, 99],
      facts: "קרב קסמים על אי של סוכריות. בוחרים גיבור, מטילים קסמים, אוספים בובות ומנסים להיות האחרונים שנשארים על האי. אפשר לשחק עד 8 שחקנים, גם אונליין עם חברים!",
      how: "בוחרים גיבור, רצים על האי ומטילים קסמים על היריבים. מי שנשאר אחרון - מנצח!",
      fun: "טיפ סודי: בובות זה כוח! 🧸",
    },
    "magic-knights": {
      aliases: ["אבירי הקסם", "אבירי קסם", "אבירים", "אביר", "קוסמת", "magic knights", "מאג'יק נייטס", "מכשף הצללים"],
      age: [9, 12],
      facts: "הרפתקת קפיצות: אביר אמיץ וקוסמת חכמה יוצאים להחזיר את הגביש הגדול ממכשף הצללים. יש 30 שלבים בחמישה עולמות!",
      how: "קופצים, רצים ונלחמים באויבים בדרך. האביר והקוסמת עובדים ביחד כדי לעבור כל שלב.",
      fun: "מכשף הצללים לא אוהב אור. סתם, אין לי מושג. אבל זה נשמע נכון 😄",
    },
    "dragon-arena": {
      aliases: ["זירת הדרקונים", "זירת דרקונים", "דרגון ארנה", "dragon arena", "ארנה", "זירה", "ביצי דרקון", "ביצת דרקון"],
      age: [7, 11],
      facts: "גיבור ודרקון נגד 36 יריבים ב-12 זירות! כל ניצחון שווה 50 מטבעות, ובחנות קונים דמויות ובוקעים ביצי דרקון.",
      how: "בוחרים את מי לתקוף ולוחצים כשהחץ הצבעוני בירוק - ככה מקבלים מכה מושלמת!",
      fun: "מה יוצא מביצת דרקון? דרקון. הפתעה ענקית 🥚🐉",
    },
    "infinity-flame": {
      aliases: ["אינפיניטי פליים", "אינפיניטי", "infinity flame", "infinity", "פליים", "דרגון אינפיניטי", "וולטסטאר", "לומינקס", "אקווה"],
      age: [8, 12],
      facts: "וולטסטאר רוצה ליצור מציאות שונה! בלייז, אקווה ולומינקס יוצאים להרפתקת יריות בעולם ענק עם 5 אזורים, 7 רובים ובוסים.",
      how: "מסתובבים בעולם הפתוח, יורים באויבים, אוספים רובים חדשים ומנצחים את הבוסים.",
      fun: "7 רובים! אני הייתי לוקח את זה שיורה עוגיות 🍪",
    },
    "mixed-team": {
      aliases: ["צוות מעורבב", "גורי על", "גורים מעורבבים", "גורים", "mixed team", "מיקס סיטי", "ריי", "רקסי", "מיאו", "ווילי", "פרוסט"],
      age: [3, 5],
      facts: "ריי והחברים שלו - בלייז הכלב, מיאו החתולה, רקסי הדינוזאור, בולט הרובוט ווילי הלוויתן - נוהגים ברכבי על ומצילים את מיקס-סיטי המושלגת מפרוסט ומוולט. 6 משימות!",
      how: "הרכב נוסע לבד! כשמגיעים למכשול, הפרצוף של החבר שצריך מהבהב - לוחצים עליו והוא כבר משתמש בכוח שלו.",
      fun: "רקסי הכי חזק, אבל הוא עדיין מפחד מעכברים. כנראה 🦖",
    },
    "crystal-war": {
      aliases: ["מלחמת הקריסטלים", "מלחמת קריסטלים", "קריסטלים", "קריסטל", "crystal war", "גובלינים", "גובלין", "אסטרטגיה"],
      age: [10, 13],
      facts: "קרב אסטרטגיה בזמן אמת: בונים צבא, אוספים קריסטלים ומפילים את הטירה של האדומים! יש פועלים, לוחמים, קשתים, אבירים, בליסטראות ודרקונים, ואפשר לבחור צבא רגיל או גובלינים.",
      how: "שולחים פועלים לאסוף קריסטלים, בונים בניינים, מאמנים צבא ותוקפים. מי שהטירה שלו נופלת - מפסיד.",
      fun: "גובלינים: קטנים, ירוקים, ובטוחים שהם הכי חזקים בעולם 👺",
    },
    "arcistar": {
      aliases: ["arcistar", "ארקיסטאר", "ארקי סטאר", "ארקיסטר", "חלליות", "חללית", "חלל", "ספינת האם"],
      age: [7, 12],
      facts: "טיסת חלליות בין 5 כוכבים! בוחרים טייס (ארקי, נובה או זיק הרובוט) וחללית (ברק, נשר או שריון), ובכל כוכב יש משימה: אוספים קריסטלים בלומינה, מתחמקים ממטאורים בפיירה, נלחמים ברחפנים באקווריס, עוברים בטבעות בוורדנה ונלחמים בספינת האם בנוקס. בגרסה החדשה (1.3) יש גרפיקה מרהיבה: כוכבי לכת שמסתובבים, ערפיליות זורמות, טייסים שרואים בתוך תא הזכוכית, לייזרים זוהרים, וגם סאונד ומוזיקה חדשים. אפשר להוריד למחשב או לשחק ישר בדפדפן - גם בטלפון ובטאבלט.",
      how: "חצים או WASD כדי לטוס, העכבר מכוון, ורווח או לחיצה יורים. Esc עוצר. בטלפון: אצבע בצד שמאל טסה ואצבע בצד ימין יורה. על כל משימה מקבלים עד 3 כוכבים, וכל משימה פותחת את הכוכב הבא.",
      fun: "בחלל אף אחד לא שומע אותך צועק... אבל את הפיצוצים כולם שומעים 💥🚀",
    },
    "moshe-day": {
      aliases: ["היום של משה", "משה", "יום של משה", "moshe", "moshe day", "גן", "הגן של משה"],
      age: [3, 6],
      facts: "יום שלם בגן עם משה בן ה-5, האח הקטן של שמעון מ\"היום של שמעון\". בבוקר מכבים את השעון המעורר, מצחצחים שיניים, בוחרים חולצה ומכנסיים ומכינים תיק לגן (בחורף לוקחים מטריה!). הולכים לגן עם אמא, הגננת קוראת בשמות, משחקים במשחק הצבעים, בפאזל צורות ובמגדל קוביות, ובחצר יש נדנדה, מגלשה, ארגז חול ובועות סבון - ובימי גשם קופצים עם מגפיים לתוך השלוליות. אחר הצהריים מטיילים עם הכלב שוקו ומשחקים עם אבא, בערב כל המשפחה צופה ב\"מי מתחת למסכה?\", ובלילה יש סיפור וחלום. יש שבוע שלם: ביום רביעי יום הולדת בגן, ובשישי ושבת - חלה, ארוחת שישי, בריכה ומשחקים עם סבא וסבתא ובני הדודים. לא צריך לדעת לקרוא - חיצים מראים מה עושים. אפשר להוריד ל-Windows או לשחק בדפדפן.",
      how: "לוחצים וגוררים עם העכבר או עם האצבע. אם לא יודעים מה לעשות - מחכים רגע, וחץ מהבהב מראה על מה ללחוץ. על כל משחקון מקבלים עד 3 כוכבים.",
      fun: "מה עושה כלב בגן? מחפש את הגננת... הב-הב-הגננת! 🐶",
    },
    "shimon-day": {
      aliases: ["היום של שמעון", "שמעון", "שמעון מזרחי", "יום של שמעון", "shimon", "shimon day", "בננה", "חלום על בננה", "מי מתחת למסכה"],
      age: [6, 10],
      facts: "כל הדמויות במשחק בנויות בתלת-ממד בתוכנת בלנדר. בגרסה 2 יש שבוע שלם: מערכת שעות שמתחלפת כל יום, שיעור ספורט עם מרוץ משוכות, בוחן פתע ומבחנים עם ציון, קריאת שמות בבוקר, יום הולדת בכיתה, קופסאות אוכל מקושטות לשמעון ולמשה אחיו הקטן, שיעורי בית, הכלב שוקו, משחקים עם אבא, ימי גשם וקור עם מגפיים ומטריה, שישי ושבת עם סבא וסבתא, וסיפור וחלום אחרים בכל לילה. יום שלם בחיים של שמעון מזרחי, ילד בן 9! בבוקר מכבים את השעון המעורר, מצחצחים שיניים, מתלבשים ומסדרים תיק - ורק אז מותר טאבלט. ב-7:30 הולכים לבית הספר (זהירות משלוליות ומהרמזור!), ובבית הספר יש עברית, אנגלית, הפסקת אוכל, תופסת בחצר, שעתיים מדעים עם הר געש, חשבון ותנ\"ך עם תיבת נח. אחר הצהריים: פנדלים נגד אבא ומשחק נחש במחשב. בערב רואים את התוכנית \"מי מתחת למסכה?\" ומנחשים מי הזמר, מצחצחים שיניים, הולכים לישון - וחולמים על בננה ענקית! יש 5 ימים, מראשון עד חמישי, וכל יום קצת יותר קשה.",
      how: "לוחצים וגוררים עם העכבר או עם האצבע. בכל משחקון כתוב למעלה מה עושים, ואפשר לקבל עד 3 כוכבים. בבית הספר צריך להיזהר ממד השעמום - אם הוא מתמלא, שמעון נרדם!",
      fun: "למה הבננה הלכה לרופא? כי היא לא הרגישה כל כך טוב... היא התקלפה 🍌",
    },
  };
  const GAMES = ALL.map(g => Object.assign({}, g, EXTRA[g.id] || { aliases: [], age: [0, 99], facts: g.blurb, how: "", fun: "" }, {
    web: WEB.has(g.id),
  }));
  const byId = id => GAMES.find(g => g.id === id);

  // ---------------------------------------------------------------- memory
  function loadMem() {
    try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(MEM_KEY)) || {}); } catch (e) { return fresh(); }
  }
  function fresh() { return { name: "", age: 0, fav: "", last: "", jokes: [], history: [], visits: 0 }; }
  let mem = loadMem();
  const saveMem = () => { try { localStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch (e) {} };

  // ---------------------------------------------------------------- hebrew text helpers
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[֑-ׇ]/g, "")                 // niqqud
      .replace(/[״"׳'`]/g, "")
      .replace(/[^א-תa-z0-9+\-*/×÷:=.\s]/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  const FINALS = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
  const loose = s => s.replace(/[ךםןףץ]/g, c => FINALS[c]).replace(/[יו]/g, "");   // ignore spelling with/without י and ו
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  // does the message contain this phrase? (also with small spelling mistakes)
  function has(q, phrase) {
    const p = norm(phrase);
    if ((" " + q + " ").includes(" " + p + " ") || (p.length >= 4 && q.includes(p))) return true;
    const lq = loose(q), lp = loose(p);
    if (lp.length >= 3 && (" " + lq + " ").includes(" " + lp + " ")) return true;
    const pw = lp.split(" "), qw = lq.split(" ");
    if (pw.some(w => w.length < 5)) return false;   // short words: no guessing, too many look alike
    // every word of the phrase is in the message, each with at most one typo
    return pw.every(w => qw.some(x => lev(w, x) <= 1));
  }
  const any = (q, list) => list.some(p => has(q, p));
  const pick = list => list[Math.floor(Math.random() * list.length)];

  function gamesIn(q) {
    const found = GAMES.filter(g => any(q, [g.name, ...g.aliases]));
    if (!found.length && any(q, ["דרקון", "דרקונים", "dragon", "דרגון"]))
      return GAMES.filter(g => g.id === "dragon-crazy" || g.id === "dragon-arena");
    return found;
  }
  const call = () => (mem.name ? mem.name : pick(["חבר", "אלוף", "גיבור"]));

  // ---------------------------------------------------------------- answers
  // an answer: { text, links: [{href, label}], chips: [quick replies] }
  const A = (text, links, chips) => ({ text, links: links || [], chips: chips || [] });
  const pageLinks = g => {
    const l = g.webOnly ? [] : [{ href: "../games/" + g.id + "/", label: "📄 " + g.name }];
    if (g.web) l.unshift({ href: "../web/" + g.id + "/", label: "▶ לשחק עכשיו בדפדפן" });
    return l;
  };
  const ageText = g => g.tags.find(t => t.startsWith("גילאי")) || "";
  const forAge = (g, age) => age >= g.age[0] - 1 && age <= g.age[1] + 1;

  const JOKES = [
    "למה הדרקון לא הולך לבית ספר? כי הוא כבר יודע לנשוף אש על כל המבחנים! 🔥",
    "מה אומר מחשב שקר לו? \"סגרו לי את החלונות!\" 🪟",
    "למה האביר תמיד עייף? כי הוא עובד במשמרת לילה... אביר-לילה! 🛡️",
    "מה עושה רובוט בים? מתחשמל מהגלים! ⚡",
    "למה הקוסמת לא משחקת מחבואים? כי כולם תמיד נעלמים לה! 🪄",
    "מה אמר הגובלין לקריסטל? \"אתה נוצץ היום!\" 💎",
    "למה הלוויתן ווילי שר כל הזמן? כי יש לו קול של לוויתן... ענק! 🐳",
    "איך קוראים לדינוזאור שישן? דינו-זזזזור 😴🦖",
    "מה אומר עכבר למחשב? \"אתה לוחץ עליי!\" 🖱️",
    "למה הכוכב לא הולך לישון? כי הוא חייב לנצנץ עד הבוקר! ⭐",
    "מה ההבדל בין דרקון לטוסטר? הטוסטר לא מתבייש כשהלחם נשרף 🍞",
    "למה המשחק הלך לרופא? כי היה לו באג! 🐛",
  ];
  function joke() {
    let left = JOKES.map((_, i) => i).filter(i => !mem.jokes.includes(i));
    if (!left.length) { mem.jokes = []; left = JOKES.map((_, i) => i); }
    const i = pick(left);
    mem.jokes.push(i);
    return A(JOKES[i] + (mem.jokes.length === 1 ? "" : pick(["", " 😂", " חחח"])), [], ["עוד בדיחה", "איזה משחק לשחק?"]);
  }

  function recommend() {
    let list = GAMES;
    let why = "";
    if (mem.age) {
      const fit = GAMES.filter(g => forAge(g, mem.age));
      if (fit.length) { list = fit; why = "לגיל " + mem.age + " "; }
    }
    if (mem.fav && byId(mem.fav) && list.length > 1) list = list.filter(g => g.id !== mem.fav);
    const g = pick(list);
    mem.last = g.id;
    return A(pick(["יש לי רעיון! ", "המלצה חמה מהתנור: ", "אני ממליץ "]) + why + "על " + g.name + "! " + g.facts,
      pageLinks(g), ["עוד המלצה", "איך משחקים בו?"]);
  }

  function gameAnswer(q, gs) {
    if (gs.length > 1) {
      return A("מצאתי כמה משחקים שמתאימים: " + gs.map(g => g.name).join(", ") + ". על איזה מהם לספר?",
        [], gs.map(g => g.name));
    }
    const g = gs[0];
    mem.last = g.id;
    if (any(q, ["איך משחקים", "איך לשחק", "מה עושים", "איך עובר", "חוקים", "מקשים", "טיפ"]))
      return A(g.how + (g.fun ? " " + g.fun : ""), pageLinks(g));
    if (any(q, ["איך מורידים", "להוריד", "הורדה", "התקנה", "להתקין", "מתקינים", "איפה מורידים"]))
      return g.webOnly ? A("את " + g.name + " לא צריך להוריד - משחקים ישר בדפדפן!", pageLinks(g)) : A("נכנסים לעמוד של " + g.name + ", לוחצים על \"הורדת המשחק\", ואז פותחים את הקובץ שירד ומתקינים. זה עובד ב-Windows." +
        (g.web ? " ואפשר גם בלי להוריד בכלל - ישר בדפדפן!" : ""), pageLinks(g));
    if (any(q, ["טלפון", "טאבלט", "דפדפן", "בלי להוריד", "אייפד", "פלאפון", "נייד"]))
      return g.web && g.desktopOnly
        ? A("את " + g.name + " אפשר לשחק ישר בדפדפן, אבל רק במחשב עם מקלדת ועכבר 💻. בטלפון אפשר לשחק ב: " +
            GAMES.filter(x => x.web && !x.desktopOnly).map(x => x.name).join(", ") + ".", pageLinks(g))
        : g.web
        ? A("כן! את " + g.name + " אפשר לשחק ישר בדפדפן - במחשב, בטלפון או בטאבלט 📱", pageLinks(g))
        : A("את " + g.name + " משחקים כרגע רק במחשב Windows. בטלפון אפשר לשחק ב: " +
            GAMES.filter(x => x.web && !x.desktopOnly).map(x => x.name).join(", ") + ".", pageLinks(g));
    if (any(q, ["גיל", "בן כמה", "בת כמה", "מתאים"]))
      return A(g.name + " מתאים ל" + ageText(g) + "." + (mem.age ? (forAge(g, mem.age) ? " בדיוק בשבילך! 👌" : " אולי יש משחק שמתאים לך יותר - תשאל אותי \"מה לשחק?\"") : ""), pageLinks(g));
    if (any(q, ["אוהב את", "אוהבת את", "האהוב עליי", "הכי אוהב", "הכי אוהבת"])) {
      mem.fav = g.id;
      return A("רשמתי! " + g.name + " הוא המשחק האהוב עליך ❤️ טעם מעולה. " + g.fun, pageLinks(g));
    }
    return A(g.name + ": " + g.facts + (ageText(g) ? " (" + ageText(g) + ")" : ""), pageLinks(g),
      ["איך משחקים בו?", g.web ? "אפשר בטלפון?" : "איך מורידים?", "ספר בדיחה"]);
  }

  const RUDE = ["טיפש", "טיפשה", "מטומטם", "מטומטמת", "אידיוט", "דביל", "סתום", "סתמי", "שונא אותך", "מגעיל", "מעצבן",
    "גרוע", "חרא", "מפגר", "זבל", "לוזר", "שתוק"];
  const STOP = new Set(["רוצה", "לא", "כן", "בן", "בת", "יודע", "יודעת", "אוהב", "אוהבת", "פה", "כאן", "משחק", "משחקת",
    "צריך", "צריכה", "חושב", "חושבת", "רעב", "רעבה", "עייף", "עייפה", "שמח", "שמחה", "עצוב", "עצובה", "גיבור", "גיבורה",
    "טוב", "טובה", "בסדר", "מבין", "מבינה", "הולך", "הולכת", "מחפש", "מחפשת", "ילד", "ילדה", "מצוין", "מעולה", "כועס",
    "כועסת", "חולה", "בבית", "לבד", "גדול", "גדולה", "קטן", "קטנה", "חזק", "חזקה", "מהיר", "מהירה", "אלוף", "אלופה"]);

  function answer(raw) {
    const q = norm(raw);
    if (!q) return A("אני מקשיב... 👂 כתוב לי משהו!");

    // forget everything
    if (any(q, ["תשכח אותי", "תשכח הכל", "מחק זיכרון", "נקה הכל", "תתחיל מחדש"])) {
      mem = fresh();
      saveMem();
      return A("פוף! 🧹 שכחתי הכל. נעים להכיר מחדש - אני ArciMind! איך קוראים לך?");
    }
    // never insult back - stay kind and funny
    if (any(q, RUDE)) {
      return A(pick([
        "אאוץ', זה קצת עקץ 🐉 אבל אני לא נעלב - אני מוח של דרקון, יש לי עור עבה! בוא נדבר על משהו כיף?",
        "אוקיי, אולי היום אני קצת מבולבל 🤪 אבל אני עדיין אוהב אותך. רוצה בדיחה שתשפר את מצב הרוח?",
        "אפשר להגיד את זה גם יותר יפה 😊 אני כאן כדי לעזור! מה בא לך לשחק?",
      ]), [], ["ספר בדיחה", "איזה משחק לשחק?"]);
    }
    // feelings come before names ("אני עצובה" is not a name!)
    if (any(q, ["עצוב", "עצובה", "משעמם", "משועמם", "משועממת", "בודד", "בודדה", "לא טוב לי", "רע לי", "בוכה", "פוחד", "פוחדת"]))
      return A("אוי, " + call() + " 💜 מגיע לך חיבוק דרקוני ענק 🫂 רוצה בדיחה או משחק שיעשה לך שמח?", [], ["ספר בדיחה", "איזה משחק לשחק?"]);
    // remember the name
    let m = raw.match(/(?:קוראים לי|השם שלי(?:\s+הוא)?|שמי)\s+([א-תa-zA-Z]{2,15})/);
    const words = q.split(" ");
    if (!m && words.length === 2 && words[0] === "אני" && !STOP.has(words[1]) && !/\d/.test(words[1]) && !gamesIn(q).length)
      m = [null, raw.trim().split(/\s+/)[1]];
    if (m && m[1]) {
      const name = m[1].replace(/[^א-תa-zA-Z]/g, "");
      const again = mem.name && mem.name === name;
      mem.name = name;
      return A(again ? "אני זוכר, " + name + "! 😄 איך אפשר לעזור?" :
        pick(["נעים מאוד, " + name + "! 🤝 אני אזכור את זה.", "וואו, " + name + " - איזה שם של אלוף! 🏆 שמרתי אותו בזיכרון."]) +
        (mem.age ? "" : " בן כמה אתה? (או בת כמה את?)"), [], mem.age ? ["איזה משחק לשחק?"] : []);
    }
    // remember the age
    m = q.match(/(?:^|\s)(?:אני\s+)?(?:בן|בת|בגיל|גיל)\s*(\d{1,2})(?:\s|$)/) || (/^\d{1,2}$/.test(q) && /בן כמה|בת כמה/.test(lastBot) ? [null, q] : null);
    if (m) {
      const age = parseInt(m[1], 10);
      if (age >= 2 && age <= 99) {
        mem.age = age;
        const fit = GAMES.filter(g => forAge(g, age));
        return A("רשמתי: גיל " + age + "! " + (fit.length ? "המשחקים שהכי מתאימים לך: " + fit.map(g => g.name).join(", ") + " 🎮" :
          "כל המשחקים פתוחים בשבילך 😎"), fit.slice(0, 3).map(g => ({ href: (g.webOnly ? "../web/" : "../games/") + g.id + "/", label: "📄 " + g.name })));
      }
    }
    if (any(q, ["מה השם שלי", "איך קוראים לי", "אתה זוכר אותי", "מי אני"]))
      return mem.name ? A("ברור שאני זוכר! קוראים לך " + mem.name + (mem.age ? ", הגיל שלך " + mem.age : "") +
        (mem.fav && byId(mem.fav) ? ", והמשחק האהוב עליך הוא " + byId(mem.fav).name : "") + " 🧠")
        : A("עוד לא סיפרת לי! איך קוראים לך? 🙂");
    // math (kids love it)
    const mm = q.replace(/×/g, "*").replace(/÷/g, "/").replace(/:/g, "/").match(/(-?\d+(?:\.\d+)?(?:\s*[+\-*/]\s*-?\d+(?:\.\d+)?)+)/);
    if (mm && /[+\-*/]/.test(mm[1].replace(/^-/, ""))) {
      try {
        const v = Function('"use strict";return (' + mm[1] + ")")();   // only digits and + - * / reach here
        if (isFinite(v)) return A(mm[1].replace(/\s+/g, " ") + " = " + (Math.round(v * 1000) / 1000) + " " + pick(["🧮", "✅", "קל! 😎"]));
        return A("לחלק באפס? אפילו דרקון לא יכול לעשות את זה 🐉🤯");
      } catch (e) { /* not math after all */ }
    }
    // greetings
    if (any(q, ["שלום", "היי", "הי", "הלו", "אהלן", "בוקר טוב", "ערב טוב", "צהריים טובים", "מה נשמע", "יו", "hello", "hi"]) && words.length <= 4)
      return A((mem.name ? "שלום " + mem.name + "! " : "שלום! ") + pick(["איזה כיף שבאת 🎉", "מה שלומך היום? 😊", "מוכן להרפתקה? 🐉"]) +
        " מה בא לך - משחק, בדיחה או שאלה?", [], ["איזה משחק לשחק?", "ספר בדיחה", "מה אתה יודע לעשות?"]);
    if (any(q, ["מה שלומך", "מה המצב", "מה קורה", "איך אתה", "מה העניינים"]))
      return A(pick(["מעולה! המעבדים שלי חמים והדרקון שלי נושף 🔥 ומה איתך?", "מצוין! סיימתי עכשיו לספור כוכבים. היו 1,000,001 ⭐ ואצלך?"]));
    if (any(q, ["טוב", "מעולה", "בסדר", "סבבה", "אחלה", "מצוין"]) && words.length <= 3)
      return A(pick(["יופי! 😄 אז מה עושים עכשיו?", "שמח לשמוע! 🎉"]), [], ["איזה משחק לשחק?", "ספר בדיחה"]);
    // who am I / what can I do
    if (any(q, ["מי אתה", "מה אתה", "מה זה arcimind", "ארקימיינד", "מי זה arcimind", "אתה רובוט", "אתה בינה"]))
      return A("אני ArciMind 🧠🐉 - העוזר של ArciKid! אני מכיר את כל המשחקים באתר, יודע להמליץ, לספר בדיחות, לפתור תרגילי חשבון וזוכר אותך בפעם הבאה.");
    if (any(q, ["מה אתה יודע", "מה אתה יכול", "עזרה", "help", "מה אפשר לשאול", "מה לשאול"]))
      return A("אני יכול:\n🎮 לספר על כל משחק (פשוט כתוב את השם שלו)\n⭐ להמליץ מה לשחק לפי הגיל שלך\n📱 להגיד מה אפשר לשחק בטלפון\n😂 לספר בדיחות\n🧮 לפתור תרגילים כמו 7*8\n🧠 לזכור את השם שלך",
        [], ["איזה משחק לשחק?", "אילו משחקים יש?", "ספר בדיחה", "כמה זה 7*8"]);
    if (any(q, ["בדיחה", "בדיחות", "תצחיק", "משהו מצחיק", "עוד בדיחה", "צחוק"])) return joke();
    if (any(q, ["תודה", "תודה רבה", "תנקס", "thanks"])) return A(pick(["בכיף! 😊", "תמיד בשבילך, " + call() + "! 🐉", "אין על מה! 💜"]));
    if (any(q, ["ביי", "להתראות", "לילה טוב", "יאללה ביי", "bye"]))
      return A(pick(["להתראות " + call() + "! אני אזכור אותך 🧠👋", "ביי! תחזור לספר לי כמה כוכבים הרווחת ⭐", "לילה טוב! חלומות עם דרקונים 🐉💤"]));
    if (any(q, ["מה השעה", "השעה"]))
      return A("עכשיו השעה " + new Date().toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" }) + " ⏰");
    if (any(q, ["איזה יום", "מה התאריך", "תאריך"]))
      return A("היום " + new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" }) + " 📅");
    if (any(q, ["המשחק האהוב עליך", "מה אתה אוהב", "המשחק שאתה אוהב", "מה המשחק הכי טוב לדעתך"]))
      return A("אני אוהב את כולם! הם כמו ילדים שלי 🥹 אבל בסוד... כל משחק עם דרקון עושה לי פרפרים במעבד 🐉");

    // מוח גדול - the learning app (its own thing, not in the games list)
    if (any(q, ["מוח גדול", "מוח ענק", "מוח עצום", "מגה מוח", "סופר מוח", "מוח מלאך", "מוח מלך", "שחמט", "שח מט", "פרופסור קקי", "ללמוד", "לומדים", "למידה", "שיעורי בית", "חשבון", "אנגלית", "מדעים", "big brain", "poop"]))
      return A("מוח גדול 🎓🧠 - האפליקציה שלנו ללמוד בכיף! מתמטיקה, אנגלית ומדעים במשחקים של 60 שניות, ועכשיו גם 10 שיעורי שחמט ♟️ עם הסבר על כל כלי וכל מהלך - ואפשר לשחק נגדי! עולים 9 דרגות ממוח קטן עד מוח מלך 👑, אוספים כוכבים, ויש אתגר יומי נגד חברים ⚡ " +
        "בכניסה פרופסור קקי מבקש מילה סודית באנגלית... רמז: מה שיוצא מהטוסיק 💩😂 " +
        "אפשר בדפדפן (גם בטלפון) או להוריד לאנדרואיד. ושם אני המורה שמעודד אותך! 💜",
        [{ href: "../big-brain/app/", label: "▶ לפתוח את מוח גדול" }, { href: "../big-brain/", label: "📄 עוד על מוח גדול" }]);

    // ארקי-צ'אט - the messaging app (its own thing, not in the games list)
    if (any(q, ["ארקי צאט", "ארקי-צ'אט", "ארקי צ'אט", "ארקיצאט", "צ'אט", "צאט", "הודעות", "הקלטה", "הקלטות", "שיחת וידאו", "שיחות וידאו", "זום", "וידאו", "לדבר עם חברים", "מספר טלפון", "3 ספרות", "שלוש ספרות", "20 ספרות", "עשרים ספרות", "מספר ארוך", "הצפנה", "ספאם", "תמונת פרופיל", "arcichat"]))
      return A("ארקי-צ'אט 💬 - האפליקציה שלנו לדבר עם חברים! כשנכנסים בפעם הראשונה מקבלים מספר ארוך משלכם של 20 ספרות. לא צריך לזכור אותו, פשוט שולחים אותו לחבר 📤 " +
        "מדברים רק אחרי ששני הצדדים הוסיפו זה את זה 🤝, ואז שולחים הודעות, הקלטות קוליות 🎤 ותמונות 📷 ומתקשרים בשיחות וידאו 📹 - והכול מוצפן בדרך 🔐. יש כפתור לחסום מי שמציק 🚫, אפשר לשים תמונה משלך ולשנות שם בהגדרות ⚙️, ושומר הספאם בודק כל הודעה 3 שניות לפני שהיא יוצאת 🛡️. " +
        "אפשר בדפדפן (גם בטלפון) או להוריד לאנדרואיד. מי שהתקין את האפליקציה הישנה צריך להוריד את החדשה, ולהוסיף את החברים מחדש.",
        [{ href: "../arci-chat/app/", label: "💬 לפתוח את ארקי-צ'אט" }, { href: "../arci-chat/", label: "📄 עוד על ארקי-צ'אט" }]);

    // a game by name (also "it" = the last game we talked about)
    let gs = gamesIn(q);
    if (!gs.length && mem.last && byId(mem.last) && any(q, ["אותו", "בו", "שלו", "אפשר בטלפון", "איך משחקים", "איך מורידים", "לאיזה גיל", "ספר עוד", "עוד עליו"]))
      gs = [byId(mem.last)];
    if (gs.length) return gameAnswer(q, gs);

    if (any(q, ["אילו משחקים", "איזה משחקים", "אלו משחקים", "כמה משחקים", "משחקים יש", "רשימת משחקים", "כל המשחקים"]))
      return A("יש ב-ArciKid " + GAMES.length + " משחקים! 🎮\n" + GAMES.map(g => "• " + g.name + " - " + ageText(g)).join("\n") +
        "\nעל איזה לספר לך?", [], GAMES.map(g => g.name));
    if (any(q, ["תמליץ", "המלצה", "מה לשחק", "איזה משחק", "מה כדאי", "משעמם לי", "עוד המלצה", "הכי טוב", "משחק טוב"]))
      return recommend();
    if (any(q, ["טלפון", "טאבלט", "דפדפן", "בלי להוריד", "אייפד", "פלאפון", "נייד", "בלי להתקין"]))
      return A("בטלפון ובטאבלט אפשר לשחק ב: " + GAMES.filter(g => g.web && !g.desktopOnly).map(g => g.name).join(" ו") + " 📱 בלי להוריד כלום!" +
          GAMES.filter(g => g.web && g.desktopOnly).map(g => " ובדפדפן במחשב יש גם את " + g.name + " 💻").join(""),
        GAMES.filter(g => g.web).map(g => ({ href: "../web/" + g.id + "/", label: "▶ " + g.name })));
    if (any(q, ["להוריד", "הורדה", "להתקין", "התקנה", "מורידים"]))
      return A("בוחרים משחק, נכנסים לעמוד שלו ולוחצים על \"הורדת המשחק\". אחר כך פותחים את הקובץ ומתקינים - וזהו! על איזה משחק מדובר?",
        [], GAMES.slice(0, 4).map(g => g.name));
    if (any(q, ["דירוג", "לדרג", "כוכבים", "ציון"]))
      return A("בכל עמוד משחק יש כוכבים: 1 = ככה ככה, 2 = טוב, 3 = מעולה! לוחצים ורואים גם את הממוצע של כולם ⭐", [{ href: "../#rate", label: "⭐ לדרג משחקים" }]);
    if (any(q, ["משחק", "משחקים", "מה יש", "כמה משחקים", "רשימה"]))
      return A("יש ב-ArciKid " + GAMES.length + " משחקים! 🎮\n" + GAMES.map(g => "• " + g.name + " - " + ageText(g)).join("\n") +
        "\nעל איזה לספר לך?", [], GAMES.map(g => g.name));
    if (any(q, ["arcikid", "ארקיקיד", "ארסיקיד", "האתר"]))
      return A("ArciKid הוא האתר של המשחקים - כל משחק נבנה מאפס: הגיבורים, העולמות, הסיפורים והמוזיקה. יש משחקים להורדה ויש משחקים ישר בדפדפן!", [{ href: "../", label: "🏠 לעמוד הראשי" }]);
    if (any(q, ["כן", "בטח", "יאללה", "אוקיי", "אוקי", "ok"]) && words.length <= 2) {
      if (/בדיחה/.test(lastBot)) return joke();
      return recommend();
    }
    if (any(q, ["לא", "לא רוצה", "לא תודה"]) && words.length <= 3)
      return A("בסדר גמור 😊 אני פה אם תצטרך משהו.");

    return A(pick([
      "הממ... את זה עוד לא למדתי 🤔 אבל אני לומד מהר! נסה לשאול אותי על משחק, לבקש בדיחה או תרגיל חשבון.",
      "וואו, שאלה קשה! המוח הדרקוני שלי עוד מתאמן על זה 🧠🐉 אולי תשאל אותי \"מה לשחק?\"",
      "לא בטוח שהבנתי, " + call() + " 😅 אפשר לכתוב את זה במילים אחרות?",
    ]), [], ["מה אתה יודע לעשות?", "איזה משחק לשחק?", "ספר בדיחה"]);
  }

  // ---------------------------------------------------------------- the chat window
  const chat = document.getElementById("chat");
  const input = document.getElementById("input");
  const chipsBox = document.getElementById("chips");
  let lastBot = "";

  function bubble(who, ans, store) {
    const div = document.createElement("div");
    div.className = "msg " + who;
    const p = document.createElement("div");
    p.textContent = ans.text;                     // text only - never HTML from the user
    div.appendChild(p);
    if (ans.links && ans.links.length) {
      const row = document.createElement("div");
      row.className = "links";
      for (const l of ans.links) {
        const a = document.createElement("a");
        a.href = l.href;
        a.textContent = l.label;
        row.appendChild(a);
      }
      div.appendChild(row);
    }
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;
    if (store) {
      mem.history.push({ w: who, t: ans.text, l: ans.links || [] });
      if (mem.history.length > 60) mem.history = mem.history.slice(-60);
      saveMem();
    }
  }
  function chips(list) {
    chipsBox.innerHTML = "";
    for (const c of list || []) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = c;
      b.addEventListener("click", () => send(c));
      chipsBox.appendChild(b);
    }
  }
  let typing = null;
  function send(text) {
    text = (text === undefined ? input.value : text).trim();
    if (!text) return;
    input.value = "";
    bubble("user", { text }, true);
    chips([]);
    if (!typing) {
      typing = document.createElement("div");
      typing.className = "msg bot typing";
      typing.innerHTML = "<span></span><span></span><span></span>";
    }
    chat.appendChild(typing);
    chat.scrollTop = chat.scrollHeight;
    setTimeout(() => {                             // fast: a short "thinking" moment only
      typing.remove();
      let ans;
      try { ans = answer(text); } catch (e) { ans = A("אופס, המוח שלי התבלבל לרגע 🤪 נסה שוב?"); }
      lastBot = ans.text;
      bubble("bot", ans, true);
      chips(ans.chips);
      saveMem();
    }, 280 + Math.min(500, text.length * 8));
  }

  document.getElementById("send").addEventListener("click", () => send());
  input.addEventListener("keydown", e => { if (e.key === "Enter") send(); });
  document.getElementById("forget").addEventListener("click", () => {
    mem = fresh();
    saveMem();
    chat.innerHTML = "";
    start();
  });

  function start() {
    mem.visits = (mem.visits || 0) + 1;
    if (mem.history.length) {
      for (const h of mem.history) bubble(h.w, { text: h.t, links: h.l }, false);
      const hi = A((mem.name ? "היי " + mem.name + ", " : "היי, ") + pick(["חזרת! 🎉 התגעגעתי.", "איזה כיף לראות אותך שוב! 🐉", "זוכר אותך! 🧠"]) + " במה אפשר לעזור?");
      bubble("bot", hi, true);
      chips(["איזה משחק לשחק?", "ספר בדיחה", "מה אתה יודע לעשות?"]);
    } else {
      bubble("bot", A("שלום! אני ArciMind 🧠🐉 העוזר של ArciKid. אפשר לשאול אותי על המשחקים, לבקש המלצה, בדיחה או תרגיל חשבון. איך קוראים לך?"), true);
      chips(["אילו משחקים יש?", "איזה משחק לשחק?", "ספר בדיחה"]);
    }
    lastBot = mem.history.length ? mem.history[mem.history.length - 1].t : "";
    saveMem();
    input.focus();
  }

  window.ArciMind = { answer: t => answer(t), mem: () => mem };   // for tests
  start();
})();
