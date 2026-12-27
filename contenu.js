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

// [nom, consigne, secondes, "c" = de chaque côté]
const ROUTINES = {
  echauffement: { t: 'Échauffement avant de courir', d: 'À faire avant une séance rapide ou des côtes.', l: [['Marche rapide sur place', 'Balance les bras.', 60], ['Cercles de hanches', 'Grands cercles lents.', 30, 'c'], ['Balancés de jambe', "D'avant en arrière, sans forcer.", 30, 'c'], ['Montées de genoux', 'Légères et rapides.', 30], ['Talons-fesses', 'Buste droit.', 30], ['Petits bonds', 'Chevilles toniques.', 30]] },
  mobilite: { t: 'Mobilité', d: 'Parfaite pour un jour de repos.', l: [['Dos rond, dos creux', 'À quatre pattes, lentement.', 60], ['Ouverture de hanche', 'En fente basse, bassin vers l\'avant.', 45, 'c'], ['Genou au mur', 'Pied à plat, avance le genou.', 45, 'c'], ['Rotation du dos', 'Allongé sur le côté, ouvre le bras.', 45, 'c'], ['Accroupi tenu', 'Talons au sol, ou tiens un appui.', 45]] },
  retour: { t: 'Retour au calme', d: 'Étirements doux, jamais douloureux. Attends quelques heures après une séance très dure.', l: [['Mollets contre un mur', 'Jambe arrière tendue.', 40, 'c'], ['Avant de la cuisse', 'Debout, talon vers la fesse.', 40, 'c'], ['Arrière de la cuisse', 'Talon posé devant, dos plat.', 40, 'c'], ['Fessiers', 'Assis, cheville sur le genou.', 40, 'c'], ['Respiration', 'Allongé, expire longuement.', 60]] }
};
