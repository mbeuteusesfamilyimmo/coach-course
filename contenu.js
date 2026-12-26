// Contenu : renforcement et menus. Modifiable sans toucher au reste.
const RENFO = {
  A: [
    ['Montées sur mollets', 'Sur une jambe, descends lentement.', 'Sur deux jambes', '3 × 12'],
    ['Fentes arrière', 'Genou aligné avec le pied, buste droit.', 'Tiens-toi à une chaise', '3 × 8 par jambe'],
    ['Descente de marche', "Sur une jambe, 4 secondes pour descendre. C'est l'exercice clé pour les descentes.", 'Marche plus basse', '3 × 8 par jambe'],
    ['Pont fessier', 'Une jambe au sol, monte le bassin sans cambrer.', 'Deux pieds au sol', '3 × 10 par jambe'],
    ['Planche latérale', 'Corps aligné, bassin haut.', 'Genoux au sol', '3 × 30 s par côté']
  ],
  B: [
    ['Planche', 'Sur les avant-bras, ventre serré.', 'Genoux au sol', '3 × 30 s'],
    ['Équilibre', 'Sur une jambe, bouge lentement les bras.', 'Un doigt sur le mur', '3 × 30 s par jambe'],
    ['Pont fessier', 'Deux pieds au sol, tiens 2 secondes en haut.', 'Amplitude réduite', '3 × 12'],
    ['Montées sur mollets', 'Sur deux jambes, genoux légèrement fléchis.', 'Mains au mur', '3 × 15'],
    ['Pas latéraux', 'Genoux fléchis, 10 pas de chaque côté.', 'Moins fléchi', '3 × 20 pas']
  ]
};
// [plat, étiquettes] : v = végétarien, g = sans gluten, l = sans lactose
const MENUS = {
  matin: [["Flocons d'avoine, banane, yaourt", 'v'], ['Pain complet, œufs, fruit', 'vl'], ['Riz au lait végétal, fruits rouges, amandes', 'vgl'], ['Galettes de sarrasin, œufs, compote', 'vgl'], ['Pain, beurre de cacahuète, orange', 'vl']],
  collation: [['Banane', 'vgl'], ['Compote et dattes', 'vgl'], ['Tartine de miel', 'vl'], ['Galettes de riz et confiture', 'vgl']],
  seance: [['Riz, saumon, légumes rôtis', 'gl'], ['Pâtes, lentilles, épinards', 'vl'], ['Pommes de terre, poulet, haricots verts', 'gl'], ['Riz, tofu, brocolis, sésame', 'vgl'], ['Quinoa, pois chiches, courge', 'vgl'], ['Semoule, dinde, carottes', 'l']],
  repos: [['Lentilles, œufs, crudités', 'vgl'], ['Poisson blanc, poêlée de légumes, riz', 'gl'], ['Soupe de légumes, omelette, pain complet', 'vl'], ['Salade de quinoa, tofu, avocat', 'vgl'], ['Poulet, ratatouille, pommes de terre', 'gl'], ['Haricots rouges, maïs, légumes', 'vgl']]
};
