/**
 * Las 55 paletas de Nobi (spec 03 RF-A11; T410). El cuerpo lo eligió Areli; ojos y boca se derivan de Wave en OKLCH
 * (ojos 45 % más oscuros en cuerpos más oscuros que Wave, boca al 80 % de la luz del cuerpo con piso 0.40), aprobados el
 * 21 dic 2026. Generado de `assets/nobi/plantilla/paletas.json`; el nombre es propio y no se traduce.
 */
export type PaletaNobi = { id: string; nombre: string; cuerpo: string; ojos: readonly [string, string, string, string, string]; boca: string };

export const PALETAS_NOBI: readonly PaletaNobi[] = [
  { id: 'void', nombre: 'Void', cuerpo: '#000000', ojos: ['#757575', '#191919', '#2C2C2C', '#4C4C4C', '#6A6A6A'], boca: '#484848' },
  { id: 'shark', nombre: 'Shark', cuerpo: '#3A3A3A', ojos: ['#A4A4A4', '#404040', '#565656', '#797979', '#989898'], boca: '#484848' },
  { id: 'concrete', nombre: 'Concrete', cuerpo: '#7F7F7F', ojos: ['#C7C7C7', '#5F5F5F', '#757575', '#9A9A9A', '#BBBBBB'], boca: '#5D5D5D' },
  { id: 'cappuccino', nombre: 'Cappuccino', cuerpo: '#3D2D1F', ojos: ['#A59D98', '#483928', '#5F4D3C', '#856F5D', '#9B9188'], boca: '#544533' },
  { id: 'coffee', nombre: 'Coffee', cuerpo: '#371D10', ojos: ['#A19590', '#4A2F1D', '#614332', '#886453', '#9A897F'], boca: '#5C412E' },
  { id: 'latte', nombre: 'Latte', cuerpo: '#A67B5B', ojos: ['#D8C7BC', '#7E5831', '#986E49', '#C3916C', '#D1B9A5'], boca: '#7E5933' },
  { id: 'astrophage', nombre: 'Astrophage', cuerpo: '#FF0000', ojos: ['#F1BEB7', '#AB3303', '#D03F23', '#FF6554', '#F7A997'], boca: '#AF3100' },
  { id: 'petrova', nombre: 'Petrova', cuerpo: '#CC0000', ojos: ['#E2B0AA', '#972C01', '#C12F10', '#F25243', '#E89C89'], boca: '#8A2602' },
  { id: 'mon_cheri', nombre: 'Mon Cheri', cuerpo: '#700000', ojos: ['#C09893', '#721F01', '#962812', '#C44A3C', '#C28778'], boca: '#802201' },
  { id: 'brick', nombre: 'Brick', cuerpo: '#782318', ojos: ['#C3A09B', '#792401', '#953924', '#C25A4A', '#C39082'], boca: '#7C2706' },
  { id: 'blush', nombre: 'Blush', cuerpo: '#BC4A3C', ojos: ['#E2B6B0', '#9D2E00', '#BB432A', '#EB6453', '#E5A393'], boca: '#942A02' },
  { id: 'sunshine', nombre: 'Sunshine', cuerpo: '#D94F00', ojos: ['#EDBCAD', '#984401', '#C14F00', '#FC6520', '#F0AA88'], boca: '#974403' },
  { id: 'sunburn', nombre: 'Sunburn', cuerpo: '#D98300', ojos: ['#EECDB1', '#905E00', '#B27107', '#EA8E02', '#EBBF8C'], boca: '#9A6500' },
  { id: 'cheese', nombre: 'Cheese', cuerpo: '#FFB347', ojos: ['#FEE3C6', '#A07203', '#C38606', '#FAA50C', '#FAD59F'], boca: '#BC8601' },
  { id: 'salmon', nombre: 'Salmon', cuerpo: '#FF964F', ojos: ['#FFD7C3', '#AB6003', '#D26F01', '#FF9349', '#FFC79F'], boca: '#C26C03' },
  { id: 'coral', nombre: 'Coral', cuerpo: '#FF8859', ojos: ['#FFD2C4', '#B35303', '#D9611C', '#FF8B5E', '#FEC2A5'], boca: '#C85C04' },
  { id: 'peach', nombre: 'Peach', cuerpo: '#F88379', ojos: ['#FCD0CC', '#B8472D', '#D55E4D', '#FF857B', '#FEBEB1'], boca: '#C6553D' },
  { id: 'tuna', nombre: 'Tuna', cuerpo: '#B92B31', ojos: ['#E0ADAB', '#9D1A02', '#BF2A25', '#F04E50', '#E6998D'], boca: '#8E1200' },
  { id: 'clay', nombre: 'Clay', cuerpo: '#D4B895', ojos: ['#EEE3D7', '#8B754F', '#A68C66', '#D0B189', '#E4D6C2'], boca: '#9E8862' },
  { id: 'sand', nombre: 'Sand', cuerpo: '#F7D9BC', ojos: ['#F2E7DD', '#907859', '#AA8F70', '#D5B494', '#E9DAC9'], boca: '#BAA181' },
  { id: 'olive', nombre: 'Olive', cuerpo: '#606C38', ojos: ['#B9BDAA', '#475C29', '#60723B', '#879658', '#A8B497'], boca: '#3D511F' },
  { id: 'mustard', nombre: 'Mustard', cuerpo: '#C9A227', ojos: ['#E8D9B7', '#816F04', '#A18402', '#D2A70B', '#DDCE96'], boca: '#8F7A05' },
  { id: 'sun', nombre: 'Sun', cuerpo: '#FFDE02', ojos: ['#F5E9BC', '#868007', '#A69606', '#D6BA06', '#E7E095'], boca: '#B2A903' },
  { id: 'star', nombre: 'Star', cuerpo: '#FBE760', ojos: ['#F2EAC2', '#838206', '#A29805', '#D2BC0C', '#E3E19F'], boca: '#B3B009' },
  { id: 'woodland', nombre: 'Woodland', cuerpo: '#004B23', ojos: ['#98AC9B', '#034F32', '#16683F', '#428D5A', '#80A48E'], boca: '#025636' },
  { id: 'forest', nombre: 'Forest', cuerpo: '#006400', ojos: ['#A0B99A', '#035B29', '#017525', '#3A9C35', '#82B388'], boca: '#015725' },
  { id: 'moss', nombre: 'Moss', cuerpo: '#38B000', ojos: ['#BFDBB4', '#047D30', '#179822', '#55C037', '#9ED69F'], boca: '#048330' },
  { id: 'leaf', nombre: 'Leaf', cuerpo: '#6AE00D', ojos: ['#D6EFC7', '#029326', '#44AB2F', '#76D344', '#B6EAAF'], boca: '#31A83C' },
  { id: 'radiation', nombre: 'Radiation', cuerpo: '#89FF36', ojos: ['#DAF2C9', '#129624', '#4BAE30', '#7CD644', '#BAEDB1'], boca: '#50BF51' },
  { id: 'pistachio', nombre: 'Pistachio', cuerpo: '#B7F885', ojos: ['#DDF1CB', '#369327', '#5DAB34', '#8BD24B', '#C0EBB2'], boca: '#68C057' },
  { id: 'neon', nombre: 'Neon', cuerpo: '#CCFF33', ojos: ['#E3F0C3', '#578F02', '#76A603', '#A2CD03', '#C9E9A5'], boca: '#82C335' },
  { id: 'ikran', nombre: 'Ikran', cuerpo: '#40E0D0', ojos: ['#C9F3EB', '#058E8C', '#0EA9A2', '#04D6C5', '#A4ECE6'], boca: '#0AA7A4' },
  { id: 'banshee', nombre: 'Banshee', cuerpo: '#8FE3BE', ojos: ['#D6F0E2', '#249076', '#47A988', '#6FD1A8', '#BAE8D7'], boca: '#4BAD92' },
  { id: 'wave', nombre: 'Wave', cuerpo: '#8ACFFF', ojos: ['#D5EDFD', '#4781B6', '#589BCF', '#74C4FA', '#C0E1FE'], boca: '#4A84B8' },
  { id: 'pond', nombre: 'Pond', cuerpo: '#0094FF', ojos: ['#B2D5F6', '#1060CD', '#0A7CE8', '#4DA7FF', '#9DC7FE'], boca: '#1565D0' },
  { id: 'river', nombre: 'River', cuerpo: '#005FFF', ojos: ['#AAC2E8', '#3449BD', '#3A64DA', '#548FFF', '#99B3F2'], boca: '#2D42B4' },
  { id: 'sapphire', nombre: 'Sapphire', cuerpo: '#0010FF', ojos: ['#9EB4DB', '#3139AF', '#3755CC', '#477EFD', '#8FA5E4'], boca: '#2B34A7' },
  { id: 'night_sky', nombre: 'Night Sky', cuerpo: '#000056', ojos: ['#8091AF', '#1B1E79', '#233993', '#345FC1', '#7283B4'], boca: '#2E3B95' },
  { id: 'rhys', nombre: 'Rhys', cuerpo: '#10002B', ojos: ['#89879A', '#331C4E', '#443267', '#635491', '#817896'], boca: '#503B6F' },
  { id: 'obsidian', nombre: 'Obsidian', cuerpo: '#240046', ojos: ['#948DA8', '#42185F', '#54307B', '#7453A8', '#8F7DA6'], boca: '#593279' },
  { id: 'indigo', nombre: 'Indigo', cuerpo: '#390099', ojos: ['#9D9FC9', '#491695', '#5736B3', '#715DE6', '#978DCF'], boca: '#50249E' },
  { id: 'venim', nombre: 'Venim', cuerpo: '#5A189A', ojos: ['#AFA3CD', '#62138F', '#7433AE', '#945AE1', '#AD90CF'], boca: '#631990' },
  { id: 'wild_berry', nombre: 'Wild Berry', cuerpo: '#9D4EDD', ojos: ['#CEBDE7', '#8230A3', '#964BC4', '#B871F8', '#CEA9E7'], boca: '#7E2EA0' },
  { id: 'twilight', nombre: 'Twilight', cuerpo: '#C19EE0', ojos: ['#E4D9F1', '#8B5E9C', '#A077B9', '#C49CE8', '#DFC8EC'], boca: '#996DAB' },
  { id: 'lavender', nombre: 'Lavender', cuerpo: '#E0C3FC', ojos: ['#EDE5F9', '#916CA0', '#A684BC', '#CBAAEA', '#E7D4F3'], boca: '#AF8BC0' },
  { id: 'cherry_wine', nombre: 'Cherry Wine', cuerpo: '#800F2F', ojos: ['#C79DA3', '#84071F', '#9F283C', '#CC4B63', '#CB8A8C'], boca: '#860F23' },
  { id: 'bubblegum', nombre: 'Bubblegum', cuerpo: '#FF0A54', ojos: ['#F2BEC2', '#B51F2A', '#D23C4B', '#FF6477', '#F9A8A6'], boca: '#B7252F' },
  { id: 'doll', nombre: 'Doll', cuerpo: '#FF477E', ojos: ['#F7C3CE', '#BB2544', '#D74163', '#FF6E91', '#FEADB5'], boca: '#C1304B' },
  { id: 'coquette', nombre: 'Coquette', cuerpo: '#FF7096', ojos: ['#FECBD6', '#C22E4E', '#DE496D', '#FE7C9D', '#FEB8C1'], boca: '#CF3E5B' },
  { id: 'pink_lemonade', nombre: 'Pink Lemonade', cuerpo: '#FF99AC', ojos: ['#FED9E0', '#B8545D', '#D36B7A', '#FF8FA5', '#FFC7CB'], boca: '#CC6770' },
  { id: 'axolotl', nombre: 'Axolotl', cuerpo: '#F7CAD0', ojos: ['#F4E4E7', '#9A7071', '#B3878B', '#DDACB2', '#EFD5D7'], boca: '#BF9394' },
  { id: 'cotton_candy', nombre: 'Cotton Candy', cuerpo: '#FE87C4', ojos: ['#FDD3E8', '#BD4076', '#D75995', '#FF82C3', '#FEC0D7'], boca: '#CF5387' },
  { id: 'mexican_pink', nombre: 'Mexican Pink', cuerpo: '#E81A9F', ojos: ['#E9BCD3', '#AB1D64', '#C53B83', '#F25FB2', '#F0A5C3'], boca: '#AB2065' },
  { id: 'isabella', nombre: 'Isabella', cuerpo: '#BB018B', ojos: ['#DAAFC9', '#9A0861', '#B32E80', '#DF53AF', '#E099BB'], boca: '#8D0159' },
  { id: 'orchid', nombre: 'Orchid', cuerpo: '#9D0876', ojos: ['#D0A6C1', '#8E025A', '#AA2479', '#D54BA7', '#D690B3'], boca: '#820253' },
];
const POR_ID = new Map(PALETAS_NOBI.map((p) => [p.id, p]));

/** La paleta con ese id, o `undefined`. */
export const paletaNobi = (id: string): PaletaNobi | undefined => POR_ID.get(id);

/**
 * Lo que se arma en "Personalizar a Nobi": de qué paleta sale cada parte. Ojos y boca pueden venir de otra paleta que
 * el cuerpo para mezclar.
 */
export type NobiArmado = { cuerpo: string; ojos: string; boca: string };

/**
 * Prefijo del Nobi por capas en `profiles.avatar_url`. Es distinto de `nobi:` (los 25 PNG de antes) a propósito: una
 * versión anterior de la app no lo reconoce y muestra las iniciales, en vez de un Nobi equivocado.
 */
export const NOBI_CAPAS_PREFIX = 'nobi2:';

/** Lo que se guarda en el perfil: `nobi2:<cuerpo>.<ojos>.<boca>`. */
export function nobiCapasUrl({ cuerpo, ojos, boca }: NobiArmado): string {
  return `${NOBI_CAPAS_PREFIX}${cuerpo}.${ojos}.${boca}`;
}

/** El Nobi armado guardado en el perfil, o `null` si no hay uno o alguna parte dejó de existir (RF-A11). */
export function nobiCapasDesde(avatarUrl: string | null | undefined): NobiArmado | null {
  if (!avatarUrl?.startsWith(NOBI_CAPAS_PREFIX)) return null;
  const [cuerpo, ojos, boca, ...resto] = avatarUrl.slice(NOBI_CAPAS_PREFIX.length).split('.');
  if (resto.length || !cuerpo || !ojos || !boca) return null;
  return POR_ID.has(cuerpo) && POR_ID.has(ojos) && POR_ID.has(boca) ? { cuerpo, ojos, boca } : null;
}

/** Un Nobi con las tres partes de la misma paleta. */
export const nobiDeUnColor = (id: string): NobiArmado => ({ cuerpo: id, ojos: id, boca: id });

/**
 * La paleta más parecida a cada uno de los 25 Nobis de antes (`nobi:<id>`), para que quien ya tenía uno abra
 * "Personalizar a Nobi" con su color. Su avatar no cambia hasta que guarde.
 */
export const PALETA_DE_NOBI_ANTERIOR: Readonly<Record<string, string>> = {
  deep_red: 'cherry_wine', red: 'astrophage', coral: 'coral', orange: 'sunshine', gold: 'mustard', yellow: 'sun',
  olive_green: 'olive', lime_green: 'leaf', green: 'forest', turquois: 'ikran', baby_blue: 'wave', blue: 'river',
  navy_blue: 'night_sky', indigo: 'indigo', lilac: 'lavender', light_purple: 'twilight', purple: 'venim',
  magenta: 'mexican_pink', pink: 'cotton_candy', beige: 'sand', brown: 'coffee', white: 'axolotl', silver: 'concrete',
  gray: 'shark', black: 'void',
};

/** Con qué abrir el hub: el Nobi por capas guardado, la paleta del Nobi de antes o Wave. */
export function nobiInicial(avatarUrl: string | null | undefined): NobiArmado {
  const armado = nobiCapasDesde(avatarUrl);
  if (armado) return armado;
  const anterior = avatarUrl?.startsWith('nobi:') ? PALETA_DE_NOBI_ANTERIOR[avatarUrl.slice(5)] : undefined;
  return nobiDeUnColor(anterior ?? 'wave');
}
