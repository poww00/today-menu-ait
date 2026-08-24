export type Cuisine = 'KOREAN' | 'CHINESE' | 'JAPANESE' | 'WESTERN' | 'SEA'
export type CuisineAnswer = Cuisine | 'ANY'
export type Hunger = 'LIGHT' | 'NORMAL' | 'HIGH' | 'VERY_HIGH'
export type SpiceLevel = 'NONE' | 'MILD' | 'SPICY' | 'VERY_SPICY' | 'DEATH'
export type SpiceAnswer = SpiceLevel | 'ANY'
export type Protein =
  | 'PORK'
  | 'BEEF'
  | 'CHICKEN'
  | 'SEAFOOD'
  | 'VEG'
  | 'EGG'
  | 'DAIRY'
  | 'TOFU'
  | 'MEAT_ANY'
export type ProteinAnswer = Extract<Protein, 'PORK' | 'BEEF' | 'CHICKEN' | 'SEAFOOD' | 'VEG'> | 'ANY'
export type FoodRole = 'MAIN' | 'SIDE'
export type QuestionId =
  | 'hunger'
  | 'cuisine'
  | 'mainCategory'
  | 'sideCategory'
  | 'taste'
  | 'spice'
  | 'protein'
  | 'budget'

export interface Food {
  id: string
  name: string
  cuisine: Cuisine
  category: string
  roles: FoodRole[]
  sourceRoleLabel: string
  taste: string[]
  sourceTasteLabel: string
  spiceLevels: SpiceLevel[]
  sourceSpiceLabel: string
  protein: Protein[]
  sourceProteinLabel: string
  typicalPriceMin: number
  typicalPriceMax: number
  satiety: null
  searchMode: 'GENERIC' | 'SPECIALTY'
  searchKeywords: string[]
}

export interface Pairing {
  id: string
  cuisine: Cuisine
  mainRef: string
  sideRef: string
  mainIds: string[]
  sideIds: string[]
  score: number
}

export interface SpecialtyMenu {
  name: string
  cuisineLabel: string
  searchKeywords: string[]
  searchMode: 'GENERIC' | 'SPECIALTY'
  note: string
  foodIds: string[]
}

export interface PlanData {
  source: {
    title: string
    version: string
    date: string
    foodCount: number
  }
  foods: Food[]
  pairings: Pairing[]
  specialtyPool: SpecialtyMenu[]
  unresolvedPairingLabels: string[]
}

export interface Answers {
  hunger?: Hunger
  cuisine?: CuisineAnswer
  mainCategory?: string
  sideCategory?: string
  taste?: string
  spice?: SpiceAnswer
  protein?: ProteinAnswer
  budget?: number | null
}

export interface ChoiceOption {
  value: string
  label: string
  emoji?: string
  accent?: 'death'
}

export interface DecisionTrailItem {
  question: QuestionId
  value: string
  label: string
  emoji: string
}

export interface MealSide {
  name: string
  food?: Food
  source: 'food' | 'pairing-label'
  pairingScore: number
}

export interface MealRecommendation {
  id: string
  main: Food
  side?: MealSide
  extra?: MealSide
  totalScore: number
  reasons: string[]
}
