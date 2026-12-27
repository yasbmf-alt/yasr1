// Cores do caderno: capa lisa e o trio das abas (Dia, Semana, Mês). Ela escolhe no 🎨.
export interface Swatch { id: string; name: string; hex: string }

export const COVERS: Swatch[] = [
  { id: 'rosa-chiclete', name: 'Rosa chiclete', hex: '#F49AC1' },
  { id: 'rosa-antigo', name: 'Rosa antigo', hex: '#D99AA8' },
  { id: 'framboesa', name: 'Framboesa', hex: '#C2416F' },
  { id: 'vinho', name: 'Vinho', hex: '#7E2A4D' },
  { id: 'coral', name: 'Coral', hex: '#F28C7A' },
  { id: 'pessego', name: 'Pêssego', hex: '#FFB59A' },
  { id: 'terracota', name: 'Terracota', hex: '#C9725A' },
  { id: 'caramelo', name: 'Caramelo', hex: '#D4A15F' },
  { id: 'mostarda', name: 'Mostarda', hex: '#E5BE4F' },
  { id: 'baunilha', name: 'Baunilha', hex: '#F6E7B8' },
  { id: 'areia', name: 'Areia', hex: '#E6D5BD' },
  { id: 'salvia', name: 'Sálvia', hex: '#A9BD8E' },
  { id: 'menta', name: 'Menta', hex: '#A8DCC5' },
  { id: 'oliva', name: 'Oliva', hex: '#7D8A55' },
  { id: 'azul-bebe', name: 'Azul bebê', hex: '#BCD8F5' },
  { id: 'azul-ceu', name: 'Azul céu', hex: '#7FB2E5' },
  { id: 'petroleo', name: 'Petróleo', hex: '#2F6B75' },
  { id: 'nuvem', name: 'Cinza nuvem', hex: '#D9DCE4' },
  { id: 'grafite', name: 'Grafite', hex: '#4B4F5C' },
  { id: 'branco', name: 'Branco', hex: '#FFFFFF' },
];

export interface TabSet { id: string; name: string; c: [string, string, string] }

export const TAB_SETS: TabSet[] = [
  { id: 'sorvete', name: 'Sorvete', c: ['#FFB5C8', '#A8DCC5', '#FFE29A'] },
  { id: 'por-do-sol', name: 'Pôr do sol', c: ['#F28C7A', '#E5BE4F', '#C2416F'] },
  { id: 'mar', name: 'Mar', c: ['#BCD8F5', '#7FB2E5', '#A8DCC5'] },
  { id: 'frutas', name: 'Frutas', c: ['#E9546B', '#F7A440', '#9CC75A'] },
  { id: 'jardim', name: 'Jardim', c: ['#F49AC1', '#A9BD8E', '#F6E7B8'] },
  { id: 'cafe', name: 'Café com leite', c: ['#E6D5BD', '#D4A15F', '#8C6A4F'] },
  { id: 'doce', name: 'Docinho', c: ['#FFC9DE', '#FFD8B5', '#D7ECFF'] },
  { id: 'neon', name: 'Vibrante', c: ['#FF5C8A', '#FFB020', '#3DB8A9'] },
  { id: 'nuvens', name: 'Nuvens', c: ['#FFFFFF', '#EEF0F5', '#D9DCE4'] },
  { id: 'chocolate', name: 'Bombom', c: ['#C2416F', '#7E2A4D', '#F6E7B8'] },
];

const LEGACY: Record<string, string> = { rosa: 'rosa-chiclete', vichy: 'rosa-chiclete', coracoes: 'baunilha', folha: 'branco' };
export const coverOf = (id?: string) => COVERS.find((c) => c.id === (id && LEGACY[id] ? LEGACY[id] : id)) ?? COVERS[0];
export const tabsOf = (id?: string) => TAB_SETS.find((t) => t.id === id) ?? TAB_SETS[0];

/** texto escuro em cor clara, branco em cor escura */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return l > 0.62 ? 'rgba(29,37,65,.82)' : '#fff';
}
