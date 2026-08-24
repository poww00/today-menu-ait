import planJson from './plan.generated.json'
import type { PlanData } from '../domain/types'

export const planData = planJson as PlanData
export const foods = planData.foods
export const pairings = planData.pairings
export const specialtyPool = planData.specialtyPool
