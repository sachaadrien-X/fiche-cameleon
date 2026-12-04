import { describe, expect, it } from "vitest";
import { codeFavori, estUrlDecathlon, lireUrl, objetAutour, variantes, versFormatDefi } from "./decathlon";

const variante = (skuId: number, taille: string, prix: number, ref?: number) => ({
  skuId, modelId: 8486947, itemGroupId: "350123", colors: ["noir fumé"], sizeLabel: taille, title: "Protection de cadre", brand: { name: "VAN RYSEL" },
  catchline: "Protège le cadre des projections", designedFor: "Pour le gravel",
  productAdvantages: [{ name: "Protection", description: "Film épais { résistant }" }],
  technicalInfos: [{ name: "Matière", description: "Polyuréthane" }],
  characteristics: [{ id: 1, name: "Couleur", values: [{ id: 2, name: "Transparent" }] }],
  sports: [{ id: 381, name: "vélo gravel" }], test: "Testé en laboratoire", careInstructions: [{ id: 9, name: "Nettoyer à l'eau" }],
  storageAdvice: "$undefined", useRestriction: "Ne pas poser sur une peinture fraîche", globalGuarantee: { value: "2 ans" },
  images: [{ url: "https://contents.mediadecathlon.com/p1.jpg" }, { url: "" }],
  offers: [{ fixedPrices: [{ typeTargets: [{ currencies: { main: { valueWithTaxes: prix, referenceValueWithTaxes: ref ?? prix } } }] }] }],
  isAvailable: true, storesWithStock: [12, 34],
});

/** Flux RSC tel que la page Decathlon le contient : des objets JSON au milieu d'autre texte, parfois répétés. */
const etranger = { ...variante(999, "L", 329.99), itemGroupId: "336908", modelId: 8873351, title: "Vélo VTT" };
const rsc = `0:${JSON.stringify(etranger)}\n1:["$","div",null,{}]\n2:{"product":{"items":[${JSON.stringify(variante(111, "S", 14.99, 19.99))},${JSON.stringify(variante(222, "M", 14.99))}]}}\n3:${JSON.stringify(variante(111, "S", 14.99, 19.99))}`;
const ld = [JSON.stringify({ "@type": "Product", aggregateRating: { ratingValue: "4.6", reviewCount: "38" } })];
const URL_ = "https://www.decathlon.fr/p/protection-de-cadre-gravel/350123/c1m8486947";

describe("import Decathlon", () => {
  it("objetAutour retrouve l'objet englobant, même avec des accolades dans les chaînes", () => {
    const t = `x{"a":{"b":"} {","c":1}}y`;
    expect(JSON.parse(objetAutour(t, t.indexOf('"c"'))!)).toEqual({ b: "} {", c: 1 });
  });

  it("variantes : une par sku, sans doublon", () => {
    expect(variantes(rsc).map((v) => v.skuId)).toEqual([999, 111, 222]);
    expect(variantes("rien ici")).toEqual([]);
  });

  it("lireUrl et estUrlDecathlon", () => {
    expect(lireUrl(URL_)).toEqual({ supermodel: "350123", modele: "8486947" });
    expect(estUrlDecathlon(URL_)).toBe(true);
    expect(estUrlDecathlon("https://decathlon.fr.exemple.com/p/x")).toBe(false);
    expect(estUrlDecathlon("https://www.decathlon.fr/search?q=velo")).toBe(false);
  });

  it("versFormatDefi produit le format des JSON du défi", () => {
    const r = versFormatDefi({ url: URL_, rsc, ld })!;
    expect(r.supermodelId).toBe(350123);
    expect(r.webLabel).toBe("Protection de cadre");
    expect(r.brandLabel).toBe("VAN RYSEL");
    expect(r.productBenefits[0]).toEqual({ productBenefitLabel: "Protection", productBenefitValue: "Film épais { résistant }" });
    expect(r.storageAdv).toBe(""); // "$undefined" n'est jamais affiché
    expect(r.guarantee).toBe("2 ans");
    expect(r.reviews).toEqual({ notation: 4.6, count: 38 });
    expect(r.models).toHaveLength(1); // le VTT suggéré par la page n'est pas repris
    expect(r.models[0].colors[0].colorLabel).toBe("noir fumé");
    const [s, m] = r.models[0].skus;
    expect(s).toMatchObject({ size: "S", price: 14.99, previousPrice: 19.99, availability: true, availableInStores: ["12", "34"] });
    expect(m.previousPrice).toBeUndefined(); // pas de prix barré inventé
    expect(r.models[0].medias.images.product).toEqual([{ url: "https://contents.mediadecathlon.com/p1.jpg" }]);
    expect(r._import.source).toBe(URL_);
  });

  it("page sans fiche : rien", () => {
    expect(versFormatDefi({ url: URL_, rsc: "", ld: [] })).toBeNull();
  });

  it("le favori n'envoie la fiche qu'à notre origine", () => {
    const c = decodeURIComponent(codeFavori("https://fiche-cameleon.vercel.app"));
    expect(c.startsWith("javascript:")).toBe(true);
    expect(c).toContain('w.postMessage(d,o)');
    expect(c).toContain('"https://fiche-cameleon.vercel.app"');
  });
});
