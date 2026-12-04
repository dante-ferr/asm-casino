export type Lang = 'en' | 'pt';

const en = {
  casino: 'Machine', circuit: 'Circuit', code: 'Code', sound: 'Sound', reset: 'Reset', docs: 'Docs',
  subtitle: 'with the En Prison rule, running its real AVR assembly',
  select: 'Select', loading: 'Powering up the board…', lamp: 'Colour lamp', player: 'Player display', ball: 'Wheel',
  hold: 'Hold a key as you would a real button. Keyboard: A, B, Space or Enter for Select, M to mute.',
  slow: (p: number) => `This device is running the board at ${p}% of real speed.`,
  follow: 'Follow the processor', callStack: 'Call stack', file: 'Source file', state: 'State',
  codeNote: 'Brighter lines ran more often during the last 16 ms. The marked line is where the processor is now.',
  pick: 'Select a part or wire to see what it does. The keys here work too.',
  states: ['Main menu', 'Betting', 'Betting', 'Betting', 'Spinning', 'Results', 'En Prison', 'Set credits', 'Number of players', 'Welcome'],
  guide: {
    welcome: ['Start', 'Start', 'Next song'],
    players: ['One player fewer', 'One player more', 'Confirm'],
    menu: ['Next player', 'Edit credits', 'Start betting'],
    credits: ['−100', '+100', 'Save'],
    target: ['Previous bet', 'Next bet', 'Choose it'],
    amount: ['−100', '+100', 'Continue'],
    confirm: ['Yes / back', 'Yes / back', 'Accept'],
    busy: ['—', '—', '—'],
  },
};

const pt: typeof en = {
  casino: 'Máquina', circuit: 'Circuito', code: 'Código', sound: 'Som', reset: 'Reiniciar', docs: 'Documentação',
  subtitle: 'com a regra En Prison, rodando o próprio Assembly AVR',
  select: 'Select', loading: 'Ligando a placa…', lamp: 'LED colorido', player: 'Display de 7 segmentos', ball: 'Roleta',
  hold: 'Segure a tecla como um botão real. Teclado: A, B, Espaço ou Enter para Select, M para silenciar.',
  slow: (p: number) => `Este dispositivo está rodando a placa a ${p}% da velocidade real.`,
  follow: 'Seguir o processador', callStack: 'Pilha de chamadas', file: 'Arquivo fonte', state: 'Estado',
  codeNote: 'Linhas mais claras rodaram mais vezes nos últimos 16 ms. A linha marcada é onde o processador está agora.',
  pick: 'Selecione um componente ou fio para ver o que ele faz. Os botões daqui também funcionam.',
  states: ['Menu principal', 'Apostas', 'Apostas', 'Apostas', 'Girando', 'Resultados', 'En Prison', 'Ajuste de créditos', 'Quantidade de jogadores', 'Boas-vindas'],
  guide: {
    welcome: ['Começar', 'Começar', 'Próxima música'],
    players: ['Menos um jogador', 'Mais um jogador', 'Confirmar'],
    menu: ['Próximo jogador', 'Editar créditos', 'Apostar'],
    credits: ['−100', '+100', 'Salvar'],
    target: ['Aposta anterior', 'Próxima aposta', 'Escolher'],
    amount: ['−100', '+100', 'Continuar'],
    confirm: ['Sim / voltar', 'Sim / voltar', 'Aceitar'],
    busy: ['—', '—', '—'],
  },
};

export const STRINGS = { en, pt };
export type Strings = typeof en;

/** What the three keys do right now, from the firmware's state and betting mode (r22). */
export function keyGuide(t: Strings, state: number, mode: number): string[] {
  if (state === 1) return t.guide[(['target', 'amount', 'confirm'] as const)[mode & 0x7f] ?? 'busy'];
  const name = ({ 0: 'menu', 7: 'credits', 8: 'players', 9: 'welcome' } as const)[state as 0 | 7 | 8 | 9];
  return t.guide[name ?? 'busy'];
}
