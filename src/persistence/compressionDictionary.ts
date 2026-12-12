/**
 * Textes fréquents connus d'avance par le compresseur : un nom présent ici ne
 * coûte que quelques octets dans l'URL.
 *
 * ⚠️ NE JAMAIS MODIFIER cette liste, même si le catalogue par défaut change :
 * les liens déjà partagés deviendraient illisibles. Pour la faire évoluer, il
 * faut créer une nouvelle version du format dans `orchardCodec.ts`.
 */
const FREQUENT_TEXTS =
  'Bergeron|Luizet|Polonais|Pêche de Nancy|Rouge du Roussillon|Ferraduel|Ferragnès|Lauranne|' +
  'Princesse|Hergo|Leikora|Pollmix|Andega|Noir de Bourgogne|Titania|Burlat|Cœur de Pigeon|' +
  'Montmorency|Napoléon|Reverchon|Summit|Sunburst|Van|Bouche de Bétizac|Comballe|Marigoule|' +
  'Maraval|Marron de Lyon|Champion|Géant de Vranja|Portugal|Jolico|Mammouth|Triumph|' +
  "Brown Turkey|Dauphine|Goutte d'Or|Madeleine des deux saisons|Pastilière|Ronde de Bordeaux|" +
  'Violette de Solliès|Fallgold|Heritage|Malling Promise|Zeva|Fina Tendral|Mollar de Elche|' +
  'Provence|Jonkheer van Tets|Junifer|Versaillaise blanche|Fuyu|Hana Fuyu|Muscat|' +
  "Rojo Brillante|Fantasia|Morton|Nectared|Géant d'Evreinoff|Monstrueuse de Hollande|" +
  "Nottingham|Ennis|Fertile de Coutard|Longue d'Espagne|Merveille de Bollwiller|Segorbe|" +
  'Fernor|Franquette|Lara|Mayette|Parisienne|Aglandau|Bouteillan|Cailletier|Lucques|Picholine|' +
  'Amsden|Charles Roux|Grosse Mignonne|Reine des Vergers|Sanguine Vineuse|Meader|Beurré Hardy|' +
  "Conférence|Comice|Curé|Guyot|Louise Bonne d'Avranches|Passe-Crassane|Williams|" +
  "Belle de Boskoop|Belle-Fleur jaune|Calville blanc d'hiver|Cox's Orange|Golden|Granny Smith|" +
  'Patte de Loup|Reine des Reinettes|Reinette du Canada|Reinette grise|' +
  "Transparente de Croncels|Mirabelle de Nancy|Mirabelle de Metz|Prune d'Ente|" +
  "Quetsche d'Alsace|Reine-Claude d'Oullins|Reine-Claude dorée|Reine-Claude de Bavay|" +
  'Sainte-Catherine|Haschberg|Abricotier|Amandier|Argousier|Cassissier|Cerisier|Châtaignier|' +
  'Cognassier|Cormier|Cornouiller mâle|Feijoa|Figuier|Framboisier|Grenadier|Groseillier|Kaki|' +
  'Mûrier noir|Nectarinier|Néflier|Noisetier|Noyer|Olivier|Pêcher|Plaqueminier de Virginie|' +
  'Poirier|Pommier|Prunier|Sureau noir';

export const COMPRESSION_DICTIONARY = new TextEncoder().encode(FREQUENT_TEXTS);
