var F = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // filets.ts
  var filets_exports = {};
  __export(filets_exports, {
    AUBE: () => AUBE,
    MATIN: () => MATIN,
    SOIR: () => SOIR,
    creneaux: () => creneaux,
    filets: () => filets,
    nuit: () => nuit,
    paris: () => paris,
    pique: () => pique
  });
  var MIN = 6e4;
  function paris(now) {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
    const min = Number(p.hour) * 60 + Number(p.minute);
    return { jour: `${p.year}-${p.month}-${p.day}`, min, we: p.weekday === "Sat" || p.weekday === "Sun", minuit: Math.floor(now / MIN) * MIN - min * MIN };
  }
  function creneaux(rappels, ev, etats, now) {
    const d = paris(now), E = new Map(etats.map((e) => [e.creneau, e]));
    return (Array.isArray(rappels) ? rappels : []).map((r) => {
      const [h, m] = String(d.we && r.hw || r.h).split(":").map(Number), t0 = d.minuit + (h * 60 + m) * MIN, avant = r.quoi === "matin" ? 180 : 90, e = E.get(r.quoi) ?? {};
      const dans = (x, a, b) => {
        const t = Date.parse(x.ts);
        return t >= t0 - a * MIN && t < t0 + b * MIN;
      };
      if (r.quoi === "lente") return { quoi: r.quoi, t0, e, fait: ev.some((x) => x.type === "lente" && dans(x, 300, 300)), saute: e.etat === "saute" };
      const repas = ev.filter((x) => x.type === "repas" && dans(x, avant, 240)).sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts))[0];
      return { quoi: r.quoi, t0, e, repas, fait: !!repas, saute: e.etat === "saute" };
    });
  }
  var directe = (r, ev) => ev.some((x) => x.type === "rapide" && Date.parse(x.ts) >= Date.parse(r.ts) - 45 * MIN && Date.parse(x.ts) <= Date.parse(r.ts) + 120 * MIN);
  var tablee = (ts) => {
    const m = paris(Date.parse(ts)).min;
    return m >= 10 * 60 + 30 && m < 15 * 60 + 30 ? "midi" : m >= 17 * 60 + 30 || m < 3 * 60 ? "soir" : "";
  };
  var pique = (r, ev) => directe(r, ev) || !!tablee(r.ts) && ev.some((y) => {
    const e = Date.parse(r.ts) - Date.parse(y.ts);
    return y.type === "repas" && e > 0 && e <= 240 * MIN && tablee(y.ts) === tablee(r.ts) && directe(y, ev);
  });
  var TITRES = { matin: "Petit d\xE9jeuner : tu manges ?", midi: "D\xE9jeuner : tu manges ?", soir: "D\xEEner : tu manges ?" };
  var SOIR = 21 * 60 + 30;
  var AUBE = 5 * 60 + 30;
  var MATIN = 8 * 60;
  function nuit(now, eveil = 0) {
    const d = paris(now);
    if (d.min >= SOIR || d.min < AUBE) return true;
    return d.min < MATIN && !(eveil >= d.minuit + AUBE * MIN && eveil <= now);
  }
  var ECART = { midi: 60, soir: 60, lente: 25 };
  function filets(rappels, ev, etats, now, v, eveil = 0) {
    const out = [], C = creneaux(rappels, ev, etats, now), d = paris(now), dort = nuit(now, eveil);
    if (v != null && v < 70) return out;
    for (const c of C) {
      if (c.fait || c.saute) continue;
      const e = c.e, voulu = e.rappel_a ? Date.parse(e.rappel_a) : 0, n = e.envois ?? 0, t8 = d.minuit + MATIN * MIN;
      const t0 = c.quoi === "matin" ? (eveil >= d.minuit + AUBE * MIN && eveil < t8 ? eveil : t8) + 45 * MIN : c.t0, dep = voulu ? Math.max(voulu, c.quoi === "matin" ? 0 : t0) : t0;
      if (now < dep || now > dep + 180 * MIN || dort && !(voulu && n === 0) || n >= (ECART[c.quoi] ? 2 : 1) || e.dernier && now - Date.parse(e.dernier) < (ECART[c.quoi] ?? 0) * MIN - 3e4) continue;
      out.push(c.quoi === "lente" ? { creneau: "lente", n, tag: "lente", titre: n ? "Ta lente n'est toujours pas not\xE9e" : "C'est l'heure de ta lente", corps: "Si tu l'as d\xE9j\xE0 faite, note-la." } : { creneau: c.quoi, n, tag: "repas", titre: TITRES[c.quoi], corps: n ? "Rien n'est not\xE9 pour ce repas." : "Une photo ou une phrase, puis ton insuline." });
    }
    if (dort) return out;
    for (const r of ev) {
      if (r.type !== "repas" || r.sans_insuline) continue;
      const age = (now - Date.parse(r.ts)) / MIN, g = r.glucides_max ?? r.glucides;
      if (age < 5 || age >= 40 || g != null && Number(g) < 20 || pique(r, ev)) continue;
      out.push({ cle: `inj:${r.id}:${age < 15 ? 1 : 2}`, delai: 1e5, tag: "injection", titre: "Et ton insuline ?", corps: "Ton repas est not\xE9, pas ton injection. Un doute ? Ne la refais pas, v\xE9rifie d'abord." });
    }
    return out;
  }
  return __toCommonJS(filets_exports);
})();
