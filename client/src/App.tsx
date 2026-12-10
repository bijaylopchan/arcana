
import {
  useEffect,
  useState,
  type FormEvent,
} from 'react'

import { useAuth } from './context/AuthContext'
import AuthModal from './components/auth/AuthModal'
import Profile from './components/profile/Profile'
import { apiFetch, readResponse } from './services/authService'
import type { AuthMode } from './types/auth'
import './App.css'

// ==========================================
// TAROT TYPES
// ==========================================

type Spread = 'one-card' | 'three-card'

type CardDetails = {
  id: number
  name: string
  arcana: string
  suit: string | null
  imageFile: string | null
  keywords?: string[]
  meaning?: string
}

type DrawnCard = {
  position: number
  positionName: string
  positionMeaning: string
  deckIndex: number
  reversed?: boolean
  card?: CardDetails
}

type DeckCard = {
  deckIndex: number
  selected: boolean
  reversed?: boolean
  card: CardDetails
}

type ReadingView = {
  id: string
  question: string
  status: string
  reversalsEnabled: boolean
  spread: {
    slug: string
    name: string
    cardCount: number
    positions: {
      order: number
      name: string
      meaning: string
    }[]
  }
  cutIndex: number | null
  drawn: DrawnCard[]
  deckCards?: DeckCard[]
}

type AiInterpretation = {
  cards: {
    position: number
    interpretation: string
  }[]
  synthesis: string
  reflection: string
  model?: string
}

type InterpretationResponse = {
  traditional: unknown[] | null
  ai: AiInterpretation | null
  aiError?: string
}

// ==========================================
// HELPERS
// ==========================================

function getCardImageSrc(imageFile: string | null) {
  if (!imageFile) return null

  return imageFile.startsWith('/')
    ? imageFile
    : `/${imageFile}`
}

// ==========================================
// MAIN APPLICATION
// ==========================================

function App() {
  // ==========================================
  // AUTHENTICATION STATE
  // ==========================================

  const {
    user,
    isLoading: authLoading,
    sessionError,
    logout,
    clearSession,
    clearSessionError,
  } = useAuth()

  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [continueAfterAuth, setContinueAfterAuth] = useState(false)

  // ==========================================
  // USER PROFILE STATE
  // ==========================================

  const [showProfile, setShowProfile] = useState(false)
  const [profileSetup, setProfileSetup] = useState(false)
  const [continueAfterProfile, setContinueAfterProfile] =
    useState(false)

  const [dismissedSetupUserId, setDismissedSetupUserId] =
    useState<string | null>(null)

  const isProfileComplete = Boolean(
    user?.profile?.dateOfBirth &&
    user?.profile?.zodiacSign
  )

  const userId = user?.id

  // ==========================================
  // TAROT READING STATE
  // ==========================================

  const [selectedSpread, setSelectedSpread] =
    useState<Spread>('three-card')

  const [showSpreadSelection, setShowSpreadSelection] =
    useState(false)

  const [question, setQuestion] = useState('')
  const [reversalsEnabled, setReversalsEnabled] = useState(true)

  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState('')

  const [readingId, setReadingId] =
    useState<string | null>(null)

  const [reading, setReading] =
    useState<ReadingView | null>(null)

  const [isShuffling, setIsShuffling] = useState(false)
  const [hasShuffled, setHasShuffled] = useState(false)
  const [shuffleError, setShuffleError] = useState('')

  const [cutIndex, setCutIndex] = useState(39)
  const [hasCut, setHasCut] = useState(false)
  const [isCutting, setIsCutting] = useState(false)
  const [cutError, setCutError] = useState('')

  const [selectedSlots, setSelectedSlots] =
    useState<number[]>([])

  const [isSelecting, setIsSelecting] = useState(false)
  const [selectionError, setSelectionError] = useState('')

  const [hasRevealed, setHasRevealed] = useState(false)
  const [isRevealing, setIsRevealing] = useState(false)
  const [revealError, setRevealError] = useState('')

  const [interpretation, setInterpretation] =
    useState<AiInterpretation | null>(null)

  const [isInterpreting, setIsInterpreting] = useState(false)
  const [interpretationError, setInterpretationError] =
    useState('')

  const requiredCards =
    selectedSpread === 'one-card' ? 1 : 3

  const readingBusy =
    isCreating ||
    isShuffling ||
    isCutting ||
    isSelecting ||
    isRevealing ||
    isInterpreting

  const displayName =
    user?.profile?.preferredName ||
    user?.fullName.split(' ')[0] ||
    ''

  // ==========================================
  // AUTOMATIC PROFILE SETUP
  // ==========================================

  useEffect(() => {
    if (
      authLoading ||
      !userId ||
      isLoggingOut ||
      showAuthModal ||
      showProfile ||
      readingBusy
    ) {
      return
    }

    if (
      !isProfileComplete &&
      (
        dismissedSetupUserId !== userId ||
        showSpreadSelection
      )
    ) {
      setContinueAfterProfile(showSpreadSelection)
      setShowSpreadSelection(false)
      setProfileSetup(true)
      setShowProfile(true)
    }
  }, [
    authLoading,
    userId,
    isProfileComplete,
    isLoggingOut,
    showAuthModal,
    showProfile,
    readingBusy,
    dismissedSetupUserId,
    showSpreadSelection,
  ])

  // ==========================================
  // AUTHENTICATION MODAL
  // ==========================================

  function openAuth(
    mode: AuthMode,
    continueReading = false,
  ) {
    clearSessionError()
    setShowProfile(false)
    setProfileSetup(false)
    setContinueAfterProfile(false)
    setAuthMode(mode)
    setContinueAfterAuth(continueReading)
    setShowAuthModal(true)
  }

  function closeAuth() {
    setShowAuthModal(false)
    setContinueAfterAuth(false)
  }

  function handleAuthSuccess() {
    clearSessionError()
    setDismissedSetupUserId(null)
    setShowAuthModal(false)

    if (continueAfterAuth) {
      resetReading()
      setShowSpreadSelection(true)
    }

    setContinueAfterAuth(false)
  }

  // ==========================================
  // USER PROFILE
  // ==========================================

  function openProfile() {
    if (
      !user ||
      authLoading ||
      isLoggingOut ||
      readingBusy ||
      showSpreadSelection
    ) {
      return
    }

    clearSessionError()
    setShowAuthModal(false)
    setProfileSetup(!isProfileComplete)
    setContinueAfterProfile(false)
    setShowProfile(true)
  }

  function openProfileSetup(
    continueReading = false,
  ) {
    clearSessionError()
    setShowAuthModal(false)
    setShowSpreadSelection(false)
    setProfileSetup(true)
    setContinueAfterProfile(continueReading)
    setShowProfile(true)
  }

  function closeProfile() {
    if (userId) {
      setDismissedSetupUserId(userId)
    }

    setShowProfile(false)
    setProfileSetup(false)
    setContinueAfterProfile(false)
  }

  function handleProfileSetupComplete() {
    const shouldContinue = continueAfterProfile

    setShowProfile(false)
    setProfileSetup(false)
    setContinueAfterProfile(false)
    setDismissedSetupUserId(null)

    if (shouldContinue) {
      resetReading()
      setShowSpreadSelection(true)
    }
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  async function handleLogout() {
    if (isLoggingOut || readingBusy || showProfile) return

    setIsLoggingOut(true)
    clearSessionError()

    try {
      await logout()

      setShowProfile(false)
      setProfileSetup(false)
      setContinueAfterProfile(false)
      setDismissedSetupUserId(null)

      setShowSpreadSelection(false)
      setShowAuthModal(false)
      setContinueAfterAuth(false)

      resetReading()
    } catch {
      // AuthContext handles the session error.
    } finally {
      setIsLoggingOut(false)
    }
  }

  // ==========================================
  // AUTHENTICATED READING REQUESTS
  // ==========================================

  async function readingFetch(
    path: string,
    options: RequestInit = {},
  ) {
    const response = await apiFetch(path, options)

    if (response.status === 401) {
      clearSession()
      resetReading()

      setShowProfile(false)
      setProfileSetup(false)
      setContinueAfterProfile(false)
      setDismissedSetupUserId(null)

      setShowSpreadSelection(false)
      openAuth('login', true)

      throw new Error(
        'Your session has expired. Please log in again.',
      )
    }

    return response
  }

  // ==========================================
  // CREATE READING
  // ==========================================

  async function handleCreateReading(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!user) {
      setShowSpreadSelection(false)
      openAuth('login', true)
      return
    }

    if (!isProfileComplete) {
      openProfileSetup(true)
      return
    }

    setIsCreating(true)
    setError('')

    try {
      const response = await readingFetch('/readings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question,
          spreadSlug: selectedSpread,
          reversalsEnabled,
        }),
      })

      const data = await readResponse(response)

      setReadingId(data.id)
      setReading(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong.',
      )
    } finally {
      setIsCreating(false)
    }
  }

  // ==========================================
  // SHUFFLE DECK
  // ==========================================

  async function handleShuffle() {
    if (!readingId) return

    setIsShuffling(true)
    setShuffleError('')

    try {
      const response = await readingFetch(
        `/readings/${readingId}/shuffle`,
        { method: 'POST' },
      )

      const data = await readResponse(response)

      setReading(data)
      setHasShuffled(true)
    } catch (err) {
      setShuffleError(
        err instanceof Error
          ? err.message
          : 'Could not shuffle the deck.',
      )
    } finally {
      setIsShuffling(false)
    }
  }

  // ==========================================
  // CUT DECK
  // ==========================================

  async function handleCut(skip = false) {
    if (!readingId) return

    setIsCutting(true)
    setCutError('')

    try {
      const response = await readingFetch(
        `/readings/${readingId}/cut`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(skip ? {} : { cutIndex }),
        },
      )

      const data = await readResponse(response)

      setReading(data)
      setHasCut(true)
      setSelectedSlots([])
    } catch (err) {
      setCutError(
        err instanceof Error
          ? err.message
          : 'Could not cut the deck.',
      )
    } finally {
      setIsCutting(false)
    }
  }

  // ==========================================
  // CARD SELECTION
  // ==========================================

  function toggleSlot(slot: number) {
    if (isSelecting) return

    setSelectionError('')

    setSelectedSlots((current) => {
      if (current.includes(slot)) {
        return current.filter((item) => item !== slot)
      }

      if (current.length >= requiredCards) {
        return current
      }

      return [...current, slot]
    })
  }

  async function handleSelectCards() {
    if (
      !readingId ||
      selectedSlots.length !== requiredCards
    ) {
      return
    }

    setIsSelecting(true)
    setSelectionError('')

    try {
      const response = await readingFetch(
        `/readings/${readingId}/select`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            slots: selectedSlots,
          }),
        },
      )

      const data = await readResponse(response)

      setReading(data)
    } catch (err) {
      setSelectionError(
        err instanceof Error
          ? err.message
          : 'Could not lock your cards.',
      )
    } finally {
      setIsSelecting(false)
    }
  }

  // ==========================================
  // REVEAL CARDS
  // ==========================================

  async function handleReveal() {
    if (!readingId) return

    setIsRevealing(true)
    setRevealError('')

    try {
      const response = await readingFetch(
        `/readings/${readingId}/reveal`,
        { method: 'POST' },
      )

      const data: ReadingView =
        await readResponse(response)

      if (
        !Array.isArray(data.deckCards) ||
        data.deckCards.length !== 78
      ) {
        throw new Error(
          'The complete deck was not returned. Please check the server.',
        )
      }

      setReading(data)
      setHasRevealed(true)
    } catch (err) {
      setRevealError(
        err instanceof Error
          ? err.message
          : 'Could not reveal your cards.',
      )
    } finally {
      setIsRevealing(false)
    }
  }

  // ==========================================
  // AI INTERPRETATION
  // ==========================================

  async function handleInterpret() {
    if (!readingId) return

    setIsInterpreting(true)
    setInterpretationError('')

    try {
      const response = await readingFetch(
        `/readings/${readingId}/interpret`,
        { method: 'POST' },
      )

      const data: InterpretationResponse =
        await readResponse(response)

      if (data.ai) {
        setInterpretation(data.ai)
      } else {
        setInterpretationError(
          data.aiError ||
            'Could not generate your AI interpretation. Please try again.',
        )
      }
    } catch (err) {
      setInterpretationError(
        err instanceof Error
          ? err.message
          : 'Could not generate your interpretation.',
      )
    } finally {
      setIsInterpreting(false)
    }
  }

  // ==========================================
  // RESET READING
  // ==========================================

  function resetReading() {
    setQuestion('')
    setReversalsEnabled(true)
    setReadingId(null)
    setReading(null)

    setError('')
    setShuffleError('')
    setCutError('')
    setSelectionError('')
    setRevealError('')
    setInterpretationError('')

    setInterpretation(null)

    setIsCreating(false)
    setIsShuffling(false)
    setIsCutting(false)
    setIsSelecting(false)
    setIsRevealing(false)
    setIsInterpreting(false)

    setHasShuffled(false)
    setHasCut(false)
    setHasRevealed(false)

    setSelectedSlots([])
    setCutIndex(39)
  }

  function startNewReading() {
    if (
      authLoading ||
      readingBusy ||
      isLoggingOut ||
      showProfile
    ) {
      return
    }

    if (!user) {
      setShowSpreadSelection(false)
      openAuth('login', true)
      return
    }

    if (!isProfileComplete) {
      openProfileSetup(true)
      return
    }

    resetReading()
    setShowSpreadSelection(true)
  }

  function closeReading() {
    if (!readingBusy) {
      setShowSpreadSelection(false)
    }
  }

  // ==========================================
  // USER INTERFACE
  // ==========================================

  return (
    <main className="app-shell">

      {/* NAVIGATION */}

      <nav className="navbar">
        <a className="brand" href="/">
          <span className="brand-symbol">✧</span>
          <span>ARCANA</span>
        </a>

        <div className="nav-links">
          <a href="#about">About</a>
          <a href="#readings">Readings</a>
        </div>

        <div className="auth-nav-actions">
          {authLoading ? (
            <span className="auth-nav-loading">
              Loading...
            </span>
          ) : user ? (
            <>
              <button
                type="button"
                className="profile-nav-button"
                onClick={openProfile}
                disabled={
                  isLoggingOut ||
                  readingBusy ||
                  showSpreadSelection ||
                  showProfile
                }
                aria-label="Open my profile"
                title="My Profile"
              >
                <span className="profile-nav-symbol">
                  ✧
                </span>

                <span className="profile-nav-name">
                  {displayName}
                </span>
              </button>

              <button
                type="button"
                className="auth-nav-link"
                onClick={handleLogout}
                disabled={
                  isLoggingOut ||
                  readingBusy ||
                  showProfile
                }
              >
                {isLoggingOut
                  ? 'Signing out...'
                  : 'Sign out'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="auth-nav-link"
                onClick={() => openAuth('login')}
              >
                Log in
              </button>

              <button
                type="button"
                className="auth-signup-button"
                onClick={() => openAuth('register')}
              >
                Sign up
              </button>
            </>
          )}

          <button
            className="nav-button"
            onClick={startNewReading}
            disabled={
              authLoading ||
              readingBusy ||
              isLoggingOut ||
              showProfile
            }
          >
            Begin reading <span>↗</span>
          </button>
        </div>
      </nav>

      {sessionError && (
        <p className="auth-session-error" role="alert">
          {sessionError}
        </p>
      )}

      {/* HERO SECTION */}

      <section className="hero-section">
        <div className="hero-glow" />

        <div className="hero-content">
          <p className="eyebrow">
            <span className="eyebrow-line" />
            A MOMENT OF CLARITY
            <span className="eyebrow-line" />
          </p>

          {user && (
            <p className="auth-welcome-message">
              Welcome, {displayName}. Your journey awaits.
            </p>
          )}

          <h1>
            Discover what
            <br />
            <span>lies within.</span>
          </h1>

          <p className="hero-description">
            The cards do not decide your future. They invite you to
            explore your thoughts, understand the present, and find
            perspective in the questions that matter.
          </p>

          <button
            className="primary-button"
            onClick={startNewReading}
            disabled={
              authLoading ||
              readingBusy ||
              isLoggingOut ||
              showProfile
            }
          >
            Begin your reading <span>✧</span>
          </button>

          <p className="hero-note">
            78 CARDS · YOUR INTENTION · YOUR JOURNEY
          </p>
        </div>

        <div
          className="hero-art"
          aria-label="Decorative tarot card illustration"
        >
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="star star-one">✦</div>
          <div className="star star-two">✧</div>
          <div className="star star-three">✦</div>

          <div className="tarot-card">
            <div className="card-inner">
              <span className="card-number">XVII</span>

              <div className="card-art">
                <span className="card-moon">☾</span>
                <span className="card-star">✦</span>
                <div className="card-person">☼</div>
                <div className="card-horizon" />
              </div>

              <span className="card-title">THE STAR</span>

              <span className="card-subtitle">
                HOPE · INSPIRATION · RENEWAL
              </span>
            </div>
          </div>
        </div>

        <div className="scroll-indicator">
          <span />
          SCROLL TO EXPLORE
        </div>
      </section>

      {/* ABOUT SECTION */}

      <section className="intro-section" id="about">
        <p className="eyebrow">THE ART OF REFLECTION</p>

        <h2>
          Not fortune telling.
          <br />
          <span>A conversation with yourself.</span>
        </h2>

        <p>
          Every card carries a story, a symbol, and a perspective.
          Explore traditional Rider–Waite–Smith meanings alongside
          thoughtful AI interpretations to make your reading personal.
        </p>
      </section>

      {/* READING SPREADS */}

      <section className="readings-section" id="readings">
        <div className="section-heading">
          <p className="eyebrow">CHOOSE YOUR PATH</p>
          <h2>Your reading begins here.</h2>
          <p>Choose a spread that feels right for your question.</p>
        </div>

        <div className="spread-grid">
          <button
            className={`spread-card ${
              selectedSpread === 'one-card' ? 'selected' : ''
            }`}
            onClick={() => setSelectedSpread('one-card')}
            disabled={
              showSpreadSelection ||
              readingBusy ||
              showProfile
            }
          >
            <div className="spread-visual one-card-visual">
              <div className="mini-card">✧</div>
            </div>

            <span className="spread-number">01 CARD</span>

            <h3>One Card</h3>

            <p>
              A simple moment of guidance. Focus on one question or
              the energy surrounding your day.
            </p>

            <span className="spread-select">
              {selectedSpread === 'one-card'
                ? 'Selected ✓'
                : 'Choose spread →'}
            </span>
          </button>

          <button
            className={`spread-card ${
              selectedSpread === 'three-card' ? 'selected' : ''
            }`}
            onClick={() => setSelectedSpread('three-card')}
            disabled={
              showSpreadSelection ||
              readingBusy ||
              showProfile
            }
          >
            <div className="spread-visual three-card-visual">
              <div className="mini-card mini-left">✧</div>
              <div className="mini-card mini-middle">☾</div>
              <div className="mini-card mini-right">✦</div>
            </div>

            <span className="spread-number">03 CARDS</span>

            <h3>Three Cards</h3>

            <p>
              Explore the past, present, and future to reflect on how
              your journey is unfolding.
            </p>

            <span className="spread-select">
              {selectedSpread === 'three-card'
                ? 'Selected ✓'
                : 'Choose spread →'}
            </span>
          </button>
        </div>

        <button
          className="primary-button readings-cta"
          onClick={startNewReading}
          disabled={
            authLoading ||
            readingBusy ||
            isLoggingOut ||
            showProfile
          }
        >
          Continue with{' '}
          {selectedSpread === 'one-card'
            ? 'One Card'
            : 'Three Cards'}
          <span>↗</span>
        </button>
      </section>

      {/* FOOTER */}

      <footer className="footer">
        <a className="brand" href="/">
          <span className="brand-symbol">✧</span>
          <span>ARCANA</span>
        </a>

        <p>A space for reflection, insight, and self-discovery.</p>

        <span className="footer-copy">© 2026 ARCANA</span>
      </footer>

      {/* AUTHENTICATION MODAL */}

      <AuthModal
        isOpen={showAuthModal}
        mode={authMode}
        onClose={closeAuth}
        onModeChange={setAuthMode}
        onSuccess={handleAuthSuccess}
      />

      {/* USER PROFILE MODAL */}

      {showProfile && user && (
        <Profile
          key={user.id}
          isOpen={showProfile}
          onClose={closeProfile}
          isSetup={profileSetup}
          onSetupComplete={handleProfileSetupComplete}
        />
      )}

      {/* ======================================
          TAROT READING MODAL
          ====================================== */}

      {showSpreadSelection &&
        user &&
        isProfileComplete &&
        !showProfile &&
        !showAuthModal && (
        <div
          className="modal-backdrop"
          onClick={closeReading}
        >
          <div
            className="reading-modal intention-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={closeReading}
              disabled={readingBusy}
              aria-label="Close"
            >
              ×
            </button>

            {/* SET INTENTION */}

            {!readingId ? (
              <>
                <p className="eyebrow">
                  BEFORE THE CARDS ARE DRAWN
                </p>

                <h2>Set your intention.</h2>

                <p className="intention-description">
                  {displayName}, take a moment to reflect.
                  What would you like to explore?
                  There is no need to find the perfect words.
                </p>

                <form onSubmit={handleCreateReading}>
                  <label
                    className="intention-label"
                    htmlFor="reading-question"
                  >
                    YOUR QUESTION OR INTENTION
                  </label>

                  <textarea
                    id="reading-question"
                    value={question}
                    onChange={(event) =>
                      setQuestion(event.target.value)
                    }
                    placeholder="What would you like guidance or perspective on?"
                    maxLength={500}
                    required
                    rows={4}
                  />

                  <div className="character-count">
                    {question.length}/500
                  </div>

                  <div className="intention-preferences">
                    <div>
                      <span className="preference-title">
                        Reversed cards
                      </span>

                      <span className="preference-description">
                        Include reversed card meanings in your reading.
                      </span>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={reversalsEnabled}
                      aria-label="Include reversed cards"
                      className={`toggle-switch ${
                        reversalsEnabled ? 'active' : ''
                      }`}
                      onClick={() =>
                        setReversalsEnabled(!reversalsEnabled)
                      }
                    >
                      <span />
                    </button>
                  </div>

                  <div className="selected-spread-label">
                    SELECTED SPREAD

                    <span>
                      {selectedSpread === 'one-card'
                        ? 'One Card'
                        : 'Three Cards'}
                    </span>
                  </div>

                  {error && (
                    <p className="form-error" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="primary-button intention-submit"
                    disabled={isCreating || !question.trim()}
                  >
                    {isCreating
                      ? 'Setting your intention...'
                      : 'Continue'}

                    {!isCreating && <span>✧</span>}
                  </button>
                </form>
              </>

            /* SHUFFLE DECK */

            ) : !hasShuffled ? (
              <div className="success-content">
                <div className="success-symbol">✧</div>

                <p className="eyebrow">
                  YOUR INTENTION IS SET
                </p>

                <h2>A new journey begins.</h2>

                <p>
                  Your intention has been saved. Take a moment to clear
                  your mind before preparing the cards.
                </p>

                <div className="modal-choice">
                  {selectedSpread === 'one-card'
                    ? 'One Card Reading'
                    : 'Three Card Reading'}
                </div>

                {shuffleError && (
                  <p className="form-error" role="alert">
                    {shuffleError}
                  </p>
                )}

                <button
                  className="primary-button"
                  onClick={handleShuffle}
                  disabled={isShuffling}
                >
                  {isShuffling
                    ? 'Shuffling the deck...'
                    : 'Begin shuffling'}

                  {!isShuffling && <span>✧</span>}
                </button>
              </div>

            /* CUT DECK */

            ) : !hasCut ? (
              <div className="success-content">
                <div className="success-symbol">✧</div>

                <p className="eyebrow">
                  THE DECK IS SHUFFLED
                </p>

                <h2>Cut the deck.</h2>

                <p>
                  Your 78 cards have been shuffled. Choose where you would
                  like to cut the deck, or continue without a cut.
                </p>

                <div className="cut-control">
                  <div className="cut-control-heading">
                    <span>TOP OF DECK</span>
                    <span>78 CARDS</span>
                  </div>

                  <div className="cut-stack">
                    {Array.from({ length: 26 }, (_, i) => (
                      <div
                        key={i}
                        className="cut-stack-card"
                        style={{
                          height: `${30 + (i % 4) * 4}px`,
                        }}
                      />
                    ))}
                  </div>

                  <label
                    htmlFor="cut-position"
                    className="cut-label"
                  >
                    CHOOSE YOUR CUT POSITION: {cutIndex}
                  </label>

                  <input
                    id="cut-position"
                    type="range"
                    min="1"
                    max="77"
                    value={cutIndex}
                    onChange={(event) =>
                      setCutIndex(Number(event.target.value))
                    }
                  />

                  <div className="cut-range-labels">
                    <span>1</span>
                    <span>77</span>
                  </div>
                </div>

                {cutError && (
                  <p className="form-error" role="alert">
                    {cutError}
                  </p>
                )}

                <button
                  className="primary-button"
                  onClick={() => handleCut(false)}
                  disabled={isCutting}
                >
                  {isCutting
                    ? 'Cutting the deck...'
                    : 'Cut the deck'}

                  {!isCutting && <span>✧</span>}
                </button>

                <button
                  type="button"
                  className="text-action"
                  onClick={() => handleCut(true)}
                  disabled={isCutting}
                >
                  Skip cut
                </button>
              </div>

            /* SELECT CARDS */

            ) : reading?.status === 'CUT' ? (
              <div className="success-content card-selection-content">
                <div className="success-symbol">✧</div>

                <p className="eyebrow">
                  YOUR DECK IS READY
                </p>

                <h2>Choose your cards.</h2>

                <p>
                  Take your time. Select {requiredCards} face-down
                  {requiredCards === 1 ? ' card' : ' cards'} that
                  draw your attention. Your choices will be locked
                  once you continue.
                </p>

                <div className="face-down-grid">
                  {Array.from({ length: 78 }, (_, slot) => {
                    const selected =
                      selectedSlots.includes(slot)

                    return (
                      <button
                        key={slot}
                        type="button"
                        aria-label={`Card position ${slot + 1}${
                          selected ? ', selected' : ''
                        }`}
                        aria-pressed={selected}
                        onClick={() => toggleSlot(slot)}
                        disabled={isSelecting}
                        className={`face-down-card ${
                          selected ? 'chosen' : ''
                        }`}
                      >
                        {selected ? '✦' : '✧'}
                      </button>
                    )
                  })}
                </div>

                <p className="modal-note">
                  {selectedSlots.length} of {requiredCards} selected
                </p>

                {selectionError && (
                  <p className="form-error" role="alert">
                    {selectionError}
                  </p>
                )}

                <button
                  className="primary-button"
                  onClick={handleSelectCards}
                  disabled={
                    isSelecting ||
                    selectedSlots.length !== requiredCards
                  }
                >
                  {isSelecting
                    ? 'Locking your cards...'
                    : 'Confirm selection'}

                  {!isSelecting && <span>✧</span>}
                </button>
              </div>

            /* READY TO REVEAL */

            ) : reading?.status === 'LOCKED' && !hasRevealed ? (
              <div className="success-content">
                <div className="success-symbol">✧</div>

                <p className="eyebrow">
                  YOUR CARDS ARE SELECTED
                </p>

                <h2>Ready to reveal?</h2>

                <p>
                  Your selection is locked. Take a breath and prepare
                  to discover the cards chosen for your reading.
                </p>

                <div className="modal-choice">
                  {requiredCards}{' '}
                  {requiredCards === 1 ? 'card' : 'cards'} selected
                </div>

                {revealError && (
                  <p className="form-error" role="alert">
                    {revealError}
                  </p>
                )}

                <button
                  className="primary-button"
                  onClick={handleReveal}
                  disabled={isRevealing}
                >
                  {isRevealing
                    ? 'Revealing your cards...'
                    : 'Reveal my cards'}

                  {!isRevealing && <span>✧</span>}
                </button>
              </div>

            /* REVEALED READING */

            ) : hasRevealed && reading ? (
              <div className="success-content revealed-content">
                <div className="success-symbol">✧</div>

                <p className="eyebrow">YOUR READING</p>

                <h2>The cards have spoken.</h2>

                <p className="reading-question">
                  {reading.question}
                </p>

                {/* SELECTED CARDS */}

                <section className="chosen-reading">
                  <p className="eyebrow">
                    YOUR SELECTED CARDS
                  </p>

                  <div
                    className={`chosen-card-grid ${
                      requiredCards === 1 ? 'single' : ''
                    }`}
                  >
                    {reading.drawn.map((drawn) => (
                      <article
                        className="chosen-card"
                        key={drawn.position}
                      >
                        <div className="chosen-card-art">
                          {drawn.card?.imageFile ? (
                            <img
                              className={`chosen-card-image ${
                                drawn.reversed ? 'reversed' : ''
                              }`}
                              src={
                                getCardImageSrc(
                                  drawn.card.imageFile,
                                ) ?? ''
                              }
                              alt={drawn.card.name}
                            />
                          ) : (
                            <div className="card-image-fallback">
                              ✧
                            </div>
                          )}
                        </div>

                        <div className="chosen-card-details">
                          <p className="eyebrow">
                            {drawn.positionName}
                          </p>

                          <h3>
                            {drawn.card?.name ?? 'Card'}
                          </h3>

                          <span
                            className={`orientation ${
                              drawn.reversed ? 'reversed' : ''
                            }`}
                          >
                            {drawn.reversed
                              ? 'REVERSED'
                              : 'UPRIGHT'}
                          </span>

                          {drawn.card?.keywords && (
                            <p className="card-keywords">
                              {drawn.card.keywords.join(' · ')}
                            </p>
                          )}

                          {drawn.card?.meaning && (
                            <p className="card-meaning">
                              {drawn.card.meaning}
                            </p>
                          )}

                          <p className="position-meaning">
                            {drawn.positionMeaning}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                {/* COMPLETE 78-CARD DECK */}

                <section className="complete-deck-section">
                  <p className="eyebrow">
                    THE COMPLETE DECK
                  </p>

                  <h3>All 78 cards revealed.</h3>

                  <p>
                    Your selected cards are highlighted in gold.
                    The remaining cards are shown in their final
                    deck order.
                  </p>

                  <div className="revealed-deck-grid">
                    {reading.deckCards?.map((item, index) => (
                      <div
                        key={item.deckIndex}
                        className={`revealed-deck-card ${
                          item.selected ? 'selected' : ''
                        }`}
                        style={{
                          animationDelay: `${index * 18}ms`,
                        }}
                        title={`${item.card.name}${
                          item.selected ? ' — Selected' : ''
                        }`}
                      >
                        <div className="revealed-card-inner">
                          {item.card.imageFile ? (
                            <img
                              className="revealed-card-image"
                              src={
                                getCardImageSrc(
                                  item.card.imageFile,
                                ) ?? ''
                              }
                              alt={item.card.name}
                              loading="lazy"
                            />
                          ) : (
                            <span className="revealed-card-symbol">
                              ✧
                            </span>
                          )}

                          {item.selected && (
                            <span className="selected-marker">
                              ✦
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="deck-legend">
                    <span>
                      <i className="legend-gold" />
                      Selected cards
                    </span>

                    <span>
                      <i className="legend-purple" />
                      Other cards
                    </span>
                  </div>
                </section>

                {/* AI INTERPRETATION */}

                <section className="ai-interpretation-section">
                  <p className="eyebrow">
                    A DEEPER PERSPECTIVE
                  </p>

                  <h3>Your personal interpretation.</h3>

                  <p>
                    Explore how your cards connect to your question
                    through an interpretation grounded in traditional
                    Rider–Waite–Smith meanings.
                  </p>

                  {!interpretation ? (
                    <>
                      {interpretationError && (
                        <p className="form-error" role="alert">
                          {interpretationError}
                        </p>
                      )}

                      <button
                        className="primary-button"
                        onClick={handleInterpret}
                        disabled={isInterpreting}
                      >
                        {isInterpreting
                          ? 'Interpreting your cards...'
                          : 'Generate AI interpretation'}

                        {!isInterpreting && <span>✧</span>}
                      </button>
                    </>
                  ) : (
                    <div className="ai-reading-results">
                      <p className="eyebrow">
                        YOUR CARDS, INTERPRETED
                      </p>

                      {reading.drawn.map((drawn) => {
                        const cardInterpretation =
                          interpretation.cards.find(
                            (item) =>
                              item.position === drawn.position,
                          )

                        return (
                          <article
                            className="ai-card-interpretation"
                            key={drawn.position}
                          >
                            <p className="eyebrow">
                              {drawn.positionName}
                            </p>

                            <h4>
                              {drawn.card?.name ?? 'Card'}

                              {drawn.reversed
                                ? ' — Reversed'
                                : ''}
                            </h4>

                            <p>
                              {cardInterpretation?.interpretation ??
                                'No interpretation available for this card.'}
                            </p>
                          </article>
                        )
                      })}

                      <div className="ai-synthesis">
                        <p className="eyebrow">
                          THE BIGGER PICTURE
                        </p>

                        <h4>How your cards connect.</h4>

                        <p>{interpretation.synthesis}</p>
                      </div>

                      <div className="ai-reflection">
                        <p className="eyebrow">
                          A MOMENT TO REFLECT
                        </p>

                        <p>{interpretation.reflection}</p>
                      </div>

                      <button
                        className="text-action"
                        onClick={() => {
                          setInterpretation(null)
                          setInterpretationError('')
                        }}
                      >
                        Hide interpretation
                      </button>
                    </div>
                  )}

                  <p className="modal-note">
                    AI interpretations are intended for personal
                    reflection, not predictions or professional advice.
                  </p>
                </section>

                <button
                  className="primary-button new-reading-button"
                  onClick={startNewReading}
                  disabled={readingBusy}
                >
                  Start a new reading <span>✧</span>
                </button>
              </div>

            /* UNEXPECTED STATE */

            ) : (
              <div className="success-content">
                <p className="form-error">
                  This reading is in an unexpected state.
                  Please refresh and try again.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}

export default App
