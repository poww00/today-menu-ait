import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { AppHeader } from './components/AppHeader'
import { FireLayer } from './components/FireLayer'
import { NearbyPrompt } from './components/NearbyPrompt'
import { PersistentDecisionTray } from './components/PersistentDecisionTray'
import { QuestionScreen } from './components/QuestionScreen'
import { RestaurantResults } from './components/RestaurantResults'
import { ResultScreen } from './components/ResultScreen'
import { foods, pairings } from './data/plan'
import { subscribeToHostBackEvent } from './domain/hostBackEvent'
import { rewindQuestionFlow } from './domain/navigation'
import { getNextQuestion, optionsForQuestion } from './domain/questions'
import { mealTitle, recommendMeals } from './domain/recommendation'
import type { Answers, DecisionTrailItem, MealRecommendation, QuestionId } from './domain/types'
import { getUserLocation, LocationPermissionDeniedError, type UserLocation } from './services/location'
import {
  SEARCH_RADII,
  searchRestaurants,
  type RestaurantSearchResult,
} from './services/restaurants'

type Screen = 'question' | 'result' | 'nearby' | 'restaurants' | 'finished'

function answerValue(question: QuestionId, value: string): Partial<Answers> {
  switch (question) {
    case 'hunger': return { hunger: value as Answers['hunger'] }
    case 'cuisine': return { cuisine: value as Answers['cuisine'] }
    case 'mainCategory': return { mainCategory: value }
    case 'sideCategory': return { sideCategory: value }
    case 'taste': return { taste: value }
    case 'spice': return { spice: value as Answers['spice'] }
    case 'protein': return { protein: value as Answers['protein'] }
    case 'budget': return { budget: value === 'ANY' ? null : Number(value) }
  }
}

function selectedValue(question: QuestionId, answers: Answers) {
  if (question === 'budget') return answers.budget == null ? 'ANY' : String(answers.budget)
  return answers[question]
}

function App() {
  const appShellRef = useRef<HTMLDivElement>(null)
  const questionTrayAnchorRef = useRef<HTMLDivElement>(null)
  const resultTrayAnchorRef = useRef<HTMLDivElement>(null)
  const resultCordAnchorRef = useRef<HTMLDivElement>(null)
  const [screen, setScreen] = useState<Screen>('question')
  const [history, setHistory] = useState<QuestionId[]>(['hunger'])
  const [answers, setAnswers] = useState<Answers>({})
  const [transitioning, setTransitioning] = useState(false)
  const [pendingValue, setPendingValue] = useState<string>()
  const [decisionTrail, setDecisionTrail] = useState<DecisionTrailItem[]>([])
  const [selectedMeal, setSelectedMeal] = useState<MealRecommendation>()
  const [nearbyStatus, setNearbyStatus] = useState<'loading' | 'denied' | 'error'>('loading')
  const [location, setLocation] = useState<UserLocation>()
  const [radiusIndex, setRadiusIndex] = useState(0)
  const [restaurantResult, setRestaurantResult] = useState<RestaurantSearchResult>()
  const [restaurantLoading, setRestaurantLoading] = useState(false)
  const [showAlternatives, setShowAlternatives] = useState(false)
  const [seed] = useState(() => globalThis.crypto?.randomUUID?.() ?? 'today-menu-session')

  const question = history[history.length - 1]
  const recommendations = useMemo(
    () => screen === 'result' ? recommendMeals(foods, pairings, answers, seed, 5) : [],
    [answers, screen, seed],
  )
  const currentOptions = useMemo(
    () => optionsForQuestion(question, answers, foods),
    [answers, question],
  )
  const deathMode = answers.spice === 'DEATH'

  const restart = () => {
    setScreen('question')
    setHistory(['hunger'])
    setAnswers({})
    setPendingValue(undefined)
    setTransitioning(false)
    setDecisionTrail([])
    setSelectedMeal(undefined)
    setNearbyStatus('loading')
    setLocation(undefined)
    setRadiusIndex(0)
    setRestaurantResult(undefined)
    setShowAlternatives(false)
  }

  const chooseAnswer = (value: string) => {
    if (transitioning) return
    const selectedOption = currentOptions.find((option) => option.value === value)
    if (!selectedOption) return
    setPendingValue(value)
    setTransitioning(true)
  }

  const completeAnswerTransition = useCallback(() => {
    if (!transitioning || !pendingValue) return
    const selectedOption = currentOptions.find((option) => option.value === pendingValue)
    if (!selectedOption) return
    const updated = { ...answers, ...answerValue(question, pendingValue) }
    const next = getNextQuestion(question, updated, foods)
    setAnswers(updated)
    setDecisionTrail((current) => [...current, {
      question,
      value: pendingValue,
      label: selectedOption.label,
      emoji: selectedOption.emoji ?? '✨',
    }])
    if (next) setHistory((current) => [...current, next])
    else {
      setShowAlternatives(false)
      setScreen('result')
    }
    setPendingValue(undefined)
    setTransitioning(false)
  }, [answers, currentOptions, pendingValue, question, transitioning])

  const goBack = useCallback(() => {
    if (transitioning) return
    if (screen === 'restaurants') {
      setScreen('result')
      return
    }
    if (screen === 'nearby' || screen === 'finished') {
      setScreen('result')
      return
    }
    if (screen === 'result') {
      const rewound = rewindQuestionFlow(history, answers, decisionTrail, history.length - 1)
      setAnswers(rewound.answers)
      setDecisionTrail(rewound.decisionTrail)
      setShowAlternatives(false)
      setScreen('question')
      return
    }
    if (history.length <= 1) return
    const rewound = rewindQuestionFlow(history, answers, decisionTrail, history.length - 2)
    setAnswers(rewound.answers)
    setDecisionTrail(rewound.decisionTrail)
    setHistory(rewound.history)
  }, [answers, decisionTrail, history, screen, transitioning])

  const runRestaurantSearch = async (
    meal: MealRecommendation,
    nextRadiusIndex: number,
    knownLocation?: UserLocation,
  ) => {
    setNearbyStatus('loading')
    setRestaurantLoading(true)
    try {
      const nextLocation = knownLocation ?? location ?? (await getUserLocation())
      setLocation(nextLocation)
      const result = await searchRestaurants(meal, nextLocation, SEARCH_RADII[nextRadiusIndex])
      setRadiusIndex(nextRadiusIndex)
      setRestaurantResult(result)
      setScreen('restaurants')
    } catch (error) {
      if (error instanceof LocationPermissionDeniedError) setNearbyStatus('denied')
      else setNearbyStatus('error')
    } finally {
      setRestaurantLoading(false)
    }
  }

  const chooseMeal = (meal: MealRecommendation) => {
    setSelectedMeal(meal)
    setRestaurantResult(undefined)
    setScreen('nearby')
    void runRestaurantSearch(meal, 0)
  }

  const expandRadius = () => {
    if (!selectedMeal || !location || radiusIndex >= SEARCH_RADII.length - 1) return
    void runRestaurantSearch(selectedMeal, radiusIndex + 1, location)
  }

  const canGoBack = !transitioning
    && !(screen === 'nearby' && nearbyStatus === 'loading')
    && (screen !== 'question' || history.length > 1)

  useEffect(() => {
    if (!canGoBack) return

    return subscribeToHostBackEvent(
      () => import('@apps-in-toss/web-framework'),
      goBack,
    )
  }, [canGoBack, goBack])

  return (
    <div ref={appShellRef} className={`app-shell ${deathMode ? 'death-mode' : ''}`}>
      {deathMode ? <FireLayer /> : null}
      <AppHeader question={screen === 'question' ? question : undefined} canGoBack={canGoBack} onBack={goBack} />

      {(screen === 'question' || (screen === 'result' && !showAlternatives)) ? (
        <PersistentDecisionTray
          mode={screen === 'result' ? 'result' : 'question'}
          items={decisionTrail}
          shellRef={appShellRef}
          questionAnchorRef={questionTrayAnchorRef}
          resultAnchorRef={resultTrayAnchorRef}
          cordAnchorRef={resultCordAnchorRef}
          onSearch={() => {
            const first = recommendations[0]
            if (first) chooseMeal(first)
          }}
          onReselect={() => setShowAlternatives(true)}
        />
      ) : null}

      {screen === 'question' ? (
        <QuestionScreen
          question={question}
          options={currentOptions}
          selectedValue={pendingValue ?? selectedValue(question, answers) as string | undefined}
          decisionTrail={decisionTrail}
          disabled={transitioning}
          onSelect={chooseAnswer}
          onTransitionComplete={completeAnswerTransition}
          trayAnchorRef={questionTrayAnchorRef}
        />
      ) : null}
      {screen === 'result' ? (
        <ResultScreen
          recommendations={recommendations}
          deathMode={deathMode}
          showAlternatives={showAlternatives}
          trayAnchorRef={resultTrayAnchorRef}
          cordAnchorRef={resultCordAnchorRef}
          onChoose={chooseMeal}
          onRestart={restart}
        />
      ) : null}
      {screen === 'nearby' && selectedMeal ? (
        <NearbyPrompt
          meal={selectedMeal}
          status={nearbyStatus}
          onRetry={() => void runRestaurantSearch(selectedMeal, 0)}
          onBack={() => setScreen('result')}
        />
      ) : null}
      {screen === 'restaurants' && restaurantResult && location ? (
        <RestaurantResults
          result={restaurantResult}
          location={location}
          radius={SEARCH_RADII[radiusIndex]}
          canExpand={radiusIndex < SEARCH_RADII.length - 1}
          loading={restaurantLoading}
          onExpand={expandRadius}
          onRestart={restart}
          onFinish={() => setScreen('finished')}
        />
      ) : null}
      {screen === 'finished' && selectedMeal ? (
        <main className="finished-screen">
          <span className="question-kicker">오늘의 선택</span>
          <h1>{mealTitle(selectedMeal)}</h1>
          <p>맛있게 먹어!</p>
          <button type="button" className="text-button" onClick={restart}>처음부터</button>
        </main>
      ) : null}
    </div>
  )
}

export default App
