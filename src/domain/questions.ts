import type {
  Answers,
  ChoiceOption,
  Cuisine,
  CuisineAnswer,
  Food,
  ProteinAnswer,
  QuestionId,
  SpiceAnswer,
} from './types'
import { filterMainCandidates } from './recommendation'

export const QUESTION_ORDER: QuestionId[] = [
  'hunger',
  'cuisine',
  'mainCategory',
  'sideCategory',
  'taste',
  'spice',
  'protein',
  'budget',
]

export const questionCopy: Record<QuestionId, string> = {
  hunger: '지금 얼마나 배고파?',
  cuisine: '오늘 어떤 음식이 당겨?',
  mainCategory: '메인은 어떤 걸로 할까?',
  sideCategory: '같이 뭐 먹고 싶어?',
  taste: '어떤 맛이 당겨?',
  spice: '매운 건 어느 정도?',
  protein: '어떤 재료가 좋아?',
  budget: '얼마까지 괜찮아?',
}

const optionEmoji: Record<QuestionId, Record<string, string>> = {
  hunger: { LIGHT: '🥢', NORMAL: '🍚', HIGH: '🍽️', VERY_HIGH: '🤤' },
  cuisine: { KOREAN: '🍲', CHINESE: '🥟', JAPANESE: '🍣', WESTERN: '🍝', SEA: '🌴', ANY: '🎲' },
  mainCategory: { RICE: '🍚', NOODLE: '🍜', SOUP: '🥣', MEAT: '🥩', LIGHT: '🍢', SUSHI: '🍣', BURGER: '🍔', PIZZA: '🍕', ANY: '🎲' },
  sideCategory: { MEAT: '🥩', EGG: '🍳', FRIED: '🍤', SOUP: '🥣', CARB: '🍚', DUMPLING: '🥟', SEAFOOD: '🦐', RICE: '🍚', NOODLE: '🍜', GYOZA: '🥟', MINI_NOODLE: '🍜', MINI_RICE: '🍱', SALAD: '🥗', POTATO: '🍟', BREAD: '🥖', ROLL: '🌯', FRIED_RICE: '🍳', SUMMER_ROLL: '🥬', NONE: '👌', ANY: '🎲' },
  taste: { '강한 매운맛': '🔥', 고소: '🌰', 구수: '🍲', 달콤: '🍯', 달콤새콤: '🍋', 달콤짭짤: '🍯', 담백: '🌿', 상큼: '🍋', 새콤: '🍋', 시원: '❄️', 진한: '🍛', 짭짤: '🧂', 크리미: '🥛', 토마토: '🍅', 향긋: '🌿', 향신료: '🫚' },
  spice: { NONE: '🙂', MILD: '🌶️', SPICY: '🔥', VERY_SPICY: '🥵', DEATH: '☠️', ANY: '🎲' },
  protein: { PORK: '🐷', BEEF: '🐮', CHICKEN: '🐔', SEAFOOD: '🐟', VEG: '🥬', ANY: '🎲' },
  budget: { '10000': '🪙', '15000': '💵', '20000': '💳', '30000': '✨', ANY: '♾️' },
}

const labelEmoji: Record<string, string> = {
  '분식·가볍게': '🍢',
  '만두·가볍게': '🥟',
  '튀김·고기': '🍤',
  '초밥·회': '🍣',
  '버거·샌드': '🍔',
  '피자·가볍게': '🍕',
  '롤·가볍게': '🌯',
  '짜조·롤': '🌯',
  월남쌈: '🥬',
}

function withEmoji(question: QuestionId, options: ChoiceOption[]) {
  return options.map((option) => ({
    ...option,
    emoji: labelEmoji[option.label] ?? optionEmoji[question][option.value] ?? '✨',
  }))
}

export const hungerOptions: ChoiceOption[] = [
  { value: 'LIGHT', label: '살짝' },
  { value: 'NORMAL', label: '적당히' },
  { value: 'HIGH', label: '많이' },
  { value: 'VERY_HIGH', label: '엄청' },
]

export const cuisineOptions: ChoiceOption[] = [
  { value: 'KOREAN', label: '한식' },
  { value: 'CHINESE', label: '중식' },
  { value: 'JAPANESE', label: '일식' },
  { value: 'WESTERN', label: '양식' },
  { value: 'SEA', label: '동남아' },
  { value: 'ANY', label: '아무거나' },
]

const mainByCuisine: Record<CuisineAnswer, ChoiceOption[]> = {
  KOREAN: [
    { value: 'RICE', label: '밥' },
    { value: 'NOODLE', label: '면' },
    { value: 'SOUP', label: '국물' },
    { value: 'MEAT', label: '고기' },
    { value: 'LIGHT', label: '분식·가볍게' },
    { value: 'ANY', label: '아무거나' },
  ],
  CHINESE: [
    { value: 'RICE', label: '밥' },
    { value: 'NOODLE', label: '면' },
    { value: 'SOUP', label: '국물' },
    { value: 'MEAT', label: '고기요리' },
    { value: 'LIGHT', label: '만두·가볍게' },
    { value: 'ANY', label: '아무거나' },
  ],
  JAPANESE: [
    { value: 'RICE', label: '밥' },
    { value: 'NOODLE', label: '면' },
    { value: 'SOUP', label: '국물' },
    { value: 'MEAT', label: '튀김·고기' },
    { value: 'SUSHI', label: '초밥·회' },
    { value: 'ANY', label: '아무거나' },
  ],
  WESTERN: [
    { value: 'RICE', label: '밥' },
    { value: 'NOODLE', label: '면' },
    { value: 'MEAT', label: '고기' },
    { value: 'BURGER', label: '버거·샌드' },
    { value: 'PIZZA', label: '피자·가볍게' },
    { value: 'ANY', label: '아무거나' },
  ],
  SEA: [
    { value: 'RICE', label: '밥' },
    { value: 'NOODLE', label: '면' },
    { value: 'SOUP', label: '국물' },
    { value: 'MEAT', label: '고기' },
    { value: 'LIGHT', label: '롤·가볍게' },
    { value: 'ANY', label: '아무거나' },
  ],
  ANY: [
    { value: 'RICE', label: '밥' },
    { value: 'NOODLE', label: '면' },
    { value: 'SOUP', label: '국물' },
    { value: 'MEAT', label: '고기' },
    { value: 'LIGHT', label: '가볍게' },
    { value: 'ANY', label: '진짜 아무거나' },
  ],
}

const sideByCuisine: Record<Cuisine, ChoiceOption[]> = {
  KOREAN: [
    { value: 'MEAT', label: '고기' },
    { value: 'EGG', label: '계란' },
    { value: 'FRIED', label: '전·튀김' },
    { value: 'SOUP', label: '국물' },
    { value: 'CARB', label: '밥·면' },
    { value: 'NONE', label: '필요 없어' },
    { value: 'ANY', label: '아무거나' },
  ],
  CHINESE: [
    { value: 'MEAT', label: '고기' },
    { value: 'DUMPLING', label: '만두' },
    { value: 'SEAFOOD', label: '해산물' },
    { value: 'RICE', label: '밥' },
    { value: 'NOODLE', label: '면' },
    { value: 'NONE', label: '필요 없어' },
    { value: 'ANY', label: '아무거나' },
  ],
  JAPANESE: [
    { value: 'FRIED', label: '튀김' },
    { value: 'GYOZA', label: '교자' },
    { value: 'MINI_NOODLE', label: '미니 면' },
    { value: 'MINI_RICE', label: '미니 덮밥' },
    { value: 'SALAD', label: '샐러드' },
    { value: 'NONE', label: '필요 없어' },
    { value: 'ANY', label: '아무거나' },
  ],
  WESTERN: [
    { value: 'MEAT', label: '고기' },
    { value: 'POTATO', label: '감자' },
    { value: 'SALAD', label: '샐러드' },
    { value: 'BREAD', label: '빵' },
    { value: 'SOUP', label: '수프' },
    { value: 'NONE', label: '필요 없어' },
    { value: 'ANY', label: '아무거나' },
  ],
  SEA: [
    { value: 'ROLL', label: '짜조·롤' },
    { value: 'MEAT', label: '고기' },
    { value: 'FRIED_RICE', label: '볶음밥' },
    { value: 'SUMMER_ROLL', label: '월남쌈' },
    { value: 'SEAFOOD', label: '해산물' },
    { value: 'NONE', label: '필요 없어' },
    { value: 'ANY', label: '아무거나' },
  ],
}

export const budgetOptions: ChoiceOption[] = [
  { value: '10000', label: '1만' },
  { value: '15000', label: '1.5만' },
  { value: '20000', label: '2만' },
  { value: '30000', label: '3만' },
  { value: 'ANY', label: '상관없음' },
]

const spiceLabels: Record<SpiceAnswer, string> = {
  NONE: '안 매움',
  MILD: '살짝',
  SPICY: '매콤',
  VERY_SPICY: '얼큰',
  DEATH: '☠️ 죽음',
  ANY: '상관없음',
}

const proteinLabels: Record<ProteinAnswer, string> = {
  PORK: '돼지',
  BEEF: '소',
  CHICKEN: '닭',
  SEAFOOD: '생선·해산물',
  VEG: '고기 없이',
  ANY: '상관없음',
}

export function optionsForMain(cuisine: CuisineAnswer | undefined) {
  return mainByCuisine[cuisine ?? 'ANY']
}

export function optionsForSide(cuisine: CuisineAnswer | undefined) {
  if (cuisine && cuisine !== 'ANY') return sideByCuisine[cuisine]
  return [
    { value: 'MEAT', label: '고기' },
    { value: 'FRIED', label: '전·튀김' },
    { value: 'SOUP', label: '국물' },
    { value: 'CARB', label: '밥·면' },
    { value: 'NONE', label: '필요 없어' },
    { value: 'ANY', label: '아무거나' },
  ]
}

function candidatePool(answers: Answers, foods: Food[]) {
  return filterMainCandidates(
    foods,
    { ...answers, taste: undefined, spice: undefined, protein: undefined, budget: undefined },
    true,
  )
}

export function tasteOptions(answers: Answers, foods: Food[]): ChoiceOption[] {
  const counts = new Map<string, number>()
  for (const food of candidatePool(answers, foods)) {
    for (const taste of food.taste) counts.set(taste, (counts.get(taste) ?? 0) + 1)
  }
  const selected = answers.taste
  const values = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
    .map(([taste]) => taste)
    .slice(0, 6)
  if (selected && !values.includes(selected)) values.unshift(selected)
  return values.map((value) => ({ value, label: value }))
}

export function spiceOptions(answers: Answers, foods: Food[]): ChoiceOption[] {
  const levels = new Set(candidatePool(answers, foods).flatMap((food) => food.spiceLevels))
  const ordered = ['NONE', 'MILD', 'SPICY', 'VERY_SPICY', 'DEATH'] as const
  return [
    ...ordered.filter((level) => levels.has(level)).map((value) => ({
      value,
      label: spiceLabels[value],
      accent: value === 'DEATH' ? ('death' as const) : undefined,
    })),
    { value: 'ANY', label: spiceLabels.ANY },
  ]
}

export function proteinOptions(answers: Answers, foods: Food[]): ChoiceOption[] {
  const proteins = new Set(candidatePool(answers, foods).flatMap((food) => food.protein))
  const values = ['PORK', 'BEEF', 'CHICKEN', 'SEAFOOD', 'VEG'] as const
  return [
    ...values.filter((value) => proteins.has(value)).map((value) => ({ value, label: proteinLabels[value] })),
    { value: 'ANY', label: proteinLabels.ANY },
  ]
}

export function shouldAskSpice(answers: Answers, foods: Food[]) {
  return candidatePool(answers, foods).some((food) => food.spiceLevels.some((level) => level !== 'NONE'))
}

export function shouldAskProtein(answers: Answers, foods: Food[]) {
  const relevant = proteinOptions(answers, foods).filter((option) => option.value !== 'ANY')
  return relevant.length > 1
}

export function getNextQuestion(current: QuestionId, answers: Answers, foods: Food[]): QuestionId | null {
  switch (current) {
    case 'hunger':
      return 'cuisine'
    case 'cuisine':
      return 'mainCategory'
    case 'mainCategory':
      return answers.hunger === 'HIGH' || answers.hunger === 'VERY_HIGH' ? 'sideCategory' : 'taste'
    case 'sideCategory':
      return 'taste'
    case 'taste':
      if (shouldAskSpice(answers, foods)) return 'spice'
      return shouldAskProtein(answers, foods) ? 'protein' : 'budget'
    case 'spice':
      return shouldAskProtein(answers, foods) ? 'protein' : 'budget'
    case 'protein':
      return 'budget'
    case 'budget':
      return null
  }
}

export function optionsForQuestion(question: QuestionId, answers: Answers, foods: Food[]): ChoiceOption[] {
  let options: ChoiceOption[]
  switch (question) {
    case 'hunger':
      options = hungerOptions
      break
    case 'cuisine':
      options = cuisineOptions
      break
    case 'mainCategory':
      options = optionsForMain(answers.cuisine)
      break
    case 'sideCategory':
      options = optionsForSide(answers.cuisine)
      break
    case 'taste':
      options = tasteOptions(answers, foods)
      break
    case 'spice':
      options = spiceOptions(answers, foods)
      break
    case 'protein':
      options = proteinOptions(answers, foods)
      break
    case 'budget':
      options = budgetOptions
      break
  }
  return withEmoji(question, options)
}
