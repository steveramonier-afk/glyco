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
    creneaux: () => creneaux,
    filets: () => filets,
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
  var pique = (r, ev) => ev.some((x) => x.type === "rapide" && Date.parse(x.ts) >= Date.parse(r.ts) - 45 * MIN && Date.parse(x.ts) <= Date.parse(r.ts) + 120 * MIN);
  var TITRES = { matin: "Petit d\xE9jeuner : tu manges ?", midi: "D\xE9jeuner : tu manges ?", soir: "D\xEEner : tu manges ?" };
  function filets(rappels, ev, etats, now, v) {
    const out = [], C = creneaux(rappels, ev, etats, now), d = paris(now);
    if (v != null && v < 70) return out;
    for (const c of C) {
      if (c.fait || c.saute || now < c.t0 || now > c.t0 + 180 * MIN) continue;
      const e = c.e, dep = e.rappel_a ? Math.max(c.t0, Date.parse(e.rappel_a)) : c.t0, n = e.envois ?? 0;
      if (now < dep || n >= 3 || e.dernier && now - Date.parse(e.dernier) < 9.5 * MIN) continue;
      out.push(c.quoi === "lente" ? { creneau: "lente", n, tag: "lente", titre: n ? "Ta lente n'est toujours pas not\xE9e" : "C'est l'heure de ta lente", corps: "Si tu l'as d\xE9j\xE0 faite, note-la. Un doute ? Ne la refais pas, v\xE9rifie d'abord." } : { creneau: c.quoi, n, tag: "repas", titre: n ? "Je n'ai pas ta r\xE9ponse" : TITRES[c.quoi], corps: n ? "Tu manges, plus tard, ou tu sautes ce repas ?" : "Photo de l'assiette avant la premi\xE8re bouch\xE9e, puis ton insuline." });
    }
    for (const r of ev) {
      if (r.type !== "repas" || r.sans_insuline) continue;
      const age = (now - Date.parse(r.ts)) / MIN, g = r.glucides_max ?? r.glucides;
      if (age < 5 || age >= 40 || g != null && Number(g) < 20 || pique(r, ev)) continue;
      out.push({ cle: `inj:${r.id}:${age < 15 ? 1 : 2}`, delai: 1e5, tag: "injection", titre: "Et ton insuline ?", corps: "Ton repas est not\xE9, pas ton injection. Un doute ? Ne la refais pas, v\xE9rifie d'abord." });
    }
    if (d.min >= 22 * 60 + 45 && d.min < 23 * 60) {
      const nom = { matin: "petit d\xE9jeuner", midi: "d\xE9jeuner", soir: "d\xEEner", lente: "lente" }, trous = C.filter((c) => !c.fait && !c.saute && c.t0 < now).map((c) => nom[c.quoi]);
      if (trous.length) out.push({ cle: `bilan:${d.jour}`, delai: 1e5, tag: "bilan", titre: "Il manque des r\xE9ponses aujourd'hui", corps: `\xC0 compl\xE9ter : ${trous.join(", ")}. C'est pour le journal, pas pour rattraper une dose.` });
    }
    return out;
  }
  return __toCommonJS(filets_exports);
})();
