/**
 * Pixel-calibrated SVG geometry (1024x406) extracted directly from assets/hgss-map.jpg.
 * Each entry defines exact visual highlight shapes (rects/circles/paths matching the
 * actual pixel-art city boxes, road strips, sea routes, and dungeon landmarks) plus
 * the visual center (x, y) where the caught Pokemon sprite and hover tooltip anchor.
 */
window.HG_MAP_DATA = {
  width: 1024,
  height: 406,
  views: {
    full: { label: "Mapa Completo", viewBox: "0 0 1024 406" },
    johto: { label: "Solo Johto", viewBox: "0 0 650 406" },
    kanto: { label: "Solo Kanto", viewBox: "605 0 419 406" },
  },
  nodes: [
    // =========================================================================
    // JOHTO CITIES (1 clean node per city, grouping attached towers/wells)
    // =========================================================================
    { id: "new_bark", name: "Pueblo Primavera (Inicial)", region: "johto", kind: "city", x: 466, y: 307, locIds: [126], shapes: [{ type: "rect", x: 453, y: 294, w: 27, h: 26, rx: 4 }] },
    { id: "cherrygrove", name: "Ciudad Cerezo", region: "johto", kind: "city", x: 364, y: 307, locIds: [127], shapes: [{ type: "rect", x: 339, y: 294, w: 50, h: 26, rx: 4 }] },
    { id: "violet", name: "Ciudad Malva", region: "johto", kind: "city", x: 312, y: 206, locIds: [128], shapes: [{ type: "rect", x: 293, y: 180, w: 51, h: 44, rx: 5 }] },
    { id: "azalea", name: "Pueblo Azalea", region: "johto", kind: "city", x: 263, y: 352, locIds: [129], shapes: [{ type: "rect", x: 248, y: 339, w: 44, h: 27, rx: 4 }] },
    { id: "goldenrod", name: "Ciudad Trigal", region: "johto", kind: "city", x: 215, y: 270, locIds: [131, 208, 215], shapes: [{ type: "rect", x: 179, y: 248, w: 73, h: 44, rx: 5 }] },
    { id: "olivine", name: "Ciudad Olivo / Faro", region: "johto", kind: "city", x: 181, y: 202, locIds: [132, 212], shapes: [{ type: "rect", x: 156, y: 180, w: 51, h: 44, rx: 5 }] },
    { id: "cianwood", name: "Ciudad Orquídea", region: "johto", kind: "city", x: 102, y: 270, locIds: [130], shapes: [{ type: "rect", x: 89, y: 248, w: 27, h: 44, rx: 5 }] },
    { id: "ecruteak", name: "Ciudad Iris", region: "johto", kind: "city", x: 250, y: 141, locIds: [133], shapes: [{ type: "rect", x: 225, y: 111, w: 50, h: 44, rx: 5 }] },
    { id: "mahogany", name: "Pueblo Caoba", region: "johto", kind: "city", x: 352, y: 147, locIds: [134, 213], shapes: [{ type: "rect", x: 339, y: 134, w: 27, h: 26, rx: 4 }] },
    { id: "blackthorn", name: "Ciudad Endrino", region: "johto", kind: "city", x: 448, y: 138, locIds: [136], shapes: [{ type: "rect", x: 430, y: 111, w: 50, h: 44, rx: 5 }] },

    // City-embedded catchable dungeons (exact pixel green circles inside cities)
    { id: "sprout_tower", name: "Torre Bellsprout", region: "johto", kind: "dungeon", nested: true, x: 330, y: 193, locIds: [204], shapes: [{ type: "circle", cx: 330, cy: 193, r: 8 }] },
    { id: "slowpoke_well", name: "Pozo Slowpoke", region: "johto", kind: "dungeon", nested: true, x: 284, y: 352, locIds: [211], shapes: [{ type: "circle", cx: 284, cy: 352, r: 8 }] },
    { id: "burned_tower", name: "Torre Quemada", region: "johto", kind: "dungeon", nested: true, x: 238, y: 125, locIds: [205], shapes: [{ type: "circle", cx: 238, cy: 125, r: 8 }] },
    { id: "bell_tower", name: "Torre Campana", region: "johto", kind: "dungeon", nested: true, x: 261, y: 125, locIds: [206, 230], shapes: [{ type: "circle", cx: 261, cy: 125, r: 8 }] },
    { id: "dragons_den", name: "Guarida Dragón", region: "johto", kind: "dungeon", nested: true, x: 466, y: 125, locIds: [222], shapes: [{ type: "circle", cx: 466, cy: 125, r: 8 }] },

    // =========================================================================
    // JOHTO LANDMARKS & DUNGEONS
    // =========================================================================
    { id: "safari_zone", name: "Zona Safari", region: "johto", kind: "dungeon", x: 45, y: 227, locIds: [202, 227], shapes: [{ type: "rect", x: 26, y: 208, w: 38, h: 38, rx: 6 }] },
    { id: "battle_frontier", name: "Acceso al Frente", region: "johto", kind: "dungeon", x: 136, y: 182, locIds: [229], shapes: [{ type: "rect", x: 123, y: 169, w: 26, h: 26, rx: 6 }] },
    { id: "national_park", name: "Parque Nacional", region: "johto", kind: "dungeon", x: 227, y: 181, locIds: [207, 225], shapes: [{ type: "rect", x: 214, y: 168, w: 26, h: 27, rx: 6 }] },
    { id: "ruins_of_alph", name: "Ruinas Alfa", region: "johto", kind: "dungeon", x: 284, y: 227, locIds: [209], shapes: [{ type: "rect", x: 271, y: 202, w: 26, h: 50, rx: 6 }] },
    { id: "lake_of_rage", name: "Lago de la Furia", region: "johto", kind: "dungeon", x: 352, y: 67, locIds: [135], shapes: [{ type: "rect", x: 316, y: 43, w: 72, h: 49, rx: 8 }] },
    { id: "ilex_forest", name: "Encinar", region: "johto", kind: "dungeon", x: 238, y: 352, locIds: [214], shapes: [{ type: "circle", cx: 238, cy: 352, r: 9 }] },
    { id: "union_cave", name: "Cueva Unión", region: "johto", kind: "dungeon", x: 306, y: 330, locIds: [210], shapes: [{ type: "circle", cx: 306, cy: 330, r: 9 }] },
    { id: "whirl_islands", name: "Islas Remolino", region: "johto", kind: "dungeon", x: 147, y: 284, locIds: [218], shapes: [{ type: "circle", cx: 147, cy: 284, r: 9 }] },
    { id: "mt_mortar", name: "Mt. Mortero", region: "johto", kind: "dungeon", x: 306, y: 147, locIds: [216], shapes: [{ type: "circle", cx: 306, cy: 147, r: 9 }] },
    { id: "dark_cave", name: "Cueva Oscura", region: "johto", kind: "dungeon", x: 375, y: 215, anchors: [{ x: 375, y: 215 }, { x: 420, y: 261 }, { x: 443, y: 170 }], locIds: [220], shapes: [{ type: "circle", cx: 375, cy: 215, r: 9 }, { type: "circle", cx: 420, cy: 261, r: 9 }, { type: "circle", cx: 443, cy: 170, r: 9 }] },
    { id: "ice_path", name: "Ruta Helada", region: "johto", kind: "dungeon", x: 468, y: 96, locIds: [217], shapes: [{ type: "rect", x: 446, y: 82, w: 46, h: 27, rx: 6 }] },
    { id: "tohjo_falls", name: "Cataratas Tohjo", region: "johto", kind: "dungeon", x: 514, y: 306, locIds: [223], shapes: [{ type: "circle", cx: 514, cy: 306, r: 9 }] },
    { id: "mt_silver", name: "Monte Plateado", region: "johto", kind: "dungeon", x: 556, y: 216, locIds: [137, 219], shapes: [{ type: "circle", cx: 556, cy: 216, r: 10 }] },
    { id: "victory_road", name: "Calle Victoria", region: "johto", kind: "dungeon", x: 625, y: 204, locIds: [221], shapes: [{ type: "rect", x: 618, y: 186, w: 14, h: 36, rx: 4 }] },
    { id: "indigo_plateau", name: "Meseta Añil", region: "johto", kind: "city", x: 625, y: 170, locIds: [147], shapes: [{ type: "rect", x: 618, y: 162, w: 14, h: 17, rx: 4 }] },

    // =========================================================================
    // JOHTO ROUTES (exact pixel road strips & sea lanes)
    // =========================================================================
    { id: "r29", name: "Ruta 29", region: "johto", kind: "route", x: 421, y: 307, locIds: [177], shapes: [{ type: "rect", x: 391, y: 300, w: 60, h: 14, rx: 3 }] },
    { id: "r46", name: "Ruta 46", region: "johto", kind: "route", x: 420, y: 285, locIds: [194], shapes: [{ type: "rect", x: 413, y: 271, w: 14, h: 29, rx: 3 }] },
    { id: "r30", name: "Ruta 30", region: "johto", kind: "route", x: 375, y: 259, locIds: [178], shapes: [{ type: "rect", x: 368, y: 226, w: 14, h: 66, rx: 3 }] },
    { id: "r31", name: "Ruta 31", region: "johto", kind: "route", x: 356, y: 216, locIds: [179], shapes: [{ type: "rect", x: 346, y: 209, w: 20, h: 14, rx: 3 }] },
    { id: "r32", name: "Ruta 32", region: "johto", kind: "route", x: 306, y: 274, locIds: [180], shapes: [{ type: "rect", x: 299, y: 228, w: 14, h: 92, rx: 3 }] },
    { id: "r33", name: "Ruta 33", region: "johto", kind: "route", x: 304, y: 350, locIds: [181], shapes: [{ type: "rect", x: 294, y: 341, w: 19, h: 18, rx: 3 }] },
    { id: "r34", name: "Ruta 34", region: "johto", kind: "route", x: 238, y: 320, locIds: [182], shapes: [{ type: "rect", x: 231, y: 295, w: 14, h: 47, rx: 3 }] },
    { id: "r35", name: "Ruta 35", region: "johto", kind: "route", x: 238, y: 221, locIds: [183], shapes: [{ type: "rect", x: 231, y: 196, w: 14, h: 50, rx: 3 }] },
    { id: "r36", name: "Ruta 36", region: "johto", kind: "route", x: 268, y: 193, locIds: [184], shapes: [{ type: "rect", x: 245, y: 186, w: 46, h: 14, rx: 3 }] },
    { id: "r37", name: "Ruta 37", region: "johto", kind: "route", x: 261, y: 172, locIds: [185], shapes: [{ type: "rect", x: 254, y: 158, w: 14, h: 28, rx: 3 }] },
    { id: "r38", name: "Ruta 38", region: "johto", kind: "route", x: 193, y: 148, locIds: [186], shapes: [{ type: "rect", x: 163, y: 141, w: 60, h: 14, rx: 3 }] },
    { id: "r39", name: "Ruta 39", region: "johto", kind: "route", x: 170, y: 167, locIds: [187], shapes: [{ type: "rect", x: 163, y: 155, w: 14, h: 23, rx: 3 }] },
    { id: "r40", name: "Ruta 40", region: "johto", kind: "route", x: 146, y: 235, locIds: [188], shapes: [{ type: "rect", x: 139, y: 210, w: 15, h: 48, rx: 3 }] },
    { id: "r41", name: "Ruta 41", region: "johto", kind: "route", x: 130, y: 272, locIds: [189], shapes: [{ type: "rect", x: 118, y: 258, w: 36, h: 33, rx: 4 }] },
    { id: "r47", name: "Ruta 47 / Cueva Acantilado", region: "johto", kind: "route", x: 56, y: 298, locIds: [195, 228, 234], shapes: [{ type: "rect", x: 26, y: 281, w: 61, h: 34, rx: 4 }] },
    { id: "r48", name: "Ruta 48", region: "johto", kind: "route", x: 45, y: 265, locIds: [196], shapes: [{ type: "rect", x: 26, y: 248, w: 38, h: 33, rx: 4 }] },
    { id: "r42", name: "Ruta 42", region: "johto", kind: "route", x: 326, y: 147, locIds: [190], shapes: [{ type: "rect", x: 277, y: 141, w: 19, h: 14, rx: 3 }, { type: "rect", x: 317, y: 141, w: 20, h: 14, rx: 3 }] },
    { id: "r43", name: "Ruta 43", region: "johto", kind: "route", x: 352, y: 113, locIds: [191], shapes: [{ type: "rect", x: 345, y: 94, w: 14, h: 38, rx: 3 }] },
    { id: "r44", name: "Ruta 44", region: "johto", kind: "route", x: 398, y: 147, locIds: [192], shapes: [{ type: "rect", x: 368, y: 141, w: 60, h: 14, rx: 3 }] },
    { id: "r45", name: "Ruta 45", region: "johto", kind: "route", x: 443, y: 222, locIds: [193], shapes: [{ type: "path", d: "M436,180 h14 v88 h-21 v-14 h7 Z" }] },
    { id: "r27", name: "Ruta 27", region: "johto", kind: "route", x: 568, y: 307, locIds: [175], shapes: [{ type: "rect", x: 482, y: 300, w: 23, h: 14, rx: 3 }, { type: "rect", x: 524, y: 300, w: 94, h: 14, rx: 3 }] },
    { id: "r26", name: "Ruta 26", region: "johto", kind: "route", x: 625, y: 269, locIds: [174], shapes: [{ type: "rect", x: 618, y: 225, w: 14, h: 89, rx: 3 }] },
    { id: "r28", name: "Ruta 28", region: "johto", kind: "route", x: 591, y: 216, locIds: [176], shapes: [{ type: "rect", x: 567, y: 209, w: 49, h: 14, rx: 3 }] },

    // =========================================================================
    // KANTO CITIES & DUNGEONS (exact pixel bounds)
    // =========================================================================
    { id: "pallet", name: "Pueblo Paleta", region: "kanto", kind: "city", x: 716, y: 284, locIds: [138], shapes: [{ type: "rect", x: 703, y: 271, w: 27, h: 27, rx: 4 }] },
    { id: "viridian", name: "Ciudad Verde", region: "kanto", kind: "city", x: 704, y: 202, locIds: [139], shapes: [{ type: "rect", x: 679, y: 180, w: 51, h: 44, rx: 5 }] },
    { id: "viridian_forest", name: "Bosque Verde", region: "kanto", kind: "dungeon", x: 716, y: 136, locIds: [224], shapes: [{ type: "rect", x: 709, y: 117, w: 15, h: 38, rx: 5 }] },
    { id: "pewter", name: "Ciudad Plateada", region: "kanto", kind: "city", x: 727, y: 87, locIds: [140], shapes: [{ type: "rect", x: 702, y: 65, w: 51, h: 45, rx: 5 }] },
    { id: "mt_moon", name: "Mt. Moon", region: "kanto", kind: "dungeon", x: 807, y: 102, locIds: [198], shapes: [{ type: "circle", cx: 807, cy: 102, r: 9 }] },
    { id: "cerulean", name: "Ciudad Celeste", region: "kanto", kind: "city", x: 916, y: 116, locIds: [141], shapes: [{ type: "rect", x: 885, y: 88, w: 50, h: 44, rx: 5 }] },
    { id: "cerulean_cave", name: "Cueva Celeste", region: "kanto", kind: "dungeon", nested: true, x: 899, y: 102, locIds: [199], shapes: [{ type: "circle", cx: 899, cy: 102, r: 8 }] },
    { id: "rock_tunnel", name: "Túnel Roca / Central Energía", region: "kanto", kind: "dungeon", x: 989, y: 136, locIds: [200, 201], shapes: [{ type: "rect", x: 982, y: 118, w: 15, h: 37, rx: 5 }] },
    { id: "lavender", name: "Pueblo Lavanda", region: "kanto", kind: "city", x: 989, y: 193, locIds: [142], shapes: [{ type: "rect", x: 976, y: 180, w: 27, h: 27, rx: 4 }] },
    { id: "saffron", name: "Ciudad Azafrán", region: "kanto", kind: "city", x: 910, y: 178, locIds: [148], shapes: [{ type: "rect", x: 885, y: 156, w: 50, h: 45, rx: 5 }] },
    { id: "celadon", name: "Ciudad Azulona", region: "kanto", kind: "city", x: 841, y: 202, locIds: [144], shapes: [{ type: "rect", x: 816, y: 180, w: 51, h: 44, rx: 5 }] },
    { id: "vermilion", name: "Ciudad Carmín", region: "kanto", kind: "city", x: 910, y: 248, locIds: [143], shapes: [{ type: "rect", x: 885, y: 226, w: 50, h: 44, rx: 5 }] },
    { id: "diglett_cave", name: "Cueva Diglett", region: "kanto", kind: "dungeon", x: 944, y: 239, locIds: [197], shapes: [{ type: "circle", cx: 944, cy: 239, r: 9 }] },
    { id: "fuchsia", name: "Ciudad Fucsia", region: "kanto", kind: "city", x: 842, y: 316, locIds: [145], shapes: [{ type: "rect", x: 817, y: 294, w: 50, h: 44, rx: 5 }] },
    { id: "seafoam", name: "Islas Espuma", region: "kanto", kind: "dungeon", x: 784, y: 375, locIds: [203], shapes: [{ type: "circle", cx: 784, cy: 375, r: 9 }] },
    { id: "cinnabar", name: "Isla Canela", region: "kanto", kind: "city", x: 716, y: 374, locIds: [146], shapes: [{ type: "rect", x: 703, y: 361, w: 27, h: 27, rx: 4 }] },

    // =========================================================================
    // KANTO ROUTES (exact pixel road strips & sea lanes)
    // =========================================================================
    { id: "r1", name: "Ruta 1", region: "kanto", kind: "route", x: 716, y: 249, locIds: [149], shapes: [{ type: "rect", x: 709, y: 228, w: 14, h: 41, rx: 3 }] },
    { id: "r2", name: "Ruta 2", region: "kanto", kind: "route", x: 716, y: 167, locIds: [150], shapes: [{ type: "rect", x: 709, y: 157, w: 14, h: 21, rx: 3 }] },
    { id: "r3", name: "Ruta 3", region: "kanto", kind: "route", x: 776, y: 102, locIds: [151], shapes: [{ type: "rect", x: 755, y: 95, w: 42, h: 14, rx: 3 }] },
    { id: "r4", name: "Ruta 4", region: "kanto", kind: "route", x: 850, y: 102, locIds: [152], shapes: [{ type: "rect", x: 818, y: 95, w: 65, h: 14, rx: 3 }] },
    { id: "r5", name: "Ruta 5", region: "kanto", kind: "route", x: 898, y: 147, locIds: [153], shapes: [{ type: "rect", x: 891, y: 136, w: 14, h: 19, rx: 3 }] },
    { id: "r6", name: "Ruta 6", region: "kanto", kind: "route", x: 898, y: 215, locIds: [154], shapes: [{ type: "rect", x: 891, y: 204, w: 14, h: 21, rx: 3 }] },
    { id: "r7", name: "Ruta 7", region: "kanto", kind: "route", x: 876, y: 193, locIds: [155], shapes: [{ type: "rect", x: 869, y: 186, w: 14, h: 14, rx: 3 }] },
    { id: "r8", name: "Ruta 8", region: "kanto", kind: "route", x: 955, y: 193, locIds: [156], shapes: [{ type: "rect", x: 937, y: 186, w: 37, h: 14, rx: 3 }] },
    { id: "r9", name: "Ruta 9", region: "kanto", kind: "route", x: 958, y: 125, locIds: [157], shapes: [{ type: "rect", x: 937, y: 118, w: 43, h: 14, rx: 3 }] },
    { id: "r10", name: "Ruta 10", region: "kanto", kind: "route", x: 989, y: 168, locIds: [158], shapes: [{ type: "rect", x: 982, y: 158, w: 14, h: 20, rx: 3 }] },
    { id: "r11", name: "Ruta 11", region: "kanto", kind: "route", x: 968, y: 239, locIds: [159], shapes: [{ type: "rect", x: 954, y: 232, w: 28, h: 14, rx: 3 }] },
    { id: "r12", name: "Ruta 12", region: "kanto", kind: "route", x: 989, y: 245, locIds: [160], shapes: [{ type: "rect", x: 982, y: 209, w: 14, h: 70, rx: 3 }] },
    { id: "r13", name: "Ruta 13", region: "kanto", kind: "route", x: 967, y: 285, locIds: [161], shapes: [{ type: "rect", x: 937, y: 278, w: 59, h: 14, rx: 3 }] },
    { id: "r14", name: "Ruta 14", region: "kanto", kind: "route", x: 944, y: 314, locIds: [162], shapes: [{ type: "rect", x: 937, y: 292, w: 14, h: 44, rx: 3 }] },
    { id: "r15", name: "Ruta 15", region: "kanto", kind: "route", x: 903, y: 329, locIds: [163], shapes: [{ type: "rect", x: 869, y: 322, w: 68, h: 14, rx: 3 }] },
    { id: "r16", name: "Ruta 16", region: "kanto", kind: "route", x: 796, y: 216, locIds: [164], shapes: [{ type: "rect", x: 778, y: 209, w: 36, h: 14, rx: 3 }] },
    { id: "r17", name: "Ruta 17", region: "kanto", kind: "route", x: 785, y: 273, locIds: [165], shapes: [{ type: "rect", x: 778, y: 223, w: 14, h: 99, rx: 3 }] },
    { id: "r18", name: "Ruta 18", region: "kanto", kind: "route", x: 796, y: 329, locIds: [166], shapes: [{ type: "rect", x: 778, y: 322, w: 37, h: 14, rx: 3 }] },
    { id: "r19", name: "Ruta 19", region: "kanto", kind: "route", x: 823, y: 373, locIds: [167], shapes: [{ type: "path", d: "M823,340 h14 v42 h-42 v-14 h28 Z" }] },
    { id: "r20", name: "Ruta 20", region: "kanto", kind: "route", x: 753, y: 375, locIds: [168], shapes: [{ type: "rect", x: 732, y: 368, w: 42, h: 14, rx: 3 }] },
    { id: "r21", name: "Ruta 21", region: "kanto", kind: "route", x: 716, y: 329, locIds: [169], shapes: [{ type: "rect", x: 709, y: 300, w: 14, h: 59, rx: 3 }] },
    { id: "r22", name: "Ruta 22", region: "kanto", kind: "route", x: 656, y: 216, locIds: [170], shapes: [{ type: "rect", x: 635, y: 209, w: 42, h: 14, rx: 3 }] },
    { id: "r24", name: "Ruta 24", region: "kanto", kind: "route", x: 921, y: 68, locIds: [172], shapes: [{ type: "rect", x: 914, y: 50, w: 14, h: 37, rx: 3 }] },
    { id: "r25", name: "Ruta 25", region: "kanto", kind: "route", x: 962, y: 57, locIds: [173], shapes: [{ type: "rect", x: 928, y: 50, w: 69, h: 14, rx: 3 }] },
  ],
};
