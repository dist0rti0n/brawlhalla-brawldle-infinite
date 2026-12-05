// Юнит-тесты ядра Brawldle ∞ (логика обратной связи, поиск, данные).
// Запуск: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const html = readFileSync(path.join(here, "..", "index.html"), "utf8");

// Выполняем только скрипт игры (без DOM-инициализации) в изолированном контексте.
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert.ok(script.includes("globalThis.BrawldleCore"), "index.html должен экспортировать ядро");
const core = new Function(script + "; return globalThis.BrawldleCore;")();
const { LEGENDS, evaluateGuess, suggestLegends, norm } = core;
// detachlod: core additionally exports the dictionaries used by the language tests
const byName = (n) => LEGENDS.find((l) => l.name === n);

test("данные: 71 легенда, уникальные имена/статы/пары оружия", () => {
  assert.equal(LEGENDS.length, 71);
  assert.equal(new Set(LEGENDS.map((l) => l.name)).size, 71);
  assert.equal(new Set(LEGENDS.map((l) => `${l.s}-${l.d}-${l.f}-${l.p}`)).size, 71);
  assert.equal(new Set(LEGENDS.map((l) => l.weapons.slice().sort().join("|"))).size, 71);
  for (const l of LEGENDS) {
    for (const k of ["s", "d", "f", "p"]) assert.ok(l[k] >= 1 && l[k] <= 10, `${l.name}.${k}=${l[k]}`);
    assert.equal(l.weapons.length, 2);
    assert.notEqual(l.weapons[0], l.weapons[1]);
    assert.equal(l.year, Number(l.date.slice(0, 4)));
    assert.ok(l.date <= new Date().toISOString().slice(0, 10), `${l.name} ещё не вышла`);
  }
});

test("данные: контрольные значения из вики (Bödvar, Cassidy, Ezio, King Zuva)", () => {
  assert.deepEqual(
    { ...byName("Bödvar") },
    { ...byName("Bödvar"), s: 6, d: 6, f: 5, p: 5, date: "2014-04-30" },
  );
  assert.deepEqual(byName("Cassidy").weapons.slice().sort(), ["Blasters", "Hammer"]);
  assert.deepEqual(
    [byName("Ezio").s, byName("Ezio").d, byName("Ezio").f, byName("Ezio").p, byName("Ezio").date],
    [5, 7, 4, 6, "2022-07-27"],
  );
  assert.deepEqual(byName("King Zuva").weapons.slice().sort(), ["Battle Boots", "Hammer"]);
  assert.equal(byName("Priya").date, "2025-02-05");
});

test("обратная связь: точное угадывание — всё зелёное", () => {
  const a = byName("Thor");
  const r = evaluateGuess(a, a);
  assert.equal(r.exact, true);
  for (const k of ["s", "d", "f", "p"]) assert.equal(r.stats[k].kind, "hit");
  assert.equal(r.weapons.kind, "hit");
  assert.equal(r.year.kind, "hit");
});

test("обратная связь: правила статов 0 / 1–2 / 3+", () => {
  const answer = byName("Bödvar"); // s6 d6 f5 p5
  const g = { ...byName("Lucien") }; // s3 d5 f6 p8
  const r = evaluateGuess(g, answer);
  assert.deepEqual(r.stats.s, { value: 3, diff: 3, kind: "far", dir: "up" });
  assert.deepEqual(r.stats.d, { value: 5, diff: 1, kind: "near", dir: "up" });
  assert.equal(r.stats.f.kind, "near");
  assert.equal(r.stats.f.dir, "down");
  assert.deepEqual(r.stats.p, { value: 8, diff: 3, kind: "far", dir: "down" });
  // ровно на границах: 1 и 2 — near, 3 — far
  const stat = (v, av) => evaluateGuess({ ...byName("Lucien"), s: v, weapons: ["Axe", "Bow"], year: 2000 }, { ...answer, s: av }).stats.s.kind;
  assert.equal(stat(5, 6), "near");
  assert.equal(stat(6, 8), "near");
  assert.equal(stat(6, 9), "far");
});

test("обратная связь: оружие — оба / одно / ни одного", () => {
  const answer = byName("Ragnir"); // Axe, Katars
  assert.deepEqual(evaluateGuess(answer, answer).weapons.hits.slice().sort(), ["Axe", "Katars"]);
  const one = evaluateGuess(byName("Gnash"), answer); // Hammer, Spear
  assert.equal(one.weapons.kind, "far");
  const duel = evaluateGuess(byName("Asuri"), answer); // Katars, Sword
  assert.equal(duel.weapons.kind, "near");
  assert.deepEqual(duel.weapons.hits, ["Katars"]);
});

test("обратная связь: год — тот же / ±1 / дальше", () => {
  const answer = byName("Ezio"); // 2022
  assert.equal(evaluateGuess(byName("Ezio"), answer).year.kind, "hit");
  const n = evaluateGuess(byName("Tezca"), answer); // 2022 → hit, same year
  assert.equal(n.year.kind, "hit");
  const near = evaluateGuess(byName("Thea"), answer); // 2023 → ответ раньше на 1 год
  assert.equal(near.year.kind, "near");
  const far = evaluateGuess(byName("Bödvar"), answer); // 2014
  assert.equal(far.year.kind, "far");
  assert.equal(far.year.dir, "up");
});

test("поиск: префикс имени, слово в середине, диакритика, регистр", () => {
  const names = (q) => suggestLegends(q, LEGENDS).map((l) => l.name);
  assert.equal(names("bod")[0], "Bödvar"); // ё/ö не мешают
  assert.deepEqual(names("qu"), ["Queen Nai"]);
  assert.deepEqual(names("qing"), ["Qinghua & Baobao"]);
  assert.deepEqual(names("ru"), ["Rupture"]);
  assert.equal(names("lin")[0], "Lin Fei");
  assert.equal(names("fei")[0], "Lin Fei"); // начало второго слова
  assert.equal(names("nai")[0], "Queen Nai");
  assert.deepEqual(names("king"), ["King Zuva"]);
  assert.equal(names("THEA")[0], "Thea");
  assert.deepEqual(names(""), []);
  assert.equal(suggestLegends("s", LEGENDS, { limit: 5 }).length, 5);
  assert.equal(norm("Bödvar"), "bodvar");
  assert.equal(norm("Queen  Nai!"), "queen nai");
});

test("поиск: опечатки находятся, но посторонний шум не появляется", () => {
  const names = (q) => suggestLegends(q, LEGENDS).map((l) => l.name);
  assert.equal(names("quen")[0], "Queen Nai"); // пропущена буква
  assert.equal(names("bodyvar")[0], "Bödvar"); // лишняя буква
  assert.deepEqual(names("kx"), []);
  assert.deepEqual(names("zzz"), []);
  // короткий запрос не должен подтягивать «похожие» имена
  assert.ok(!names("mai").includes("Kaya"));
  assert.ok(!names("qw").includes("Koji"));
});

test("поиск: уже угаданные уходят в конец, остальной порядок не меняется", () => {
  const plain = suggestLegends("s", LEGENDS, { limit: 20 }).map((l) => l.name);
  const used = suggestLegends("s", LEGENDS, { used: new Set(["Scarlet"]), limit: 20 }).map((l) => l.name);
  assert.deepEqual(used.slice().sort(), plain.slice().sort()); // ничего не теряется
  assert.equal(used[used.length - 1], "Scarlet"); // угаданная — в конце
});

test("случайный ответ: 3000 бросков — все 71 героя достижимы и распределение равномерное", () => {
  const pick = () => LEGENDS[Math.floor(Math.random() * LEGENDS.length)];
  const counts = new Map(LEGENDS.map((l) => [l.name, 0]));
  const rounds = 3000;
  for (let i = 0; i < rounds; i++) {
    const l = pick();
    counts.set(l.name, counts.get(l.name) + 1);
  }
  const vals = [...counts.values()];
  assert.equal(vals.filter((v) => v === 0).length, 0, "каждая легенда должна выпадать");
  const expected = rounds / LEGENDS.length; // ≈ 42
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  // χ²-грубая проверка: без выбросов, разброс в разумных пределах
  assert.ok(max < expected * 2.2 && min > expected * 0.35, `min=${min} max=${max} exp=${expected.toFixed(1)}`);
});

test("режим «Хроника»: сравниваются точные даты релиза", () => {
  const answer = byName("Bödvar"); // 2014-04-30
  // Cassidy вышла в тот же день — в хронике это точное совпадение
  assert.equal(evaluateGuess(byName("Cassidy"), answer).year.kind, "hit"); // обычный режим: тот же год
  const ch = evaluateGuess(byName("Cassidy"), answer, { chronicle: true });
  assert.equal(ch.year.kind, "hit");
  assert.equal(ch.year.label, "2014-04-30");
  // Gnash: 22 дня позже ответа — близко, но НЕ точное (ответ раньше → стрелка ▼)
  const gnash = evaluateGuess(byName("Gnash"), answer, { chronicle: true });
  assert.equal(gnash.year.kind, "near");
  assert.equal(gnash.year.dir, "down");
  assert.equal(gnash.year.dayDiff, 22);
  // В обычном режиме они неразличимы (один год) — это и есть смысл режима
  assert.equal(evaluateGuess(byName("Gnash"), answer).year.kind, "hit");
  // далеко
  const far = evaluateGuess(byName("Ezio"), answer, { chronicle: true });
  assert.equal(far.year.kind, "far");
  assert.equal(far.year.dir, "down"); // ответ (2014) раньше догадки (2022)
  // та же дата — точно
  assert.equal(evaluateGuess(byName("Bödvar"), answer, { chronicle: true }).year.kind, "hit");
});

test("язык: по умолчанию английский, русский — по локали браузера", () => {
  const detectLang = core.detectLang;
  assert.equal(detectLang(["en-US", "en"]), "en");
  assert.equal(detectLang(["de-DE", "de"]), "en"); // неизвестный → английский
  assert.equal(detectLang([]), "en");
  assert.equal(detectLang(["ru-RU", "ru"]), "ru");
  assert.equal(detectLang(["be-BY"]), "ru");
  assert.equal(detectLang(["uk-UA"]), "ru");
  // второй предпочтительный язык учитывается, если первый не из поддерживаемых
  assert.equal(detectLang(["ja-JP", "ru"]), "ru");
});

test("язык: словари en и ru содержат одни и те же ключи", () => {
  const en = Object.keys(core.I18N.en).sort();
  const ru = Object.keys(core.I18N.ru).sort();
  assert.deepEqual(ru, en, "наборы ключей должны совпадать");
  for (const k of en) assert.ok(core.I18N.en[k].trim() && core.I18N.ru[k].trim(), `пустой ключ ${k}`);
});

test("язык: в английских строках нет кириллицы, в русских — есть", () => {
  const cyr = /[А-Яа-яЁё]/;
  for (const [k, v] of Object.entries(core.I18N.en)) assert.ok(!cyr.test(v), `en.${k} содержит кириллицу: ${v}`);
  const ruCyr = Object.entries(core.I18N.ru).filter(([, v]) => cyr.test(v)).length;
  assert.ok(ruCyr > 40, "русский словарь должен быть переведён");
});

test("правила: ни цифры статов, ни оружие не раскрывают направление", () => {
  // evaluateGuess по-прежнему знает направление (для тестов/будущего), но UI его не рисует;
  // здесь проверяем, что в данных для РЕНДЕРА нет отдельного «reveal» оружия.
  const answer = byName("Priya"); // Chakram, Sword
  const guess = byName("Bödvar"); // Hammer, Sword → ровно одно совпало
  const ev = evaluateGuess(guess, answer);
  assert.equal(ev.weapons.kind, "near");
  // hits остаётся внутри модели, но ни в trend, ни в классах ячейки оно не участвует
  const html = readFileSync(path.join(here, "..", "index.html"), "utf8");
  assert.ok(!/maybe-w/.test(html), "подсветка совпавшего оружия должна быть удалена");
  assert.ok(!/class="arrow"/.test(html), "стрелки направления должны быть удалены");
});

test("год: жёлтый при разнице 1 И 2 года (та же шкала, что у статов)", () => {
  // ответ 2017; 2015 и 2019 — оба на расстоянии 2 → жёлтые
  const answer = { ...byName("Yumiko"), year: 2017 };
  const g = (y) => evaluateGuess({ ...byName("Yumiko"), year: y }, answer).year;
  assert.equal(g(2017).kind, "hit");
  assert.equal(g(2016).kind, "near");
  assert.equal(g(2015).kind, "near", "2015 против 2017 — разница 2, должно быть жёлтым");
  assert.equal(g(2019).kind, "near", "2019 против 2017 — разница 2, должно быть жёлтым");
  assert.equal(g(2014).kind, "far", "разница 3 — красный");
  assert.equal(g(2020).kind, "far", "разница 3 — красный");
  assert.equal(g(2015).yearsApart, 2);
});

test("UI: у статов, года и оружия нет всплывающих подсказок", () => {
  const html = readFileSync(path.join(here, "..", "index.html"), "utf8");
  assert.ok(!/dataset\.tip/.test(html), "код не должен выставлять data-tip");
  assert.ok(!/data-tip\s*=/.test(html), "разметка не должна содержать data-tip");
  assert.ok(!/id="tip"/.test(html), "элемент подсказки должен быть удалён");
  assert.ok(!/"tooltip\./.test(html), "словарные ключи подсказок должны быть удалены");
});

test("аватарки: у каждой из 71 легенды есть настоящая иконка (не заглушка)", () => {
  const { LEGEND_ICONS, LEGEND_ICON_SLUG } = core;
  for (const l of LEGENDS) {
    const slug = LEGEND_ICON_SLUG[l.name];
    assert.ok(slug, `нет slug иконки для ${l.name}`);
    const data = LEGEND_ICONS[slug];
    assert.ok(data, `нет данных иконки для ${l.name}`);
    assert.ok(data.startsWith("data:image/webp;base64,"), `иконка ${l.name} не WebP data-URI`);
    const b = Buffer.from(data.split(",")[1], "base64");
    // WebP: RIFF....WEBP
    assert.equal(b.subarray(0, 4).toString(), "RIFF", `битый заголовок ${l.name}`);
    assert.equal(b.subarray(8, 12).toString(), "WEBP", `не WebP: ${l.name}`);
    // размеры из битмапа WebP (VP8/VP8L/VP8X) — ожидаем квадрат ~72px
    const [w, h] = webpSize(b);
    assert.ok(w >= 60 && w <= 96 && h >= 60 && h <= 96, `${l.name}: неожиданный размер ${w}x${h}`);
  }
  // невалидные slug'и вида "Classic.png" (общая заглушка вики) недопустимы
  for (const [name, slug] of Object.entries(LEGEND_ICON_SLUG)) {
    assert.ok(!slug.includes("."), `битый slug у ${name}: ${slug}`);
  }
});

/** Извлечь ширину/высоту из WebP-байтов (lossy/lossless с учётом VP8X). */
function webpSize(b) {
  const fmt = b.subarray(12, 16).toString();
  if (fmt === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (fmt === "VP8L") {
    const n = b.readUInt32LE(21);
    return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1];
  }
  // VP8 lossy: размер в 10-байтовом заголовке кадра
  const i = b.indexOf(Buffer.from([0x9d, 0x01, 0x2a]));
  return [b.readUInt16LE(i + 3) & 0x3fff, b.readUInt16LE(i + 5) & 0x3fff];
}

test("подсказка «Оружие» стоит ровно 2 попытки (единый источник — HINT_COST)", () => {
  const html = readFileSync(path.join(here, "..", "index.html"), "utf8");
  assert.match(html, /const HINT_COST = 2;/, "HINT_COST должен быть равен 2");
  // цена используется везде, где решается доступность подсказки
  assert.match(html, /attemptsUsed\(\) \+ HINT_COST > state\.maxGuesses/);
  // в текстах не должно остаться «1 попытка»
  assert.ok(!/costs 1 try|\-1 try|1 попытк/.test(html), "старые тексты о 1 попытке должны быть удалены");
  // словари упоминают {n}, а не жёсткую единицу
  assert.match(core.I18N.en["btn.hint"], /\{n\} tries/);
  assert.match(core.I18N.ru["btn.hint"], /\{n\}/);
});

test("мобильные подписи оружия: у каждого оружия есть короткое имя в обоих языках", () => {
  const allWeapons = new Set(LEGENDS.flatMap((l) => l.weapons));
  for (const lang of ["en", "ru"]) {
    const short = core.WEAPON_SHORT[lang];
    for (const w of allWeapons) assert.ok(short[w], `нет короткой подписи ${lang} для оружия ${w}`);
    for (const [w, s] of Object.entries(short)) assert.ok(s.length <= 9, `${lang}.${w} слишком длинное: ${s}`);
  }
});

test("режим «Хроника»: в ячейке видна полная дата (с годом), а не только ММ-ДД", () => {
  const html = readFileSync(path.join(here, "..", "index.html"), "utf8");
  // старый баг: label.slice(5) отрезал год, и все легенды 2014 выглядели одинаково
  assert.ok(!/ev\.year\.label\.slice\(5\)/.test(html), "год не должен отрезаться");
  assert.match(html, /shortDate\(ev\.year\.label\)/, "должна использоваться короткая дата с годом");
  // короткая дата формата ДД.ММ.ГГ
  const m = html.match(/function shortDate\(iso\)\{([\s\S]*?)\n\}/);
  assert.ok(m, "shortDate должна существовать");
  const shortDate = new Function("return function(iso){" + m[1] + "}")();
  assert.equal(shortDate("2014-04-30"), "30.04.14");
  assert.equal(shortDate("2022-07-27"), "27.07.22");
  assert.equal(shortDate("2026-11-18"), "18.11.26");
  // даты разных легенд различаются
  const d1 = shortDate(byName("Bödvar").date), d2 = shortDate(byName("Gnash").date);
  assert.notEqual(d1, d2);
});

test("мобильная сетка: тот же порядок колонок, что на десктопе, и без сдвига подписей", () => {
  const html = readFileSync(path.join(here, "..", "index.html"), "utf8");
  const mobile = html.slice(html.indexOf("/* ================= Mobile"));

  // одна переменная трека для шапки и строк
  assert.match(mobile, /--mcols:/, "должна быть переменная --mcols");
  assert.match(mobile, /\.head-row\{grid-template-columns:var\(--mcols\)/, "шапка использует --mcols");
  assert.match(mobile, /grid-template-columns:var\(--mcols\);/, "строки используют --mcols");

  // порядок как на десктопе: оружие (6) перед годом/датой (7)
  assert.match(mobile, /grid-column:6;grid-row:2/, "оружие должно стоять в колонке 6");
  assert.match(mobile, /\.row \.cell\.year\{grid-column:7;/, "год/дата должны стоять в колонке 7");

  // шапка НЕ переставляет элементы (раньше отсюда брался сдвиг подписей)
  assert.ok(!/:nth-child\(6\)\{grid-column:7/.test(mobile), "шапка не должна переставлять колонки");
  assert.ok(!/:nth-child\(7\)\{grid-column:6/.test(mobile), "шапка не должна переставлять колонки");

  // статы закреплены в колонках 2–5: name растянут на всю строку,
  // и без явного закрепления авторазмещение ставило их в 1–4 (сдвиг подписей)
  for (const n of [2, 3, 4, 5]) {
    assert.ok(new RegExp(`\\.row \\.cell\\.stat:nth-child\\(${n}\\)\\{grid-column:${n}\\}`).test(mobile),
      `стат ${n} должен быть закреплён в колонке ${n}`);
  }
});
