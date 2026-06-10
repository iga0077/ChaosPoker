import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, updateDoc, onSnapshot, collection, getDoc, deleteDoc, runTransaction } from 'firebase/firestore';
import { auth, db, appId } from './firebase';
import { Play, Users, Plus, LogIn, AlertCircle, CheckCircle2, User, UserCheck, Crown, Copy, Settings, Clock, Spade, ArrowRight } from 'lucide-react';

// Правила Хаос Мода: id, имя, эмодзи, описание (для баннера и подсказки)
const CHAOS_RULES = {
  normal: {
    id: 'normal',
    name: 'Обычный покер',
    emoji: '🃏',
    desc: 'Без особых правил',
    color: 'zinc'
  },
  dndPoker: {
    id: 'dndPoker',
    name: 'Подземелье и драконы',
    emoji: '🐉',
    desc: 'Случайный класс каждую раздачу со способностями DnD',
    color: 'violet'
  },
  top3: {
    id: 'top3',
    name: 'Топ-3',
    emoji: '🥇',
    desc: 'Банк делится между тремя сильнейшими руками: 60% / 25% / 15%',
    color: 'amber'
  },
  razz: {
    id: 'razz',
    name: 'Король мусора',
    emoji: '🗑️',
    desc: 'Выигрывает игрок с самой слабой комбинацией',
    color: 'red'
  },
  aristocracy: {
    id: 'aristocracy',
    name: 'Ну Династия!',
    emoji: '👑',
    desc: 'В колоде только J, Q, K и A',
    color: 'purple'
  },
  digital: {
    id: 'digital',
    name: 'Цифровая лихорадка',
    emoji: '🔢',
    desc: 'В колоде только цифровые карты (2–10)',
    color: 'cyan'
  },
  matrix: {
    id: 'matrix',
    name: 'Сбой в матрице',
    emoji: '👽',
    desc: 'В игре сразу три колоды карт',
    color: 'emerald'
  },
  bigHand: {
    id: 'bigHand',
    name: 'Полная рука',
    emoji: '🖐️',
    desc: 'Каждому игроку раздаётся по 5 карт вместо 2',
    color: 'blue'
  },
  gappy: {
    id: 'gappy',
    name: 'Дырявый стрит',
    emoji: '⛓️',
    desc: 'Стриты собираются с пропуском в одну карту (например, 2-3-4-5-7)',
    color: 'orange'
  },
  blind: {
    id: 'blind',
    name: 'Слепой аукцион',
    emoji: '🙈',
    desc: 'Свои карты не видны до вскрытия',
    color: 'zinc'
  },
  showdownPeek: {
    id: 'showdownPeek',
    name: 'Открытый стол',
    emoji: '👁️',
    desc: 'У каждого игрока одна карта видна всем',
    color: 'sky'
  },
  daltonism: {
    id: 'daltonism',
    name: 'Дальтонизм',
    emoji: '🎨',
    desc: '♥♦ и ♠♣ считаются одной мастью для флеша',
    color: 'pink'
  },
  mutations: {
    id: 'mutations',
    name: 'Мутации',
    emoji: '🧬',
    desc: 'Новые комбинации: три пары и два сета',
    color: 'lime'
  },
  pineapple: {
    id: 'pineapple',
    name: 'Ананас',
    emoji: '🍍',
    desc: '3 карты — на первом ходу сбросьте одну или пасуйте без сброса',
    color: 'yellow'
  },
  hotPotato: {
    id: 'hotPotato',
    name: 'Горячая картошка',
    emoji: '🥔',
    desc: '6 секунд на ход — иначе автопас',
    color: 'orange'
  },
  swap: {
    id: 'swap',
    name: 'Обмен картами',
    emoji: '🔄',
    desc: '1 раз за раздачу: выберите свою карту — она меняется со случайной у соперника',
    color: 'teal'
  },
  mirror: {
    id: 'mirror',
    name: 'Зеркало',
    emoji: '🪞',
    desc: 'Вы видите карты соперников, но не свои',
    color: 'indigo'
  },
  wildJoker: {
    id: 'wildJoker',
    name: 'Дикий Джокер',
    emoji: '🤡',
    desc: '4 джокера в колоде — подстраиваются под лучшую комбинацию',
    color: 'fuchsia'
  },
  trump: {
    id: 'trump',
    name: 'А чё козырь?',
    emoji: '♠️',
    desc: 'Случайная козырная масть: комбинация с козырем бьёт такую же без козыря',
    color: 'amber'
  },
  betOrDie: {
    id: 'betOrDie',
    name: 'Ставь или умри',
    emoji: '🔥',
    desc: 'Чек запрещён — только рейз, колл или пас',
    color: 'red'
  },
  dicePoker: {
    id: 'dicePoker',
    name: 'Покер на кубиках',
    emoji: '🎲',
    desc: '5 костей: бросок → ставки → 2 переброса с раундами ставок',
    color: 'sky'
  }
};

const CHAOS_RULE_IDS = [
  'normal',
  'dndPoker',
  ...Object.keys(CHAOS_RULES).filter(id => id !== 'normal' && id !== 'dndPoker')
];
const getChaosRule = (id) => CHAOS_RULES[id] || CHAOS_RULES.normal;

// === DnD Poker: классы (новая роль каждую раздачу) ===
const DND_CLASSES = {
  warrior: { id: 'warrior', name: 'Воин', emoji: '⚔️', icon: 'https://i.imgur.com/VmOxMtI.png', bg: '#b45309', desc: 'Убить карту на столе — вместо неё открывается новая из колоды' },
  mage: { id: 'mage', name: 'Маг', emoji: '🧙', icon: 'https://i.imgur.com/a6mkvD5.png', bg: '#4338ca', desc: 'Видит следующую карту, которая откроется на столе' },
  rogue: { id: 'rogue', name: 'Плут', emoji: '🗡️', icon: 'https://i.imgur.com/5Dy4qb5.png', bg: '#374151', desc: 'Взять верхнюю карту из колоды в руку и сбросить лишние до 2 карт' },
  bard: { id: 'bard', name: 'Бард', emoji: '🎵', icon: 'https://i.imgur.com/SjD0TDy.png', bg: '#ca8a04', desc: 'Видит одну случайную карту у каждого игрока' },
  barbarian: { id: 'barbarian', name: 'Варвар', emoji: '🪓', icon: 'https://i.imgur.com/izeK1Py.png', bg: '#c2410c', desc: 'Не может пасовать; колл без оплаты фишек (ставка считается уравненной)' },
  paladin: { id: 'paladin', name: 'Паладин', emoji: '🛡️', icon: 'https://i.imgur.com/kBoheDD.png', bg: '#0369a1', desc: 'Если не выиграл основной стол — второй борд; при победе там банк делится 50/50' },
  monk: { id: 'monk', name: 'Монах', emoji: '🧘', icon: 'https://i.imgur.com/1MzgkLc.png', bg: '#78716c', desc: 'Отменяет последнюю способность другого игрока' },
  alchemist: { id: 'alchemist', name: 'Алхимик', emoji: '⚗️', icon: 'https://static.thenounproject.com/png/classes-alchemist-icon-2360002-512.png', bg: '#059669', desc: 'Изменить номинал одной своей карты на ±1' },
  druid: { id: 'druid', name: 'Друид', emoji: '🌿', icon: 'https://i.imgur.com/mVeBkwF.png', bg: '#15803d', desc: 'Поменять 1 или обе свои карты на случайные из колоды' },
  necromancer: { id: 'necromancer', name: 'Некромант', emoji: '💀', icon: 'https://i.imgur.com/z2BSBPm.png', bg: '#6b21a8', desc: 'Заплатить 1 BB в банк и воскресить сожжённую карту как третью в руке' },
  mimic: { id: 'mimic', name: 'Мимик', emoji: '🎭', icon: 'https://i.imgur.com/1mv1zFA.png', bg: '#a855f7', desc: 'Один раз за раздачу использовать способность любого класса за столом' },
  summoner: { id: 'summoner', name: 'Призыватель', emoji: '✨', icon: 'https://static.thenounproject.com/png/4631072-200.png', bg: '#4f46e5', desc: '6-ю карту при 5 на столе; 7-ю — только если 6-ю уже выложил другой игрок' },
  lich: { id: 'lich', name: 'Лич', emoji: '👑', icon: 'https://static.thenounproject.com/png/4467204-200.png', bg: '#e4e4e7', desc: 'При проигрыше раздачи возвращает 25% потерянных за неё фишек' },
  oracle: { id: 'oracle', name: 'Оракул', emoji: '🔮', icon: 'https://i.imgur.com/bYriJqV.png', bg: '#0891b2', desc: 'Видит карты, которые дилер сжигает перед флопом/терном/ривером' },
  witch: { id: 'witch', name: 'Ведьма', emoji: '🧹', icon: 'https://static.thenounproject.com/png/witch-icon-8053840-512.png', bg: '#7c3aed', desc: 'Выбрать карту на столе и изменить её номинал на ±1' },
  vampire: { id: 'vampire', name: 'Вампир', emoji: '🧛', icon: 'https://static.thenounproject.com/png/4244011-200.png', bg: '#991b1b', desc: 'Видит карты игроков, которые сделали пас' }
};
const DND_CLASS_IDS = Object.keys(DND_CLASSES);
const getDndClass = (id) => (id ? DND_CLASSES[id] : null);
const pickRandomDndClass = () => DND_CLASS_IDS[Math.floor(Math.random() * DND_CLASS_IDS.length)];
const pickUniqueDndClasses = (count, playerCount = count) => {
  let pool = [...DND_CLASS_IDS];
  if (playerCount <= 2) pool = pool.filter(id => id !== 'vampire');
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
};
const DND_PASSIVE_CLASSES = ['mage', 'bard', 'oracle', 'vampire', 'barbarian', 'paladin', 'lich'];
const DND_ACTIVE_CLASSES = DND_CLASS_IDS.filter(id => !DND_PASSIVE_CLASSES.includes(id));
const CHAOS_DND_RULE_ID = 'dndPoker';
const isDndPokerActive = (data) => data?.chaosCurrentRule === CHAOS_DND_RULE_ID;
const getDndMageNextBoardCard = (deck, board) => {
  const len = board?.length || 0;
  if (!deck?.length) return null;
  if (len === 0 || len === 3 || len === 4) return deck.length >= 2 ? deck[deck.length - 2] : null;
  if ((len === 5 || len === 6) && deck.length >= 1) return deck[deck.length - 1];
  return null;
};
const cardMatchesWinning = (card, wc) => {
  if (!card || !wc || wc.diceValue != null) return false;
  return card.suit === wc.suit && (card.rankOverride || card.rank) === (wc.rankOverride || wc.rank);
};

const getCardsPerPlayer = (chaosRule) => {
  if (chaosRule === 'dicePoker') return 0;
  if (chaosRule === 'bigHand') return 5;
  if (chaosRule === 'pineapple') return 3;
  return 2;
};

const isDicePokerRule = (chaosRule) => chaosRule === 'dicePoker';

const rollDice = (n = 5) => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));

const DICE_HAND_NAMES = {
  9: 'Покер',
  7: 'Каре',
  6: 'Фулл-хаус',
  4: 'Стрит',
  3: 'Сет',
  2: 'Две пары',
  1: 'Пара',
  0: 'Наивысшее очко'
};

const evaluateDiceHand = (dice) => {
  if (!dice || dice.length < 5) return { scoreArr: [0, 0], bestDice: dice || [] };
  const d = dice.slice(0, 5);
  const counts = {};
  d.forEach(v => { counts[v] = (counts[v] || 0) + 1; });
  const entries = Object.entries(counts)
    .map(([v, c]) => [Number(v), c])
    .sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  const straightHigh = () => {
    const uniq = [...new Set(d)].sort((a, b) => a - b);
    if (uniq.length !== 5) return 0;
    return uniq[4] - uniq[0] === 4 ? uniq[4] : 0;
  };

  const top = entries[0];
  if (top[1] === 5) return { scoreArr: [9, top[0]], bestDice: d };
  if (top[1] === 4) {
    const kicker = d.find(v => counts[v] === 1);
    return { scoreArr: [7, top[0], kicker], bestDice: d };
  }
  if (top[1] === 3 && entries[1]?.[1] === 2) {
    return { scoreArr: [6, top[0], entries[1][0]], bestDice: d };
  }
  const sh = straightHigh();
  if (sh) return { scoreArr: [4, sh], bestDice: d };
  if (top[1] === 3) {
    const kickers = d.filter(v => v !== top[0]).sort((a, b) => b - a);
    return { scoreArr: [3, top[0], ...kickers.slice(0, 2)], bestDice: d };
  }
  if (top[1] === 2 && entries[1]?.[1] === 2) {
    const hi = Math.max(top[0], entries[1][0]);
    const lo = Math.min(top[0], entries[1][0]);
    const kicker = d.find(v => counts[v] === 1);
    return { scoreArr: [2, hi, lo, kicker], bestDice: d };
  }
  if (top[1] === 2) {
    const kickers = d.filter(v => v !== top[0]).sort((a, b) => b - a);
    return { scoreArr: [1, top[0], ...kickers.slice(0, 3)], bestDice: d };
  }
  const sum = d.reduce((a, b) => a + b, 0);
  const sorted = [...d].sort((a, b) => b - a);
  return { scoreArr: [0, sum, ...sorted], bestDice: d };
};

// Какие кости входят в комбинацию (остальные — кикеры, затемняются в подсказке)
const getDiceUsedMask = (dice) => {
  const mask = [false, false, false, false, false];
  if (!dice || dice.length < 5) return mask;
  const { scoreArr } = evaluateDiceHand(dice);
  const type = scoreArr[0];
  const markValue = (val, count) => {
    let left = count;
    dice.forEach((v, i) => {
      if (v === val && left > 0 && !mask[i]) {
        mask[i] = true;
        left--;
      }
    });
  };
  const markStraight = (high) => {
    for (let t = high - 4; t <= high; t++) {
      const idx = dice.findIndex((v, i) => v === t && !mask[i]);
      if (idx >= 0) mask[idx] = true;
    }
  };
  if (type === 9 || type === 0) return dice.map(() => true);
  if (type === 7) markValue(scoreArr[1], 4);
  else if (type === 6) { markValue(scoreArr[1], 3); markValue(scoreArr[2], 2); }
  else if (type === 4) markStraight(scoreArr[1]);
  else if (type === 3) markValue(scoreArr[1], 3);
  else if (type === 2) { markValue(scoreArr[1], 2); markValue(scoreArr[2], 2); }
  else if (type === 1) markValue(scoreArr[1], 2);
  return mask;
};

const applyDiceRerollForAll = (players) => players.map(p => {
  if (p.folded || !p.dice?.length) {
    return { ...p, diceHeld: [false, false, false, false, false] };
  }
  const held = p.diceHeld || [false, false, false, false, false];
  return {
    ...p,
    dice: p.dice.map((v, i) => (held[i] ? v : 1 + Math.floor(Math.random() * 6))),
    diceHeld: [false, false, false, false, false]
  };
});

const getSuitColorClass = (suit) => (isRed(suit) ? 'text-red-500' : 'text-zinc-900');

// Отображаемое имя комбинации с учётом хаос-правил
const getHandDisplayName = (scoreArr, chaosRule) => {
  if (!scoreArr || scoreArr.length < 2) return '';
  if (chaosRule === 'razz') {
    const top = scoreArr[1];
    if (!top || top === 99) return '—';
    const rankName = top === 1 ? 'A' : (top === 10 ? '10' : (top === 11 ? 'J' : (top === 12 ? 'Q' : (top === 13 ? 'K' : (top === 14 ? 'A' : String(top))))));
    return `${rankName}-low`;
  }
  if (chaosRule === 'dicePoker') {
    return DICE_HAND_NAMES[scoreArr[0]] || '—';
  }
  if (chaosRule === 'mutations') {
    const MUTATION_NAMES = {
      8: 'Стрит-флеш', 26: 'Два сета', 7: 'Каре', 25: 'Три пары', 6: 'Фулл-хаус',
      5: 'Флеш', 4: 'Стрит', 3: 'Сет', 23: 'Стрит из 4 карт', 22: 'Флеш из 4 карт',
      2: 'Две пары', 1: 'Пара', 0: 'Старшая карта'
    };
    return MUTATION_NAMES[scoreArr[0]] || '—';
  }
  return HAND_NAMES[scoreArr[0]] || '—';
};

// Для флеша: в режиме дальтонизма ♥♦ = red, ♠♣ = black
const getSuitGroup = (suit, chaosRule) => {
  if (chaosRule !== 'daltonism') return suit;
  return (suit === '♥' || suit === '♦') ? 'red' : 'black';
};

// Масти и ранги
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

const CARD_DECK_RANKS_FWD = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const CARD_DECK_RANKS_REV = ['K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2', 'A'];

const buildLinearSpriteIndex = (entries) => {
  const map = {};
  entries.forEach(({ suit, rank }, i) => { map[`${suit}:${rank}`] = i; });
  return map;
};

const RANKS_A_TO_10 = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
const DEADPOOL_RANKS = ['10', '2', '3', '4', '5', '6', '7', '8', '9', 'J', 'Q', 'K', 'A'];

const PIXEL_DECK_INDEX = (() => {
  const map = {};
  let idx = 2;
  for (const suit of ['♥', '♦', '♠', '♣']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  return map;
})();

const SKETCHBOOK_DECK_INDEX = (() => {
  const entries = [];
  for (const rank of CARD_DECK_RANKS_FWD) entries.push({ suit: '♠', rank });
  for (const rank of CARD_DECK_RANKS_FWD) entries.push({ suit: '♦', rank });
  for (const rank of CARD_DECK_RANKS_REV) entries.push({ suit: '♣', rank });
  for (const rank of CARD_DECK_RANKS_REV) entries.push({ suit: '♥', rank });
  const map = buildLinearSpriteIndex(entries);
  map['🃏:JOKER'] = 59;
  return map;
})();

const DEADPOOL_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const rank of ['10', '2', '3', '4', '5', '6', '7', '8', '9', 'J', 'Q', 'K']) map[`♠:${rank}`] = idx++;
  for (const suit of ['♣', '♥', '♦']) {
    for (const rank of DEADPOOL_RANKS) map[`${suit}:${rank}`] = idx++;
  }
  map['♠:A'] = 51;
  map['🃏:JOKER'] = 69;
  return map;
})();

const MARIO_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♥', '♣', '♠', '♦']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  map['🃏:JOKER'] = 52;
  return map;
})();

const PINUP_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♣', '♦', '♥', '♠']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  map['🃏:JOKER'] = 52;
  return map;
})();

const PEPE_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♥', '♦', '♣', '♠']) {
    for (const rank of RANKS_A_TO_10) map[`${suit}:${rank}`] = idx++;
  }
  for (const rank of ['J', 'K', 'Q']) {
    for (const suit of ['♦', '♥', '♣', '♠']) map[`${suit}:${rank}`] = idx++;
  }
  map['🃏:JOKER'] = 52;
  return map;
})();

const COLORED_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♣', '♥', '♦', '♠']) {
    for (const rank of RANKS) map[`${suit}:${rank}`] = idx++;
  }
  return map;
})();

const HEROINES_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♠', '♣', '♦', '♥']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  map['🃏:JOKER'] = 53;
  return map;
})();

const BALATRO_DIAMOND_RANKS = ['A', '2', '3', '4', '5', '10', '6', '7', '8', '9', 'J', 'Q', 'K'];

const BALATRO_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♠', '♥', '♣', '♦']) {
    const ranks = suit === '♦' ? BALATRO_DIAMOND_RANKS : CARD_DECK_RANKS_FWD;
    for (const rank of ranks) map[`${suit}:${rank}`] = idx++;
  }
  return map;
})();

const WIZARD_CATS_DECK_INDEX = (() => {
  const map = {};
  map['🃏:JOKER'] = 1;
  let idx = 8;
  for (const suit of ['♠', '♥', '♦', '♣']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  return map;
})();

const PORTAL_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♠', '♣', '♥', '♦']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  const clubsQ = map['♣:Q'];
  const clubsK = map['♣:K'];
  map['♣:Q'] = clubsK;
  map['♣:K'] = clubsQ;
  map['🃏:JOKER'] = 69;
  return map;
})();

const DC_PINUP_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♣', '♦', '♥', '♠']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  map['🃏:JOKER'] = 53;
  return map;
})();

const HOLOLIVE_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♠', '♥', '♣', '♦']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  map['🃏:JOKER'] = 53;
  return map;
})();

const DND_DECK_INDEX = (() => {
  const map = {};
  let idx = 0;
  for (const suit of ['♣', '♦', '♥', '♠']) {
    for (const rank of CARD_DECK_RANKS_FWD) map[`${suit}:${rank}`] = idx++;
  }
  map['🃏:JOKER'] = 52;
  return map;
})();

const CARD_DECKS = {
  standard: {
    id: 'standard',
    name: 'Стандарт',
    emoji: '🃏',
    desc: 'Классический вид карт',
    spriteUrl: null,
    cols: 0,
    rows: 0,
    indexMap: null
  },
  pixel: {
    id: 'pixel',
    name: 'Пиксельная',
    emoji: '👾',
    desc: '8-bit колода',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/2453971853978566427/BB82D956055E73922C1073AFB1C075EF95A8A586/',
    cols: 8,
    rows: 7,
    indexMap: PIXEL_DECK_INDEX
  },
  sketchbook: {
    id: 'sketchbook',
    name: 'Скетчбук',
    emoji: '✏️',
    desc: 'Рисованная колода',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/9405520077984100948/1BA30DF1BFA28DF39E3678D7C614F5006497FC6E/',
    cols: 10,
    rows: 6,
    indexMap: SKETCHBOOK_DECK_INDEX
  },
  deadpool: {
    id: 'deadpool',
    name: 'Дэдпул',
    emoji: '🦸',
    desc: 'Комиксы Marvel',
    spriteUrl: 'http://i.imgur.com/OEjZ2Dl.jpg',
    cols: 10,
    rows: 7,
    indexMap: DEADPOOL_DECK_INDEX
  },
  mario: {
    id: 'mario',
    name: 'Марио',
    emoji: '🍄',
    desc: 'Nintendo / Mario',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/1302053624123644606/ECEC69CED88A63CA7A0D73BD4255479653F1F8AD/',
    cols: 10,
    rows: 7,
    indexMap: MARIO_DECK_INDEX
  },
  pinup: {
    id: 'pinup',
    name: 'Пинап',
    emoji: '💃',
    desc: 'Pin-up стиль',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/761599526246868227/F9D716D5706CB32D42A8FED1C7FDC7459BE10454/',
    cols: 10,
    rows: 7,
    indexMap: PINUP_DECK_INDEX
  },
  pepe: {
    id: 'pepe',
    name: 'Пепе',
    emoji: '🐸',
    desc: 'Pepe the Frog',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/775107058383037623/733C429C1EADB3B72A9ECB01AAA886208FD44828/',
    cols: 10,
    rows: 7,
    indexMap: PEPE_DECK_INDEX
  },
  colored: {
    id: 'colored',
    name: 'Цветные',
    emoji: '🎨',
    desc: 'Минималистичные цветные',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/1780589117959172678/550ADD3F65CBDDE501D586055931EE349CDEB13F/',
    cols: 9,
    rows: 6,
    indexMap: COLORED_DECK_INDEX
  },
  heroines: {
    id: 'heroines',
    name: 'Героини',
    emoji: '👩',
    desc: 'Героини комиксов и игр',
    spriteUrl: 'https://images-wixmp-ed30a86b8c4ca887773594c2.wixmp.com/f/b7992a0f-dc97-4ed2-9d30-f95c46c17800/d9fatxu-8d882969-c966-4477-9c62-edfd4e061aa3.jpg?token=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJ1cm46YXBwOjdlMGQxODg5ODIyNjQzNzNhNWYwZDQxNWVhMGQyNmUwIiwic3ViIjoidXJuOmFwcDo3ZTBkMTg4OTgyMjY0MzczYTVmMGQ0MTVlYTBkMjZlMCIsImF1ZCI6WyJ1cm46c2VydmljZTpmaWxlLmRvd25sb2FkIl0sIm9iaiI6W1t7InBhdGgiOiIvZi9iNzk5MmEwZi1kYzk3LTRlZDItOWQzMC1mOTVjNDZjMTc4MDAvZDlmYXR4dS04ZDg4Mjk2OS1jOTY2LTQ0NzctOWM2Mi1lZGZkNGUwNjFhYTMuanBnIn1dXX0.gnqkTSslh3518Dq3f0BCojdHPLNB9_SOmNNfcTEMQ3Q',
    cols: 10,
    rows: 7,
    indexMap: HEROINES_DECK_INDEX
  },
  balatro: {
    id: 'balatro',
    name: 'Балатро',
    emoji: '🎰',
    desc: 'Стиль Balatro',
    spriteUrl: 'https://i.imgur.com/G3Aypd6.jpg',
    jokerUrl: 'https://static.wikia.nocookie.net/balatrogame/images/0/07/Hologram.gif',
    cols: 10,
    rows: 6,
    indexMap: BALATRO_DECK_INDEX
  },
  wizardCats: {
    id: 'wizardCats',
    name: 'Котики-волшебники',
    emoji: '🐱',
    desc: 'Волшебные котики',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/1696154635652448906/D82B35640E98A2FEBC6CC1271145EA39A329353E/',
    cols: 10,
    rows: 7,
    indexMap: WIZARD_CATS_DECK_INDEX
  },
  portal: {
    id: 'portal',
    name: 'Портал',
    emoji: '🌀',
    desc: 'Portal / Aperture',
    spriteUrl: 'https://i.imgur.com/1osICgT.jpg',
    cols: 10,
    rows: 7,
    indexMap: PORTAL_DECK_INDEX
  },
  dcPinup: {
    id: 'dcPinup',
    name: 'DC пинап',
    emoji: '💋',
    desc: 'DC Comics pin-up',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/857222730451829177/908A442B82A223E3F195390AFB520D3DC3F824DA/',
    cols: 10,
    rows: 7,
    indexMap: DC_PINUP_DECK_INDEX
  },
  hololive: {
    id: 'hololive',
    name: 'Хололайв',
    emoji: '🎤',
    desc: 'Hololive VTuber',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/1888724272526102360/293F011B1B871C84E89DD2F319621726A49D5728/',
    cols: 9,
    rows: 6,
    indexMap: HOLOLIVE_DECK_INDEX
  },
  dnd: {
    id: 'dnd',
    name: 'DnD',
    emoji: '🐉',
    desc: 'Только в режиме DnD Poker',
    spriteUrl: 'https://steamusercontent-a.akamaihd.net/ugc/17064639598165441642/79DDA5D4651457B6FA3C378A6F089291EE3B8668/',
    cols: 9,
    rows: 6,
    indexMap: DND_DECK_INDEX,
    dndOnly: true
  }
};
const CARD_DECK_IDS = [
  'standard', 'colored', 'pixel', 'sketchbook', 'deadpool', 'mario', 'pinup', 'pepe',
  'heroines', 'balatro', 'wizardCats', 'portal', 'dcPinup', 'hololive', 'dnd'
];
const LOBBY_CARD_DECK_IDS = CARD_DECK_IDS.filter(id => !CARD_DECKS[id]?.dndOnly);
const DEFAULT_CARD_ENABLED_DECKS = () => LOBBY_CARD_DECK_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {});
const getCardDeck = (id) => CARD_DECKS[id] || CARD_DECKS.standard;

const getCardSpriteKey = (suit, rank) => (
  rank === 'JOKER' || suit === '🃏' ? '🃏:JOKER' : `${suit}:${rank}`
);

const getCardSpriteStyle = (deckId, suit, rank) => {
  const deck = getCardDeck(deckId);
  const isJoker = rank === 'JOKER' || suit === '🃏';
  if (isJoker && deck.jokerUrl) {
    return {
      backgroundImage: `url(${deck.jokerUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    };
  }
  if (!deck.spriteUrl || !deck.indexMap) return null;
  const idx = deck.indexMap[getCardSpriteKey(suit, rank)];
  if (idx == null) return null;
  const col = idx % deck.cols;
  const row = Math.floor(idx / deck.cols);
  return {
    backgroundImage: `url(${deck.spriteUrl})`,
    backgroundSize: `${deck.cols * 100}% ${deck.rows * 100}%`,
    backgroundPosition: `${deck.cols > 1 ? (col / (deck.cols - 1)) * 100 : 0}% ${deck.rows > 1 ? (row / (deck.rows - 1)) * 100 : 0}%`,
    backgroundRepeat: 'no-repeat'
  };
};

const canShiftRank = (rank, delta) => {
  const i = RANKS.indexOf(rank);
  if (i < 0) return false;
  const ni = i + delta;
  return ni >= 0 && ni < RANKS.length;
};
const shiftRank = (rank, delta) => {
  const i = RANKS.indexOf(rank);
  if (i < 0 || !canShiftRank(rank, delta)) return rank;
  return RANKS[i + delta];
};
const dndEffectiveCard = (c) => (c?.rankOverride ? { ...c, rank: c.rankOverride } : c);
const dndEffectiveCards = (cards) => (cards || []).map(dndEffectiveCard);
const getPlayerDndRoleId = (player) => {
  if (!player?.dndClass) return null;
  if (player.dndClass === 'mimic' && player.dndMimicClass) return player.dndMimicClass;
  return player.dndClass;
};
const bardPeekCardIndex = (handCount, targetPlayerId, cardCount) => {
  if (!cardCount) return 0;
  let h = (handCount || 0) * 31;
  for (let i = 0; i < targetPlayerId.length; i++) h = (h + targetPlayerId.charCodeAt(i) * 17) % cardCount;
  return h % cardCount;
};

const PHASE_NAMES = {
  pineapple: 'Ананас',
  diceKeep1: 'Переброс 1',
  diceKeep2: 'Переброс 2',
  preflop: 'Префлоп',
  flop: 'Флоп',
  turn: 'Терн',
  river: 'Ривер',
  showdown: 'Вскрытие'
};

const DICE_PHASE_LABELS = {
  preflop: 'Ставки 1',
  diceKeep1: 'Переброс 1',
  flop: 'Ставки 2',
  diceKeep2: 'Переброс 2',
  turn: 'Ставки 3',
  showdown: 'Вскрытие'
};

const getPhaseLabel = (phase, chaosRule) => (
  isDicePokerRule(chaosRule) ? (DICE_PHASE_LABELS[phase] || PHASE_NAMES[phase] || phase) : (PHASE_NAMES[phase] || phase)
);

const DICE_EXAMPLES = [
  { name: 'Покер', desc: 'Пять одинаковых', dice: [6, 6, 6, 6, 6] },
  { name: 'Каре', desc: 'Четыре одинаковых', dice: [5, 5, 5, 5, 2] },
  { name: 'Фулл-хаус', desc: 'Три + пара', dice: [4, 4, 4, 2, 2] },
  { name: 'Стрит', desc: 'Пять подряд', dice: [1, 2, 3, 4, 5] },
  { name: 'Сет', desc: 'Три одинаковых', dice: [3, 3, 3, 6, 1] },
  { name: 'Две пары', desc: 'Две пары', dice: [6, 6, 2, 2, 4] },
  { name: 'Пара', desc: 'Две одинаковых', dice: [5, 5, 3, 1, 6] },
  { name: 'Наивысшее очко', desc: 'Сумма без комбинации', dice: [6, 4, 3, 2, 1] }
];

const HAND_NAMES = [
  "Старшая карта", "Пара", "Две пары", "Сет", "Стрит",
  "Флеш", "Фулл-хаус", "Каре", "Стрит-флеш"
];

const HAND_EXAMPLES = [
  { name: "Стрит-флеш", desc: "Пять карт по порядку одной масти", cards: [{ r: '10', s: '♠', k: false }, { r: 'J', s: '♠', k: false }, { r: 'Q', s: '♠', k: false }, { r: 'K', s: '♠', k: false }, { r: 'A', s: '♠', k: false }] },
  { name: "Каре", desc: "Четыре карты одного достоинства", cards: [{ r: 'A', s: '♠', k: false }, { r: 'A', s: '♥', k: false }, { r: 'A', s: '♦', k: false }, { r: 'A', s: '♣', k: false }, { r: 'K', s: '♠', k: true }] },
  { name: "Фулл-хаус", desc: "Три одной и две другой", cards: [{ r: 'K', s: '♠', k: false }, { r: 'K', s: '♥', k: false }, { r: 'K', s: '♦', k: false }, { r: '10', s: '♣', k: false }, { r: '10', s: '♠', k: false }] },
  { name: "Флеш", desc: "Пять карт одной масти", cards: [{ r: '2', s: '♥', k: false }, { r: '4', s: '♥', k: false }, { r: '8', s: '♥', k: false }, { r: 'J', s: '♥', k: false }, { r: 'A', s: '♥', k: false }] },
  { name: "Стрит", desc: "Пять карт по порядку", cards: [{ r: '5', s: '♠', k: false }, { r: '6', s: '♥', k: false }, { r: '7', s: '♦', k: false }, { r: '8', s: '♣', k: false }, { r: '9', s: '♠', k: false }] },
  { name: "Сет", desc: "Три карты одного достоинства", cards: [{ r: 'Q', s: '♠', k: false }, { r: 'Q', s: '♥', k: false }, { r: 'Q', s: '♦', k: false }, { r: '4', s: '♣', k: true }, { r: '2', s: '♠', k: true }] },
  { name: "Две пары", desc: "Две пары одинаковых карт", cards: [{ r: 'J', s: '♠', k: false }, { r: 'J', s: '♥', k: false }, { r: '8', s: '♦', k: false }, { r: '8', s: '♣', k: false }, { r: 'A', s: '♠', k: true }] },
  { name: "Пара", desc: "Две одинаковые карты", cards: [{ r: '10', s: '♠', k: false }, { r: '10', s: '♥', k: false }, { r: 'K', s: '♦', k: true }, { r: '5', s: '♣', k: true }, { r: '2', s: '♠', k: true }] },
  { name: "Старшая карта", desc: "Наивысшая карта", cards: [{ r: 'A', s: '♠', k: false }, { r: 'J', s: '♥', k: true }, { r: '8', s: '♦', k: true }, { r: '5', s: '♣', k: true }, { r: '2', s: '♠', k: true }] }
];

// Razz: побеждает САМАЯ СЛАБАЯ рука — 5 самых низких уникальных карт, A=1, пары/стриты/флеши не учитываются
const RAZZ_EXAMPLES = [
  { name: "Колесо (5-low) ★", desc: "Самая сильная рука в Razz — 5-4-3-2-A", cards: [{ r: '5', s: '♠', k: false }, { r: '4', s: '♦', k: false }, { r: '3', s: '♣', k: false }, { r: '2', s: '♥', k: false }, { r: 'A', s: '♠', k: false }] },
  { name: "6-low", desc: "Старшая карта — 6. Очень сильно.", cards: [{ r: '6', s: '♠', k: false }, { r: '4', s: '♦', k: false }, { r: '3', s: '♣', k: false }, { r: '2', s: '♥', k: false }, { r: 'A', s: '♠', k: false }] },
  { name: "7-low", desc: "Старшая — 7. Хорошая рука.", cards: [{ r: '7', s: '♠', k: false }, { r: '5', s: '♦', k: false }, { r: '3', s: '♣', k: false }, { r: '2', s: '♥', k: false }, { r: 'A', s: '♠', k: false }] },
  { name: "8-low", desc: "Средне. Часто выигрывает.", cards: [{ r: '8', s: '♠', k: false }, { r: '5', s: '♦', k: false }, { r: '4', s: '♣', k: false }, { r: '3', s: '♥', k: false }, { r: 'A', s: '♠', k: false }] },
  { name: "Пара игнорируется", desc: "Дубль не считается — берётся 5 lowest unique. Тут эффективно 7-low.", cards: [{ r: '7', s: '♠', k: false }, { r: '4', s: '♦', k: false }, { r: '4', s: '♣', k: true }, { r: '2', s: '♥', k: false }, { r: 'A', s: '♠', k: false }] },
  { name: "Стрит / Флеш игнорируются", desc: "Последовательность и масть не учитываются — это всё ещё 7-low.", cards: [{ r: '7', s: '♥', k: false }, { r: '6', s: '♥', k: false }, { r: '5', s: '♥', k: false }, { r: '4', s: '♥', k: false }, { r: '3', s: '♥', k: false }] },
  { name: "Плохая рука — K-low", desc: "Высокие карты — это плохо. Король-high low.", cards: [{ r: 'K', s: '♠', k: false }, { r: 'Q', s: '♦', k: false }, { r: '8', s: '♣', k: false }, { r: '5', s: '♥', k: false }, { r: '2', s: '♠', k: false }] }
];

// Порядок силы в режиме Мутации (сверху — сильнее)
const MUTATIONS_EXAMPLES = [
  { name: "Стрит-флеш", desc: "Пять карт подряд одной масти", cards: [{ r: '9', s: '♠', k: false }, { r: '10', s: '♠', k: false }, { r: 'J', s: '♠', k: false }, { r: 'Q', s: '♠', k: false }, { r: 'K', s: '♠', k: false }] },
  { name: "Два сета", desc: "6 карт: два отдельных сета", mutation: true, sixCards: true, cards: [{ r: 'K', s: '♠', k: false }, { r: 'K', s: '♥', k: false }, { r: 'K', s: '♦', k: false }, { r: '7', s: '♣', k: false }, { r: '7', s: '♠', k: false }, { r: '7', s: '♦', k: false }] },
  { name: "Каре", desc: "Четыре карты одного достоинства", cards: [{ r: 'A', s: '♠', k: false }, { r: 'A', s: '♥', k: false }, { r: 'A', s: '♦', k: false }, { r: 'A', s: '♣', k: false }, { r: 'K', s: '♠', k: true }] },
  { name: "Три пары", desc: "6 карт: три пары", mutation: true, sixCards: true, cards: [{ r: 'J', s: '♠', k: false }, { r: 'J', s: '♥', k: false }, { r: '8', s: '♦', k: false }, { r: '8', s: '♣', k: false }, { r: '4', s: '♠', k: false }, { r: '4', s: '♥', k: false }] },
  { name: "Фулл-хаус", desc: "Сет и пара", cards: [{ r: 'Q', s: '♠', k: false }, { r: 'Q', s: '♥', k: false }, { r: 'Q', s: '♦', k: false }, { r: '5', s: '♣', k: false }, { r: '5', s: '♠', k: false }] },
  { name: "Флеш", desc: "Пять карт одной масти", cards: [{ r: '2', s: '♥', k: false }, { r: '6', s: '♥', k: false }, { r: '9', s: '♥', k: false }, { r: 'J', s: '♥', k: false }, { r: 'A', s: '♥', k: false }] },
  { name: "Стрит", desc: "Пять карт подряд", cards: [{ r: '5', s: '♠', k: false }, { r: '6', s: '♥', k: false }, { r: '7', s: '♦', k: false }, { r: '8', s: '♣', k: false }, { r: '9', s: '♠', k: false }] },
  { name: "Сет", desc: "Три карты одного достоинства", cards: [{ r: '10', s: '♠', k: false }, { r: '10', s: '♥', k: false }, { r: '10', s: '♦', k: false }, { r: 'A', s: '♣', k: true }, { r: '2', s: '♠', k: true }] },
  { name: "Стрит из 4 карт", desc: "Четыре карты подряд", mutation: true, cards: [{ r: '5', s: '♠', k: false }, { r: '6', s: '♥', k: false }, { r: '7', s: '♦', k: false }, { r: '8', s: '♣', k: false }, { r: 'K', s: '♠', k: true }] },
  { name: "Флеш из 4 карт", desc: "Четыре карты одной масти", mutation: true, cards: [{ r: '2', s: '♦', k: false }, { r: '7', s: '♦', k: false }, { r: 'J', s: '♦', k: false }, { r: 'A', s: '♦', k: false }, { r: '5', s: '♠', k: true }] },
  { name: "Две пары", desc: "Две пары", cards: [{ r: 'J', s: '♠', k: false }, { r: 'J', s: '♥', k: false }, { r: '6', s: '♦', k: false }, { r: '6', s: '♣', k: false }, { r: 'A', s: '♠', k: true }] },
  { name: "Пара", desc: "Две одинаковые карты", cards: [{ r: 'K', s: '♠', k: false }, { r: 'K', s: '♥', k: false }, { r: '9', s: '♦', k: true }, { r: '5', s: '♣', k: true }, { r: '2', s: '♠', k: true }] },
  { name: "Старшая карта", desc: "Наивысшая карта", cards: [{ r: 'A', s: '♠', k: false }, { r: 'Q', s: '♥', k: true }, { r: '8', s: '♦', k: true }, { r: '4', s: '♣', k: true }, { r: '2', s: '♠', k: true }] }
];

const getPlayerColors = (isHost, idx) => {
  if (isHost) return { border: 'border-red-500', shadow: 'shadow-[0_0_15px_rgba(239,68,68,0.5)]', text: 'text-red-400' };
  const colors = [
    { border: 'border-blue-500', shadow: 'shadow-[0_0_15px_rgba(59,130,246,0.5)]', text: 'text-blue-400' },
    { border: 'border-green-500', shadow: 'shadow-[0_0_15px_rgba(34,197,94,0.5)]', text: 'text-green-400' },
    { border: 'border-yellow-500', shadow: 'shadow-[0_0_15px_rgba(234,179,8,0.5)]', text: 'text-yellow-400' },
    { border: 'border-pink-500', shadow: 'shadow-[0_0_15px_rgba(236,72,153,0.5)]', text: 'text-pink-400' },
    { border: 'border-purple-500', shadow: 'shadow-[0_0_15px_rgba(168,85,247,0.5)]', text: 'text-purple-400' },
    { border: 'border-cyan-500', shadow: 'shadow-[0_0_15px_rgba(6,182,212,0.5)]', text: 'text-cyan-400' },
    { border: 'border-orange-500', shadow: 'shadow-[0_0_15px_rgba(249,115,22,0.5)]', text: 'text-orange-400' },
    { border: 'border-indigo-500', shadow: 'shadow-[0_0_15px_rgba(99,102,241,0.5)]', text: 'text-indigo-400' }
  ];
  return colors[idx % colors.length];
};

const addLog = (logs, message) => {
  return [...(logs || []), message].slice(-50);
};

const BLIND_STRUCTURES = {
  standard: {
    name: 'Стандарт',
    desc: 'Плавный рост',
    levels: [
      { sb: 10, bb: 20 },
      { sb: 20, bb: 40 },
      { sb: 30, bb: 60 },
      { sb: 50, bb: 100 },
      { sb: 100, bb: 200 },
      { sb: 200, bb: 400 },
      { sb: 500, bb: 1000 },
      { sb: 1000, bb: 2000 }
    ]
  },
  turbo: {
    name: 'Увеличенные',
    desc: 'Старт повыше',
    levels: [
      { sb: 25, bb: 50 },
      { sb: 50, bb: 100 },
      { sb: 100, bb: 200 },
      { sb: 200, bb: 400 },
      { sb: 400, bb: 800 },
      { sb: 800, bb: 1600 },
      { sb: 1500, bb: 3000 },
      { sb: 3000, bb: 6000 }
    ]
  },
  hyper: {
    name: 'Гипер',
    desc: 'Жёсткие ставки',
    levels: [
      { sb: 50, bb: 100 },
      { sb: 100, bb: 200 },
      { sb: 250, bb: 500 },
      { sb: 500, bb: 1000 },
      { sb: 1000, bb: 2000 },
      { sb: 2500, bb: 5000 },
      { sb: 5000, bb: 10000 },
      { sb: 10000, bb: 20000 }
    ]
  }
};

const getBlindLevels = (structure) => (BLIND_STRUCTURES[structure] || BLIND_STRUCTURES.standard).levels;

const HOT_POTATO_TURN_MS = 6000;

const stampEliminationOnBust = (players, handCount) => players.map(p => {
  if (p.chips <= 0 && p.eliminatedAt == null) {
    return { ...p, eliminated: true, eliminatedAt: handCount };
  }
  if (p.chips <= 0) return { ...p, eliminated: true };
  return p;
});

const getRoomRef = (roomId) => doc(db, 'artifacts', appId, 'public', 'data', 'rooms', roomId);

const cloneRoomPlayers = (players) => (players || []).map(p => ({
  ...p,
  cards: (p.cards || []).map(c => ({ ...c })),
  dice: p.dice ? [...p.dice] : p.dice,
  diceHeld: p.diceHeld ? [...p.diceHeld] : p.diceHeld,
}));

const runRoomUpdateTransaction = async (roomId, updater) => {
  const roomRef = getRoomRef(roomId);
  try {
    return await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(roomRef);
      if (!snap.exists()) return { ok: false, error: 'Комната не найдена' };
      const room = snap.data();
      const result = updater(room);
      if (!result?.ok) return result ?? { ok: false };
      transaction.update(roomRef, result.updates);
      return result;
    });
  } catch (e) {
    console.error('runRoomUpdateTransaction', e);
    return { ok: false, error: 'Ошибка синхронизации с сервером' };
  }
};

const mergeRoomPatch = (room, patch) => ({ ...room, ...patch });

const persistRoomPatch = (roomId, patch) => updateDoc(getRoomRef(roomId), patch);

const applyDiceRerollConfirmUpdate = (room, userId, diceHeld) => {
  const phase = room.phase;
  if (phase !== 'diceKeep1' && phase !== 'diceKeep2') return { ok: false };
  const myIndex = room.players.findIndex(p => p.id === userId);
  if (myIndex === -1) return { ok: false };
  const doneKey = phase === 'diceKeep1' ? 'diceKeep1Done' : 'diceKeep2Done';
  const players = cloneRoomPlayers(room.players);
  const me = { ...players[myIndex] };
  if (me[doneKey] || me.folded || me.eliminated || !me.dice?.length) return { ok: false };

  me.diceHeld = [...(diceHeld || [false, false, false, false, false])];
  me[doneKey] = true;
  players[myIndex] = me;
  let logs = addLog(room.logs, `${me.name} 🎲 готов к перебросу`);

  if (isRoundOver(players, room.highestBet, phase)) {
    const rerolledPlayers = applyDiceRerollForAll(players);
    rerolledPlayers.filter(p => p.dice && !p.folded).forEach(p => {
      logs = addLog(logs, `🎲 ${p.name}: [${p.dice.join(', ')}]`);
    });
    const sbIndex = getNextActivePlayer(rerolledPlayers, room.dealerIndex);
    const bbIndex = getNextActivePlayer(rerolledPlayers, sbIndex);
    const firstToAct = getNextActivePlayer(rerolledPlayers, bbIndex);
    const nextPhase = phase === 'diceKeep1' ? 'flop' : 'turn';
    const hotDeadline = room.chaosCurrentRule === 'hotPotato'
      ? Date.now() + HOT_POTATO_TURN_MS
      : null;
    const resetPlayers = rerolledPlayers.map(p => ({ ...p, bet: 0, actedThisRound: false }));
    return {
      ok: true,
      updates: {
        players: resetPlayers,
        phase: nextPhase,
        turnIndex: firstToAct,
        highestBet: 0,
        logs: addLog(logs, `--- ${getPhaseLabel(nextPhase, room.chaosCurrentRule)} ---`),
        chaosTurnDeadline: hotDeadline
      }
    };
  }

  return { ok: true, updates: { players, logs } };
};

const isPineappleDiscardPending = (room, player) =>
  room?.chaosCurrentRule === 'pineapple'
  && (room.phase === 'preflop' || room.phase === 'pineapple')
  && player
  && !player.pineappleDiscarded
  && !player.folded
  && !player.eliminated;

const applyPineappleDiscardUpdate = (room, userId, cardIndex) => {
  if (room.chaosCurrentRule !== 'pineapple') return { ok: false };
  if (room.phase !== 'preflop' && room.phase !== 'pineapple') return { ok: false };
  const myIndex = room.players.findIndex(p => p.id === userId);
  if (myIndex === -1) return { ok: false };
  if (room.turnIndex !== myIndex) return { ok: false, error: 'Сброс карты только на вашем ходу' };
  const players = cloneRoomPlayers(room.players);
  const me = { ...players[myIndex] };
  if (me.pineappleDiscarded || me.folded || me.eliminated) return { ok: false };
  if (cardIndex < 0 || cardIndex >= me.cards.length) return { ok: false };

  me.cards = me.cards.filter((_, i) => i !== cardIndex);
  me.pineappleDiscarded = true;
  players[myIndex] = me;

  const updates = {
    players,
    logs: addLog(room.logs, `${me.name} сбросил карту (🍍 ананас)`)
  };
  if (room.phase === 'pineapple') {
    updates.phase = 'preflop';
  }
  return { ok: true, updates };
};

const makeDndLastAbility = (byPlayerId, byPlayerName, type, revert) => ({
  byPlayerId,
  byPlayerName,
  type,
  revert
});

/** Откат только последнего DnD-действия поверх текущего состояния (не снимок всей игры) */
const applyDndRevert = (room, last) => {
  if (!last?.revert) return null;
  const players = cloneRoomPlayers(room.players);
  let board = (room.board || []).map(c => ({ ...c }));
  let deck = [...(room.deck || [])];
  let pot = room.pot;
  let dndBurns = [...(room.dndBurns || [])];
  let dndSummonedBoard6By = room.dndSummonedBoard6By ?? null;
  const pIdx = players.findIndex(p => p.id === last.byPlayerId);
  if (pIdx === -1) return null;
  const r = last.revert;

  switch (r.type) {
    case 'warrior':
      deck.push({ ...board[r.boardIndex] });
      board[r.boardIndex] = { ...r.previousCard };
      break;
    case 'witch':
      board[r.boardIndex] = { ...r.previousCard };
      break;
    case 'alchemist': {
      const p = { ...players[pIdx], cards: players[pIdx].cards.map(c => ({ ...c })) };
      p.cards[r.cardIndex] = { ...r.previousCard };
      players[pIdx] = p;
      break;
    }
    case 'rogueDraw': {
      const p = { ...players[pIdx], cards: players[pIdx].cards.map(c => ({ ...c })) };
      if (p.cards.length) p.cards.pop();
      deck.push({ ...r.drawnCard });
      p.dndRoguePending = false;
      p.dndAbilityUsed = false;
      players[pIdx] = p;
      break;
    }
    case 'rogueDiscard': {
      const p = { ...players[pIdx], cards: players[pIdx].cards.map(c => ({ ...c })) };
      p.cards.splice(r.insertIndex, 0, { ...r.discardedCard });
      p.dndRoguePending = true;
      p.dndAbilityUsed = false;
      players[pIdx] = p;
      break;
    }
    case 'druid': {
      const p = { ...players[pIdx], cards: r.previousCards.map(c => ({ ...c })) };
      r.drawnCards.forEach(c => deck.push({ ...c }));
      p.dndAbilityUsed = false;
      players[pIdx] = p;
      break;
    }
    case 'necromancer': {
      const p = { ...players[pIdx], cards: players[pIdx].cards.map(c => ({ ...c })) };
      if (p.cards.length) p.cards.pop();
      dndBurns.push({ ...r.revivedCard });
      p.chips += r.chipsPaid;
      pot -= r.chipsPaid;
      p.dndAbilityUsed = false;
      players[pIdx] = p;
      break;
    }
    case 'summonerAdd':
      if (board.length) deck.push({ ...board.pop() });
      dndSummonedBoard6By = r.prevSummonedBoard6By ?? null;
      players[pIdx] = { ...players[pIdx], dndAbilityUsed: false };
      break;
    case 'summonerAdd7':
      if (board.length) deck.push({ ...board.pop() });
      players[pIdx] = { ...players[pIdx], dndAbilityUsed: false };
      break;
    default:
      return null;
  }

  if (!['rogueDraw', 'rogueDiscard', 'druid', 'necromancer', 'summonerAdd', 'summonerAdd7'].includes(r.type)) {
    players[pIdx] = { ...players[pIdx], dndAbilityUsed: false };
  }

  return { players, board, deck, pot, dndBurns, dndSummonedBoard6By };
};

const applyDndAbilityUpdate = (room, userId, payload = {}) => {
  // Способности не завершают ход: turnIndex и actedThisRound не меняются — после них нужен чек/колл/рейз/пас.
  if (!isDndPokerActive(room)) return { ok: false };
  if (['showdown', 'pineapple', 'diceKeep1', 'diceKeep2'].includes(room.phase)) return { ok: false };

  const myIndex = room.players.findIndex(p => p.id === userId);
  if (myIndex === -1) return { ok: false };
  if (room.turnIndex !== myIndex) return { ok: false, error: 'Способность только на вашем ходу' };
  const actingPlayer = room.players[myIndex];
  if (isPineappleDiscardPending(room, actingPlayer)) {
    return { ok: false, error: 'Сначала сбросьте карту (🍍 ананас) или пас' };
  }
  if (actingPlayer.dndRoguePending && payload.discardIndex == null) {
    return { ok: false, error: 'Сначала сбросьте лишнюю карту (🗡️ плут)' };
  }

  const updatedPlayers = cloneRoomPlayers(room.players);
  let board = (room.board || []).map(c => ({ ...c }));
  let deck = [...(room.deck || [])];
  let pot = room.pot;
  let dndBurns = [...(room.dndBurns || [])];
  let logs = room.logs;
  const me = updatedPlayers[myIndex];

  if (payload.action === 'monk') {
    if (me.dndClass !== 'monk' || me.dndAbilityUsed || me.folded) return { ok: false };
    const last = room.dndLastAbility;
    if (!last?.revert) return { ok: false, error: 'Нет способности для отмены' };
    if (last.byPlayerId === me.id) return { ok: false, error: 'Нельзя отменить свою способность' };
    const reverted = applyDndRevert(room, last);
    if (!reverted) return { ok: false, error: 'Не удалось отменить способность' };
    me.dndAbilityUsed = true;
    const finalPlayers = reverted.players.map(p => (
      p.id === me.id ? { ...p, dndAbilityUsed: true } : p
    ));
    return {
      ok: true,
      updates: {
        players: finalPlayers,
        board: reverted.board,
        deck: reverted.deck,
        pot: reverted.pot,
        dndBurns: reverted.dndBurns,
        dndSummonedBoard6By: reverted.dndSummonedBoard6By,
        dndLastAbility: null,
        logs: addLog(logs, `🧘 ${me.name} отменил способность ${last.byPlayerName}`)
      }
    };
  }

  if (payload.action === 'mimicPick') {
    if (me.dndClass !== 'mimic' || me.dndAbilityUsed || me.folded) return { ok: false };
    const mimicClass = payload.mimicClass;
    const tableClasses = [...new Set(room.players.map(p => p.dndClass).filter(c => c && c !== 'mimic'))];
    if (!mimicClass || !tableClasses.includes(mimicClass)) {
      return { ok: false, error: 'Выберите класс, который есть за столом' };
    }
    if (mimicClass === 'summoner' && !canSummonerSummon(room, userId)) {
      return { ok: false, error: 'Призывателя можно копировать только когда доступен призыв 6-й или 7-й карты' };
    }
    me.dndMimicClass = mimicClass;
    if (DND_PASSIVE_CLASSES.includes(mimicClass)) {
      me.dndAbilityUsed = true;
    }
    updatedPlayers[myIndex] = me;
    const mDef = getDndClass(mimicClass);
    return {
      ok: true,
      updates: {
        players: updatedPlayers,
        logs: addLog(logs, `🎭 ${me.name} копирует ${mDef.emoji} ${mDef.name}`)
      }
    };
  }

  const roleId = getPlayerDndRoleId(me);
  if (!roleId || me.dndAbilityUsed || me.folded) return { ok: false };
  if (['mage', 'bard', 'oracle', 'vampire', 'barbarian'].includes(roleId)) return { ok: false };

  let revert = null;
  let logMsg = '';

  switch (roleId) {
    case 'warrior': {
      const bi = payload.boardIndex;
      if (bi == null || bi < 0 || bi >= board.length || !deck.length) {
        return { ok: false, error: 'Выберите карту на столе' };
      }
      const previousCard = { ...board[bi] };
      const newCard = deck.pop();
      board[bi] = newCard;
      revert = { type: 'warrior', boardIndex: bi, previousCard };
      logMsg = `⚔️ ${me.name} (Воин) заменил общую карту`;
      break;
    }
    case 'rogue': {
      if (me.dndRoguePending && payload.discardIndex != null) {
        const di = payload.discardIndex;
        if (di < 0 || di >= me.cards.length) return { ok: false };
        const discardedCard = { ...me.cards[di] };
        me.cards = me.cards.filter((_, i) => i !== di);
        me.dndRoguePending = false;
        revert = { type: 'rogueDiscard', playerId: me.id, discardedCard, insertIndex: di };
        logMsg = `🗡️ ${me.name} (Плут) сбросил лишнюю карту`;
        break;
      }
      if (me.dndRoguePending) return { ok: false, error: 'Выберите карту для сброса' };
      if (!deck.length) return { ok: false, error: 'Колода пуста' };
      const drawnCard = deck.pop();
      me.cards.push(drawnCard);
      if (me.cards.length > 2) {
        me.dndRoguePending = true;
        updatedPlayers[myIndex] = me;
        return {
          ok: true,
          updates: {
            players: updatedPlayers,
            deck,
            dndLastAbility: makeDndLastAbility(me.id, me.name, 'rogue', {
              type: 'rogueDraw',
              playerId: me.id,
              drawnCard: { ...drawnCard }
            }),
            logs: addLog(logs, `🗡️ ${me.name} (Плут) взял карту — выберите сброс`)
          }
        };
      }
      revert = { type: 'rogueDraw', playerId: me.id, drawnCard: { ...drawnCard } };
      logMsg = `🗡️ ${me.name} (Плут) взял карту из колоды`;
      break;
    }
    case 'alchemist': {
      const ci = payload.cardIndex;
      const delta = payload.delta === -1 ? -1 : 1;
      if (ci == null || ci < 0 || ci >= me.cards.length) {
        return { ok: false, error: 'Выберите свою карту' };
      }
      const base = me.cards[ci].rankOverride || me.cards[ci].rank;
      if (!canShiftRank(base, delta)) {
        return { ok: false, error: delta > 0 ? 'Нельзя повысить туз' : 'Нельзя понизить двойку' };
      }
      const previousCard = { ...me.cards[ci] };
      me.cards[ci] = { ...me.cards[ci], rankOverride: shiftRank(base, delta) };
      revert = { type: 'alchemist', cardIndex: ci, previousCard };
      logMsg = `⚗️ ${me.name} (Алхимик) изменил карту ${base} → ${me.cards[ci].rankOverride}`;
      break;
    }
    case 'witch': {
      const bi = payload.boardIndex;
      const delta = payload.delta === -1 ? -1 : 1;
      if (bi == null || bi < 0 || bi >= board.length) {
        return { ok: false, error: 'Выберите карту на столе' };
      }
      const base = board[bi].rankOverride || board[bi].rank;
      if (!canShiftRank(base, delta)) {
        return { ok: false, error: delta > 0 ? 'Нельзя повысить туз' : 'Нельзя понизить двойку' };
      }
      const previousCard = { ...board[bi] };
      board[bi] = { ...board[bi], rankOverride: shiftRank(base, delta) };
      revert = { type: 'witch', boardIndex: bi, previousCard };
      logMsg = `🧹 ${me.name} (Ведьма) изменила карту на столе ${base} → ${board[bi].rankOverride}`;
      break;
    }
    case 'druid': {
      if (!deck.length) return { ok: false, error: 'Колода пуста' };
      const previousCards = me.cards.map(c => ({ ...c }));
      const drawnCards = [];
      if (payload.both) {
        for (let i = 0; i < me.cards.length && deck.length; i++) {
          drawnCards.push({ ...deck.pop() });
          me.cards[i] = drawnCards[drawnCards.length - 1];
        }
        logMsg = `🌿 ${me.name} (Друид) заменил обе карты`;
      } else {
        const ci = payload.cardIndex ?? 0;
        if (ci < 0 || ci >= me.cards.length) {
          return { ok: false, error: 'Выберите карту' };
        }
        const drawn = deck.pop();
        drawnCards.push({ ...drawn });
        me.cards[ci] = drawn;
        logMsg = `🌿 ${me.name} (Друид) заменил одну карту`;
      }
      revert = { type: 'druid', playerId: me.id, previousCards, drawnCards };
      break;
    }
    case 'necromancer': {
      if (!dndBurns.length) return { ok: false, error: 'Нет сожжённых карт для воскрешения' };
      const bb = getBlindLevels(room.blindStructure)[room.blindLevel || 0].bb;
      if (me.chips < bb) return { ok: false, error: `Нужно $${bb} (1 большой блайнд)` };
      const revivedCard = { ...dndBurns[dndBurns.length - 1] };
      me.chips -= bb;
      pot += bb;
      me.cards.push(dndBurns.pop());
      revert = { type: 'necromancer', playerId: me.id, chipsPaid: bb, revivedCard };
      logMsg = `💀 ${me.name} (Некромант) воскресил карту (−$${bb} в банк)`;
      break;
    }
    case 'summoner': {
      if (board.length === 5) {
        if (!deck.length) return { ok: false, error: 'Колода пуста' };
        board.push(deck.pop());
        logMsg = `✨ ${me.name} (Призыватель) выложил 6-ю общую карту`;
        me.dndAbilityUsed = true;
        updatedPlayers[myIndex] = me;
        return {
          ok: true,
          updates: {
            players: stampEliminationOnBust(updatedPlayers, room.handCount || 0),
            board,
            deck,
            pot,
            dndBurns,
            dndSummonedBoard6By: me.id,
            dndLastAbility: makeDndLastAbility(me.id, me.name, roleId, {
              type: 'summonerAdd',
              playerId: me.id,
              prevSummonedBoard6By: room.dndSummonedBoard6By ?? null
            }),
            logs: addLog(logs, logMsg)
          }
        };
      }
      if (board.length === 6) {
        if (!room.dndSummonedBoard6By || room.dndSummonedBoard6By === me.id) {
          return { ok: false, error: '7-ю карту можно выложить только если 6-ю уже выложил другой игрок' };
        }
        if (!deck.length) return { ok: false, error: 'Колода пуста' };
        board.push(deck.pop());
        revert = { type: 'summonerAdd7', playerId: me.id };
        logMsg = `✨ ${me.name} (Призыватель) выложил 7-ю общую карту`;
        break;
      }
      if (board.length < 5) return { ok: false, error: 'Нужны 5 общих карт на столе' };
      return { ok: false, error: 'На столе уже максимум карт' };
    }
    default:
      return { ok: false };
  }

  me.dndAbilityUsed = true;
  updatedPlayers[myIndex] = me;
  const dndLastAbility = revert
    ? makeDndLastAbility(me.id, me.name, roleId, revert)
    : null;

  const updates = {
    players: stampEliminationOnBust(updatedPlayers, room.handCount || 0),
    board,
    deck,
    pot,
    dndBurns,
    dndLastAbility,
    logs: addLog(logs, logMsg)
  };
  return { ok: true, updates };
};

// 1-е место — победитель (фишки > 0); далее по порядку вылета: позже вылетел = выше место
const rankPlayersForResults = (players) => [...players].sort((a, b) => {
  const aAlive = a.chips > 0;
  const bAlive = b.chips > 0;
  if (aAlive !== bAlive) return aAlive ? -1 : 1;
  if (aAlive && bAlive) return b.chips - a.chips;
  const aElim = a.eliminatedAt ?? Number.MAX_SAFE_INTEGER;
  const bElim = b.eliminatedAt ?? Number.MAX_SAFE_INTEGER;
  return bElim - aElim;
});

const TABLE_SEAT_COUNT = 8;
const DND_ROLE_LEFT_SEATS = new Set([1, 2, 3]);

const getFirstFreeSeat = (players) => {
  const taken = new Set(players.map(p => p.seatIndex).filter(s => typeof s === 'number'));
  for (let i = 0; i < TABLE_SEAT_COUNT; i++) if (!taken.has(i)) return i;
  return null;
};

const getPlayerSeatIndex = (player, players) => (
  typeof player.seatIndex === 'number' ? player.seatIndex : players.indexOf(player)
);

const getPlayerArrayIndexBySeat = (players, seatIndex) =>
  players.findIndex(p => getPlayerSeatIndex(p, players) === seatIndex);

/** Следующий занятый seat по часовой стрелке (0→1→…→7→0) */
const getNextSeatOccupied = (players, fromArrayIndex, shouldSkip) => {
  if (!players.length || fromArrayIndex < 0 || fromArrayIndex >= players.length) return -1;
  const fromSeat = getPlayerSeatIndex(players[fromArrayIndex], players);
  for (let step = 1; step <= TABLE_SEAT_COUNT; step++) {
    const seat = (fromSeat + step) % TABLE_SEAT_COUNT;
    const idx = getPlayerArrayIndexBySeat(players, seat);
    if (idx === -1) continue;
    if (!shouldSkip(players[idx])) return idx;
  }
  return -1;
};

const getFirstDealerIndex = (players) => {
  let bestIdx = 0;
  let bestSeat = TABLE_SEAT_COUNT;
  players.forEach((p, i) => {
    const s = getPlayerSeatIndex(p, players);
    if (s < bestSeat) {
      bestSeat = s;
      bestIdx = i;
    }
  });
  return bestIdx;
};

const getNextDealerIndex = (players, currentDealerIndex) =>
  getNextSeatOccupied(players, currentDealerIndex, () => false);

const getNextActivePlayer = (players, currentIndex) =>
  getNextSeatOccupied(players, currentIndex, p => p.folded || p.eliminated || p.chips === 0);

const canSummonerSummon = (room, playerId) => {
  const boardLen = room.board?.length || 0;
  if (boardLen === 5) return true;
  if (boardLen === 6) {
    const by = room.dndSummonedBoard6By;
    return Boolean(by && by !== playerId);
  }
  return false;
};

const getSeatConfig = (seatIndex, cardCount = 0) => {
  let style, cardsClass, cardsRotated = false, seatSide = 'bottom';
  const isSideSeat = seatIndex === 2 || seatIndex === 6;
  const useRotatedStack = isSideSeat && cardCount >= 4;

  switch (seatIndex) {
    case 0:
      style = { bottom: '0%', left: '50%', transform: 'translate(-50%, 0)' };
      cardsClass = "bottom-full left-1/2 -translate-x-1/2 mb-2";
      seatSide = 'bottom';
      break;
    case 1:
      style = { bottom: '0%', left: '20%', transform: 'translate(-50%, 0)' };
      cardsClass = "bottom-full left-1/2 -translate-x-1/2 mb-2";
      seatSide = 'bottom';
      break;
    case 2:
      style = { top: '50%', left: '0%', transform: 'translate(0, -50%)' };
      cardsClass = "left-full top-1/2 -translate-y-1/2 ml-1.5";
      cardsRotated = useRotatedStack;
      seatSide = 'left';
      break;
    case 3:
      style = { top: '8%', left: '20%', transform: 'translate(-50%, 0)' };
      cardsClass = "top-full left-1/2 -translate-x-1/2 mt-2";
      seatSide = 'top';
      break;
    case 4:
      style = { top: '8%', left: '50%', transform: 'translate(-50%, 0)' };
      cardsClass = "top-full left-1/2 -translate-x-1/2 mt-2";
      seatSide = 'top';
      break;
    case 5:
      style = { top: '8%', right: '20%', transform: 'translate(50%, 0)' };
      cardsClass = "top-full left-1/2 -translate-x-1/2 mt-2";
      seatSide = 'top';
      break;
    case 6:
      style = { top: '50%', right: '0%', transform: 'translate(0, -50%)' };
      cardsClass = "right-full top-1/2 -translate-y-1/2 mr-1.5";
      cardsRotated = useRotatedStack;
      seatSide = 'right';
      break;
    case 7:
      style = { bottom: '0%', right: '20%', transform: 'translate(50%, 0)' };
      cardsClass = "bottom-full left-1/2 -translate-x-1/2 mb-2";
      seatSide = 'bottom';
      break;
    default:
      style = {}; cardsClass = "";
  }
  return {
    style,
    cardsClass,
    cardsRotated,
    seatSide,
    infoAboveAvatar: seatSide === 'left' || seatSide === 'right',
    dndRoleOnLeft: DND_ROLE_LEFT_SEATS.has(seatIndex)
  };
};

const generateDeck = (chaosRule) => {
  let ranks = RANKS;
  if (chaosRule === 'aristocracy') ranks = ['J', 'Q', 'K', 'A'];
  else if (chaosRule === 'digital') ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10'];

  let deck = [];
  for (let s of SUITS) {
    for (let r of ranks) {
      deck.push({ suit: s, rank: r });
    }
  }
  if (chaosRule === 'matrix') {
    const single = deck.map(c => ({ ...c }));
    deck = [...single, ...single.map(c => ({ ...c })), ...single.map(c => ({ ...c }))];
  }
  if (chaosRule === 'wildJoker') {
    for (let i = 0; i < 4; i++) {
      deck.push({ suit: '🃏', rank: 'JOKER', isJoker: true });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

const isRed = (suit) => suit === '♥' || suit === '♦';
const isJokerCard = (c) => c?.rank === 'JOKER' || c?.isJoker;

const compareScoreArr = (a, b) => {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
};

const applyTrumpToEval = (result, trumpSuit) => {
  if (!trumpSuit || !result?.scoreArr?.length || !result.bestCards?.length) return result;
  const trumpIn = result.bestCards.filter(c => c.suit === trumpSuit).length;
  return { ...result, scoreArr: [result.scoreArr[0], trumpIn, ...result.scoreArr.slice(1)] };
};

const combinations5 = (cards) => {
  const n = cards.length;
  if (n === 0) return [];
  if (n <= 5) return [cards.slice()];
  const res = [];
  const dfs = (start, picked) => {
    if (picked.length === 5) {
      res.push(picked);
      return;
    }
    for (let i = start; i <= n - (5 - picked.length); i++) {
      dfs(i + 1, [...picked, cards[i]]);
    }
  };
  dfs(0, []);
  return res;
};

const ALL_RANK_VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const ALL_ASSIGNABLE_CARDS = (() => {
  const list = [];
  for (const s of SUITS) {
    for (const r of RANKS) list.push({ suit: s, rank: r });
  }
  return list;
})();

const solveWildcardCombo = (combo, evalOptions = {}) => {
  const jokers = combo.filter(isJokerCard);
  const fixed = combo.filter(c => !isJokerCard(c));
  const w = jokers.length;
  if (w === 0) return evaluate7Cards(fixed.length ? fixed : combo, 'normal', evalOptions);

  let best = { scoreArr: [-1], bestCards: [] };
  const tryEval = (filled) => {
    const r = evaluate7Cards(filled, 'normal', evalOptions);
    if (compareScoreArr(r.scoreArr, best.scoreArr) > 0) best = r;
  };

  if (w <= 2) {
    const assign = (idx, assigned) => {
      if (idx === w) {
        tryEval([...fixed, ...assigned]);
        return;
      }
      for (const c of ALL_ASSIGNABLE_CARDS) assign(idx + 1, [...assigned, c]);
    };
    assign(0, []);
    return best;
  }

  const getRankValue = (r) => {
    if (r === '10') return 10;
    const idx = "23456789_JQKA".indexOf(r);
    return idx !== -1 ? idx + 2 : 0;
  };
  const rankCounts = {};
  fixed.forEach(c => {
    const v = getRankValue(c.rank);
    rankCounts[v] = (rankCounts[v] || 0) + 1;
  });
  const vals = fixed.map(c => getRankValue(c.rank));

  const makeVirtual = (rankVal, suit, count) => {
    const rank = rankVal === 10 ? '10' : rankVal === 11 ? 'J' : rankVal === 12 ? 'Q' : rankVal === 13 ? 'K' : rankVal === 14 ? 'A' : String(rankVal);
    return Array.from({ length: count }, () => ({ suit, rank }));
  };

  for (const suit of SUITS) {
    const suitFixed = fixed.filter(c => c.suit === suit);
    const suitVals = suitFixed.map(c => getRankValue(c.rank));
    const unique = [...new Set(suitVals)].sort((a, b) => b - a);
    for (let high = 14; high >= 5; high--) {
      const need = [];
      for (let v = high; v >= high - 4; v--) {
        const needV = v === 1 ? 14 : v;
        if (!unique.includes(needV) && !vals.includes(needV)) need.push(needV);
      }
      if (need.length <= w) {
        const filled = [...fixed, ...need.map(v => makeVirtual(v, suit, 1)).flat()];
        while (filled.length < 5) filled.push(makeVirtual(high, suit, 1)[0]);
        tryEval(filled.slice(0, 5));
      }
    }
    if (suitFixed.length + w >= 5) {
      const filled = [...fixed, ...makeVirtual(14, suit, Math.max(0, 5 - fixed.length))];
      tryEval(filled.slice(0, 5));
    }
  }

  for (const rv of ALL_RANK_VALUES) {
    const have = rankCounts[rv] || 0;
    if (have + w >= 4) tryEval([...fixed, ...makeVirtual(rv, SUITS[0], 4 - have)].slice(0, 5));
    if (have + w >= 3) {
      for (const rv2 of ALL_RANK_VALUES) {
        if (rv2 === rv) continue;
        const have2 = rankCounts[rv2] || 0;
        if (have2 + w - Math.max(0, 3 - have) >= 2) {
          const extra = Math.max(0, 3 - have);
          const extra2 = Math.max(0, 2 - have2);
          const filled = [...fixed, ...makeVirtual(rv, SUITS[0], extra), ...makeVirtual(rv2, SUITS[1], extra2)];
          tryEval(filled.slice(0, 5));
        }
      }
    }
    if (have + w >= 3) tryEval([...fixed, ...makeVirtual(rv, SUITS[0], 3 - have)].slice(0, 5));
    if (have + w >= 2) tryEval([...fixed, ...makeVirtual(rv, SUITS[0], 2 - have)].slice(0, 5));
  }

  const kickers = [...vals].sort((a, b) => b - a);
  tryEval([...fixed, ...makeVirtual(kickers[0] || 14, SUITS[0], w)].slice(0, 5));

  return best.scoreArr[0] >= 0 ? best : evaluate7Cards(fixed, 'normal', evalOptions);
};

const evaluateWildJokerHand = (cards, evalOptions = {}) => {
  let best = { scoreArr: [0, 0], bestCards: [] };
  for (const sub of combinations5(cards)) {
    const r = solveWildcardCombo(sub, evalOptions);
    if (compareScoreArr(r.scoreArr, best.scoreArr) > 0) best = r;
  }
  return best;
};

const buildSidePots = (players) => {
  const contributions = players.map(p => ({
    id: p.id,
    total: p.totalBet || 0,
    folded: p.folded
  }));

  const levels = [...new Set(contributions.filter(c => c.total > 0).map(c => c.total))].sort((a, b) => a - b);
  const pots = [];
  let prevLevel = 0;

  for (const level of levels) {
    const layerSize = level - prevLevel;
    const contributors = contributions.filter(c => c.total >= level);
    const eligibleIds = contributors.filter(c => !c.folded).map(c => c.id);
    const potAmount = contributors.length * layerSize;

    if (potAmount > 0) {
      // Если в этом уровне нет eligible (все, кто туда внёс, сфолдили),
      // деньги «прилипают» к предыдущему пот-у. Чтобы не потерять, объединяем.
      if (eligibleIds.length === 0 && pots.length > 0) {
        pots[pots.length - 1].amount += potAmount;
      } else if (eligibleIds.length > 0) {
        pots.push({ amount: potAmount, eligibleIds });
      }
    }
    prevLevel = level;
  }
  return pots;
};

const isRoundOver = (players, highestBet, phase) => {
  if (phase === 'diceKeep1') {
    const inHand = players.filter(p => !p.folded && !p.eliminated && p.dice?.length === 5);
    return inHand.length > 0 && inHand.every(p => p.diceKeep1Done);
  }
  if (phase === 'diceKeep2') {
    const inHand = players.filter(p => !p.folded && !p.eliminated && p.dice?.length === 5);
    return inHand.length > 0 && inHand.every(p => p.diceKeep2Done);
  }
  if (phase === 'pineapple') {
    const inHand = players.filter(p => !p.folded && !p.eliminated && (p.cards?.length || 0) > 0);
    return inHand.length > 0 && inHand.every(p => p.pineappleDiscarded);
  }

  const notFolded = players.filter(p => !p.folded);
  if (notFolded.length <= 1) return true;

  const activePlayers = notFolded.filter(p => p.chips > 0);
  if (activePlayers.length === 0) return true;

  if (activePlayers.length === 1) {
    if (activePlayers[0].bet === highestBet) return true;
  }

  return notFolded.every(p =>
    p.chips === 0 || (p.actedThisRound && p.bet === highestBet)
  );
};

// Автоматический подсчет лучшей комбинации из всех карт игрока (2 в руке + 5 на столе, или больше для chaos-правил)
const evaluate7Cards = (cards, chaosRule, evalOptions = {}) => {
  if (!cards || cards.length === 0) return { scoreArr: [0, 0], bestCards: [] };
  if (chaosRule === 'wildJoker') return evaluateWildJokerHand(cards, evalOptions);
  const getRankValue = (r) => {
    if (r === '10') return 10;
    const idx = "23456789_JQKA".indexOf(r);
    return idx !== -1 ? idx + 2 : 0;
  };

  // === Razz: 5 самых низких уникальных рангов, A = 1, без пар/стритов/флешей ===
  if (chaosRule === 'razz') {
    const lowVal = (r) => (r === 'A' ? 1 : getRankValue(r));
    // Группируем карты по low-value, чтобы взять по 1 на ранг (пары не учитываются)
    const byVal = new Map();
    cards.forEach(c => {
      const v = lowVal(c.rank);
      if (!byVal.has(v)) byVal.set(v, c);
    });
    const uniqueAsc = [...byVal.keys()].sort((a, b) => a - b);
    const best5Vals = uniqueAsc.slice(0, 5);
    // Если карт меньше 5, добиваем максимумом (плохая рука)
    while (best5Vals.length < 5) best5Vals.push(99);
    const sortedDesc = [...best5Vals].sort((a, b) => b - a);
    const scoreArr = [0, ...sortedDesc];
    const bestCards = best5Vals.filter(v => v !== 99).map(v => byVal.get(v)).filter(Boolean);
    return { scoreArr, bestCards };
  }

  if (chaosRule === 'mutations') {
    return applyTrumpToEval(evaluateMutationsHand(cards), evalOptions.trumpSuit);
  }

  const vals = cards.map(c => getRankValue(c.rank)).sort((a, b) => b - a);
  const suits = cards.map(c => c.suit);

  const rankCounts = {};
  vals.forEach(v => rankCounts[v] = (rankCounts[v] || 0) + 1);
  const suitCounts = {};
  cards.forEach(c => {
    const key = getSuitGroup(c.suit, chaosRule);
    suitCounts[key] = (suitCounts[key] || 0) + 1;
  });

  let flushGroup = null;
  for (let key in suitCounts) {
    if (suitCounts[key] >= 5) flushGroup = key;
  }

  const flushPool = flushGroup
    ? cards.filter(c => getSuitGroup(c.suit, chaosRule) === flushGroup)
    : [];
  let flushVals = flushPool.length >= 5
    ? flushPool.map(c => getRankValue(c.rank)).sort((a, b) => b - a)
    : null;

  // gappy: стрит из 5 уникальных рангов в окне max-min <= 5 (один пропуск разрешён)
  const isGappy = chaosRule === 'gappy';
  const getStraightHigh = (uniqueValsArray) => {
    if (uniqueValsArray.length < 5) return 0;
    const maxGap = isGappy ? 5 : 4;
    for (let i = 0; i <= uniqueValsArray.length - 5; i++) {
      if (uniqueValsArray[i] - uniqueValsArray[i + 4] <= maxGap) return uniqueValsArray[i];
    }
    // wheel: A считается за 1
    if (uniqueValsArray.includes(14)) {
      const lowSet = [2, 3, 4, 5, 6].filter(v => uniqueValsArray.includes(v));
      if (isGappy && lowSet.length >= 4) return Math.max(...lowSet);
      if (!isGappy && [2, 3, 4, 5].every(v => uniqueValsArray.includes(v))) return 5;
    }
    return 0;
  };

  const uniqueVals = [...new Set(vals)];
  const straightHigh = getStraightHigh(uniqueVals);
  const sfHigh = flushVals ? getStraightHigh([...new Set(flushVals)]) : 0;

  const getGroups = (count) => Object.entries(rankCounts).filter(e => e[1] === count).map(e => Number(e[0])).sort((a, b) => b - a);
  const quads = getGroups(4);
  const trips = getGroups(3);
  const pairs = getGroups(2);

  let scoreArr;
  if (sfHigh) scoreArr = [8, sfHigh];
  else if (quads.length) scoreArr = [7, quads[0], vals.find(v => v !== quads[0])];
  else if (trips.length && (pairs.length || trips.length > 1)) scoreArr = [6, trips[0], trips.length > 1 ? trips[1] : pairs[0]];
  else if (flushVals) scoreArr = [5, ...flushVals.slice(0, 5)];
  else if (straightHigh) scoreArr = [4, straightHigh];
  else if (trips.length) scoreArr = [3, trips[0], ...vals.filter(v => v !== trips[0]).slice(0, 2)];
  else if (pairs.length >= 2) scoreArr = [2, pairs[0], pairs[1], vals.find(v => v !== pairs[0] && v !== pairs[1])];
  else if (pairs.length === 1) scoreArr = [1, pairs[0], ...vals.filter(v => v !== pairs[0]).slice(0, 3)];
  else scoreArr = [0, ...vals.slice(0, 5)];

  const getCardsByVal = (v) => cards.filter(c => getRankValue(c.rank) === v);

  // Подбирает 5 карт стрита по high (учитывает gappy-режим и wheel A-low)
  const collectStraightCards = (high, pool) => {
    const uniqueInPool = [...new Set(pool.map(c => getRankValue(c.rank)))].sort((a, b) => b - a);
    // wheel: A считается за 1
    const isWheel = (
      (high === 5 && [2, 3, 4, 5].every(v => uniqueInPool.includes(v)) && uniqueInPool.includes(14)) ||
      (isGappy && high <= 6 && uniqueInPool.includes(14) && [2, 3, 4, 5, 6].filter(v => v <= high && uniqueInPool.includes(v)).length >= 4)
    );
    if (isWheel) {
      const lows = [2, 3, 4, 5, 6].filter(v => v <= high && uniqueInPool.includes(v)).slice(-4);
      const ace = pool.find(c => getRankValue(c.rank) === 14);
      const result = [ace, ...lows.map(v => pool.find(c => getRankValue(c.rank) === v))];
      return result.filter(Boolean);
    }
    const minBound = high - (isGappy ? 5 : 4);
    const window = uniqueInPool.filter(v => v <= high && v >= minBound).slice(0, 5);
    return window.map(v => pool.find(c => getRankValue(c.rank) === v)).filter(Boolean);
  };

  const getBest5Cards = () => {
    const type = scoreArr[0];
    if (type === 8) {
      return collectStraightCards(scoreArr[1], flushPool);
    }
    if (type === 7) return [...getCardsByVal(scoreArr[1]).slice(0, 4), getCardsByVal(scoreArr[2])[0]];
    if (type === 6) return [...getCardsByVal(scoreArr[1]).slice(0, 3), ...getCardsByVal(scoreArr[2]).slice(0, 2)];
    if (type === 5) return [...flushPool].sort((a, b) => getRankValue(b.rank) - getRankValue(a.rank)).slice(0, 5);
    if (type === 4) return collectStraightCards(scoreArr[1], cards);
    if (type === 3) return [...getCardsByVal(scoreArr[1]).slice(0, 3), getCardsByVal(scoreArr[2])[0], getCardsByVal(scoreArr[3])[0]];
    if (type === 2) return [...getCardsByVal(scoreArr[1]).slice(0, 2), ...getCardsByVal(scoreArr[2]).slice(0, 2), getCardsByVal(scoreArr[3])[0]];
    if (type === 1) return [...getCardsByVal(scoreArr[1]).slice(0, 2), getCardsByVal(scoreArr[2])[0], getCardsByVal(scoreArr[3])[0], getCardsByVal(scoreArr[4])[0]];
    return scoreArr.slice(1, 6).map(v => getCardsByVal(v)[0]);
  };

  return applyTrumpToEval({ scoreArr, bestCards: getBest5Cards().filter(Boolean) }, evalOptions.trumpSuit);
};

const evaluateMutationsHand = (cards) => {
  const getRankValue = (r) => {
    if (r === '10') return 10;
    const idx = "23456789_JQKA".indexOf(r);
    return idx !== -1 ? idx + 2 : 0;
  };
  const vals = cards.map(c => getRankValue(c.rank)).sort((a, b) => b - a);
  const rankCounts = {};
  vals.forEach(v => rankCounts[v] = (rankCounts[v] || 0) + 1);
  const suitCounts = {};
  cards.forEach(c => {
    const key = getSuitGroup(c.suit, 'mutations');
    suitCounts[key] = (suitCounts[key] || 0) + 1;
  });
  let flushGroup = null;
  for (let key in suitCounts) {
    if (suitCounts[key] >= 5) flushGroup = key;
  }
  const flushPool = flushGroup
    ? cards.filter(c => getSuitGroup(c.suit, 'mutations') === flushGroup)
    : [];
  const flushVals = flushPool.length >= 5
    ? flushPool.map(c => getRankValue(c.rank)).sort((a, b) => b - a)
    : null;

  const getStraightHighN = (uniqueValsDesc, n) => {
    if (uniqueValsDesc.length < n) return 0;
    for (let i = 0; i <= uniqueValsDesc.length - n; i++) {
      if (uniqueValsDesc[i] - uniqueValsDesc[i + n - 1] === n - 1) return uniqueValsDesc[i];
    }
    if (n === 4 && uniqueValsDesc.includes(14) && [2, 3, 4, 5].every(v => uniqueValsDesc.includes(v))) return 5;
    if (n === 5 && uniqueValsDesc.includes(14) && [2, 3, 4, 5].every(v => uniqueValsDesc.includes(v))) return 5;
    return 0;
  };

  const uniqueVals = [...new Set(vals)];
  const straightHigh = getStraightHighN(uniqueVals, 5);
  const straight4High = !straightHigh ? getStraightHighN(uniqueVals, 4) : 0;
  const sfHigh = flushVals ? getStraightHighN([...new Set(flushVals)], 5) : 0;

  const getGroups = (count) => Object.entries(rankCounts).filter(e => e[1] === count).map(e => Number(e[0])).sort((a, b) => b - a);
  const quads = getGroups(4);
  const trips = getGroups(3);
  const pairs = getGroups(2);
  const getCardsByVal = (v) => cards.filter(c => getRankValue(c.rank) === v);

  const collectStraightCardsN = (high, pool, n) => {
    const uniqueInPool = [...new Set(pool.map(c => getRankValue(c.rank)))].sort((a, b) => b - a);
    if (n === 4 && high === 5 && uniqueInPool.includes(14) && [2, 3, 4, 5].every(v => uniqueInPool.includes(v))) {
      const ace = pool.find(c => getRankValue(c.rank) === 14);
      const lows = [2, 3, 4, 5].map(v => pool.find(c => getRankValue(c.rank) === v));
      return [ace, ...lows].filter(Boolean);
    }
    if (n === 5 && high === 5 && uniqueInPool.includes(14) && [2, 3, 4, 5].every(v => uniqueInPool.includes(v))) {
      const ace = pool.find(c => getRankValue(c.rank) === 14);
      const lows = [2, 3, 4, 5].map(v => pool.find(c => getRankValue(c.rank) === v));
      return [ace, ...lows].filter(Boolean);
    }
    const minBound = high - (n - 1);
    return uniqueInPool
      .filter(v => v <= high && v >= minBound)
      .slice(0, n)
      .map(v => pool.find(c => getRankValue(c.rank) === v))
      .filter(Boolean);
  };

  let flush4Cards = null;
  if (!flushVals) {
    for (let key in suitCounts) {
      if (suitCounts[key] === 4) {
        flush4Cards = cards
          .filter(c => getSuitGroup(c.suit, 'mutations') === key)
          .sort((a, b) => getRankValue(b.rank) - getRankValue(a.rank));
        break;
      }
    }
  }

  let scoreArr;
  if (sfHigh) scoreArr = [8, sfHigh];
  else if (trips.length >= 2) scoreArr = [26, trips[0], trips[1]];
  else if (quads.length) scoreArr = [7, quads[0], vals.find(v => v !== quads[0])];
  else if (pairs.length >= 3) scoreArr = [25, pairs[0], pairs[1], pairs[2]];
  else if (trips.length && (pairs.length || trips.length > 1)) scoreArr = [6, trips[0], trips.length > 1 ? trips[1] : pairs[0]];
  else if (flushVals) scoreArr = [5, ...flushVals.slice(0, 5)];
  else if (straightHigh) scoreArr = [4, straightHigh];
  else if (trips.length === 1) scoreArr = [3, trips[0], ...vals.filter(v => v !== trips[0]).slice(0, 2)];
  else if (straight4High) scoreArr = [23, straight4High];
  else if (flush4Cards) scoreArr = [22, ...flush4Cards.map(c => getRankValue(c.rank))];
  else if (pairs.length >= 2) scoreArr = [2, pairs[0], pairs[1], vals.find(v => v !== pairs[0] && v !== pairs[1])];
  else if (pairs.length === 1) scoreArr = [1, pairs[0], ...vals.filter(v => v !== pairs[0]).slice(0, 3)];
  else scoreArr = [0, ...vals.slice(0, 5)];

  const type = scoreArr[0];
  let bestCards = [];
  if (type === 8) bestCards = collectStraightCardsN(scoreArr[1], flushPool, 5);
  else if (type === 26) bestCards = [...getCardsByVal(scoreArr[1]).slice(0, 3), ...getCardsByVal(scoreArr[2]).slice(0, 3)];
  else if (type === 7) bestCards = [...getCardsByVal(scoreArr[1]).slice(0, 4), getCardsByVal(scoreArr[2])[0]];
  else if (type === 25) bestCards = [1, 2, 3].flatMap(pi => getCardsByVal(scoreArr[pi]).slice(0, 2));
  else if (type === 6) bestCards = [...getCardsByVal(scoreArr[1]).slice(0, 3), ...getCardsByVal(scoreArr[2]).slice(0, 2)];
  else if (type === 5) bestCards = [...flushPool].sort((a, b) => getRankValue(b.rank) - getRankValue(a.rank)).slice(0, 5);
  else if (type === 4) bestCards = collectStraightCardsN(scoreArr[1], cards, 5);
  else if (type === 3) bestCards = [...getCardsByVal(scoreArr[1]).slice(0, 3), getCardsByVal(scoreArr[2])[0], getCardsByVal(scoreArr[3])[0]];
  else if (type === 23) bestCards = collectStraightCardsN(scoreArr[1], cards, 4);
  else if (type === 22) bestCards = flush4Cards || [];
  else if (type === 2) bestCards = [...getCardsByVal(scoreArr[1]).slice(0, 2), ...getCardsByVal(scoreArr[2]).slice(0, 2), getCardsByVal(scoreArr[3])[0]];
  else if (type === 1) bestCards = [...getCardsByVal(scoreArr[1]).slice(0, 2), getCardsByVal(scoreArr[2])[0], getCardsByVal(scoreArr[3])[0], getCardsByVal(scoreArr[4])[0]];
  else bestCards = scoreArr.slice(1, 6).map(v => getCardsByVal(v)[0]);

  return { scoreArr, bestCards: bestCards.filter(Boolean) };
};

const ErrorAlert = ({ errorMsg, setErrorMsg }) => {
  if (!errorMsg) return null;
  return (
    <div className="fixed top-16 left-1/2 transform -translate-x-1/2 bg-red-900/90 text-red-100 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 z-[80] backdrop-blur-sm border border-red-500">
      <AlertCircle size={20} />
      <span>{errorMsg}</span>
      <button onClick={() => setErrorMsg('')} className="ml-4 text-red-300 hover:text-white">&times;</button>
    </div>
  );
};

const DIE_PIP_LAYOUT = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]]
};

const DiceFace = ({ value, held = false, onClick, highlight = false, size = 'md' }) => {
  const pips = DIE_PIP_LAYOUT[value] || [];
  const sz = size === 'sm' ? 'w-10 h-10' : 'w-12 h-16 sm:w-14 sm:h-14';
  const pipSz = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2 sm:w-2.5 sm:h-2.5';
  const inner = (
    <div className={`${sz} bg-white rounded-lg border-2 shadow-md grid grid-cols-3 grid-rows-3 p-1 sm:p-1.5 gap-0.5 transition-all ${held ? 'border-amber-400 ring-2 ring-amber-400/60' : 'border-zinc-300'} ${highlight ? 'ring-2 ring-yellow-400 shadow-[0_0_12px_rgba(250,204,21,0.8)]' : ''}`}>
      {pips.map(([r, c], i) => (
        <div key={i} className={`${pipSz} rounded-full bg-zinc-900`} style={{ gridRow: r + 1, gridColumn: c + 1 }} />
      ))}
    </div>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="rounded-lg hover:scale-105 active:scale-95 transition-transform">
        {inner}
      </button>
    );
  }
  return inner;
};

const MiniDice = ({ value, dimmed = false }) => (
  <div className={`w-8 h-8 bg-white rounded border border-zinc-300 flex items-center justify-center text-sm font-bold text-zinc-900 shadow-sm ${dimmed ? 'opacity-30 grayscale' : ''}`}>
    {value}
  </div>
);

const CARD_SIZE_CLASS = 'card-size';

const CARD_SCALE_STORAGE_KEY = 'chaospoker-card-scale';
const CARD_SCALE_DEFAULT = 100;
const CARD_SCALE_MIN = 70;
const CARD_SCALE_MAX = 150;

const readStoredCardScale = () => {
  try {
    const v = parseInt(localStorage.getItem(CARD_SCALE_STORAGE_KEY), 10);
    if (Number.isFinite(v)) return Math.min(CARD_SCALE_MAX, Math.max(CARD_SCALE_MIN, v));
  } catch (_) { /* ignore */ }
  return CARD_SCALE_DEFAULT;
};

const getCardScaleCssVars = (percent) => {
  const s = percent / 100;
  return {
    '--card-w': `${3.6 * s}rem`,
    '--card-h': `${4.8 * s}rem`,
    '--card-w-sm': `${4.8 * s}rem`,
    '--card-h-sm': `${7.2 * s}rem`,
  };
};

const spriteLoadCache = new Set();

const preloadSpriteUrl = (url, onReady) => {
  if (!url || spriteLoadCache.has(url)) {
    onReady?.();
    return;
  }
  const img = new Image();
  img.onload = () => {
    spriteLoadCache.add(url);
    onReady?.();
  };
  img.onerror = () => onReady?.();
  img.src = url;
};

const StandardCardFace = ({ suit, rank, className = '', fill = false }) => {
  const sizeClass = fill ? 'w-full h-full' : CARD_SIZE_CLASS;
  const isJoker = rank === 'JOKER' || suit === '🃏';
  if (isJoker) {
    return (
      <div className={`${sizeClass} bg-gradient-to-br from-fuchsia-600 to-purple-800 rounded border-2 border-yellow-300 shadow-md flex flex-col items-center justify-center text-yellow-200 select-none ${className}`}>
        <div className="text-2xl sm:text-4xl leading-none">🤡</div>
        <div className="text-[8px] sm:text-[10px] font-bold uppercase mt-0.5">Joker</div>
      </div>
    );
  }
  const colorClass = isRed(suit) ? 'text-red-600' : 'text-zinc-900';
  return (
    <div className={`${sizeClass} bg-white rounded border border-zinc-300 shadow-md flex flex-col justify-between p-1 sm:p-2 select-none ${colorClass} ${className}`}>
      <div className="text-xs sm:text-lg font-bold leading-none h-3 sm:h-4 flex items-start">{rank}</div>
      <div className="text-xl sm:text-3xl text-center flex-grow flex items-center justify-center leading-none">{suit}</div>
      <div className="text-xs sm:text-lg font-bold rotate-180 leading-none h-3 sm:h-4 flex items-start">{rank}</div>
    </div>
  );
};

const MiniCard = ({ rank, suit, dimmed }) => {
  const colorClass = isRed(suit) ? 'text-red-600' : 'text-zinc-900';
  return (
    <div className={`w-8 h-12 shrink-0 bg-white rounded border border-zinc-300 flex flex-col items-center justify-center text-sm font-bold shadow-sm ${colorClass} ${dimmed ? 'opacity-30 grayscale' : ''}`}>
      <div className="leading-none">{rank}</div>
      <div className="leading-none text-lg">{suit}</div>
    </div>
  );
};

const DND_ICON_PX = 45;

const DndRoleIcon = ({ roleId, size = 'md', className = '' }) => {
  const def = getDndClass(roleId);
  if (!def?.icon) return null;
  const px = size === 'sm' ? 32 : DND_ICON_PX;
  const isLich = roleId === 'lich';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border-2 shadow-lg shrink-0 ${isLich ? 'border-zinc-400' : 'border-white/25'} ${className}`}
      style={{ backgroundColor: def.bg, width: px, height: px, padding: size === 'sm' ? 4 : 6 }}
    >
      <img src={def.icon} alt={def.name} className="w-full h-full object-contain drop-shadow-sm" draggable={false} />
    </span>
  );
};

const DndPlayerRole = ({ roleId, mimicClass, side = 'right' }) => {
  const def = getDndClass(roleId);
  if (!def) return null;
  const mimicDef = roleId === 'mimic' && mimicClass ? getDndClass(mimicClass) : null;
  const desc = mimicDef ? `${mimicDef.desc} (копия ${mimicDef.name})` : def.desc;
  const title = mimicDef ? `${def.name} → ${mimicDef.name}` : def.name;
  const textOnLight = roleId === 'lich';
  return (
    <div className={`flex flex-row items-start gap-1.5 shrink-0 pointer-events-none z-20 ${side === 'left' ? 'flex-row-reverse' : ''}`}>
      <DndRoleIcon roleId={roleId} />
      <div
        className={`rounded-lg border shadow-xl backdrop-blur-sm px-2 py-1 flex flex-col gap-0.5 w-max max-w-[min(90vw,420px)] ${textOnLight ? 'border-zinc-400/50' : 'border-white/15'}`}
        style={{ backgroundColor: `${def.bg}ee` }}
      >
        <span className={`text-xs font-bold leading-tight drop-shadow ${textOnLight ? 'text-zinc-900' : 'text-white'}`}>
          {title}
        </span>
        <span className={`text-xs leading-snug ${textOnLight ? 'text-zinc-800' : 'text-white/90'}`}>
          {desc}
        </span>
      </div>
    </div>
  );
};

const PlayingCard = ({
  suit, rank, hidden = false, highlight = false, highlightBlue = false, index = 0,
  deckId = 'standard', animateDeal = true, dealSeed = 0,
  peekId = null, onPeekChange = null, stackOrder = 0,
}) => {
  const delay = index * 100;
  const highlightClass = highlightBlue
    ? 'ring-2 ring-cyan-400 shadow-[0_0_15px_rgba(34,211,238,1)] z-50 scale-105'
    : highlight ? 'ring-2 ring-yellow-400 shadow-[0_0_15px_rgba(250,204,21,1)] z-50 scale-105' : '';
  const isJoker = rank === 'JOKER' || suit === '🃏';
  const faceSuit = isJoker ? '🃏' : suit;
  const faceRank = isJoker ? 'JOKER' : rank;
  const spriteStyle = getCardSpriteStyle(deckId, faceSuit, faceRank);
  const deck = getCardDeck(deckId);
  const overlayUrl = isJoker && deck.jokerUrl ? deck.jokerUrl : deck.spriteUrl;
  const [spriteReady, setSpriteReady] = React.useState(() => (
    !overlayUrl || spriteLoadCache.has(overlayUrl)
  ));
  const [dealAnimating, setDealAnimating] = React.useState(false);
  const [showStandard, setShowStandard] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const canPeekSprite = !hidden && spriteStyle;

  React.useEffect(() => {
    setShowStandard(false);
  }, [dealSeed, suit, rank, hidden]);

  React.useEffect(() => {
    if (!overlayUrl) return;
    if (spriteLoadCache.has(overlayUrl)) {
      setSpriteReady(true);
      return;
    }
    preloadSpriteUrl(overlayUrl, () => setSpriteReady(true));
  }, [overlayUrl]);

  React.useEffect(() => {
    if (!animateDeal) {
      setDealAnimating(false);
      return;
    }
    setDealAnimating(true);
    const t = setTimeout(() => setDealAnimating(false), 400 + delay);
    return () => clearTimeout(t);
  }, [animateDeal, delay, dealSeed]);

  const handleContextMenu = (e) => {
    if (!canPeekSprite) return;
    e.preventDefault();
    e.stopPropagation();
    setShowStandard(v => !v);
  };

  const animClass = dealAnimating ? 'animate-[deal_0.4s_cubic-bezier(0.175,0.885,0.32,1.275)_both]' : '';
  const animStyle = dealAnimating ? { animationDelay: `${delay}ms` } : undefined;

  const cardInner = (
    <div
      className={`${CARD_SIZE_CLASS} relative rounded border shadow-md overflow-hidden select-none transition-all duration-300 ${hidden ? 'border-white' : 'border-zinc-300'} ${highlightClass}`}
    >
      {!hidden && (
        <>
          <div className="absolute inset-0">
            <StandardCardFace suit={faceSuit} rank={faceRank} fill className="!shadow-none !border-0 !rounded-none" />
          </div>
          {spriteStyle && (
            <div
              className={`absolute inset-0 transition-opacity duration-150 pointer-events-none ${showStandard || !spriteReady ? 'opacity-0' : 'opacity-100'}`}
              style={spriteStyle}
            />
          )}
        </>
      )}
      {hidden && (
        <div
          className="absolute inset-0 bg-red-700 flex items-center justify-center"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(255,255,255,0.5) 5px, rgba(255,255,255,0.5) 6px), repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(255,255,255,0.5) 5px, rgba(255,255,255,0.5) 6px)' }}
        >
          <div className="absolute inset-1 border-2 border-red-800/50 rounded-sm pointer-events-none"></div>
        </div>
      )}
    </div>
  );

  const hoverZoom = !hidden ? (
    <div
      className={`${CARD_SIZE_CLASS} relative inline-block shrink-0 overflow-visible`}
      style={{ zIndex: hovered ? 100 + stackOrder : stackOrder }}
      onMouseEnter={() => {
        setHovered(true);
        if (peekId) onPeekChange?.(peekId);
      }}
      onMouseLeave={() => {
        setHovered(false);
        if (peekId) onPeekChange?.(null, peekId);
      }}
      onContextMenu={canPeekSprite ? handleContextMenu : undefined}
    >
      <div
        className={`${CARD_SIZE_CLASS} origin-center transition-transform duration-200 ease-out pointer-events-none ${hovered ? 'scale-[3]' : 'scale-100'}`}
      >
        {cardInner}
      </div>
    </div>
  ) : cardInner;

  if (dealAnimating) {
    return <div className={animClass} style={animStyle}>{hoverZoom}</div>;
  }
  return hoverZoom;
};

const playTurnSound = () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1000, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  } catch (e) { }
};

const playHotPotatoTick = (secondsLeft) => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const urgent = secondsLeft <= 2;
    osc.type = urgent ? 'square' : 'sine';
    osc.frequency.setValueAtTime(urgent ? 880 : 440, ctx.currentTime);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(urgent ? 0.35 : 0.2, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + (urgent ? 0.15 : 0.1));
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + (urgent ? 0.15 : 0.1));
  } catch (e) { }
};

const playTurnAlarmOnce = () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    [0, 0.35].forEach(offset => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'square';
      osc.frequency.setValueAtTime(784, ctx.currentTime + offset);
      gain.gain.setValueAtTime(0, ctx.currentTime + offset);
      gain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + offset + 0.28);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.28);
    });
  } catch (e) { }
};

// Порядок силы комбинаций в режиме «Мутации» (для сравнения scoreStr)
const MUTATION_TYPE_RANK = {
  8: 12, 26: 11, 7: 10, 25: 9, 6: 8, 5: 7, 4: 6, 3: 5, 23: 4, 22: 3, 2: 2, 1: 1, 0: 0
};

const buildScoreStr = (scoreArr, chaosRule) => {
  const head = chaosRule === 'mutations'
    ? (MUTATION_TYPE_RANK[scoreArr[0]] ?? scoreArr[0])
    : scoreArr[0];
  return [head, ...scoreArr.slice(1)].map(n => Number(n).toString(16).padStart(2, '0')).join('');
};

const AVATAR_POPUP_POSITION = {
  below: 'left-1/2 -translate-x-1/2 top-[calc(100%+12px)]',
  above: 'left-1/2 -translate-x-1/2 bottom-[calc(100%+12px)]',
  right: 'left-[calc(100%+12px)] top-1/2 -translate-y-1/2',
  left: 'right-[calc(100%+12px)] top-1/2 -translate-y-1/2',
};

const getAvatarPopupPlacement = (seatSide) => {
  if (seatSide === 'top') return AVATAR_POPUP_POSITION.below;
  if (seatSide === 'left') return AVATAR_POPUP_POSITION.right;
  if (seatSide === 'right') return AVATAR_POPUP_POSITION.left;
  return AVATAR_POPUP_POSITION.above;
};

const AvatarHoverPreview = ({ avatarUrl, name, seatSide, borderClass, onHoverChange }) => (
  <div className="relative mb-1 shrink-0">
    <button
      type="button"
      className="group relative block rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
      aria-label={`Аватар ${name}`}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      onFocus={() => onHoverChange?.(true)}
      onBlur={() => onHoverChange?.(false)}
    >
      <img
        src={avatarUrl}
        alt=""
        className={`w-10 h-10 rounded-full object-cover border-2 ${borderClass} bg-zinc-800`}
      />
      <div
        className={`pointer-events-none absolute ${getAvatarPopupPlacement(seatSide)} z-[200] opacity-0 invisible scale-95 group-hover:opacity-100 group-hover:visible group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:visible group-focus-visible:scale-100 transition-all duration-200 ease-out`}
      >
        <div className="rounded-2xl border-2 border-zinc-500 bg-zinc-900 p-1.5 shadow-2xl shadow-black/80">
          <img
            src={avatarUrl}
            alt=""
            className="rounded-xl block max-h-[33vh] max-w-[33vh] w-auto h-auto object-contain"
          />
        </div>
      </div>
    </button>
  </div>
);

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // App State
  const [view, setView] = useState('menu'); // menu, game
  const [roomId, setRoomId] = useState('');
  const [joinIdInput, setJoinIdInput] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [avatarInput, setAvatarInput] = useState('');
  const prevTurnRef = React.useRef(-1);

  // Game State
  const [roomData, setRoomData] = useState(null);
  const [raiseAmount, setRaiseAmount] = useState(0);
  const [showLog, setShowLog] = useState(false);
  const [showRankings, setShowRankings] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [chaosBanner, setChaosBanner] = useState(null);
  const [chaosBannerClosing, setChaosBannerClosing] = useState(false);
  const [hotPotatoSeconds, setHotPotatoSeconds] = useState(0);
  const [dndPickMode, setDndPickMode] = useState(null);
  const [dndRankDelta, setDndRankDelta] = useState(1);
  const [dndRoleBanner, setDndRoleBanner] = useState(null);
  const [dndRoleBannerClosing, setDndRoleBannerClosing] = useState(false);
  const [localDiceHeld, setLocalDiceHeld] = useState([false, false, false, false, false]);
  const [pineappleDiscardedLocal, setPineappleDiscardedLocal] = useState(false);
  const [cardScale, setCardScale] = useState(readStoredCardScale);
  const [showCardSettings, setShowCardSettings] = useState(false);
  const [cardPeekId, setCardPeekId] = useState(null);
  const [avatarHoverSeat, setAvatarHoverSeat] = useState(null);
  const handleCardPeekChange = useCallback((id, peekId) => {
    if (id) {
      setCardPeekId(id);
      return;
    }
    setCardPeekId(prev => (prev === peekId ? null : prev));
  }, []);
  const pineappleDiscardedLocalRef = React.useRef(false);
  const dicePhaseKeyRef = React.useRef('');
  const prevChaosRuleRef = React.useRef(null);
  const prevDndRoleRef = React.useRef(null);
  const dndRoleBannerAutoTimerRef = React.useRef(null);
  const dndRoleBannerCloseTimerRef = React.useRef(null);
  const chaosBannerAutoTimerRef = React.useRef(null);
  const chaosBannerCloseTimerRef = React.useRef(null);

  const closeChaosBanner = useCallback(() => {
    // Уже идёт закрытие — не повторяем
    if (chaosBannerCloseTimerRef.current) return;
    // Отменяем авто-закрытие на 5 сек, если оно ещё ждёт
    if (chaosBannerAutoTimerRef.current) {
      clearTimeout(chaosBannerAutoTimerRef.current);
      chaosBannerAutoTimerRef.current = null;
    }
    setChaosBannerClosing(true);
    chaosBannerCloseTimerRef.current = setTimeout(() => {
      setChaosBanner(null);
      setChaosBannerClosing(false);
      chaosBannerCloseTimerRef.current = null;
    }, 400);
  }, []);

  // Глобальные стили: кастомный скроллбар + общие анимации
  useEffect(() => {
    const style = document.createElement('style');
    style.id = 'chaospoker-global-styles';
    style.textContent = `
      /* Кастомная полоса прокрутки — в цвет сукна стола (emerald) */
      *::-webkit-scrollbar {
        width: 10px;
        height: 10px;
      }
      *::-webkit-scrollbar-track {
        background: rgba(6, 78, 59, 0.25);
        border-radius: 6px;
      }
      *::-webkit-scrollbar-thumb {
        background: linear-gradient(180deg, #047857 0%, #065f46 100%);
        border-radius: 6px;
        border: 2px solid rgba(6, 78, 59, 0.25);
        background-clip: padding-box;
        box-shadow: inset 0 0 4px rgba(0, 0, 0, 0.3);
      }
      *::-webkit-scrollbar-thumb:hover {
        background: linear-gradient(180deg, #059669 0%, #047857 100%);
        background-clip: padding-box;
        border: 2px solid rgba(6, 78, 59, 0.25);
      }
      *::-webkit-scrollbar-thumb:active {
        background: linear-gradient(180deg, #10b981 0%, #059669 100%);
        background-clip: padding-box;
        border: 2px solid rgba(6, 78, 59, 0.25);
      }
      *::-webkit-scrollbar-corner {
        background: transparent;
      }
      /* Firefox */
      * {
        scrollbar-width: thin;
        scrollbar-color: #047857 rgba(6, 78, 59, 0.25);
      }
      /* Усиленный вариант для логов/панелей — более яркий emerald */
      .custom-scrollbar::-webkit-scrollbar-thumb {
        background: linear-gradient(180deg, #059669 0%, #047857 100%);
        background-clip: padding-box;
        border: 2px solid rgba(6, 78, 59, 0.3);
      }
      .custom-scrollbar::-webkit-scrollbar-thumb:hover {
        background: linear-gradient(180deg, #10b981 0%, #059669 100%);
        background-clip: padding-box;
        border: 2px solid rgba(6, 78, 59, 0.3);
      }
      .custom-scrollbar {
        scrollbar-color: #059669 rgba(6, 78, 59, 0.3);
      }
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes deal {
        0% { transform: scale(0.5) translateY(-50px); opacity: 0; }
        100% { transform: scale(1) translateY(0); opacity: 1; }
      }
      .card-size {
        width: var(--card-w, 3.6rem);
        height: var(--card-h, 4.8rem);
        flex-shrink: 0;
      }
      @media (min-width: 640px) {
        .card-size {
          width: var(--card-w-sm, 4.8rem);
          height: var(--card-h-sm, 7.2rem);
        }
      }
      @keyframes chaosEnter {
        0% { transform: scale(0.5); opacity: 0; }
        60% { transform: scale(1.05); opacity: 1; }
        100% { transform: scale(1); opacity: 1; }
      }
      @keyframes chaosExit {
        from { transform: scale(1); opacity: 1; }
        to { transform: scale(0.88); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
    return () => {
      const existing = document.getElementById('chaospoker-global-styles');
      if (existing) existing.remove();
    };
  }, []);

  useEffect(() => {
    CARD_DECK_IDS.forEach(id => {
      const deck = getCardDeck(id);
      if (deck.spriteUrl) preloadSpriteUrl(deck.spriteUrl);
      if (deck.jokerUrl) preloadSpriteUrl(deck.jokerUrl);
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CARD_SCALE_STORAGE_KEY, String(cardScale));
    } catch (_) { /* ignore */ }
  }, [cardScale]);

  // Показываем баннер при появлении/смене активного правила Хаос Мода (включая первую раздачу)
  useEffect(() => {
    if (!roomData) {
      prevChaosRuleRef.current = null;
      setChaosBanner(null);
      setChaosBannerClosing(false);
      if (chaosBannerAutoTimerRef.current) {
        clearTimeout(chaosBannerAutoTimerRef.current);
        chaosBannerAutoTimerRef.current = null;
      }
      if (chaosBannerCloseTimerRef.current) {
        clearTimeout(chaosBannerCloseTimerRef.current);
        chaosBannerCloseTimerRef.current = null;
      }
      return;
    }
    const rule = roomData.chaosCurrentRule;
    if (rule && prevChaosRuleRef.current !== rule) {
      prevChaosRuleRef.current = rule;
      if (chaosBannerAutoTimerRef.current) clearTimeout(chaosBannerAutoTimerRef.current);
      if (chaosBannerCloseTimerRef.current) {
        clearTimeout(chaosBannerCloseTimerRef.current);
        chaosBannerCloseTimerRef.current = null;
      }
      if (rule === CHAOS_DND_RULE_ID) {
        setChaosBanner(null);
        setChaosBannerClosing(false);
        return;
      }
      setChaosBanner(rule);
      setChaosBannerClosing(false);
      chaosBannerAutoTimerRef.current = setTimeout(() => {
        chaosBannerAutoTimerRef.current = null;
        closeChaosBanner();
      }, 5000);
    }
  }, [roomData?.chaosCurrentRule, closeChaosBanner]);

  const closeDndRoleBanner = useCallback(() => {
    if (dndRoleBannerCloseTimerRef.current) return;
    if (dndRoleBannerAutoTimerRef.current) {
      clearTimeout(dndRoleBannerAutoTimerRef.current);
      dndRoleBannerAutoTimerRef.current = null;
    }
    setDndRoleBannerClosing(true);
    dndRoleBannerCloseTimerRef.current = setTimeout(() => {
      setDndRoleBanner(null);
      setDndRoleBannerClosing(false);
      dndRoleBannerCloseTimerRef.current = null;
    }, 400);
  }, []);

  useEffect(() => {
    if (!roomData || !user || !isDndPokerActive(roomData)) {
      prevDndRoleRef.current = null;
      setDndRoleBanner(null);
      setDndRoleBannerClosing(false);
      if (dndRoleBannerAutoTimerRef.current) {
        clearTimeout(dndRoleBannerAutoTimerRef.current);
        dndRoleBannerAutoTimerRef.current = null;
      }
      if (dndRoleBannerCloseTimerRef.current) {
        clearTimeout(dndRoleBannerCloseTimerRef.current);
        dndRoleBannerCloseTimerRef.current = null;
      }
      return;
    }
    const myIndex = roomData.players.findIndex(p => p.id === user.uid);
    if (myIndex === -1) return;
    const me = roomData.players[myIndex];
    const key = `${roomData.handCount}-${me?.dndClass || ''}`;
    if (me?.dndClass && prevDndRoleRef.current !== key) {
      prevDndRoleRef.current = key;
      if (dndRoleBannerAutoTimerRef.current) clearTimeout(dndRoleBannerAutoTimerRef.current);
      if (dndRoleBannerCloseTimerRef.current) {
        clearTimeout(dndRoleBannerCloseTimerRef.current);
        dndRoleBannerCloseTimerRef.current = null;
      }
      setDndRoleBanner({ roleId: me.dndClass, mimicClass: me.dndMimicClass });
      setDndRoleBannerClosing(false);
      dndRoleBannerAutoTimerRef.current = setTimeout(() => {
        dndRoleBannerAutoTimerRef.current = null;
        closeDndRoleBanner();
      }, 5000);
    }
  }, [roomData?.handCount, roomData?.players, roomData?.chaosCurrentRule, user, closeDndRoleBanner]);

  const hotPotatoPrevSecRef = React.useRef(0);
  const turnStartedAtRef = React.useRef(0);
  const turnAlarm15DoneRef = React.useRef(false);
  const turnAlarmLoopRef = React.useRef(null);
  const turnAlarmKeyRef = React.useRef('');

  const stopTurnAlarmLoop = React.useCallback(() => {
    if (turnAlarmLoopRef.current) {
      clearInterval(turnAlarmLoopRef.current);
      turnAlarmLoopRef.current = null;
    }
  }, []);

  const resetTurnAlarm = React.useCallback(() => {
    turnAlarmKeyRef.current = '';
    turnAlarm15DoneRef.current = false;
    turnStartedAtRef.current = 0;
    stopTurnAlarmLoop();
  }, [stopTurnAlarmLoop]);

  // Таймер «Горячая картошка» — у всех клиентов по chaosTurnDeadline текущего хода
  useEffect(() => {
    if (!roomData || roomData.chaosCurrentRule !== 'hotPotato') {
      setHotPotatoSeconds(0);
      hotPotatoPrevSecRef.current = 0;
      return;
    }
    const blockedPhase = roomData.phase === 'showdown' || roomData.phase === 'pineapple'
      || roomData.phase?.startsWith('diceKeep');
    if (blockedPhase || roomData.turnIndex < 0 || !roomData.chaosTurnDeadline) {
      setHotPotatoSeconds(0);
      hotPotatoPrevSecRef.current = 0;
      return;
    }
    const tick = () => {
      const raw = Math.ceil((roomData.chaosTurnDeadline - Date.now()) / 1000);
      setHotPotatoSeconds(Math.max(0, Math.min(5, raw)));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [roomData?.chaosTurnDeadline, roomData?.chaosCurrentRule, roomData?.turnIndex, roomData?.phase]);

  // Звук тика горячей картошки (только у игрока на ходу)
  useEffect(() => {
    if (!roomData || !user || roomData.chaosCurrentRule !== 'hotPotato') return;
    const myIndex = roomData.players.findIndex(p => p.id === user.uid);
    if (roomData.turnIndex !== myIndex || hotPotatoSeconds <= 0) return;
    if (hotPotatoPrevSecRef.current !== hotPotatoSeconds) {
      playHotPotatoTick(hotPotatoSeconds);
      hotPotatoPrevSecRef.current = hotPotatoSeconds;
    }
  }, [hotPotatoSeconds, roomData?.turnIndex, roomData?.chaosCurrentRule, user]);

  // Будильник хода: 15 сек — один раз, 30 сек — повтор (сброс при смене хода/фазы/раздачи)
  useEffect(() => {
    if (!roomData || !user || roomData.status !== 'playing') {
      resetTurnAlarm();
      return;
    }
    if (['showdown', 'pineapple', 'diceKeep1', 'diceKeep2'].includes(roomData.phase)) {
      resetTurnAlarm();
      return;
    }
    if (roomData.chaosCurrentRule === 'hotPotato') {
      resetTurnAlarm();
      return;
    }
    const myIndex = roomData.players.findIndex(p => p.id === user.uid);
    const isMyTurn = roomData.turnIndex === myIndex;
    const alarmKey = `${roomData.handCount}-${roomData.phase}-${roomData.turnIndex}`;

    if (!isMyTurn) {
      resetTurnAlarm();
      return;
    }

    if (turnAlarmKeyRef.current !== alarmKey) {
      turnAlarmKeyRef.current = alarmKey;
      turnStartedAtRef.current = Date.now();
      turnAlarm15DoneRef.current = false;
      stopTurnAlarmLoop();
    }

    const id = setInterval(() => {
      const elapsed = Math.floor((Date.now() - turnStartedAtRef.current) / 1000);
      if (elapsed >= 15 && !turnAlarm15DoneRef.current) {
        turnAlarm15DoneRef.current = true;
        playTurnAlarmOnce();
      }
      if (elapsed >= 30 && !turnAlarmLoopRef.current) {
        playTurnAlarmOnce();
        turnAlarmLoopRef.current = setInterval(() => playTurnAlarmOnce(), 1500);
      }
    }, 500);
    return () => {
      clearInterval(id);
    };
  }, [roomData?.turnIndex, roomData?.phase, roomData?.handCount, roomData?.status, roomData?.chaosCurrentRule, user, stopTurnAlarmLoop, resetTurnAlarm]);

  // Локальный выбор костей сбрасывается при новой фазе переброса
  useEffect(() => {
    if (!roomData) return;
    const phase = roomData.phase;
    if (phase !== 'diceKeep1' && phase !== 'diceKeep2') return;
    const key = `${roomData.handCount}-${phase}`;
    if (dicePhaseKeyRef.current !== key) {
      dicePhaseKeyRef.current = key;
      setLocalDiceHeld([false, false, false, false, false]);
    }
  }, [roomData?.handCount, roomData?.phase]);

  const roomDataRef = React.useRef(null);
  React.useEffect(() => { roomDataRef.current = roomData; }, [roomData]);

  const applyOptimisticPatch = React.useCallback((patch) => {
    setRoomData(prev => (prev ? mergeRoomPatch(prev, patch) : prev));
  }, []);

  const syncRoomPatch = React.useCallback((patch) => {
    if (!roomId) return;
    applyOptimisticPatch(patch);
    persistRoomPatch(roomId, patch).catch(err => {
      console.error('syncRoomPatch', err);
      setErrorMsg('Ошибка синхронизации');
    });
  }, [roomId, applyOptimisticPatch]);

  const syncRoomTransaction = React.useCallback((updater) => {
    if (!roomId) return;
    const room = roomDataRef.current;
    if (room) {
      const preview = updater(room);
      if (preview?.error) {
        setErrorMsg(preview.error);
        return;
      }
      if (preview?.ok === false) return;
      if (preview?.updates) applyOptimisticPatch(preview.updates);
    }
    runRoomUpdateTransaction(roomId, updater).then(result => {
      if (result?.error) setErrorMsg(result.error);
    });
  }, [roomId, applyOptimisticPatch]);

  const handleCopyCode = useCallback(() => {
    const text = roomId;
    if (!text) return;
    const showFeedback = () => {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 1500);
    };
    const fallback = () => {
      try {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.top = '-1000px';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showFeedback();
      } catch (e) {
        console.error('Copy failed', e);
        setErrorMsg('Не удалось скопировать. Скопируйте код вручную: ' + text);
      }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(showFeedback).catch(fallback);
    } else {
      fallback();
    }
  }, [roomId]);

  useEffect(() => {
    if (!roomData || roomData.status !== 'playing' || !roomData.nextBlindTime) return;
    const updateTime = () => {
      const remain = Math.max(0, Math.floor((roomData.nextBlindTime - Date.now()) / 1000));
      setTimeLeft(remain);
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [roomData?.nextBlindTime, roomData?.status]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    let unsubscribe = () => { };

    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (error) {
        console.error("Auth error:", error);
        setErrorMsg("Ошибка авторизации.");
        setAuthLoading(false);
      }
    };

    initAuth();

    unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setPlayerName(`Игрок_${currentUser.uid.substring(0, 4)}`);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !roomId) return;

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'rooms', roomId);

    const unsubscribe = onSnapshot(roomRef, (docSnapshot) => {
      if (docSnapshot.exists()) {
        const data = docSnapshot.data();
        setRoomData(data);

        if (view !== 'game' && (data.status === 'waiting' || data.status === 'playing' || data.status === 'finished')) {
          setView('game');
        }
      } else {
        if (view !== 'menu') {
          setErrorMsg("Комната закрыта или не существует.");
          handleLeaveRoom();
        }
      }
    }, (error) => {
      console.error("Snapshot error:", error);
      setErrorMsg("Ошибка подключения.");
    });

    return () => unsubscribe();
  }, [user, roomId, view]);

  const getAvatarUrl = (url, uid) => {
    return url.trim() ? url.trim() : `https://api.dicebear.com/7.x/bottts/svg?seed=${uid}`;
  };

  const handleCreateRoom = async () => {
    if (!user) return;
    const newRoomId = Math.random().toString(36).substring(2, 6).toUpperCase();
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'rooms', newRoomId);

    const initialData = {
      id: newRoomId,
      status: 'waiting',
      phase: 'preflop',
      pot: 0,
      highestBet: 0,
      board: [],
      deck: [],
      turnIndex: 0,
      dealerIndex: 0,
      hostId: user.uid,
      winners: [],
      winningCards: [],
      winningHandStr: "",
      potBreakdown: [],
      handCount: 0,
      blindLevel: 0,
      nextBlindTime: Date.now() + 5 * 60 * 1000,
      blindTimerMinutes: 5,
      blindStructure: 'standard',
      chaosRoundsPerRule: 3,
      chaosCurrentRule: null,
      chaosRulePool: [],
      chaosLastRuleChange: null,
      chaosEnabledRules: CHAOS_RULE_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {}),
      cardRoundsPerDeck: 3,
      cardCurrentDeck: 'standard',
      cardDeckPool: [],
      cardLastDeckChange: null,
      cardEnabledDecks: DEFAULT_CARD_ENABLED_DECKS(),
      logs: ["Игра создана"],
      players: [{
        id: user.uid,
        name: playerName,
        seatIndex: 0,
        avatarUrl: getAvatarUrl(avatarInput, user.uid),
        chips: 1000,
        bet: 0,
        totalBet: 0,
        cards: [],
        folded: false,
        eliminated: false,
        eliminatedAt: null,
        actedThisRound: false,
        pineappleDiscarded: true,
        chaosSwapUsed: false,
        dndClass: null,
        dndAbilityUsed: false,
        dndMimicClass: null,
        dndHandStartChips: 1000
      }],
      dndBurns: [],
      dndBoard2: [],
      dndLastAbility: null,
      winnersBoard2: [],
      winningCardsBoard2: []
    };

    try {
      await setDoc(roomRef, initialData);
      setRoomId(newRoomId);
      setView('game');
      setErrorMsg('');
    } catch (e) {
      console.error("Create room error:", e);
      setErrorMsg("Не удалось создать комнату.");
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    if (!user || !joinIdInput) return;

    const code = joinIdInput.toUpperCase();
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'rooms', code);

    try {
      const docSnap = await getDoc(roomRef);
      if (docSnap.exists()) {
        const data = docSnap.data();

        if (data.players.some(p => p.id === user.uid)) {
          const meP = data.players.find(p => p.id === user.uid);
          if (typeof meP?.seatIndex !== 'number') {
            const free = getFirstFreeSeat(data.players);
            if (free != null) {
              const migrated = data.players.map(p => (
                p.id === user.uid ? { ...p, seatIndex: free } : p
              ));
              await updateDoc(roomRef, { players: migrated });
            }
          }
          setRoomId(code);
          setView('game');
          setErrorMsg('');
          return;
        }

        if (data.status === 'playing') {
          setErrorMsg("Игра уже началась.");
          return;
        }
        if (data.players.length >= 8) {
          setErrorMsg("Комната переполнена (макс. 8).");
          return;
        }

        const freeSeat = getFirstFreeSeat(data.players);
        if (freeSeat == null) {
          setErrorMsg("Нет свободных мест.");
          return;
        }
        const updatedPlayers = [...data.players, {
          id: user.uid,
          name: playerName,
          seatIndex: freeSeat,
          avatarUrl: getAvatarUrl(avatarInput, user.uid),
          chips: 1000,
          bet: 0,
          totalBet: 0,
          cards: [],
          folded: false,
          eliminated: false,
        eliminatedAt: null,
          actedThisRound: false,
          pineappleDiscarded: true,
          chaosSwapUsed: false,
          dndClass: null,
          dndAbilityUsed: false,
          dndMimicClass: null,
          dndHandStartChips: 1000
        }];

        await updateDoc(roomRef, {
          players: updatedPlayers,
          logs: addLog(data.logs, `${playerName} присоединился`)
        });
        setRoomId(code);
        setView('game');
        setErrorMsg('');
      } else {
        setErrorMsg("Комната не найдена.");
      }
    } catch (e) {
      console.error("Join room error:", e);
      setErrorMsg("Не удалось присоединиться.");
    }
  };

  const handleLeaveRoom = async () => {
    if (user && roomId && roomData) {
      const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'rooms', roomId);
      const leaverIndex = roomData.players.findIndex(p => p.id === user.uid);
      const leaver = leaverIndex !== -1 ? roomData.players[leaverIndex] : null;
      const updatedPlayers = roomData.players.filter(p => p.id !== user.uid);

      try {
        if (updatedPlayers.length === 0) {
          await deleteDoc(roomRef);
        } else {
          let newHostId = roomData.hostId;
          if (roomData.hostId === user.uid) {
            newHostId = updatedPlayers[0].id;
          }

          // Корректно сдвигаем индексы: если выходящий был ДО них в массиве — уменьшаем на 1
          let newTurnIndex = roomData.turnIndex;
          let newDealerIndex = roomData.dealerIndex || 0;
          if (leaverIndex !== -1) {
            if (newTurnIndex > leaverIndex) newTurnIndex -= 1;
            else if (newTurnIndex === leaverIndex) {
              // Уходящий был текущим ходом — передаём ход следующему активному
              if (newTurnIndex >= updatedPlayers.length) newTurnIndex = 0;
            }
            if (newDealerIndex > leaverIndex) newDealerIndex -= 1;
            else if (newDealerIndex === leaverIndex) {
              if (newDealerIndex >= updatedPlayers.length) newDealerIndex = 0;
            }
          }
          if (newTurnIndex >= updatedPlayers.length) newTurnIndex = 0;
          if (newDealerIndex >= updatedPlayers.length) newDealerIndex = 0;

          const isPlaying = roomData.status === 'playing' && roomData.phase !== 'showdown';
          const notFolded = updatedPlayers.filter(p => !p.folded);

          const leaveLog = leaver ? `${leaver.name} вышел` : 'Игрок вышел';
          const updates = {
            players: updatedPlayers,
            hostId: newHostId,
            turnIndex: newTurnIndex,
            dealerIndex: newDealerIndex,
            logs: addLog(roomData.logs, leaveLog)
          };

          // Если в комнате осталось менее 2 игроков — завершаем игру
          if (roomData.status === 'playing' && updatedPlayers.length < 2) {
            const ranked = rankPlayersForResults(stampEliminationOnBust(updatedPlayers, roomData.handCount || 0));
            await updateDoc(roomRef, {
              ...updates,
              status: 'finished',
              topPlayers: ranked,
              logs: addLog(updates.logs, `Игра окончена! Победитель: ${ranked[0]?.name || '-'}`)
            });
          }
          // Если игра идёт и остался только один не сфолд — автоматически завершаем раздачу
          else if (isPlaying && notFolded.length <= 1) {
            updates.turnIndex = -1;
            syncRoomPatch({
              ...updates,
              ...computeAdvanceGamePhase({ ...roomData, ...updates })
            });
          } else if (isPlaying && isRoundOver(updatedPlayers, roomData.highestBet, roomData.phase)) {
            // Все оставшиеся уже сходили — продвигаем фазу
            updates.turnIndex = -1;
            syncRoomPatch({
              ...updates,
              ...computeAdvanceGamePhase({ ...roomData, ...updates })
            });
          } else if (isPlaying && updatedPlayers[newTurnIndex] && (updatedPlayers[newTurnIndex].folded || updatedPlayers[newTurnIndex].chips === 0)) {
            // Перенаправляем ход на ближайшего активного, если текущий — сфолд/олл-ин
            const prevIdx = newTurnIndex === 0 ? updatedPlayers.length - 1 : newTurnIndex - 1;
            updates.turnIndex = getNextActivePlayer(updatedPlayers, prevIdx);
            await updateDoc(roomRef, updates);
          } else {
            await updateDoc(roomRef, updates);
          }
        }
      } catch (e) { console.error(e); }
    }
    setRoomId('');
    setRoomData(null);
    setView('menu');
  };

  const handleTakeSeat = (seatIndex) => {
    if (!user || !roomData || roomData.status !== 'waiting') return;
    const myIdx = roomData.players.findIndex(p => p.id === user.uid);
    if (myIdx === -1) return;
    const occupied = roomData.players.some(p => p.seatIndex === seatIndex && p.id !== user.uid);
    if (occupied) return;
    const updatedPlayers = roomData.players.map((p, i) => (
      i === myIdx ? { ...p, seatIndex } : p
    ));
    syncRoomPatch({ players: updatedPlayers });
  };

  const startNextHand = async () => {
    if (!user || !roomData || roomData.hostId !== user.uid) return;
    if (roomData.players.length < 2) {
      setErrorMsg("Нужно хотя бы 2 игрока.");
      return;
    }

    let updatedPlayers = [...roomData.players];

    let nextDealer = roomData.status === 'waiting'
      ? getFirstDealerIndex(updatedPlayers)
      : getNextDealerIndex(updatedPlayers, roomData.dealerIndex);

    let newHandCount = (roomData.handCount || 0) + 1;
    let newBlindLevel = roomData.blindLevel || 0;
    const blindTimerMs = (roomData.blindTimerMinutes || 5) * 60 * 1000;
    let newNextBlindTime = roomData.nextBlindTime || (Date.now() + blindTimerMs);
    const levels = getBlindLevels(roomData.blindStructure);

    // === Хаос Мод: выбор активного правила ===
    let newChaosRule = roomData.chaosCurrentRule || null;
    let newChaosPool = Array.isArray(roomData.chaosRulePool) ? [...roomData.chaosRulePool] : null;
    let newChaosLastChange = roomData.chaosLastRuleChange || newHandCount;
    let chaosBannerLogs = [];

    const roundsPerRule = Math.max(1, roomData.chaosRoundsPerRule || 3);
    const handsSinceChange = newHandCount - (roomData.chaosLastRuleChange || 0);
    const enabledMap = roomData.chaosEnabledRules || {};
    let enabledIds = CHAOS_RULE_IDS.filter(id => enabledMap[id] !== false);
    if (enabledIds.length === 0) enabledIds = [...CHAOS_RULE_IDS];
    const onlyOneRule = enabledIds.length === 1;
    const currentRuleDisabled = newChaosRule && !enabledIds.includes(newChaosRule);
    const shouldChangeRule = !onlyOneRule && (!newChaosRule || currentRuleDisabled || handsSinceChange >= roundsPerRule || roomData.status === 'waiting');

    if (onlyOneRule) {
      if (newChaosRule !== enabledIds[0]) {
        newChaosRule = enabledIds[0];
        newChaosLastChange = newHandCount;
        const ruleDef = CHAOS_RULES[newChaosRule];
        chaosBannerLogs.push(`🎲 Правило: ${ruleDef.emoji} ${ruleDef.name} — ${ruleDef.desc}`);
      }
      newChaosPool = [];
    } else if (shouldChangeRule) {
      const validPool = (newChaosPool || []).filter(id => enabledIds.includes(id));
      if (validPool.length === 0) {
        const candidates = enabledIds.filter(id => id !== newChaosRule);
        newChaosPool = candidates.length > 0 ? candidates : [...enabledIds];
      } else {
        newChaosPool = validPool;
      }
      const idx = Math.floor(Math.random() * newChaosPool.length);
      const selectedRule = newChaosPool[idx];
      newChaosPool = newChaosPool.filter(r => r !== selectedRule);
      newChaosRule = selectedRule;
      newChaosLastChange = newHandCount;
      const ruleDef = CHAOS_RULES[selectedRule];
      chaosBannerLogs.push(`🎲 Правило: ${ruleDef.emoji} ${ruleDef.name} — ${ruleDef.desc}`);
    }

    // === Колоды карт: выбор активной ===
    let newCardDeck = roomData.cardCurrentDeck || 'standard';
    let newCardDeckPool = Array.isArray(roomData.cardDeckPool) ? [...roomData.cardDeckPool] : null;
    let newCardLastDeckChange = roomData.cardLastDeckChange ?? newHandCount;
    const roundsPerDeck = Math.max(1, roomData.cardRoundsPerDeck || 3);
    const handsSinceDeckChange = newHandCount - (roomData.cardLastDeckChange ?? 0);
    const deckEnabledMap = roomData.cardEnabledDecks || {};
    const isDndDeckHand = newChaosRule === CHAOS_DND_RULE_ID;

    if (isDndDeckHand) {
      if (newCardDeck !== 'dnd') {
        newCardDeck = 'dnd';
        newCardLastDeckChange = newHandCount;
        const deckDef = getCardDeck('dnd');
        chaosBannerLogs.push(`🎴 Колода: ${deckDef.emoji} ${deckDef.name}`);
      }
      newCardDeckPool = [];
    } else {
      let enabledDeckIds = LOBBY_CARD_DECK_IDS.filter(id => deckEnabledMap[id] !== false);
      if (enabledDeckIds.length === 0) enabledDeckIds = ['standard'];
      const onlyOneDeck = enabledDeckIds.length === 1;
      const currentDeckDisabled = !newCardDeck || newCardDeck === 'dnd' || !enabledDeckIds.includes(newCardDeck);
      const shouldChangeDeck = !onlyOneDeck && (currentDeckDisabled || handsSinceDeckChange >= roundsPerDeck || roomData.status === 'waiting');

      if (onlyOneDeck) {
        if (newCardDeck !== enabledDeckIds[0]) {
          newCardDeck = enabledDeckIds[0];
          newCardLastDeckChange = newHandCount;
          const deckDef = getCardDeck(newCardDeck);
          chaosBannerLogs.push(`🎴 Колода: ${deckDef.emoji} ${deckDef.name}`);
        }
        newCardDeckPool = [];
      } else if (shouldChangeDeck) {
        let validPool = (newCardDeckPool || []).filter(id => enabledDeckIds.includes(id));
        if (validPool.length === 0) {
          validPool = enabledDeckIds.filter(id => id !== newCardDeck);
          if (validPool.length === 0) validPool = [...enabledDeckIds];
        }
        const deckIdx = Math.floor(Math.random() * validPool.length);
        const selectedDeck = validPool[deckIdx];
        newCardDeckPool = validPool.filter(d => d !== selectedDeck);
        newCardDeck = selectedDeck;
        newCardLastDeckChange = newHandCount;
        const deckDef = getCardDeck(selectedDeck);
        chaosBannerLogs.push(`🎴 Колода: ${deckDef.emoji} ${deckDef.name}`);
      }
    }

    const newDeck = generateDeck(newChaosRule);
    const cardsPerPlayer = getCardsPerPlayer(newChaosRule);

    // Повышаем блайнды по времени
    if (Date.now() >= newNextBlindTime && newBlindLevel < levels.length - 1) {
      newBlindLevel++;
      newNextBlindTime = Date.now() + blindTimerMs;
    }
    const currentBlinds = levels[newBlindLevel];

    // Оставляем всех игроков, просто отмечаем обанкротившихся как сбросивших

    // Передаем хост, если хост вылетел
    let newHostId = roomData.hostId;
    if (!updatedPlayers.some(p => p.id === newHostId) && updatedPlayers.length > 0) {
      newHostId = updatedPlayers[0].id;
    }

    const activePlayersCount = updatedPlayers.filter(p => p.chips > 0).length;
    if (activePlayersCount < 2) {
      const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'rooms', roomId);
      const ranked = rankPlayersForResults(stampEliminationOnBust(roomData.players, newHandCount));
      await updateDoc(roomRef, {
        status: 'finished',
        topPlayers: ranked,
        logs: addLog(roomData.logs, `Игра окончена! Победитель: ${ranked[0].name}`)
      });
      return;
    }

    // Если дилер вылетел, корректируем
    if (nextDealer >= updatedPlayers.length) {
      nextDealer = 0;
    }

    const isDiceHand = newChaosRule === 'dicePoker';
    const isDndHand = newChaosRule === CHAOS_DND_RULE_ID;
    const activeCount = updatedPlayers.filter(p => p.chips > 0).length;
    const dndClassesForHand = isDndHand
      ? pickUniqueDndClasses(activeCount, activeCount)
      : [];
    let dndClassAssignIdx = 0;
    const newlyEliminated = [];
    updatedPlayers = updatedPlayers.map(p => {
      const out = p.chips <= 0;
      if (out && !p.eliminated && roomData.status === 'playing') newlyEliminated.push(p.name);
      const dice = !out && isDiceHand ? rollDice(5) : null;
      const dndClass = !out && isDndHand ? dndClassesForHand[dndClassAssignIdx++] : null;
      return {
        ...p,
        cards: !out && !isDiceHand ? Array.from({ length: cardsPerPlayer }, () => newDeck.pop()) : [],
        dice,
        diceHeld: [false, false, false, false, false],
        diceKeep1Done: out || !isDiceHand,
        diceKeep2Done: out || !isDiceHand,
        bet: 0,
        totalBet: 0,
        folded: out,
        eliminated: out,
        eliminatedAt: out ? (p.eliminatedAt ?? newHandCount) : null,
        actedThisRound: false,
        pineappleDiscarded: out || newChaosRule !== 'pineapple',
        chaosSwapUsed: false,
        dndClass,
        dndAbilityUsed: false,
        dndMimicClass: null,
        dndHandStartChips: p.chips,
        dndRoguePending: false
      };
    });
    const sbIndex = getNextActivePlayer(updatedPlayers, nextDealer);
    const bbIndex = getNextActivePlayer(updatedPlayers, sbIndex);
    const turnIndex = getNextActivePlayer(updatedPlayers, bbIndex);

    // Блайнды ограничиваем стеком (на случай, если у игрока меньше фишек, чем размер блайнда)
    const sbAmount = Math.min(currentBlinds.sb, updatedPlayers[sbIndex].chips);
    const bbAmount = Math.min(currentBlinds.bb, updatedPlayers[bbIndex].chips);
    updatedPlayers[sbIndex].chips -= sbAmount;
    updatedPlayers[sbIndex].bet = sbAmount;
    updatedPlayers[sbIndex].totalBet = sbAmount;
    updatedPlayers[bbIndex].chips -= bbAmount;
    updatedPlayers[bbIndex].bet = bbAmount;
    updatedPlayers[bbIndex].totalBet = bbAmount;
    if (updatedPlayers[sbIndex].chips === 0) updatedPlayers[sbIndex].actedThisRound = true;
    if (updatedPlayers[bbIndex].chips === 0) updatedPlayers[bbIndex].actedThisRound = true;

    let newLogs = addLog(roomData.logs, "--- Новая раздача ---");
    newlyEliminated.forEach(name => {
      newLogs = addLog(newLogs, `${name} выбыл из игры`);
    });
    chaosBannerLogs.forEach(line => { newLogs = addLog(newLogs, line); });
    if (isDndHand) {
      updatedPlayers.filter(p => p.dndClass).forEach(p => {
        const def = getDndClass(p.dndClass);
        newLogs = addLog(newLogs, `${def.emoji} ${p.name} — ${def.name}`);
      });
    }
    if (isDiceHand) {
      updatedPlayers.filter(p => p.dice).forEach(p => {
        newLogs = addLog(newLogs, `🎲 ${p.name}: [${p.dice.join(', ')}]`);
      });
    }

    let newTrumpSuit = null;
    if (newChaosRule === 'trump') {
      newTrumpSuit = SUITS[Math.floor(Math.random() * SUITS.length)];
      newLogs = addLog(newLogs, `🃏 Козырь: ${newTrumpSuit}`);
    }

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'rooms', roomId);
    const initialPhase = 'preflop';
    const updateData = {
      status: 'playing',
      phase: initialPhase,
      deck: newDeck,
      board: [],
      pot: sbAmount + bbAmount,
      highestBet: Math.max(sbAmount, bbAmount),
      lastRaiseAmount: currentBlinds.bb,
      players: updatedPlayers,
      turnIndex,
      dealerIndex: nextDealer,
      chaosTurnDeadline: null,
      hostId: newHostId,
      winners: [],
      winningCards: [],
      winningHandStr: "",
      potBreakdown: [],
      handCount: newHandCount,
      blindLevel: newBlindLevel,
      nextBlindTime: newNextBlindTime,
      nextHandReadyIds: [],
      logs: newLogs
    };
    updateData.chaosCurrentRule = newChaosRule;
    updateData.chaosRulePool = newChaosPool || [];
    updateData.chaosLastRuleChange = newChaosLastChange;
    updateData.cardCurrentDeck = newCardDeck;
    updateData.cardDeckPool = newCardDeckPool || [];
    updateData.cardLastDeckChange = newCardLastDeckChange;
    updateData.chaosTrumpSuit = newTrumpSuit;
    if (isDndHand) {
      updateData.dndBurns = [];
      updateData.dndBoard2 = [];
      updateData.dndLastAbility = null;
      updateData.dndSummonedBoard6By = null;
      updateData.winningCardsBoard2 = [];
      updateData.winnersBoard2 = [];
    }
    await updateDoc(roomRef, updateData);
  };

  const startNextHandRef = React.useRef(startNextHand);
  startNextHandRef.current = startNextHand;

  const handleReadyForNextHand = () => {
    if (!user || !roomData || !roomId) return;
    if (roomData.phase !== 'showdown' || roomData.status !== 'playing') return;
    if (roomData.hostId === user.uid) return;
    const mePlayer = roomData.players.find(p => p.id === user.uid);
    if (!mePlayer || mePlayer.chips <= 0) return;
    const ready = [...(roomData.nextHandReadyIds || [])];
    if (ready.includes(user.uid)) return;
    ready.push(user.uid);
    syncRoomPatch({ nextHandReadyIds: ready });
  };

  const computeAdvanceGamePhase = (currentData) => {
    let { phase, deck, board, players } = currentData;
    let newPhase = phase;
    let newBoard = [...board];
    let newDeck = [...deck];
    let dndBurns = [...(currentData.dndBurns || [])];
    let dndBoard2 = [...(currentData.dndBoard2 || [])];
    const isDndMode = isDndPokerActive(currentData);
    let winners = [];
    let winningHandStr = "";
    let winningCards = [];
    let winningCardsBoard2 = [];
    let winnersBoard2 = [];
    let potBreakdown = [];
    let logsAccum = currentData.logs || [];

    const activePlayers = players.filter(p => !p.folded);
    const playersWithChips = activePlayers.filter(p => p.chips > 0);

    const chaosRule = currentData.chaosCurrentRule || 'normal';
    const isRazz = chaosRule === 'razz';
    const isTop3 = chaosRule === 'top3';
    const isDicePoker = isDicePokerRule(chaosRule);

    const accumulateWinner = (wp, gainedAmount, winnerSet, cardsAcc) => {
      winnerSet.add(wp.id);
      if (wp.evalResult?.bestDice) {
        wp.evalResult.bestDice.forEach(v => {
          if (!cardsAcc.some(c => c.diceValue === v)) cardsAcc.push({ diceValue: v });
        });
      } else if (wp.evalResult?.bestCards) {
        wp.evalResult.bestCards.forEach(card => {
          if (!cardsAcc.some(c => cardMatchesWinning(c, card))) {
            cardsAcc.push({ ...card });
          }
        });
      }
    };

    // Распределяет банк по сайд-потам и возвращает {winners, winningCards, winningHandStr, potBreakdown}.
    const distributePots = (scoresMap, ignoreChaos = false) => {
      const sidePots = buildSidePots(players);
      const winnerSet = new Set();
      const cardsAcc = [];
      const breakdown = [];
      let mainHandStr = "";

      const useRazz = !ignoreChaos && isRazz;
      const useTop3 = !ignoreChaos && isTop3;

      const sortScores = (arr) => useRazz
        ? [...arr].sort((a, b) => a.scoreStr.localeCompare(b.scoreStr))
        : [...arr].sort((a, b) => b.scoreStr.localeCompare(a.scoreStr));

      for (let pi = 0; pi < sidePots.length; pi++) {
        const pot = sidePots[pi];
        const eligibleScores = scoresMap.filter(s => pot.eligibleIds.includes(s.id));
        if (eligibleScores.length === 0) continue;

        const sorted = sortScores(eligibleScores);
        const potLabel = sidePots.length > 1 ? (pi === 0 ? 'Главный банк' : `Сайд-пот ${pi}`) : 'Банк';

        if (useTop3) {
          // Группируем по scoreStr (сохраняя порядок), распределяем 60/25/15
          const groupsMap = new Map();
          sorted.forEach(s => {
            if (!groupsMap.has(s.scoreStr)) groupsMap.set(s.scoreStr, []);
            groupsMap.get(s.scoreStr).push(s);
          });
          const groups = [...groupsMap.values()];
          const splits = [0.6, 0.25, 0.15];
          const activeGroups = Math.min(groups.length, 3);
          let totalDistributed = 0;

          for (let gi = 0; gi < activeGroups; gi++) {
            const groupShare = Math.floor(pot.amount * splits[gi]);
            totalDistributed += groupShare;
            const perPlayer = Math.floor(groupShare / groups[gi].length);
            const rem = groupShare - perPlayer * groups[gi].length;
            groups[gi].forEach((wp, idx) => {
              const pIdx = players.findIndex(p => p.id === wp.id);
              if (pIdx !== -1) players[pIdx].chips += perPlayer + (idx === 0 ? rem : 0);
              accumulateWinner(wp, 0, winnerSet, cardsAcc);
            });
            const handStr = groups[gi][0].evalResult ? getHandDisplayName(groups[gi][0].evalResult.scoreArr, chaosRule) : "";
            const namesStr = groups[gi].map(w => players.find(p => p.id === w.id)?.name || '?').join(', ');
            const placeLabel = ['🥇 1-е', '🥈 2-е', '🥉 3-е'][gi];
            logsAccum = addLog(logsAccum, `${potLabel} · ${placeLabel}: ${namesStr} +$${groupShare}${handStr ? ` (${handStr})` : ''}`);
            if (gi === 0) mainHandStr = handStr;
          }
          // Округлительный остаток + слоты без победителей идут первому месту
          const leftover = pot.amount - totalDistributed;
          if (leftover > 0 && groups.length > 0) {
            const firstId = groups[0][0].id;
            const pIdx = players.findIndex(p => p.id === firstId);
            if (pIdx !== -1) players[pIdx].chips += leftover;
          }

          breakdown.push({
            label: potLabel,
            amount: pot.amount,
            winnerNames: groups[0].map(w => players.find(p => p.id === w.id)?.name || '?').join(', '),
            handStr: groups[0][0].evalResult ? getHandDisplayName(groups[0][0].evalResult.scoreArr, chaosRule) : ""
          });
          continue;
        }

        const top = sorted[0].scoreStr;
        const potWinners = sorted.filter(s => s.scoreStr === top);

        const splitAmount = Math.floor(pot.amount / potWinners.length);
        const remainder = pot.amount - splitAmount * potWinners.length;

        potWinners.forEach((wp, idx) => {
          const pIdx = players.findIndex(p => p.id === wp.id);
          if (pIdx !== -1) players[pIdx].chips += splitAmount + (idx === 0 ? remainder : 0);
          accumulateWinner(wp, 0, winnerSet, cardsAcc);
        });

        let handStr = potWinners[0].evalResult ? getHandDisplayName(potWinners[0].evalResult.scoreArr, chaosRule) : "";
        const namesStr = potWinners.map(w => players.find(p => p.id === w.id)?.name || '?').join(', ');
        const prefixIcon = useRazz ? '🗑 ' : '';
        const isSplit = potWinners.length > 1;
        const splitInfo = isSplit ? ` · разделён по $${splitAmount}` : '';
        breakdown.push({ label: potLabel, amount: pot.amount, winnerNames: namesStr, handStr, split: isSplit, perPlayer: isSplit ? splitAmount : pot.amount });
        logsAccum = addLog(logsAccum, `${prefixIcon}${potLabel} $${pot.amount}${isSplit ? ' (ничья)' : ''}: ${namesStr}${splitInfo}${handStr ? ` · ${handStr}` : ''}`);
        if (pi === 0) mainHandStr = handStr;
      }

      return {
        winners: [...winnerSet],
        winningCards: cardsAcc,
        winningHandStr: mainHandStr,
        potBreakdown: breakdown
      };
    };

    if (activePlayers.length === 1) {
      newPhase = 'showdown';
      // Все остальные сфолдили — top3/razz логика не применяется, чтобы лог не путал
      const scoresMap = [{ id: activePlayers[0].id, scoreStr: 'win', evalResult: null }];
      const distRes = distributePots(scoresMap, true);
      winners = distRes.winners;
      winningHandStr = "Остальные сбросили";
      winningCards = [];
      potBreakdown = distRes.potBreakdown;
    } else {
      const autoAdvance = !isDicePoker && playersWithChips.length <= 1;

      while (newPhase !== 'showdown') {
        if (isDicePoker) {
          if (newPhase === 'preflop') {
            newPhase = 'diceKeep1';
            players = players.map(p => ({
              ...p,
              diceKeep1Done: p.folded || p.diceKeep1Done ? true : false,
              diceHeld: [false, false, false, false, false]
            }));
          } else if (newPhase === 'diceKeep1') {
            newPhase = 'flop';
          } else if (newPhase === 'flop') {
            newPhase = 'diceKeep2';
            players = players.map(p => ({
              ...p,
              diceKeep2Done: p.folded || p.diceKeep2Done ? true : false,
              diceHeld: [false, false, false, false, false]
            }));
          } else if (newPhase === 'diceKeep2') {
            newPhase = 'turn';
          } else if (newPhase === 'turn') {
            newPhase = 'showdown';
            const scores = activePlayers.map(p => {
              const evalResult = evaluateDiceHand(p.dice);
              const scoreStr = buildScoreStr(evalResult.scoreArr, 'dicePoker');
              return { id: p.id, scoreStr, evalResult };
            });
            const distRes = distributePots(scores);
            winners = distRes.winners;
            winningHandStr = distRes.winningHandStr;
            winningCards = distRes.winningCards;
            potBreakdown = distRes.potBreakdown;
          }
        } else if (newPhase === 'preflop') {
          newPhase = 'flop';
          const burn1 = newDeck.pop();
          if (isDndMode && burn1) dndBurns.push(burn1);
          newBoard.push(newDeck.pop(), newDeck.pop(), newDeck.pop());
        } else if (newPhase === 'flop') {
          newPhase = 'turn';
          const burn2 = newDeck.pop();
          if (isDndMode && burn2) dndBurns.push(burn2);
          newBoard.push(newDeck.pop());
        } else if (newPhase === 'turn') {
          newPhase = 'river';
          const burn3 = newDeck.pop();
          if (isDndMode && burn3) dndBurns.push(burn3);
          newBoard.push(newDeck.pop());
        } else if (newPhase === 'river') {
          newPhase = 'showdown';

          const evalOpts = chaosRule === 'trump' ? { trumpSuit: currentData.chaosTrumpSuit } : {};
          const evalRule = chaosRule;
          const potBeforePayout = currentData.pot || 0;
          const scores = activePlayers.map(p => {
            const allCards = dndEffectiveCards([...p.cards, ...newBoard]);
            const evalResult = evaluate7Cards(allCards, evalRule, evalOpts);
            const scoreStr = buildScoreStr(evalResult.scoreArr, evalRule);
            return { id: p.id, scoreStr, evalResult };
          });

          const distRes = distributePots(scores);
          winners = distRes.winners;
          winningHandStr = distRes.winningHandStr;
          winningCards = distRes.winningCards;
          potBreakdown = distRes.potBreakdown;

          if (isDndMode) {
            const paladins = activePlayers.filter(p => getPlayerDndRoleId(p) === 'paladin');
            const paladinWonMain = paladins.some(p => winners.includes(p.id));
            if (paladins.length > 0 && !paladinWonMain && newDeck.length >= 6) {
              const burnB2 = newDeck.pop();
              if (burnB2) dndBurns.push(burnB2);
              dndBoard2 = [newDeck.pop(), newDeck.pop(), newDeck.pop()];
              newDeck.pop();
              dndBoard2.push(newDeck.pop());
              newDeck.pop();
              dndBoard2.push(newDeck.pop());
              dndBoard2 = dndBoard2.filter(Boolean);

              const scores2 = activePlayers.map(p => {
                const allCards = dndEffectiveCards([...p.cards, ...dndBoard2]);
                const evalResult = evaluate7Cards(allCards, 'normal', evalOpts);
                const scoreStr = buildScoreStr(evalResult.scoreArr, 'normal');
                return { id: p.id, scoreStr, evalResult };
              });
              const sorted2 = [...scores2].sort((a, b) => b.scoreStr.localeCompare(a.scoreStr));
              const top2 = sorted2[0]?.scoreStr;
              const board2Winners = sorted2.filter(s => s.scoreStr === top2);
              const paladinWonBoard2 = board2Winners.some(w => paladins.some(pl => pl.id === w.id));
              const board2AccSet = new Set();
              board2Winners.forEach(wp => {
                accumulateWinner(wp, 0, board2AccSet, winningCardsBoard2);
                winnersBoard2.push(wp.id);
              });

              if (paladinWonBoard2 && potBeforePayout > 0) {
                const half = Math.floor(potBeforePayout / 2);
                const paladinIds = new Set(board2Winners.filter(w => paladins.some(pl => pl.id === w.id)).map(w => w.id));
                const mainWinnerIds = [...winners];
                let taken = 0;
                mainWinnerIds.forEach(wid => {
                  const pIdx = players.findIndex(p => p.id === wid);
                  if (pIdx === -1) return;
                  const share = Math.floor(half / mainWinnerIds.length);
                  const deduct = Math.min(share, players[pIdx].chips);
                  players[pIdx].chips -= deduct;
                  taken += deduct;
                });
                paladinIds.forEach(pid => {
                  const pIdx = players.findIndex(p => p.id === pid);
                  if (pIdx !== -1) players[pIdx].chips += Math.floor(taken / paladinIds.size) + (paladinIds.size === 1 ? potBeforePayout - half - taken : 0);
                });
                logsAccum = addLog(logsAccum, `🛡️ Паладин выиграл 2-й стол — банк $${potBeforePayout} делится 50/50`);
              }
            }

            activePlayers.forEach(p => {
              if (getPlayerDndRoleId(p) === 'lich' && !winners.includes(p.id)) {
                const pIdx = players.findIndex(pl => pl.id === p.id);
                if (pIdx === -1) return;
                const start = p.dndHandStartChips ?? players[pIdx].chips;
                const lost = Math.max(0, start - players[pIdx].chips);
                const refund = Math.floor(lost * 0.25);
                if (refund > 0) {
                  players[pIdx].chips += refund;
                  const lichLabel = p.dndClass === 'mimic' ? `${p.name} (Мимик → Лич)` : `${p.name} (Лич)`;
                  logsAccum = addLog(logsAccum, `👑 ${lichLabel}: возврат $${refund}`);
                }
              }
            });
          }
        }
        if (!autoAdvance && newPhase !== 'showdown') break;
      }
    }

    const updatedPlayers = stampEliminationOnBust(
      players.map(p => ({ ...p, bet: 0, actedThisRound: false })),
      currentData.handCount || 0
    );

    const parallelPhase = newPhase === 'showdown' || newPhase === 'diceKeep1' || newPhase === 'diceKeep2';
    let nextTurn = parallelPhase ? -1 : getNextActivePlayer(updatedPlayers, currentData.dealerIndex);
    const currentBB = getBlindLevels(currentData.blindStructure)[currentData.blindLevel || 0].bb;
    const isHotPotato = currentData.chaosCurrentRule === 'hotPotato';

    let updateData = {
      phase: newPhase,
      board: newBoard,
      deck: newDeck,
      ...(isDndMode ? { dndBurns, dndBoard2 } : {}),
      players: updatedPlayers,
      highestBet: 0,
      lastRaiseAmount: currentBB,
      turnIndex: nextTurn,
      winners,
      winningHandStr,
      chaosTurnDeadline: isHotPotato && nextTurn >= 0 ? Date.now() + HOT_POTATO_TURN_MS : null,
      logs: newPhase === 'showdown' ? logsAccum : addLog(currentData.logs, `--- ${getPhaseLabel(newPhase, chaosRule).toUpperCase()} ---`)
    };
    if (newPhase === 'showdown') {
      updateData.winningCards = winningCards;
      updateData.potBreakdown = potBreakdown;
      if (isDndMode && (winningCardsBoard2.length > 0 || winnersBoard2.length > 0)) {
        updateData.winningCardsBoard2 = winningCardsBoard2;
        updateData.winnersBoard2 = winnersBoard2;
      } else if (isDndMode) {
        updateData.winnersBoard2 = [];
        updateData.winningCardsBoard2 = [];
      }
    }

    return updateData;
  };

  const finishRoundOrNextTurn = (room, roundPatch, fromIndex, actionWasFold = false) => {
    const players = roundPatch.players ?? room.players;
    const highestBet = roundPatch.highestBet ?? room.highestBet;
    const merged = { ...room, ...roundPatch, players };
    if (isRoundOver(players, highestBet, room.phase)) {
      return { ...roundPatch, ...computeAdvanceGamePhase(merged) };
    }
    const nextTurn = getNextActivePlayer(players, fromIndex);
    const np = nextTurn >= 0 ? players[nextTurn] : null;
    const stuck = nextTurn < 0 || !np || np.folded || np.eliminated || np.chips === 0
      || (actionWasFold && nextTurn === fromIndex);
    if (stuck) {
      return { ...roundPatch, ...computeAdvanceGamePhase(merged) };
    }
    const isHotPotato = room.chaosCurrentRule === 'hotPotato';
    return {
      ...roundPatch,
      turnIndex: nextTurn,
      chaosTurnDeadline: isHotPotato ? Date.now() + HOT_POTATO_TURN_MS : null
    };
  };

  const handleDiceToggleHold = (dieIndex) => {
    if (!user || !roomData) return;
    const phase = roomData.phase;
    if (phase !== 'diceKeep1' && phase !== 'diceKeep2') return;
    const me = roomData.players.find(p => p.id === user.uid);
    if (!me || me.folded || me.eliminated || !me.dice?.length) return;
    const doneKey = phase === 'diceKeep1' ? 'diceKeep1Done' : 'diceKeep2Done';
    if (me[doneKey]) return;
    if (dieIndex < 0 || dieIndex >= me.dice.length) return;
    setLocalDiceHeld(prev => {
      const held = [...prev];
      held[dieIndex] = !held[dieIndex];
      return held;
    });
  };

  const handleDiceRerollConfirm = () => {
    if (!user || !roomId) return;
    const heldSnapshot = [...localDiceHeld];
    syncRoomTransaction(room => applyDiceRerollConfirmUpdate(room, user.uid, heldSnapshot));
  };

  const handlePineappleDiscard = (cardIndex) => {
    const room = roomDataRef.current;
    if (!user || !room || !roomId) return;
    const result = applyPineappleDiscardUpdate(room, user.uid, cardIndex);
    if (result?.error) {
      setErrorMsg(result.error);
      return;
    }
    if (!result?.ok) return;
    setPineappleDiscardedLocal(true);
    pineappleDiscardedLocalRef.current = true;
    syncRoomPatch(result.updates);
  };

  const handleChaosSwap = (myCardIdx) => {
    const room = roomDataRef.current;
    if (!user || !room) return;
    if (room.chaosCurrentRule !== 'swap') return;
    if (room.phase === 'showdown' || room.phase === 'pineapple' || room.phase === 'diceKeep1' || room.phase === 'diceKeep2') return;
    const myIndex = room.players.findIndex(p => p.id === user.uid);
    if (myIndex === -1 || room.turnIndex !== myIndex) return;
    if (myCardIdx == null || myCardIdx < 0) return;

    const updatedPlayers = room.players.map(p => ({ ...p }));
    const me = updatedPlayers[myIndex];
    if (me.chaosSwapUsed || me.folded || me.cards.length === 0) return;
    if (myCardIdx >= me.cards.length) return;

    const opponents = updatedPlayers
      .map((p, i) => ({ p, i }))
      .filter(({ p, i }) => i !== myIndex && !p.folded && p.cards.length > 0);
    if (opponents.length === 0) {
      setErrorMsg('Нет соперников для обмена');
      return;
    }

    const { p: opp, i: oppIndex } = opponents[Math.floor(Math.random() * opponents.length)];
    const oppCardIdx = Math.floor(Math.random() * opp.cards.length);
    const myCard = me.cards[myCardIdx];
    const oppCard = opp.cards[oppCardIdx];
    me.cards[myCardIdx] = oppCard;
    opp.cards[oppCardIdx] = myCard;
    me.chaosSwapUsed = true;
    updatedPlayers[myIndex] = me;
    updatedPlayers[oppIndex] = opp;

    const logLine = `${me.name} обменял карту с ${opp.name}`;
    syncRoomPatch({
      players: updatedPlayers,
      logs: addLog(room.logs, logLine)
    });
  };

  const handleDndAbility = (payload = {}) => {
    if (!user || !roomId) return;
    syncRoomTransaction(room => applyDndAbilityUpdate(room, user.uid, payload));
  };

  const handlePlayerAction = (actionType, amount = 0) => {
    const room = roomDataRef.current;
    if (!user || !room) return;
    if (room.phase === 'diceKeep1' || room.phase === 'diceKeep2') {
      setErrorMsg('Сначала выберите кости и нажмите «Перебросить»');
      return;
    }
    if (room.phase === 'showdown') return;

    const myIndex = room.players.findIndex(p => p.id === user.uid);
    if (myIndex === -1 || room.turnIndex !== myIndex) return;

    const actingPlayer = room.players[myIndex];
    if (actingPlayer.dndRoguePending && actionType !== 'fold') {
      setErrorMsg('Сначала выберите карту для сброса (🗡️ плут)');
      return;
    }
    if (room.chaosCurrentRule === 'pineapple'
      && (room.phase === 'preflop' || room.phase === 'pineapple')
      && !actingPlayer.pineappleDiscarded
      && !pineappleDiscardedLocalRef.current
      && actionType !== 'fold') {
      setErrorMsg('Сначала сбросьте одну карту (🍍 ананас) или пас');
      return;
    }

    let updatedPlayers = room.players.map(p => ({ ...p }));
    let me = updatedPlayers[myIndex];
    let newPot = room.pot;
    let newHighestBet = room.highestBet;
    const currentBB = getBlindLevels(room.blindStructure)[room.blindLevel || 0].bb;
    let newLastRaise = room.lastRaiseAmount || currentBB;

    me.actedThisRound = true;
    let actionLogStr = '';

    if (actionType === 'fold') {
      if (isDndPokerActive(room) && getPlayerDndRoleId(me) === 'barbarian') {
        setErrorMsg('Варвар не может пасовать');
        return;
      }
      me.folded = true;
      if (room.chaosCurrentRule === 'dicePoker') {
        if (room.phase === 'diceKeep1') me.diceKeep1Done = true;
        if (room.phase === 'diceKeep2') me.diceKeep2Done = true;
      }
      actionLogStr = 'Пас';
    } else if (actionType === 'call' || actionType === 'check') {
      const toCall = room.highestBet - me.bet;
      if (room.chaosCurrentRule === 'betOrDie' && toCall === 0) {
        setErrorMsg('Чек запрещён — ставь или пас');
        return;
      }
      const isBarbarianFreeCall = isDndPokerActive(room) && getPlayerDndRoleId(me) === 'barbarian' && toCall > 0;
      const actualCall = isBarbarianFreeCall ? 0 : Math.max(0, Math.min(toCall, me.chips));
      if (!isBarbarianFreeCall) {
        me.chips -= actualCall;
        me.totalBet = (me.totalBet || 0) + actualCall;
        newPot += actualCall;
      }
      me.bet = room.highestBet;
      actionLogStr = actualCall === 0 && toCall === 0 ? 'Чек'
        : isBarbarianFreeCall ? `Колл (🪓 варвар, без оплаты)`
        : (me.chips === 0 && toCall > 0 ? 'Уравнять (олл-ин)' : me.chips === 0 && actualCall > 0 ? `Колл-олл-ин $${actualCall}` : actualCall === 0 ? 'Чек' : `Колл $${actualCall}`);
    } else if (actionType === 'raise') {
      const toCall = Math.max(0, room.highestBet - me.bet);
      const otherNotFolded = updatedPlayers.filter((p, i) => i !== myIndex && !p.folded);
      const otherWithChips = otherNotFolded.filter(p => p.chips > 0);

      // Сколько добавляем из стека (не ограничиваем стеком соперника — лишнее уйдёт в сайд-поты)
      let chipsToAdd = Math.max(0, Math.min(amount, me.chips));
      if (otherWithChips.length === 0) {
        chipsToAdd = Math.min(chipsToAdd, Math.max(0, room.highestBet - me.bet));
      }

      const isAllIn = chipsToAdd >= me.chips;
      let cappedTotal = me.bet + chipsToAdd;
      let actualAmount = chipsToAdd;
      const requiredMinRaiseTotal = room.highestBet + (room.lastRaiseAmount || currentBB);

      // Минимальный полный рейз — только если остаются фишки и это не олл-ин
      if (cappedTotal > room.highestBet && !isAllIn && cappedTotal < requiredMinRaiseTotal) {
        setErrorMsg(`Минимальный рейз: $${requiredMinRaiseTotal}`);
        return;
      }
      if (cappedTotal > room.highestBet && otherWithChips.length === 0) {
        setErrorMsg('Некому отвечать на рейз');
        return;
      }
      if (!isAllIn && chipsToAdd > 0 && cappedTotal < room.highestBet) {
        setErrorMsg(`Нужно дойти до $${room.highestBet} или идти олл-ин`);
        return;
      }

      me.chips -= actualAmount;
      me.bet += actualAmount;
      me.totalBet = (me.totalBet || 0) + actualAmount;
      newPot += actualAmount;

      const raiseSize = me.bet - room.highestBet;
      if (me.bet > newHighestBet) {
        newHighestBet = me.bet;
        const isFullRaise = raiseSize >= (room.lastRaiseAmount || currentBB);
        if (isFullRaise) {
          // Правило удвоения: следующий минимальный рейз = текущая ставка
          // (т.е. min(next raise total) = highestBet + lastRaise = 2 * highestBet)
          newLastRaise = me.bet;
          // Сбрасываем actedThisRound только при ПОЛНОМ рейзе
          updatedPlayers.forEach((p, idx) => {
            if (idx !== myIndex && !p.folded && p.chips > 0) p.actedThisRound = false;
          });
        }
      }

      if (me.bet === room.highestBet && !isAllIn) {
        actionLogStr = `Колл $${actualAmount}`;
      } else if (me.bet === room.highestBet && isAllIn) {
        actionLogStr = `Колл-олл-ин $${actualAmount}`;
      } else if (isAllIn) {
        actionLogStr = `Олл-ин $${actualAmount}`;
      } else {
        actionLogStr = `Рейз до $${me.bet}`;
      }
    }

    updatedPlayers[myIndex] = me;
    updatedPlayers = stampEliminationOnBust(updatedPlayers, room.handCount || 0);

    let updatedLogs = addLog(room.logs, `${me.name}: ${actionLogStr}`);

    const roundPatch = {
      players: updatedPlayers,
      pot: newPot,
      highestBet: newHighestBet,
      lastRaiseAmount: newLastRaise,
      logs: updatedLogs
    };

    if (isRoundOver(updatedPlayers, newHighestBet, room.phase)) {
      syncRoomPatch({
        ...roundPatch,
        ...computeAdvanceGamePhase({ ...room, ...roundPatch })
      });
    } else {
      syncRoomPatch(finishRoundOrNextTurn(room, roundPatch, myIndex, actionType === 'fold'));
    }
  };

  const handlePlayerActionRef = React.useRef(handlePlayerAction);
  handlePlayerActionRef.current = handlePlayerAction;

  // Горячая картошка: автопас через 6 сек
  useEffect(() => {
    if (!roomData || !user || roomData.chaosCurrentRule !== 'hotPotato') return;
    if (roomData.phase === 'showdown' || roomData.phase === 'pineapple' || roomData.phase === 'diceKeep1' || roomData.phase === 'diceKeep2') return;
    const myIndex = roomData.players.findIndex(p => p.id === user.uid);
    if (myIndex === -1 || roomData.turnIndex !== myIndex) return;
    const me = roomData.players[myIndex];
    if (!me || me.folded) return;
    const deadline = roomData.chaosTurnDeadline;
    if (!deadline) return;
    const ms = Math.max(0, deadline - Date.now());
    const t = setTimeout(() => {
      if (handlePlayerActionRef.current) handlePlayerActionRef.current('fold');
    }, ms);
    return () => clearTimeout(t);
  }, [roomData?.turnIndex, roomData?.chaosTurnDeadline, roomData?.chaosCurrentRule, roomData?.phase, user]);

  // Сброс режима выбора DnD при смене хода
  useEffect(() => {
    if (!roomData || !user) return;
    const myIndex = roomData.players.findIndex(p => p.id === user.uid);
    if (roomData.turnIndex !== myIndex) setDndPickMode(null);
  }, [roomData?.turnIndex, user]);

  React.useEffect(() => {
    setPineappleDiscardedLocal(false);
    pineappleDiscardedLocalRef.current = false;
  }, [roomData?.handCount]);

  React.useEffect(() => {
    pineappleDiscardedLocalRef.current = pineappleDiscardedLocal;
  }, [pineappleDiscardedLocal]);

  React.useEffect(() => {
    if (roomData && user) {
      const idx = roomData.players.findIndex(p => p.id === user.uid);
      if (idx !== -1 && roomData.players[idx]?.pineappleDiscarded) {
        setPineappleDiscardedLocal(true);
        pineappleDiscardedLocalRef.current = true;
      }
    }
  }, [roomData?.players, roomData?.handCount, user]);

  useEffect(() => {
    if (roomData && user && roomData.status === 'playing') {
      const myIndex = roomData.players.findIndex(p => p.id === user.uid);
      const isMyTurn = roomData.turnIndex === myIndex && roomData.phase !== 'showdown';
      const me = roomData.players[myIndex];

      if (isMyTurn && prevTurnRef.current !== roomData.turnIndex) {
        playTurnSound();
      }
      if (roomData.phase !== 'showdown') {
        prevTurnRef.current = roomData.turnIndex;
      }

      if (isMyTurn && me && !me.folded) {
        const currentBB = getBlindLevels(roomData.blindStructure)[roomData.blindLevel || 0].bb;
        const minRaiseTotal = roomData.highestBet + (roomData.lastRaiseAmount || currentBB);
        const minChipsToAdd = Math.max(0, minRaiseTotal - me.bet);
        const maxRaiseFromStack = me.chips;
        const minRaise = Math.min(me.chips, minChipsToAdd);
        setRaiseAmount(minRaise > 0 ? minRaise : maxRaiseFromStack);
      }
    }
  }, [roomData?.turnIndex, roomData?.highestBet, roomData?.phase, roomData?.players, user]);

  // Автостарт новой раздачи, когда все не-хост игроки нажали «Готов»
  useEffect(() => {
    if (!roomData || !user || roomData.hostId !== user.uid) return;
    if (roomData.phase !== 'showdown' || roomData.status !== 'playing') return;
    const nonHost = roomData.players.filter(p => p.id !== roomData.hostId && p.chips > 0);
    if (nonHost.length === 0) return;
    const ready = roomData.nextHandReadyIds || [];
    if (nonHost.every(p => ready.includes(p.id))) {
      startNextHandRef.current?.();
    }
  }, [roomData?.nextHandReadyIds, roomData?.phase, roomData?.status, roomData?.players, roomData?.hostId, user]);



  if (authLoading) {
    return <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-400">Загрузка игры...</div>;
  }

  if (view === 'menu') {
    const menuFieldClass = "w-full bg-transparent text-zinc-300 text-sm placeholder:text-zinc-500 outline-none";
    const menuLineClass = "border-b border-zinc-600/90 pb-2.5 transition-colors focus-within:border-teal-500/80";

    return (
      <div className="min-h-screen bg-[#0a0c0d] text-zinc-100 flex flex-col items-center justify-center px-4 py-10 font-sans relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_45%,rgba(54,163,139,0.14)_0%,transparent_70%)] pointer-events-none" aria-hidden />
        <ErrorAlert errorMsg={errorMsg} setErrorMsg={setErrorMsg} />

        <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-zinc-800/70 bg-zinc-950/60 backdrop-blur-md px-10 sm:px-12 py-10 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <div className="flex flex-col items-center mb-9">
            <Spade className="w-14 h-14 text-teal-500" strokeWidth={1.25} fill="none" aria-hidden />
            <h1 className="text-xl font-normal text-teal-500 tracking-wide mt-4">Chaos Poker</h1>
          </div>

          <div className="space-y-5">
            <div className={menuLineClass}>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className={menuFieldClass}
                placeholder="Имя"
                autoComplete="nickname"
              />
            </div>
            <div className={menuLineClass}>
              <input
                type="text"
                value={avatarInput}
                onChange={(e) => setAvatarInput(e.target.value)}
                className={menuFieldClass}
                placeholder="URL аватара (необязательно)"
              />
            </div>

            <button
              type="button"
              onClick={handleCreateRoom}
              className="w-full mt-2 bg-teal-500 hover:bg-teal-400 text-zinc-900 font-medium py-3 rounded-lg flex items-center justify-center gap-2 transition-colors shadow-[0_4px_24px_rgba(45,212,191,0.2)]"
            >
              <Plus size={18} strokeWidth={2.5} /> Создать игру
            </button>

            <div className="flex items-center gap-4 py-1">
              <div className="flex-1 h-px bg-zinc-700/90" />
              <span className="text-zinc-500 text-sm shrink-0">или</span>
              <div className="flex-1 h-px bg-zinc-700/90" />
            </div>

            <form onSubmit={handleJoinRoom} className={`${menuLineClass} flex items-end gap-3`}>
              <input
                type="text"
                value={joinIdInput}
                onChange={(e) => setJoinIdInput(e.target.value.toUpperCase())}
                className={`${menuFieldClass} flex-1 uppercase tracking-[0.2em] font-mono`}
                placeholder="Код комнаты"
                maxLength={4}
              />
              <button
                type="submit"
                className="text-teal-500 hover:text-teal-400 transition-colors pb-2 shrink-0"
                title="Войти в комнату"
              >
                <ArrowRight size={22} strokeWidth={2} />
              </button>
            </form>
          </div>
        </div>

        <p className="relative z-10 mt-8 text-zinc-600 text-xs tracking-wide">v 5.8.4 | © IGA</p>
      </div>
    );
  }


  if (view === 'game') {
    if (!roomData) return <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">Загрузка...</div>;

    const isWaiting = roomData.status === 'waiting';
    const isPlaying = roomData.status === 'playing';
    const myIndex = roomData.players.findIndex(p => p.id === user?.uid);
    const spectator = myIndex === -1;
    const me = spectator ? null : roomData.players[myIndex];
    const isMyTurn = isPlaying && roomData.turnIndex === myIndex && roomData.phase !== 'showdown';
    const isHost = roomData.hostId === user?.uid;
    const needsPineappleDiscard = isPineappleDiscardPending(roomData, me) && !pineappleDiscardedLocal;
    const needsRogueDiscard = Boolean(me?.dndRoguePending);
    const nonHostForReady = roomData.players.filter(p => p.id !== roomData.hostId && p.chips > 0);
    const nextHandReadyIds = roomData.nextHandReadyIds || [];
    const isReadyForNextHand = Boolean(user?.uid && nextHandReadyIds.includes(user.uid));

    const lobbyBlindTime = roomData.blindTimerMinutes || 5;
    const lobbyBlindStructure = roomData.blindStructure || 'standard';
    const lobbyBlindLevels = getBlindLevels(lobbyBlindStructure);
    const lobbyChaosRounds = Math.max(1, roomData.chaosRoundsPerRule || 3);
    const lobbyChaosEnabledRules = roomData.chaosEnabledRules || CHAOS_RULE_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {});
    const lobbyEnabledChaosCount = CHAOS_RULE_IDS.filter(id => lobbyChaosEnabledRules[id] !== false).length;
    const lobbyDisabledChaosCount = CHAOS_RULE_IDS.length - lobbyEnabledChaosCount;
    const lobbyCardRounds = Math.max(1, roomData.cardRoundsPerDeck || 3);
    const lobbyCardEnabledDecks = roomData.cardEnabledDecks || DEFAULT_CARD_ENABLED_DECKS();
    const lobbyEnabledDeckCount = LOBBY_CARD_DECK_IDS.filter(id => lobbyCardEnabledDecks[id] !== false).length;
    const lobbyDisabledDeckCount = LOBBY_CARD_DECK_IDS.length - lobbyEnabledDeckCount;
    const activeCardDeck = roomData.cardCurrentDeck || 'standard';
    const handDealSeed = roomData.handCount || 0;
    const isBoardCardPeek = Boolean(cardPeekId?.startsWith('board:'));
    const boardCardPeekProps = { onPeekChange: handleCardPeekChange };
    const canStartGame = roomData.players.length >= 2 && lobbyEnabledChaosCount > 0 && lobbyEnabledDeckCount > 0;

    const handleUpdateSettings = (updates) => {
      if (!isHost) return;
      const patch = { ...updates };
      if (updates.blindTimerMinutes && roomData.status === 'waiting') {
        patch.nextBlindTime = Date.now() + updates.blindTimerMinutes * 60 * 1000;
      }
      syncRoomPatch(patch);
    };
    const toggleChaosRule = (ruleId) => {
      if (!isHost) return;
      const current = lobbyChaosEnabledRules[ruleId] !== false;
      handleUpdateSettings({ chaosEnabledRules: { ...lobbyChaosEnabledRules, [ruleId]: !current } });
    };
    const enableAllChaosRules = () => {
      if (!isHost) return;
      handleUpdateSettings({ chaosEnabledRules: CHAOS_RULE_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {}) });
    };
    const disableAllChaosRules = () => {
      if (!isHost) return;
      handleUpdateSettings({ chaosEnabledRules: CHAOS_RULE_IDS.reduce((acc, id) => ({ ...acc, [id]: false }), {}) });
    };
    const toggleCardDeck = (deckId) => {
      if (!isHost) return;
      const current = lobbyCardEnabledDecks[deckId] !== false;
      handleUpdateSettings({ cardEnabledDecks: { ...lobbyCardEnabledDecks, [deckId]: !current } });
    };
    const enableAllCardDecks = () => {
      if (!isHost) return;
      handleUpdateSettings({ cardEnabledDecks: LOBBY_CARD_DECK_IDS.reduce((acc, id) => ({ ...acc, [id]: true }), {}) });
    };
    const disableAllCardDecks = () => {
      if (!isHost) return;
      handleUpdateSettings({ cardEnabledDecks: LOBBY_CARD_DECK_IDS.reduce((acc, id) => ({ ...acc, [id]: false }), {}) });
    };

    const feltLabel = 'text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]';
    const feltPanel = 'bg-black/55 border border-white/25 text-white backdrop-blur-md shadow-xl';
    const feltBtn = (active) => `py-2 rounded-lg border text-sm font-bold transition-all ${active ? 'bg-white/25 border-white text-white' : 'bg-black/30 border-white/30 text-white/90 hover:bg-white/15'} ${!isHost ? 'cursor-not-allowed opacity-60' : ''}`;

    const toCall = me ? Math.max(0, roomData.highestBet - me.bet) : 0;
    const canCallAllInMatch = me && toCall > 0 && me.chips === 0 && me.bet < roomData.highestBet;
    const blindLevels = getBlindLevels(roomData.blindStructure);
    const currentBB = blindLevels[roomData.blindLevel || 0].bb;

    const isChaosMode = !!roomData.chaosCurrentRule;
    const isDndMode = isDndPokerActive(roomData);
    const isDiceMode = isChaosMode && roomData.chaosCurrentRule === 'dicePoker';
    const myDndRole = me ? getPlayerDndRoleId(me) : null;
    const mageNextCard = isDndMode && myDndRole === 'mage' ? getDndMageNextBoardCard(roomData.deck, roomData.board) : null;
    const isDndOracle = isDndMode && myDndRole === 'oracle';
    const isDndBard = isDndMode && myDndRole === 'bard';
    const isDndVampire = isDndMode && myDndRole === 'vampire';
    const isBarbarian = myDndRole === 'barbarian';
    const dndRoleForAbility = me ? getPlayerDndRoleId(me) : null;
    const canDndOnTurn = isDndMode && isMyTurn && !needsPineappleDiscard && !needsRogueDiscard && roomData.phase !== 'showdown'
      && !roomData.phase?.startsWith('diceKeep');
    const canDndAbility = canDndOnTurn && me && !me.folded && !me.eliminated && !me.dndAbilityUsed
      && dndRoleForAbility && DND_ACTIVE_CLASSES.includes(dndRoleForAbility);
    const canDndMonk = canDndOnTurn && me?.dndClass === 'monk' && !me.dndAbilityUsed && !me.folded && roomData.dndLastAbility?.revert;
    const canDndMimicPick = canDndOnTurn && me?.dndClass === 'mimic' && !me.dndMimicClass && !me.dndAbilityUsed && !me.folded;
    const canSummonerAct = canDndAbility && dndRoleForAbility === 'summoner' && me && canSummonerSummon(roomData, me.id);
    const isBetOrDie = isChaosMode && roomData.chaosCurrentRule === 'betOrDie';
    const canCheck = toCall === 0 && !isBetOrDie;
    const activeChaosRule = isChaosMode ? getChaosRule(roomData.chaosCurrentRule) : null;
    const bannerRule = chaosBanner ? getChaosRule(chaosBanner) : null;

    const otherNotFolded = me ? roomData.players.filter((p, i) => i !== myIndex && !p.folded) : [];
    const otherWithChips = otherNotFolded.filter(p => p.chips > 0);
    const minRaiseTotal = roomData.highestBet + (roomData.lastRaiseAmount || currentBB);
    const minChipsToAdd = me ? Math.max(0, minRaiseTotal - me.bet) : 0;

    // Максимум из стека — весь стек (сайд-поты при коротких стеках соперников)
    const maxRaiseFromStack = me ? me.chips : 0;
    const minRaise = me ? Math.min(me.chips, minChipsToAdd) : 0;
    const canFullRaise = me && otherWithChips.length > 0 && me.chips >= minChipsToAdd && minChipsToAdd > 0;
    const canAllInRaise = me && otherWithChips.length > 0 && me.chips > 0
      && (me.chips < minChipsToAdd || me.bet + me.chips > roomData.highestBet);
    const canRaise = canFullRaise || canAllInRaise;

    return (
      <div
        className={`min-h-screen bg-zinc-950 text-white flex flex-col font-sans relative overflow-hidden select-none ${isPlaying ? 'pb-40' : 'pb-4'}`}
        style={getCardScaleCssVars(cardScale)}
      >
        <ErrorAlert errorMsg={errorMsg} setErrorMsg={setErrorMsg} />

        <div className={`bg-zinc-900/80 border-b border-zinc-800 backdrop-blur-md fixed top-0 w-full left-0 pointer-events-auto ${showCardSettings ? 'z-[100]' : 'z-40'} ${isChaosMode ? 'h-[5.25rem]' : 'h-14'}`}>
          <div className="p-3 flex justify-between items-center h-14">
            <div className="w-1/3 flex justify-start items-center gap-4">
              <button
                onClick={handleCopyCode}
                className={`text-xs font-mono pl-2 flex items-center gap-1.5 transition-colors cursor-pointer ${codeCopied ? 'text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'}`}
                title={codeCopied ? 'Скопировано!' : 'Копировать код'}
              >
                ID: {roomId}
                {codeCopied ? <CheckCircle2 size={12} /> : <Copy size={12} className="opacity-60" />}
              </button>
            </div>

            <div className="w-1/3 flex justify-center">
              {isWaiting ? (
                <div className="text-white/90 font-bold text-sm uppercase tracking-wider">Лобби</div>
              ) : isMyTurn ? (
                <div className="text-emerald-400 font-bold animate-pulse text-lg drop-shadow-[0_0_10px_rgba(52,211,153,0.8)] whitespace-nowrap text-center flex flex-col items-center">
                  {needsPineappleDiscard ? (
                    <span className="text-yellow-300 text-sm">🍍 Сбросьте карту или пас</span>
                  ) : (
                    <>ВАШ ХОД!</>
                  )}
                  {isChaosMode && roomData.chaosCurrentRule === 'hotPotato' && hotPotatoSeconds > 0 && (
                    <span className={`block mt-0.5 font-black tabular-nums ${hotPotatoSeconds <= 2 ? 'text-red-400 text-xl animate-pulse' : 'text-orange-400 text-lg'}`}>
                      🥔 {hotPotatoSeconds}
                    </span>
                  )}
                </div>
              ) : (
                roomData.phase !== 'showdown' && roomData.phase !== 'diceKeep1' && roomData.phase !== 'diceKeep2' && roomData.players[roomData.turnIndex] ? (
                  <div className="text-zinc-400 text-sm bg-zinc-800/50 px-4 py-1.5 rounded-full border border-zinc-700 shadow-inner truncate max-w-xs">
                    {roomData.chaosCurrentRule === 'pineapple' && isPineappleDiscardPending(roomData, roomData.players[roomData.turnIndex]) ? (
                      <>🍍 <span className="text-white font-bold">{roomData.players[roomData.turnIndex].name}</span> — сброс или пас</>
                    ) : (
                      <>Ожидание: <span className="text-white font-bold">{roomData.players[roomData.turnIndex].name}</span></>
                    )}
                    {isChaosMode && roomData.chaosCurrentRule === 'hotPotato' && hotPotatoSeconds > 0 && (
                      <span className={`ml-1.5 font-black tabular-nums ${hotPotatoSeconds <= 2 ? 'text-red-400 animate-pulse' : 'text-orange-400'}`}>
                        🥔 {hotPotatoSeconds}
                      </span>
                    )}
                  </div>
                ) : (roomData.phase === 'diceKeep1' || roomData.phase === 'diceKeep2') ? (
                  <div className="text-sky-300 font-bold text-sm whitespace-nowrap">🎲 Выберите кости для переброса</div>
                ) : (
                  <div className="text-amber-500 font-bold animate-pulse text-lg whitespace-nowrap">{roomData.phase === 'showdown' && !isHost ? 'Ожидание хоста...' : ''}</div>
                )
              )}
            </div>

            <div className="w-1/3 flex justify-end items-center gap-4 pr-4">
              <div className="text-amber-500 text-xs font-bold uppercase tracking-wider hidden sm:flex flex-col items-end leading-none">
                <div>Блайнды: {blindLevels[roomData.blindLevel || 0].sb}/{blindLevels[roomData.blindLevel || 0].bb}</div>
                <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1">Повышение через: <span className="font-mono text-zinc-200">{formatTime(timeLeft)}</span></div>
              </div>
              <div className="w-px h-8 bg-zinc-800 mx-2 hidden sm:block"></div>
              {myIndex !== -1 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCardSettings(v => !v)}
                    className={`p-2 rounded-lg border transition-colors ${showCardSettings ? 'text-white bg-zinc-700 border-zinc-500' : 'text-zinc-400 hover:text-white border-zinc-700 bg-zinc-800/80 hover:bg-zinc-700'}`}
                    title="Размер карт"
                  >
                    <Settings size={18} />
                  </button>
                  {showCardSettings && (
                    <>
                      <div className="fixed inset-0 z-[9998]" aria-hidden onClick={() => setShowCardSettings(false)} />
                      <div className="absolute right-0 top-full mt-2 z-[9999] w-72 bg-zinc-900/95 border border-zinc-600 rounded-xl shadow-2xl backdrop-blur-md p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            <Settings size={16} className="text-zinc-400" />
                            Размер карт
                          </h3>
                          <button
                            type="button"
                            onClick={() => setShowCardSettings(false)}
                            className="text-zinc-500 hover:text-white text-lg leading-none px-1"
                          >
                            ×
                          </button>
                        </div>
                        <p className="text-zinc-500 text-xs mb-3">Только у вас — стол и руки.</p>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-zinc-500 text-[10px] font-bold">{CARD_SCALE_MIN}%</span>
                          <input
                            type="range"
                            min={CARD_SCALE_MIN}
                            max={CARD_SCALE_MAX}
                            step={5}
                            value={cardScale}
                            onChange={(e) => setCardScale(Number(e.target.value))}
                            className="flex-1 accent-emerald-500 h-2 cursor-pointer"
                          />
                          <span className="text-zinc-500 text-[10px] font-bold">{CARD_SCALE_MAX}%</span>
                        </div>
                        <div className="text-center text-emerald-400 font-mono font-bold text-lg mb-3">{cardScale}%</div>
                        <button
                          type="button"
                          onClick={() => setCardScale(CARD_SCALE_DEFAULT)}
                          className="w-full py-1.5 rounded-lg border border-zinc-600 text-zinc-300 hover:bg-zinc-800 text-xs font-medium transition-colors"
                        >
                          Сброс ({CARD_SCALE_DEFAULT}%)
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              <button onClick={() => setShowExitConfirm(true)} className="text-zinc-500 hover:text-red-400 text-sm font-medium transition-colors bg-zinc-900 hover:bg-zinc-800 px-3 py-1.5 rounded-lg border border-zinc-800 cursor-pointer">Выйти</button>
            </div>
          </div>

          {/* Chaos rule sub-bar */}
          {isChaosMode && activeChaosRule && (
            <div
              className="h-7 px-4 flex items-center justify-center gap-2 bg-gradient-to-r from-purple-950/50 via-fuchsia-900/40 to-purple-950/50 border-t border-purple-700/40 cursor-help"
              title={activeChaosRule.desc}
            >
              <span className="text-base leading-none">{activeChaosRule.emoji}</span>
              <span className="text-purple-200 font-bold text-xs uppercase tracking-wider">{activeChaosRule.name}</span>
              {roomData.chaosCurrentRule === 'trump' && roomData.chaosTrumpSuit && (
                <span className="text-amber-300 font-bold text-xs ml-1">
                  Козырь: <span className={`text-base ${getSuitColorClass(roomData.chaosTrumpSuit)} drop-shadow-[0_0_6px_rgba(255,255,255,0.35)]`}>{roomData.chaosTrumpSuit}</span>
                </span>
              )}
              <span className="text-purple-300/60 text-[10px] hidden sm:inline truncate">— {activeChaosRule.desc}</span>
            </div>
          )}
        </div>

        {/* DnD role banner */}
        {dndRoleBanner && (() => {
          const roleDef = getDndClass(dndRoleBanner.roleId);
          if (!roleDef) return null;
          return (
            <div className="fixed inset-0 z-[90] pointer-events-none flex items-center justify-center px-4">
              <div
                className={`bg-gradient-to-br from-violet-950/95 via-purple-900/95 to-violet-950/95 border-2 border-violet-400 rounded-2xl px-8 py-6 shadow-2xl backdrop-blur-md max-w-md pointer-events-auto cursor-pointer ${dndRoleBannerClosing ? 'animate-[chaosExit_0.35s_ease-in_forwards]' : 'animate-[chaosEnter_0.5s_ease-out_both] hover:scale-[1.02] transition-transform duration-200'}`}
                onClick={closeDndRoleBanner}
                title="Кликни, чтобы закрыть"
              >
                <div className="text-center">
                  <div className="text-xs text-violet-300 uppercase tracking-[0.3em] font-bold mb-2">🐉 Ваш класс</div>
                  <div className="flex justify-center mb-3">
                    <DndRoleIcon roleId={dndRoleBanner.roleId} size="lg" />
                  </div>
                  <div className="text-3xl font-bold text-white mb-2 drop-shadow-lg">{roleDef.name}</div>
                  <div className="text-violet-200 text-sm">{roleDef.desc}</div>
                  <div className="text-violet-400/50 text-[10px] mt-3 uppercase tracking-widest">кликни, чтобы закрыть</div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Chaos rule change banner */}
        {bannerRule && (
          <div className="fixed inset-0 z-[90] pointer-events-none flex items-center justify-center px-4">
            <div
              className={`bg-gradient-to-br from-purple-900/95 via-fuchsia-900/95 to-purple-900/95 border-2 border-fuchsia-400 rounded-2xl px-8 py-6 shadow-2xl backdrop-blur-md max-w-md pointer-events-auto cursor-pointer ${chaosBannerClosing ? 'animate-[chaosExit_0.35s_ease-in_forwards]' : 'animate-[chaosEnter_0.5s_ease-out_both] hover:scale-[1.02] transition-transform duration-200'}`}
              onClick={closeChaosBanner}
              title="Кликни, чтобы закрыть"
            >
              <div className="text-center">
                <div className="text-xs text-fuchsia-300 uppercase tracking-[0.3em] font-bold mb-2">🎲 Новое правило</div>
                <div className="text-7xl mb-3 drop-shadow-[0_0_20px_rgba(232,121,249,0.8)]">{bannerRule.emoji}</div>
                <div className="text-3xl font-bold text-white mb-2 drop-shadow-lg">{bannerRule.name}</div>
                <div className="text-purple-200 text-sm">{bannerRule.desc}</div>
                <div className="text-fuchsia-400/50 text-[10px] mt-3 uppercase tracking-widest">кликни, чтобы закрыть</div>
              </div>
            </div>
          </div>
        )}

        {showExitConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
              <h3 className="text-xl font-bold text-white mb-2">Покинуть игру?</h3>
              <p className="text-zinc-400 text-sm mb-6">Вы уверены, что хотите выйти из лобби? Ваши фишки будут потеряны.</p>
              <div className="flex gap-3">
                <button onClick={() => setShowExitConfirm(false)} className="flex-1 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-medium transition-colors">Отмена</button>
                <button onClick={() => { setShowExitConfirm(false); handleLeaveRoom(); }} className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg font-medium shadow-lg shadow-red-900/50 transition-colors">Выйти</button>
              </div>
            </div>
          </div>
        )}

        {roomData.status === 'finished' && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-zinc-900 border border-amber-500 rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center">
              <h3 className="text-3xl font-bold text-white mb-6">Игра окончена!</h3>
              <div className="flex flex-col gap-4 mb-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
                {rankPlayersForResults(roomData.topPlayers || roomData.players).map((p, i) => (
                  <div key={p.id} className="flex items-center gap-4 bg-zinc-800/50 p-3 rounded-xl border border-zinc-700/50">
                    <div className={`text-2xl ${i === 0 ? 'text-yellow-400' : i === 1 ? 'text-zinc-300' : i === 2 ? 'text-amber-600' : 'text-zinc-500'}`}>
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`}
                    </div>
                    <img src={p.avatarUrl} alt={p.name} className={`w-12 h-12 rounded-full border-2 object-cover ${i === 0 ? 'border-yellow-400' : i === 1 ? 'border-zinc-300' : i === 2 ? 'border-amber-600' : 'border-zinc-600'}`} />
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-bold text-white text-lg truncate">{p.name}</div>
                      <div className="text-zinc-500 text-xs uppercase tracking-wider">
                        {i + 1}-е место{p.chips > 0 ? ` · $${p.chips}` : ''}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={() => { handleLeaveRoom(); }} className="w-full px-4 py-3 bg-red-600 hover:bg-red-500 text-white rounded-lg font-bold shadow-lg shadow-red-900/50 transition-colors text-lg">Выйти в меню</button>
            </div>
          </div>
        )}

        {/* Edge Buttons for Panels */}
        <button
          onClick={() => setShowRankings(true)}
          className={`fixed left-0 top-1/2 transform -translate-y-1/2 bg-zinc-800/90 hover:bg-zinc-700 border border-l-0 border-zinc-600 text-zinc-300 px-1 py-8 rounded-r-xl z-30 transition-all ${showRankings ? '-translate-x-full' : 'translate-x-0'} shadow-lg shadow-black/50 backdrop-blur-sm`}
          style={{ writingMode: 'vertical-lr' }}
        >
          <div className="transform rotate-180 text-[10px] tracking-widest font-bold uppercase">Комбинации</div>
        </button>

        <button
          onClick={() => setShowLog(true)}
          className={`fixed right-0 top-1/2 transform -translate-y-1/2 bg-zinc-800/90 hover:bg-zinc-700 border border-r-0 border-zinc-600 text-zinc-300 px-1 py-8 rounded-l-xl z-30 transition-all ${showLog ? 'translate-x-full' : 'translate-x-0'} shadow-lg shadow-black/50 backdrop-blur-sm`}
          style={{ writingMode: 'vertical-lr' }}
        >
          <div className="text-[10px] tracking-widest font-bold uppercase">Лог игры</div>
        </button>

        <div className={`fixed left-0 ${isChaosMode ? 'top-[5.25rem]' : 'top-14'} bottom-0 w-72 sm:w-80 bg-zinc-900/95 border-r border-zinc-700/50 z-50 transform transition-transform duration-300 ease-in-out backdrop-blur-xl shadow-2xl ${showRankings ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'}`}>
          {(() => {
            const chaosRulePanel = isChaosMode ? roomData.chaosCurrentRule : null;
            const isRazzPanel = chaosRulePanel === 'razz';
            const isMutationsPanel = chaosRulePanel === 'mutations';
            const isDicePanel = chaosRulePanel === 'dicePoker';
            const examples = isRazzPanel ? RAZZ_EXAMPLES : (isMutationsPanel ? MUTATIONS_EXAMPLES : (isDicePanel ? DICE_EXAMPLES : HAND_EXAMPLES));
            const titleColor = isRazzPanel ? 'text-fuchsia-400 border-fuchsia-900' : (isMutationsPanel ? 'text-lime-400 border-lime-900' : (isDicePanel ? 'text-sky-400 border-sky-900' : 'text-emerald-400 border-emerald-900'));
            return (
              <div className="p-4 h-full overflow-y-auto custom-scrollbar">
                <div className="flex justify-between items-center mb-4 pt-2">
                  <h3 className={`font-bold text-xl border-b pb-2 w-full ${titleColor}`}>
                    {isRazzPanel ? '🗑 Король Мусора' : (isMutationsPanel ? '🧬 Мутации' : (isDicePanel ? '🎲 Кости' : 'Комбинации'))}
                  </h3>
                  <button onClick={() => setShowRankings(false)} className="text-zinc-400 hover:text-white p-2 absolute right-2 top-4 bg-zinc-800 rounded-full transition-colors z-10">&times;</button>
                </div>
                {isRazzPanel && (
                  <div className="mb-4 p-3 bg-fuchsia-950/30 border border-fuchsia-800/40 rounded-lg text-[11px] text-fuchsia-200 leading-relaxed">
                    <div className="font-bold uppercase tracking-wider text-fuchsia-300 mb-1">Правила Razz</div>
                    Побеждает <b>самая слабая</b> рука.<br/>
                    • Берутся <b>5 самых низких уникальных</b> карт.<br/>
                    • <b>Туз = 1</b> (низшая карта).<br/>
                    • Пары, стриты, флеши <b>не учитываются</b>.<br/>
                    • Идеал — <b>5-4-3-2-A</b> («Колесо»).
                  </div>
                )}
                <div className="space-y-4">
                  {examples.map((ex, i) => (
                    <div key={i} className="flex flex-col gap-2 border-b border-zinc-800/50 pb-3">
                      <div className="flex flex-col">
                        <span className={`font-bold text-sm ${ex.mutation ? 'text-lime-300' : 'text-zinc-100'}`}>
                          {ex.mutation ? '🧬 ' : ''}{ex.name}
                        </span>
                        <span className="text-zinc-500 text-[10px] uppercase tracking-wider">{ex.desc}</span>
                      </div>
                      <div className="flex flex-nowrap gap-0.5 mt-1">
                        {ex.dice
                          ? (() => {
                            const usedMask = getDiceUsedMask(ex.dice);
                            return ex.dice.map((v, j) => <MiniDice key={j} value={v} dimmed={!usedMask[j]} />);
                          })()
                          : ex.cards.map((c, j) => (
                            <MiniCard key={j} rank={c.r} suit={c.s} dimmed={c.k} />
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>

        <div className={`fixed right-0 ${isChaosMode ? 'top-[5.25rem]' : 'top-14'} bottom-0 w-72 sm:w-80 bg-zinc-900/95 border-l border-zinc-700/50 z-50 transform transition-transform duration-300 ease-in-out backdrop-blur-xl shadow-2xl flex flex-col ${showLog ? 'translate-x-0 pointer-events-auto' : 'translate-x-full pointer-events-none'}`}>
          <div className="p-4 border-b border-zinc-800 flex justify-between items-center">
            <h3 className="font-bold text-xl text-emerald-400">Лог игры</h3>
            <button onClick={() => setShowLog(false)} className="text-zinc-400 hover:text-white p-2 bg-zinc-800 rounded-full transition-colors z-10">&times;</button>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3 flex flex-col-reverse">
            {(roomData.logs || []).slice().reverse().map((log, i) => {
              const isPhase = log.startsWith('---');
              const isJoinLeave = log.includes('присоединился') || log.includes(' вышел');
              const isFold = log.includes('Пас');
              const isRaise = log.includes('Рейз') || log.includes('Олл-ин');
              const isCallCheck = log.includes('Колл') || log.includes('Чек');

              return (
                <div key={i} className={`text-sm rounded p-2 transition-all duration-300 ${isPhase ? 'bg-emerald-900/40 text-emerald-300 text-center font-bold my-2 border border-emerald-800/50' : isJoinLeave ? 'text-white/90 border-l-2 border-white/40 pl-2 bg-white/5' : isFold ? 'text-zinc-500 border-l-2 border-red-900/50 pl-2 bg-zinc-900/30' : isRaise ? 'text-yellow-400 border-l-2 border-yellow-600/80 pl-2 bg-yellow-900/10' : isCallCheck ? 'text-blue-300 border-l-2 border-blue-800/50 pl-2 bg-blue-900/10' : 'text-zinc-300 border-l-2 border-zinc-700 pl-2'}`}>
                  {log}
                </div>
              )
            })}
          </div>
        </div>

        <div className={`flex-1 w-full max-w-6xl mx-auto relative p-4 sm:p-12 ${isChaosMode ? 'mt-[5.25rem]' : 'mt-14'}`}>

          <div className="absolute inset-x-12 inset-y-28 sm:inset-x-32 sm:inset-y-28 bg-emerald-800 rounded-full border-[12px] sm:border-[24px] border-zinc-900 shadow-[inset_0_0_50px_rgba(0,0,0,0.5)] flex flex-col items-center justify-center">

            {isChaosMode && roomData.chaosCurrentRule === 'trump' && roomData.chaosTrumpSuit && (
              <div className="mb-3 z-10 flex flex-col items-center">
                <span className="text-amber-300/80 text-[10px] uppercase tracking-widest font-bold">Козырь</span>
                <span className={`text-4xl sm:text-5xl leading-none drop-shadow-[0_0_16px_rgba(251,191,36,0.5)] ${getSuitColorClass(roomData.chaosTrumpSuit)}`}>{roomData.chaosTrumpSuit}</span>
              </div>
            )}

            {mageNextCard && (
              <div className="mb-2 z-10 flex flex-col items-center gap-1">
                <span className="text-violet-300/80 text-[10px] uppercase tracking-widest font-bold">🧙 Следующая на столе</span>
                <PlayingCard deckId={activeCardDeck} dealSeed={`${roomData.handCount}-${roomData.phase}-mage`} suit={mageNextCard.suit} rank={mageNextCard.rankOverride || mageNextCard.rank} />
              </div>
            )}

            {isDndOracle && roomData.dndBurns?.length > 0 && (
              <div className="mb-2 z-10 flex flex-col items-center gap-1 max-w-full px-2">
                <span className="text-violet-300/80 text-[10px] uppercase tracking-widest font-bold">🔮 Сожжённые</span>
                <div className="flex gap-1 flex-wrap justify-center">
                  {roomData.dndBurns.map((c, i) => (
                    <PlayingCard deckId={activeCardDeck} dealSeed={`${roomData.handCount}-${roomData.phase}-burn-${i}`} key={i} suit={c.suit} rank={c.rankOverride || c.rank} index={i} />
                  ))}
                </div>
              </div>
            )}

            {isWaiting ? (
              <div className="z-20 flex flex-col items-center justify-center gap-4 pointer-events-none px-4 text-center">
                <p className={`text-sm uppercase tracking-widest font-bold ${feltLabel}`}>Код комнаты</p>
                <div className="pointer-events-auto flex items-center gap-3">
                  <span className={`text-4xl sm:text-5xl font-mono font-bold tracking-widest ${feltLabel}`}>{roomId}</span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="p-2.5 rounded-lg bg-black/45 border border-white/35 text-white hover:bg-white/15 transition-all shadow-lg"
                    title={codeCopied ? 'Скопировано!' : 'Копировать код'}
                  >
                    {codeCopied ? <CheckCircle2 size={22} /> : <Copy size={22} />}
                  </button>
                </div>
                {isHost ? (
                  <button
                    type="button"
                    onClick={startNextHand}
                    disabled={!canStartGame}
                    title={roomData.players.length < 2 ? 'Нужно минимум 2 игрока' : (lobbyEnabledChaosCount === 0 ? 'Включите хотя бы одно правило' : '')}
                    className="pointer-events-auto mt-1 bg-white/20 hover:bg-white/30 disabled:bg-black/30 disabled:text-white/40 text-white font-bold py-3 px-10 rounded-xl flex items-center justify-center gap-2 border border-white/40 shadow-lg text-lg disabled:cursor-not-allowed transition-all"
                  >
                    <Play size={20} /> Начать игру
                  </button>
                ) : (
                  <p className={`text-sm font-medium ${feltLabel}`}>Ожидание хоста...</p>
                )}
                <p className={`text-xs max-w-xs ${feltLabel} opacity-90`}>
                  {roomData.players.length}/8 игроков · нажмите свободное место, чтобы пересесть
                </p>
              </div>
            ) : (
            <>
            <div className={`flex gap-2 mb-4 ${isBoardCardPeek ? 'z-[45]' : 'z-10'} flex-wrap justify-center relative`}>
              {isDiceMode ? (
                <div className="text-sky-200 text-sm font-bold bg-sky-950/40 px-4 py-2 rounded-full border border-sky-700/50">
                  🎲 Покер на костях
                </div>
              ) : (
                <>
                  {roomData.board.map((card, i) => {
                    const displayRank = card.rankOverride || card.rank;
                    const isWinningCard = roomData.phase === 'showdown' && roomData.winningCards?.some(wc => cardMatchesWinning({ suit: card.suit, rank: displayRank, rankOverride: card.rankOverride }, wc));
                    const boardPick = isMyTurn && (dndPickMode === 'warrior' || dndPickMode === 'witch');
                    if (boardPick) {
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            handleDndAbility({ boardIndex: i, delta: dndRankDelta });
                            setDndPickMode(null);
                          }}
                          className="rounded-lg ring-2 ring-violet-400 hover:ring-violet-300 hover:scale-105 transition-all"
                          title={dndPickMode === 'warrior' ? 'Заменить эту карту' : 'Изменить номинал'}
                        >
                          <PlayingCard deckId={activeCardDeck} dealSeed={`${roomData.handCount}-board-${i}`} suit={card.suit} rank={displayRank} highlight={isWinningCard} index={i} peekId={`board:${i}`} {...boardCardPeekProps} />
                        </button>
                      );
                    }
                    return <PlayingCard deckId={activeCardDeck} dealSeed={`${roomData.handCount}-board-${i}`} key={i} suit={card.suit} rank={displayRank} highlight={isWinningCard} index={i} peekId={`board:${i}`} {...boardCardPeekProps} />;
                  })}
                  {roomData.dndBoard2?.length > 0 && (
                    <div className="w-full flex flex-col items-center gap-1 mt-2">
                      <span className="text-amber-400/90 text-[10px] font-bold">🛡️ 2-й стол</span>
                      <div className="flex gap-1">
                        {roomData.dndBoard2.map((card, i) => {
                          const r2 = card.rankOverride || card.rank;
                          const winB2 = roomData.phase === 'showdown' && roomData.winningCardsBoard2?.some(wc => cardMatchesWinning({ suit: card.suit, rank: r2, rankOverride: card.rankOverride }, wc));
                          return <PlayingCard deckId={activeCardDeck} dealSeed={`${roomData.handCount}-b2-${i}`} key={`b2-${i}`} suit={card.suit} rank={r2} highlightBlue={winB2} index={i} peekId={`board:b2-${i}`} {...boardCardPeekProps} />;
                        })}
                      </div>
                    </div>
                  )}
                  {[...Array(Math.max(0, 5 - roomData.board.length))].map((_, i) => (
                    <div key={`empty-${i}`} className={`${CARD_SIZE_CLASS} bg-emerald-900/30 rounded border border-emerald-700/50`}></div>
                  ))}
                </>
              )}
            </div>

            <div className="bg-black/40 backdrop-blur-sm px-6 py-2 rounded-full border border-white/20 flex items-center gap-3 z-0 relative">
              <div className="w-6 h-6 rounded-full bg-yellow-500 border border-yellow-300 flex items-center justify-center shadow-lg">
                <div className="w-4 h-4 rounded-full border border-yellow-700/50"></div>
              </div>
              <span className={`font-bold text-xl sm:text-2xl ${feltLabel}`}>${roomData.pot}</span>
              <span className={`text-xs uppercase tracking-wider ml-2 ${feltLabel} opacity-90`}>{getPhaseLabel(roomData.phase, roomData.chaosCurrentRule)}</span>
            </div>
            </>
            )}

          </div>

          {Array.from({ length: TABLE_SEAT_COUNT }, (_, seatIndex) => {
            const p = roomData.players.find(pl => getPlayerSeatIndex(pl, roomData.players) === seatIndex);
            const { style: seatStyle } = getSeatConfig(seatIndex, 0);

            if (!p) {
              if (!isWaiting) return null;
              const canTake = myIndex !== -1;
              const isMySeat = canTake && roomData.players[myIndex]?.seatIndex === seatIndex;
              return (
                <button
                  key={`seat-${seatIndex}`}
                  type="button"
                  style={seatStyle}
                  disabled={!canTake}
                  onClick={() => handleTakeSeat(seatIndex)}
                  className={`absolute flex flex-col items-center justify-center rounded-lg border-2 border-dashed min-w-[96px] min-h-[84px] transition-all pointer-events-auto z-20 ${
                    isMySeat ? 'border-white/80 bg-white/15 shadow-lg' : 'border-white/40 bg-black/30 hover:border-white/70 hover:bg-white/10'
                  } ${!canTake ? 'opacity-40 cursor-default' : 'cursor-pointer'}`}
                >
                  <span className={`text-xs font-bold px-2 text-center ${feltLabel}`}>
                    {isMySeat ? 'Ваше место' : 'Свободно'}
                  </span>
                </button>
              );
            }

            const idx = roomData.players.findIndex(pl => pl.id === p.id);
            const isTurn = isPlaying && roomData.turnIndex === idx;
            const isDealer = isPlaying && roomData.dealerIndex === idx;
            const isWinner = roomData.winners?.includes(p.id);
            const isMe = p.id === user?.uid;
            const cardCount = p.cards?.length || p.dice?.length || 0;
            const activeRule = isChaosMode ? (roomData.chaosCurrentRule || 'normal') : 'normal';
            const isDiceModePlayer = isDicePokerRule(activeRule);
            const diceSideHorizontal = isDiceModePlayer && (seatIndex === 2 || seatIndex === 6);
            const { style, cardsClass, cardsRotated, infoAboveAvatar, dndRoleOnLeft, seatSide } = getSeatConfig(seatIndex, cardCount);
            const cardsFlexClass = cardsRotated ? 'flex-col'
              : ((seatIndex === 2 || seatIndex === 6) && (cardCount < 4 || diceSideHorizontal) ? 'flex-row items-center' : 'flex-col');
            const pColors = getPlayerColors(p.id === roomData.hostId, idx);

            const atShowdown = roomData.phase === 'showdown';
            const isBlindMode = isChaosMode && activeRule === 'blind';
            const isMirrorMode = isChaosMode && activeRule === 'mirror';
            const isPeekMode = isChaosMode && activeRule === 'showdownPeek';
            const canSeeVampireFolded = isDndVampire && !isMe && p.folded && p.cards?.length > 0;
            const bardPeekIdx = (isDndBard && !isMe && !p.folded && p.cards?.length > 0)
              ? bardPeekCardIndex(roomData.handCount, p.id, p.cards.length) : -1;
            const isPineappleDiscardPick = roomData.chaosCurrentRule === 'pineapple'
              && (roomData.phase === 'preflop' || roomData.phase === 'pineapple')
              && isMe && isTurn
              && !(p.pineappleDiscarded || pineappleDiscardedLocal);
            const isDiceKeepPhase = roomData.phase === 'diceKeep1' || roomData.phase === 'diceKeep2';
            const diceDoneKey = roomData.phase === 'diceKeep1' ? 'diceKeep1Done' : 'diceKeep2Done';
            const canSeePlayerDice = isDiceModePlayer && p.dice?.length === 5 && (!p.folded || atShowdown);
            const isSwapPick = isChaosMode && activeRule === 'swap' && isMe && isTurn && !p.chaosSwapUsed && !p.folded && !isPineappleDiscardPick && !isDiceKeepPhase && roomData.phase !== 'showdown';
            const canSeeOwnCards = isMe && (!isBlindMode || atShowdown) && (!isMirrorMode || atShowdown);
            const canSeeMirrorOpponent = isMirrorMode && !isMe && !atShowdown;
            const canSeeAllCards = atShowdown || canSeeOwnCards || canSeeMirrorOpponent || canSeeVampireFolded;
            const isDndAlchemistPick = isMe && isTurn && dndPickMode === 'alchemist';
            const isDndRoguePick = isMe && isTurn && (dndPickMode === 'rogue' || p.dndRoguePending);
            const isDndDruidPick = isMe && isTurn && dndPickMode === 'druid';

            const evalOpts = activeRule === 'trump' ? { trumpSuit: roomData.chaosTrumpSuit } : {};
            const boardForEval = dndEffectiveCards(roomData.board || []);
            const evalHand = canSeePlayerDice
              ? evaluateDiceHand(p.dice)
              : (canSeeAllCards && p.cards?.length > 0
                ? evaluate7Cards(dndEffectiveCards([...p.cards, ...boardForEval]), activeRule, evalOpts)
                : null);
            let handName = '';
            if (evalHand) {
              if (activeRule === 'razz') {
                const rankToStr = (v) => v === 1 ? 'A' : v === 10 ? '10' : v === 11 ? 'J' : v === 12 ? 'Q' : v === 13 ? 'K' : v === 14 ? 'A' : String(v);
                const lowCards = evalHand.scoreArr.slice(1).filter(v => v !== 99 && v !== undefined);
                if (lowCards.length === 5) handName = `${rankToStr(lowCards[0])}-low`;
                else if (lowCards.length > 0) {
                  const sortedAsc = [...lowCards].sort((a, b) => a - b);
                  handName = `Low: ${sortedAsc.map(rankToStr).join('-')} (${lowCards.length}/5)`;
                }
              } else {
                handName = getHandDisplayName(evalHand.scoreArr, activeRule);
              }
            }
            const showHandLabel = handName && !p.folded && (canSeePlayerDice || (canSeeAllCards && !isDiceModePlayer)) && !isPineappleDiscardPick && !isDiceKeepPhase;
            const handCardPeekProps = { onPeekChange: handleCardPeekChange };
            const handStack = (i) => i + 1;
            const isHandPeekSeat = Boolean(cardPeekId?.startsWith(`hand:${seatIndex}:`));
            const isAvatarHoverSeat = avatarHoverSeat === seatIndex;
            const seatLayerZ = isAvatarHoverSeat ? 'z-[90]'
              : isMe ? 'z-[75]'
              : isHandPeekSeat ? 'z-[60]'
              : (isTurn ? 'z-30' : 'z-20');

            return (
              <div key={p.id} style={style} className={`absolute flex flex-col items-center transition-all overflow-visible ${p.folded ? 'opacity-50 grayscale' : ''} ${isTurn && !isHandPeekSeat ? 'scale-110' : ''} ${seatLayerZ}`}>

                {isPlaying && (
                <div
                  className={`absolute ${cardsClass} flex items-center pointer-events-auto z-30 transition-all duration-300 ${cardsFlexClass}`}
                  style={cardsRotated && !diceSideHorizontal ? (
                    seatIndex === 2
                      ? { transform: 'translateY(-50%) rotate(-90deg)', transformOrigin: '35% 100%' }
                      : { transform: 'translateY(-50%) rotate(90deg)', transformOrigin: '65% 100%' }
                  ) : undefined}
                >
                  {!infoAboveAvatar && p.bet > 0 && (
                    <div className="text-yellow-200 text-xs font-bold bg-black/70 px-2 py-0.5 rounded-full border border-yellow-400/60 whitespace-nowrap shadow-lg mb-1">
                      Ставка: ${p.bet}
                    </div>
                  )}
                  {!infoAboveAvatar && showHandLabel && (
                    <div className="text-white text-xs font-bold bg-black/70 px-2 py-0.5 rounded-full border border-white/30 whitespace-nowrap shadow-lg mb-1">
                      {handName}
                    </div>
                  )}
                  <div className={`flex gap-1 ${!infoAboveAvatar ? 'mt-1' : ''}`}>
                    {canSeePlayerDice ? (
                      isDiceKeepPhase && !p.folded ? (
                        p[diceDoneKey] ? (
                          <div className="flex flex-col items-center gap-1">
                            <div className="flex gap-1 opacity-90">
                              {p.dice.map((v, i) => (
                                <DiceFace key={i} value={v} held={isMe ? p.diceHeld?.[i] : false} />
                              ))}
                            </div>
                            <span className="text-[10px] text-sky-400/80 font-bold">✓ Готов</span>
                          </div>
                        ) : isMe ? (
                          <div className="flex flex-col items-center gap-1">
                            <div className="flex gap-1">
                              {p.dice.map((v, i) => (
                                <DiceFace
                                  key={i}
                                  value={v}
                                  held={localDiceHeld[i]}
                                  onClick={() => handleDiceToggleHold(i)}
                                />
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={handleDiceRerollConfirm}
                              className="text-[10px] font-bold bg-sky-700 hover:bg-sky-600 text-white px-2 py-1 rounded border border-sky-500"
                            >
                              Перебросить остальные
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-1">
                            {p.dice.map((v, i) => (
                              <DiceFace key={i} value={v} />
                            ))}
                          </div>
                        )
                      ) : (
                        p.dice.map((v, i) => {
                          const isWinDie = isWinner && roomData.winningCards?.some(wc => wc.diceValue === v);
                          return <DiceFace key={i} value={v} highlight={isWinDie} />;
                        })
                      )
                    ) : p.cards.length > 0 ? (
                      isSwapPick ? (
                        p.cards.map((c, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleChaosSwap(i)}
                            className="relative rounded-lg ring-2 ring-teal-400/90 hover:ring-teal-300 hover:scale-105 transition-all animate-pulse"
                            title="Обменять эту карту со случайной у соперника"
                          >
                            <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed} suit={c.suit} rank={c.rank} index={i} stackOrder={handStack(i)} peekId={`hand:${seatIndex}:${i}`} {...handCardPeekProps} />
                          </button>
                        ))
                      ) : isPineappleDiscardPick ? (
                        p.cards.map((c, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handlePineappleDiscard(i)}
                            className="relative rounded-lg ring-2 ring-yellow-500/80 hover:ring-yellow-400 hover:scale-105 transition-all"
                            title="Сбросить эту карту"
                          >
                            <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed} suit={c.suit} rank={c.rank} index={i} stackOrder={handStack(i)} peekId={`hand:${seatIndex}:${i}`} {...handCardPeekProps} />
                          </button>
                        ))
                      ) : isDndAlchemistPick || isDndRoguePick || isDndDruidPick ? (
                        p.cards.map((c, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              if (isDndRoguePick || p.dndRoguePending) {
                                handleDndAbility({ discardIndex: i });
                                setDndPickMode(null);
                              } else if (isDndDruidPick) {
                                handleDndAbility({ cardIndex: i });
                                setDndPickMode(null);
                              } else {
                                handleDndAbility({ cardIndex: i, delta: dndRankDelta });
                                setDndPickMode(null);
                              }
                            }}
                            className="rounded-lg ring-2 ring-violet-400 hover:ring-violet-300 hover:scale-105 transition-all"
                          >
                            <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed} suit={c.suit} rank={c.rankOverride || c.rank} index={i} stackOrder={handStack(i)} peekId={`hand:${seatIndex}:${i}`} {...handCardPeekProps} />
                          </button>
                        ))
                      ) : canSeeAllCards ? (
                        p.cards.map((c, i) => {
                          const isBoard2Winner = atShowdown && roomData.winnersBoard2?.includes(p.id);
                          const isWinningCardB2 = isBoard2Winner && roomData.winningCardsBoard2?.some(wc => cardMatchesWinning(c, wc));
                          const isWinningCardMain = isWinner && roomData.winningCards?.some(wc => cardMatchesWinning(c, wc));
                          return (
                            <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed}
                              key={i}
                              suit={c.suit}
                              rank={c.rankOverride || c.rank}
                              highlight={isWinningCardMain && !isWinningCardB2}
                              highlightBlue={isWinningCardB2}
                              index={i}
                              stackOrder={handStack(i)}
                              peekId={`hand:${seatIndex}:${i}`}
                              {...handCardPeekProps}
                            />
                          );
                        })
                      ) : bardPeekIdx >= 0 ? (
                        <>
                          <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed} suit={p.cards[bardPeekIdx].suit} rank={p.cards[bardPeekIdx].rankOverride || p.cards[bardPeekIdx].rank} index={bardPeekIdx} stackOrder={handStack(bardPeekIdx)} peekId={`hand:${seatIndex}:${bardPeekIdx}`} {...handCardPeekProps} />
                          {p.cards.map((_, i) => (
                            i !== bardPeekIdx ? <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed} key={i} hidden index={i} /> : null
                          ))}
                        </>
                      ) : isPeekMode && !isMe ? (
                        <>
                          <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed} suit={p.cards[0].suit} rank={p.cards[0].rank} index={0} stackOrder={handStack(0)} peekId={`hand:${seatIndex}:0`} {...handCardPeekProps} />
                          {p.cards.slice(1).map((_, i) => (
                            <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed} key={i + 1} hidden index={i + 1} />
                          ))}
                        </>
                      ) : (
                        p.cards.map((_, i) => (
                          <PlayingCard deckId={activeCardDeck} dealSeed={handDealSeed} key={i} hidden index={i} />
                        ))
                      )
                    ) : (
                      <div className="h-16 w-1"></div>
                    )}
                  </div>
                </div>
                )}

                <div className="relative inline-flex items-center justify-center pointer-events-auto z-10 hover:z-[200] focus-within:z-[200]">
                  {isPlaying && infoAboveAvatar && (p.bet > 0 || showHandLabel) && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-35 flex flex-col items-center gap-0.5 pointer-events-none">
                      {p.bet > 0 && (
                        <div className="text-yellow-200 text-xs font-bold bg-black/70 px-2 py-0.5 rounded-full border border-yellow-400/60 whitespace-nowrap shadow-lg">
                          Ставка: ${p.bet}
                        </div>
                      )}
                      {showHandLabel && (
                        <div className="text-white text-xs font-bold bg-black/70 px-2 py-0.5 rounded-full border border-white/30 whitespace-nowrap shadow-lg">
                          {handName}
                        </div>
                      )}
                    </div>
                  )}
                  {isDndMode && p.dndClass && dndRoleOnLeft && (
                    <div className="absolute right-full top-1/2 -translate-y-1/2 mr-1.5 z-20">
                      <DndPlayerRole roleId={p.dndClass} mimicClass={p.dndMimicClass} side="left" />
                    </div>
                  )}
                  <div className={`bg-zinc-900 border flex flex-col items-center transition-all duration-300 ${isWinner ? 'border-yellow-400 shadow-[0_0_20px_rgba(250,204,21,0.8)] ring-2 ring-yellow-400/50' : isTurn ? pColors.border + ' ' + pColors.shadow : 'border-zinc-700'} rounded-lg p-2 text-center min-w-[110px] relative shrink-0`}>
                    {isWinner && <Crown className="absolute -top-7 left-1/2 -translate-x-1/2 z-[60] text-yellow-400 animate-pulse drop-shadow-[0_0_10px_rgba(250,204,21,1)]" size={32} />}
                    {isDealer && <div className="absolute -top-3 -left-3 w-6 h-6 bg-white text-black font-bold text-xs rounded-full flex items-center justify-center border-2 border-zinc-900 z-10">D</div>}
                    {isWaiting && p.id === roomData.hostId && (
                      <div className="absolute -top-3 -right-3 w-5 h-5 flex items-center justify-center z-10" title="Хост">
                        <Crown size={14} className="text-amber-400" />
                      </div>
                    )}
                    <AvatarHoverPreview
                      avatarUrl={p.avatarUrl}
                      name={p.name}
                      seatSide={seatSide}
                      borderClass={isTurn || isWinner ? (isWinner ? 'border-yellow-400' : pColors.border) : 'border-zinc-700'}
                      onHoverChange={(hovered) => setAvatarHoverSeat(prev => (hovered ? seatIndex : (prev === seatIndex ? null : prev)))}
                    />
                    <div className={`font-bold text-sm truncate max-w-[90px] transition-colors duration-300 ${isWinner ? 'text-yellow-400' : pColors.text}`}>{p.name}</div>
                    <div className="text-emerald-400 text-xs font-mono">${p.chips}</div>
                    {isPlaying && p.folded && <div className="absolute inset-0 bg-black/60 flex items-center justify-center rounded-lg text-red-500 font-bold text-xs uppercase transform rotate-12 backdrop-blur-[1px]">
                      {p.eliminated || (p.chips <= 0 && roomData.status === 'playing') ? 'Выбыл' : 'Пас'}
                    </div>}
                  </div>
                  {isDndMode && p.dndClass && !dndRoleOnLeft && (
                    <div className="absolute left-full top-1/2 -translate-y-1/2 ml-1.5 z-20">
                      <DndPlayerRole roleId={p.dndClass} mimicClass={p.dndMimicClass} side="right" />
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isWaiting && isHost && (
            <div className={`absolute right-full mr-2 sm:mr-3 top-16 bottom-6 w-72 sm:w-80 ${feltPanel} rounded-2xl z-30 flex flex-col overflow-hidden pointer-events-auto`}>
              <div className="px-4 py-3 border-b border-white/20 flex items-center gap-2 shrink-0">
                <Spade size={16} className="text-white/90" />
                <h3 className="font-semibold text-sm text-white">Колоды карт</h3>
              </div>
              <div className="flex flex-col flex-1 min-h-0 p-4 text-white">
                {lobbyEnabledDeckCount > 1 && (
                  <div className="shrink-0 mb-3">
                    <label className={`block text-xs uppercase tracking-wider mb-2 ${feltLabel}`}>🎴 Раундов между сменой колоды</label>
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={lobbyCardRounds <= 1} onClick={() => handleUpdateSettings({ cardRoundsPerDeck: lobbyCardRounds - 1 })} className="w-10 h-10 rounded-lg border border-white/30 bg-black/30 text-white font-bold disabled:opacity-40">−</button>
                      <div className="flex-1 text-center py-2 rounded-lg border border-white/30 bg-black/25 font-mono font-bold text-lg">{lobbyCardRounds}</div>
                      <button type="button" disabled={lobbyCardRounds >= 20} onClick={() => handleUpdateSettings({ cardRoundsPerDeck: lobbyCardRounds + 1 })} className="w-10 h-10 rounded-lg border border-white/30 bg-black/30 text-white font-bold disabled:opacity-40">+</button>
                    </div>
                  </div>
                )}
                <div className="flex flex-col flex-1 min-h-0">
                  <label className={`block text-xs uppercase tracking-wider mb-2 shrink-0 ${feltLabel}`}>🎴 Колоды в пуле ({lobbyEnabledDeckCount}/{LOBBY_CARD_DECK_IDS.length})</label>
                  <div className="flex gap-2 mb-2 shrink-0">
                    {lobbyEnabledDeckCount > 0 && (
                      <button type="button" onClick={disableAllCardDecks} className="flex-1 py-1.5 text-[10px] font-bold uppercase border border-white/25 rounded-lg bg-black/30 hover:bg-white/10 text-red-300/90">Выкл. все</button>
                    )}
                    {lobbyDisabledDeckCount > 0 && (
                      <button type="button" onClick={enableAllCardDecks} className="flex-1 py-1.5 text-[10px] font-bold uppercase border border-white/25 rounded-lg bg-black/30 hover:bg-white/10 text-emerald-300/90">Вкл. все</button>
                    )}
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-1">
                    {LOBBY_CARD_DECK_IDS.map(id => {
                      const def = getCardDeck(id);
                      const checked = lobbyCardEnabledDecks[id] !== false;
                      return (
                        <label key={id} className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer ${checked ? 'bg-white/15 border-white/35' : 'bg-black/25 border-white/15 opacity-70'}`}>
                          <input type="checkbox" checked={checked} onChange={() => toggleCardDeck(id)} className="mt-0.5 accent-white" />
                          <span className="text-base shrink-0 w-6 text-center">{def.emoji}</span>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold">{def.name}</div>
                            <div className="text-[10px] text-white/70 leading-tight">{def.desc}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {isWaiting && isHost && (
            <div className={`absolute left-full ml-2 sm:ml-3 top-16 bottom-6 w-72 sm:w-80 ${feltPanel} rounded-2xl z-30 flex flex-col overflow-hidden pointer-events-auto`}>
              <div className="px-4 py-3 border-b border-white/20 flex items-center gap-2 shrink-0">
                <Settings size={16} className="text-white/90" />
                <h3 className="font-semibold text-sm text-white">Настройки лобби</h3>
              </div>
              <div className="flex flex-col flex-1 min-h-0 p-4 text-white">
                {lobbyEnabledChaosCount > 1 && (
                  <div className="shrink-0 mb-3">
                    <label className={`block text-xs uppercase tracking-wider mb-2 ${feltLabel}`}>🎲 Раундов между сменой правила</label>
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={lobbyChaosRounds <= 1} onClick={() => handleUpdateSettings({ chaosRoundsPerRule: lobbyChaosRounds - 1 })} className="w-10 h-10 rounded-lg border border-white/30 bg-black/30 text-white font-bold disabled:opacity-40">−</button>
                      <div className="flex-1 text-center py-2 rounded-lg border border-white/30 bg-black/25 font-mono font-bold text-lg">{lobbyChaosRounds}</div>
                      <button type="button" disabled={lobbyChaosRounds >= 20} onClick={() => handleUpdateSettings({ chaosRoundsPerRule: lobbyChaosRounds + 1 })} className="w-10 h-10 rounded-lg border border-white/30 bg-black/30 text-white font-bold disabled:opacity-40">+</button>
                    </div>
                  </div>
                )}
                <div className="flex flex-col flex-1 min-h-0 mb-3">
                  <label className={`block text-xs uppercase tracking-wider mb-2 shrink-0 ${feltLabel}`}>🎲 Правила в пуле ({lobbyEnabledChaosCount}/{CHAOS_RULE_IDS.length})</label>
                  <div className="flex gap-2 mb-2 shrink-0">
                    {lobbyEnabledChaosCount > 0 && (
                      <button type="button" onClick={disableAllChaosRules} className="flex-1 py-1.5 text-[10px] font-bold uppercase border border-white/25 rounded-lg bg-black/30 hover:bg-white/10 text-red-300/90">Выкл. все</button>
                    )}
                    {lobbyDisabledChaosCount > 0 && (
                      <button type="button" onClick={enableAllChaosRules} className="flex-1 py-1.5 text-[10px] font-bold uppercase border border-white/25 rounded-lg bg-black/30 hover:bg-white/10 text-emerald-300/90">Вкл. все</button>
                    )}
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-1">
                    {CHAOS_RULE_IDS.map(id => {
                      const def = CHAOS_RULES[id];
                      const checked = lobbyChaosEnabledRules[id] !== false;
                      return (
                        <label key={id} className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer ${checked ? 'bg-white/15 border-white/35' : 'bg-black/25 border-white/15 opacity-70'}`}>
                          <input type="checkbox" checked={checked} onChange={() => toggleChaosRule(id)} className="mt-0.5 accent-white" />
                          <span className="text-base">{def.emoji}</span>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold">{def.name}</div>
                            <div className="text-[10px] text-white/70 leading-tight">{def.desc}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="shrink-0 space-y-3 pt-2 border-t border-white/15">
                  <div>
                    <label className={`block text-xs uppercase tracking-wider mb-2 flex items-center gap-1 ${feltLabel}`}><Clock size={12} /> Блайнды (мин)</label>
                    <div className="flex gap-2">
                      {[5, 10, 15, 20].map(t => (
                        <button key={t} type="button" onClick={() => handleUpdateSettings({ blindTimerMinutes: t })} className={`flex-1 ${feltBtn(lobbyBlindTime === t)}`}>{t}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className={`block text-xs uppercase tracking-wider mb-2 ${feltLabel}`}>Структура блайндов</label>
                    <div className="grid grid-cols-3 gap-2">
                      {Object.entries(BLIND_STRUCTURES).map(([key, structure]) => (
                        <button key={key} type="button" onClick={() => handleUpdateSettings({ blindStructure: key })} className={`p-2 text-center text-xs ${feltBtn(lobbyBlindStructure === key)}`}>
                          <div>{structure.name}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {isChaosMode && roomData.chaosCurrentRule === 'hotPotato' && hotPotatoSeconds > 0 && roomData.turnIndex >= 0 && roomData.phase !== 'showdown' && !roomData.phase?.startsWith('diceKeep') && (
          <div className="fixed inset-0 pointer-events-none z-[35] flex items-center justify-center">
            <div
              className={`font-black tabular-nums drop-shadow-[0_0_40px_rgba(249,115,22,0.8)] ${hotPotatoSeconds <= 2 ? 'text-red-500 text-[8rem] sm:text-[10rem] animate-pulse' : 'text-orange-400 text-[6rem] sm:text-[8rem]'}`}
              aria-hidden
            >
              {hotPotatoSeconds}
            </div>
          </div>
        )}

        {/* Bottom Action Bar — только во время игры */}
        {isPlaying && (
        <div className="bg-zinc-900/95 border-t border-zinc-800 p-4 sm:p-6 z-40 fixed bottom-0 left-0 w-full backdrop-blur-md shadow-[0_-10px_40px_rgba(0,0,0,0.5)] pointer-events-auto">
          <div className="max-w-5xl mx-auto">
            {roomData.phase === 'showdown' ? (
              isHost ? (
                <div className="flex flex-col items-center gap-2">
                  <button
                    onClick={startNextHand}
                    className="bg-amber-600 hover:bg-amber-500 text-white font-bold py-3 px-8 rounded-xl shadow-[0_0_20px_rgba(217,119,6,0.5)] border border-amber-500 animate-pulse text-lg"
                  >
                    Начать новую раздачу
                  </button>
                  {nonHostForReady.length > 0 && (
                    <p className="text-zinc-400 text-sm">
                      Готовы: {nonHostForReady.filter(p => nextHandReadyIds.includes(p.id)).length}/{nonHostForReady.length}
                      {nonHostForReady.every(p => nextHandReadyIds.includes(p.id)) && ' — все готовы, можно начинать'}
                    </p>
                  )}
                </div>
              ) : me && me.chips > 0 ? (
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReadyForNextHand}
                    disabled={isReadyForNextHand}
                    className={`font-bold py-3 px-8 rounded-xl border text-lg transition-all ${isReadyForNextHand ? 'bg-emerald-900/60 border-emerald-600 text-emerald-300 cursor-default' : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white animate-pulse'}`}
                  >
                    {isReadyForNextHand ? '✓ Готов — ожидание других' : 'Готов к новой раздаче'}
                  </button>
                </div>
              ) : (
                <p className="text-center text-zinc-400 py-2">Ожидание новой раздачи...</p>
              )
            ) : (roomData.phase === 'diceKeep1' || roomData.phase === 'diceKeep2') ? (
              <div className="text-center py-2">
                {me && !me[roomData.phase === 'diceKeep1' ? 'diceKeep1Done' : 'diceKeep2Done'] && !me.folded ? (
                  <p className="text-sky-300 font-bold animate-pulse">🎲 Выберите кости и нажмите «Перебросить остальные» — бросок у всех одновременно</p>
                ) : me && me[roomData.phase === 'diceKeep1' ? 'diceKeep1Done' : 'diceKeep2Done'] && !me.folded ? (
                  <p className="text-zinc-400">🎲 Вы готовы — ожидание остальных игроков...</p>
                ) : (
                  <p className="text-zinc-400">🎲 Ожидание готовности игроков к перебросу...</p>
                )}
              </div>
            ) : isPlaying && me && roomData.phase !== 'showdown' ? (
              <div className="flex flex-col gap-2 w-full">
                {needsRogueDiscard && isMyTurn && (
                  <p className="text-center text-violet-300 text-sm font-bold animate-pulse">🗡️ Выберите карту для сброса (плут)</p>
                )}
                {needsPineappleDiscard && isMyTurn && (
                  <p className="text-center text-yellow-300 text-sm font-bold animate-pulse">🍍 Нажмите на карту для сброса — или «Пас» без сброса</p>
                )}
                {(canDndAbility || canDndMonk || canDndMimicPick || me.dndRoguePending) && (
                  <div className="flex flex-wrap gap-1 justify-center pb-1 border-b border-violet-800/40">
                    {canDndMimicPick && [...new Set(roomData.players.map(pl => pl.dndClass).filter(c => c && c !== 'mimic' && (c !== 'summoner' || canSummonerSummon(roomData, user.uid))))].map(cls => (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => handleDndAbility({ action: 'mimicPick', mimicClass: cls })}
                        className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600 text-violet-100 hover:bg-violet-800 flex items-center gap-1"
                      >
                        <DndRoleIcon roleId={cls} size="sm" />
                        {getDndClass(cls)?.name}
                      </button>
                    ))}
                    {canDndMonk && (
                      <button type="button" onClick={() => handleDndAbility({ action: 'monk' })} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600 text-violet-100">
                        🧘 Отменить способность
                      </button>
                    )}
                    {canDndAbility && dndRoleForAbility === 'warrior' && (
                      <button type="button" onClick={() => setDndPickMode('warrior')} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">⚔️ Заменить карту на столе</button>
                    )}
                    {canDndAbility && dndRoleForAbility === 'witch' && (
                      <>
                        <button type="button" onClick={() => { setDndRankDelta(1); setDndPickMode('witch'); }} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">🧹 Стол +1</button>
                        <button type="button" onClick={() => { setDndRankDelta(-1); setDndPickMode('witch'); }} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">🧹 Стол −1</button>
                      </>
                    )}
                    {canDndAbility && dndRoleForAbility === 'alchemist' && (
                      <>
                        <button type="button" onClick={() => { setDndRankDelta(1); setDndPickMode('alchemist'); }} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">⚗️ Карта +1</button>
                        <button type="button" onClick={() => { setDndRankDelta(-1); setDndPickMode('alchemist'); }} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">⚗️ Карта −1</button>
                      </>
                    )}
                    {canDndAbility && dndRoleForAbility === 'rogue' && !me.dndRoguePending && (
                      <button type="button" onClick={() => handleDndAbility({})} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">🗡️ Взять из колоды</button>
                    )}
                    {me.dndRoguePending && <span className="text-violet-300 text-xs font-bold animate-pulse">🗡️ Выберите карту для сброса</span>}
                    {canDndAbility && dndRoleForAbility === 'druid' && (
                      <>
                        <button type="button" onClick={() => { setDndPickMode('druid'); }} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">🌿 1 карта</button>
                        <button type="button" onClick={() => handleDndAbility({ both: true })} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">🌿 Обе карты</button>
                      </>
                    )}
                    {canDndAbility && dndRoleForAbility === 'necromancer' && (
                      <button type="button" onClick={() => handleDndAbility({})} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">💀 Воскресить карту</button>
                    )}
                    {canSummonerAct && (
                      <button type="button" onClick={() => handleDndAbility({})} className="text-[10px] font-bold px-2 py-1 rounded bg-violet-900/80 border border-violet-600">
                        ✨ {roomData.board?.length === 5 ? '6-я карта' : '7-я карта'}
                      </button>
                    )}
                    {dndPickMode && (
                      <button type="button" onClick={() => setDndPickMode(null)} className="text-[10px] px-2 py-1 rounded bg-zinc-800 text-zinc-400">Отмена</button>
                    )}
                  </div>
                )}
              <div className="flex items-stretch h-10 sm:h-12 gap-2 w-full">
                <button
                  onClick={() => handlePlayerAction('fold')}
                  disabled={!isMyTurn || me.folded || isBarbarian}
                  className="h-full flex-1 bg-zinc-800 hover:bg-red-900/80 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm sm:text-base font-bold border border-zinc-700 transition-all shadow-lg active:scale-95"
                  title={isBarbarian ? 'Варвар не может пасовать' : undefined}
                >
                  Пас
                </button>

                {/* Check/Call — в «Ставь или умри» чек недоступен */}
                <div className="flex-1">
                  {canCheck ? (
                    <button
                      onClick={() => handlePlayerAction('check')}
                      disabled={!isMyTurn || me.folded || needsPineappleDiscard || needsRogueDiscard}
                      className="h-full w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm sm:text-base font-bold transition-all shadow-lg active:scale-95 border border-emerald-500"
                    >
                      Чек
                    </button>
                  ) : toCall > 0 ? (
                    <button
                      onClick={() => handlePlayerAction('call')}
                      disabled={!isMyTurn || me.folded || (me.chips === 0 && !canCallAllInMatch) || needsPineappleDiscard || needsRogueDiscard}
                      className="h-full w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm sm:text-base font-bold transition-all shadow-lg active:scale-95 border border-blue-500"
                    >
                      {canCallAllInMatch ? 'Уравнять (олл-ин)' : `Колл $${Math.min(toCall, me.chips)}`}
                    </button>
                  ) : (
                    <div className="h-full flex-1 flex items-center justify-center bg-zinc-800/60 border border-zinc-700 rounded-lg text-zinc-500 text-xs font-bold px-2 text-center">
                      🔥 Ставь
                    </div>
                  )}
                </div>

                {/* Raise Components */}
                {canFullRaise && (
                  <>
                    <div className="flex-[2] hidden sm:flex items-center gap-3 bg-zinc-800/80 px-4 rounded-lg border border-zinc-700 shadow-inner">
                      <span className="text-zinc-500 text-xs font-bold">${minRaise}</span>
                      <input
                        type="range"
                        min={minRaise}
                        max={maxRaiseFromStack}
                        step={10}
                        value={Math.max(minRaise, Math.min(raiseAmount, maxRaiseFromStack))}
                        onChange={(e) => setRaiseAmount(Number(e.target.value))}
                        className="flex-1 accent-yellow-500 h-2 bg-zinc-900 rounded-lg appearance-none cursor-pointer border border-zinc-700"
                      />
                      <span className="text-yellow-500 text-xs font-bold">${maxRaiseFromStack}</span>
                    </div>

                    <button
                      onClick={() => handlePlayerAction('raise', Math.max(minRaise, Math.min(raiseAmount, maxRaiseFromStack)))}
                      disabled={!isMyTurn || me.folded || needsPineappleDiscard || needsRogueDiscard}
                      className="flex-1 h-full bg-yellow-600 hover:bg-yellow-500 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-900 rounded-lg text-sm sm:text-base font-bold transition-all shadow-lg active:scale-95 border border-yellow-500"
                    >
                      Рейз <span className="hidden sm:inline">${Math.max(minRaise, Math.min(raiseAmount, maxRaiseFromStack))}</span>
                    </button>
                  </>
                )}
                {/* x2 / x3 быстрые мультипликаторы от минимального рейза */}
                {canFullRaise && (() => {
                  const x2 = Math.min(minRaise * 2, maxRaiseFromStack);
                  const x3 = Math.min(minRaise * 3, maxRaiseFromStack);
                  const showX2 = x2 > minRaise;
                  const showX3 = x3 > x2;
                  return (
                    <>
                      {showX2 && (
                        <button
                          onClick={() => handlePlayerAction('raise', x2)}
                          disabled={!isMyTurn || me.folded || needsPineappleDiscard || needsRogueDiscard}
                          className="flex-[0.5] h-full bg-orange-600 hover:bg-orange-500 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-900 rounded-lg text-xs sm:text-sm font-bold transition-all shadow-lg active:scale-95 border border-orange-500"
                          title={`Рейз $${x2}`}
                        >
                          ×2
                        </button>
                      )}
                      {showX3 && (
                        <button
                          onClick={() => handlePlayerAction('raise', x3)}
                          disabled={!isMyTurn || me.folded || needsPineappleDiscard || needsRogueDiscard}
                          className="flex-[0.5] h-full bg-orange-700 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs sm:text-sm font-bold transition-all shadow-lg active:scale-95 border border-orange-600"
                          title={`Рейз $${x3}`}
                        >
                          ×3
                        </button>
                      )}
                    </>
                  );
                })()}
                {canAllInRaise && (
                  <button
                    onClick={() => handlePlayerAction('raise', maxRaiseFromStack)}
                    disabled={!isMyTurn || me.folded || needsPineappleDiscard || needsRogueDiscard}
                    className="flex-[0.8] h-full bg-red-700 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm sm:text-base font-bold transition-all shadow-lg active:scale-95 border border-red-600"
                  >
                    Олл-ин
                  </button>
                )}
              </div>
              </div>
            ) : null}
          </div>
        </div>
        )}

      </div>
    );
  }

  return null;
}
