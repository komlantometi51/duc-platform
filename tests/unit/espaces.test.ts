import { describe, expect, test } from "vitest";
import { aiguiller, dansEspace, espacesDe } from "../../src/lib/espaces";
import { enNombre } from "../../src/lib/hors-ligne";
import { adresseVisible, sansAdresse, versAdresse } from "../../src/lib/identifiants";
import { refusGlb } from "../../src/lib/visite/glb";
import { glb } from "../e2e/fichiers";
const id = "0b2f1f0e-1111-4222-8333-944445555666", octets = (b: Buffer) => new Uint8Array(b).buffer as ArrayBuffer;
describe("espaces séparés", () => {
  const qui = (role: string, espace_client = true, espace_location = false) => espacesDe({ role: role as "ADMIN", espace_client, espace_location });
  test("le personnel et l'administrateur n'ont qu'un espace", () => {
    expect(["ADMIN", "CHEF_DEPARTEMENT", "CHEF_CHANTIER", "SECRETAIRE", "EMPLOYE"].map((r) => qui(r))).toEqual([["admin"], ["equipe"], ["equipe"], ["equipe"], ["equipe"]]);
    // Même avec les deux droits écrits en base, un employé reste dans l'espace équipe.
    expect(qui("EMPLOYE", true, true)).toEqual(["equipe"]);
  });
  test("un client a l'espace client, l'espace location, ou les deux", () => {
    expect(qui("CLIENT")).toEqual(["client"]); expect(qui("CLIENT", false, true)).toEqual(["location"]);
    expect(qui("CLIENT", true, true)).toEqual(["client", "location"]); expect(qui("CLIENT", false, false)).toEqual(["client"]);
  });
  test("un ancien lien mène à la page de son espace, ou à son accueil", () => {
    expect(aiguiller(["admin"], ["comptes"])).toBe("/admin/comptes"); expect(aiguiller(["client"], ["comptes"])).toBe("/client"); expect(aiguiller(["equipe"], ["mon-travail"])).toBe("/equipe/mon-chantier");
    expect(aiguiller(["client"], ["chantiers", id])).toBe(`/client/chantiers/${id}`); expect(aiguiller(["admin"], ["chantiers", "..%2Fx"])).toBe("/admin"); expect(aiguiller(["equipe"], ["rapports", id])).toBe("/equipe"); expect(aiguiller(["client"], [])).toBe("/client");
    // Avec les deux profils, la page ouverte décide de l'espace.
    expect(aiguiller(["client", "location"], ["mon-bail"])).toBe("/location/mon-bail"); expect(aiguiller(["client", "location"], ["chantiers"])).toBe("/client/chantiers");
    expect(aiguiller(["client", "location"], ["messages"])).toBe("/client/messages"); expect(aiguiller(["location"], ["chantiers"])).toBe("/location");
  });
  test("les liens internes restent dans l'espace ouvert", () => { expect(dansEspace("/espace/taches?x=1", "/equipe/messages")).toBe("/equipe/taches?x=1"); expect(dansEspace("/espaces-verts", "/admin")).toBe("/espaces-verts"); expect(dansEspace("/espace", "/contact")).toBe("/espace"); });
});
test("identifiants sans e-mail", () => { expect(versAdresse("  Yao.Test ")).toBe("yao.test@compte.invalid"); expect(versAdresse("A@b.tg")).toBe("a@b.tg"); expect(adresseVisible("yao@compte.invalid")).toBe("yao"); expect(adresseVisible("a@b.tg")).toBe("a@b.tg"); expect(sansAdresse("a@b.tg")).toBe(false); });
test("quantités saisies au téléphone", () => { expect(["12,5", "1 200", "", "  ", "abc", "0"].map(enNombre)).toEqual([12.5, 1200, null, null, null, 0]); });
test("un modèle 3D illisible est refusé avec une explication", () => {
  expect(refusGlb(octets(glb()))).toBeNull(); expect(refusGlb(octets(Buffer.from("ceci n'est pas un modèle")))).toMatch(/pas un modèle 3D/); expect(refusGlb(octets(glb().subarray(0, 60)))).toMatch(/abîmé/);
  expect(refusGlb(octets(glb((j) => { j.extensionsRequired = ["KHR_draco_mesh_compression"]; })))).toMatch(/Draco/); expect(refusGlb(octets(glb((j) => { j.meshes = []; })))).toMatch(/aucun objet/); expect(refusGlb(octets(glb((j) => { j.images = [{ uri: "https://ailleurs.test/x.png" }]; })))).toMatch(/un seul fichier/);
});
