
import {
  useEffect,
  useState,
  useRef,
  type FormEvent,
} from 'react'

import { useAuth } from '../../context/AuthContext'

import {
  getProfile,
  updateProfile,
} from '../../services/profileService'

import {
  ZODIAC_SYMBOLS,
  type ZodiacSign,
  type ProfileFormData,
} from '../../types/profile'

import type { User } from '../../types/auth'

import './Profile.css'

// ==========================================
// COMPONENT PROPERTIES
// ==========================================

type ProfileProps = {
  isOpen: boolean
  onClose: () => void
  isSetup?: boolean
  onSetupComplete?: () => void
}

const EMPTY_FORM: ProfileFormData = {
  fullName: '',
  preferredName: '',
  dateOfBirth: '',
  birthTime: '',
  birthPlace: '',
  pronouns: '',
}

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function createProfileForm(
  user: User
): ProfileFormData {
  return {
    fullName: user.fullName || '',
    preferredName: user.profile?.preferredName || '',
    dateOfBirth: user.profile?.dateOfBirth?.slice(0, 10) || '',
    birthTime: user.profile?.birthTime || '',
    birthPlace: user.profile?.birthPlace || '',
    pronouns: user.profile?.pronouns || '',
  }
}

function getToday(): string {
  const now = new Date()

  const year = now.getFullYear()

  const month = String(
    now.getMonth() + 1
  ).padStart(2, '0')

  const day = String(
    now.getDate()
  ).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function calculateZodiacPreview(
  dateOfBirth: string
): ZodiacSign | null {
  if (!dateOfBirth) return null

  const date = new Date(
    `${dateOfBirth}T00:00:00.000Z`
  )

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateOfBirth
  ) {
    return null
  }

  const month = date.getUTCMonth() + 1
  const day = date.getUTCDate()

  switch (month) {
    case 1:
      return day < 20 ? 'Capricorn' : 'Aquarius'

    case 2:
      return day < 19 ? 'Aquarius' : 'Pisces'

    case 3:
      return day < 21 ? 'Pisces' : 'Aries'

    case 4:
      return day < 20 ? 'Aries' : 'Taurus'

    case 5:
      return day < 21 ? 'Taurus' : 'Gemini'

    case 6:
      return day < 21 ? 'Gemini' : 'Cancer'

    case 7:
      return day < 23 ? 'Cancer' : 'Leo'

    case 8:
      return day < 23 ? 'Leo' : 'Virgo'

    case 9:
      return day < 23 ? 'Virgo' : 'Libra'

    case 10:
      return day < 23 ? 'Libra' : 'Scorpio'

    case 11:
      return day < 22 ? 'Scorpio' : 'Sagittarius'

    case 12:
      return day < 22 ? 'Sagittarius' : 'Capricorn'

    default:
      return null
  }
}

// ==========================================
// PROFILE COMPONENT
// ==========================================

export default function Profile({
  isOpen,
  onClose,
  isSetup = false,
  onSetupComplete,
}: ProfileProps) {
  const { user, refreshUser } = useAuth()

  const [form, setForm] =
    useState<ProfileFormData>(EMPTY_FORM)

  const [originalForm, setOriginalForm] =
    useState<ProfileFormData>(EMPTY_FORM)

  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const dialogRef = useRef<HTMLDivElement>(null)

  const userId = user?.id

  const zodiacSign = calculateZodiacPreview(
    form.dateOfBirth
  )

  const hasChanges =
    JSON.stringify(form) !==
    JSON.stringify(originalForm)

  // ==========================================
  // LOAD PROFILE
  // ==========================================

  useEffect(() => {
    if (!isOpen || !userId) return

    const controller = new AbortController()

    setIsLoading(true)
    setError('')
    setSuccess('')

    async function loadProfile() {
      try {
        const profileUser = await getProfile(
          controller.signal
        )

        if (controller.signal.aborted) return

        const profileForm =
          createProfileForm(profileUser)

        setForm(profileForm)
        setOriginalForm(profileForm)
        setEmail(profileUser.email)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your profile.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadProfile()

    return () => controller.abort()
  }, [isOpen, userId])

  // ==========================================
  // MODAL SCROLL AND FOCUS MANAGEMENT
  // ==========================================

  useEffect(() => {
    if (!isOpen) return

    const previousOverflow =
      document.body.style.overflow

    const previousFocus =
      document.activeElement as HTMLElement | null

    document.body.style.overflow = 'hidden'

    dialogRef.current?.focus()

    return () => {
      document.body.style.overflow =
        previousOverflow

      previousFocus?.focus()
    }
  }, [isOpen])

  function handleClose() {
    if (isSaving) return

    if (
      hasChanges &&
      !window.confirm(
        'You have unsaved changes. Close your profile?'
      )
    ) {
      return
    }

    onClose()
  }

  useEffect(() => {
    if (!isOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (isSaving) return

        if (
          hasChanges &&
          !window.confirm(
            'You have unsaved changes. Close your profile?'
          )
        ) {
          return
        }

        onClose()
      }

      if (event.key === 'Tab') {
        const focusable =
          dialogRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
          )

        if (!focusable?.length) return

        const first = focusable[0]
        const last = focusable[focusable.length - 1]

        if (
          event.shiftKey &&
          (
            document.activeElement === first ||
            document.activeElement === dialogRef.current
          )
        ) {
          event.preventDefault()
          last.focus()
        } else if (
          !event.shiftKey &&
          document.activeElement === last
        ) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener(
      'keydown',
      handleKeyDown
    )

    return () => {
      document.removeEventListener(
        'keydown',
        handleKeyDown
      )
    }
  }, [isOpen, isSaving, hasChanges, onClose])

  // ==========================================
  // UPDATE FORM
  // ==========================================

  function updateField(
    field: keyof ProfileFormData,
    value: string
  ) {
    setForm(previous => ({
      ...previous,
      [field]: value,
    }))

    setError('')
    setSuccess('')
  }

  // ==========================================
  // SAVE PROFILE
  // ==========================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (isSaving || isLoading) return

    setError('')
    setSuccess('')

    if (form.fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }

    if (isSetup && !form.dateOfBirth) {
      setError(
        'Please enter your date of birth before beginning your reading.'
      )
      return
    }

    if (
      form.dateOfBirth &&
      (
        !zodiacSign ||
        form.dateOfBirth > getToday() ||
        form.dateOfBirth < '1900-01-01'
      )
    ) {
      setError('Please enter a valid date of birth.')
      return
    }

    setIsSaving(true)

    try {
      const updatedUser =
        await updateProfile(form)

      const updatedForm =
        createProfileForm(updatedUser)

      setForm(updatedForm)
      setOriginalForm(updatedForm)

      setSuccess(
        'Your profile has been saved successfully.'
      )

      try {
        await refreshUser()
      } catch {
        setSuccess(
          'Profile saved. Refresh the page to see your updated account.'
        )
        return
      }

      if (isSetup) {
        if (
          !updatedUser.profile?.dateOfBirth ||
          !updatedUser.profile?.zodiacSign
        ) {
          setError(
            'Your birthday and zodiac sign must be saved before continuing.'
          )
          return
        }

        if (onSetupComplete) {
          onSetupComplete()
        } else {
          onClose()
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save your profile.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  if (!isOpen || !user) return null

  // ==========================================
  // PROFILE INTERFACE
  // ==========================================

  return (
    <div
      className="profile-backdrop"
      onClick={handleClose}
    >
      <div
        ref={dialogRef}
        className="profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        tabIndex={-1}
        onClick={event => event.stopPropagation()}
      >
        <button
          type="button"
          className="profile-close"
          aria-label="Close profile"
          onClick={handleClose}
          disabled={isSaving}
        >
          ×
        </button>

        <header className="profile-header">
          <div className="profile-avatar">
            {zodiacSign
              ? ZODIAC_SYMBOLS[zodiacSign]
              : '✧'}
          </div>

          <p className="profile-eyebrow">
            {isSetup
              ? 'THE BEGINNING OF YOUR JOURNEY'
              : 'YOUR PERSONAL SPACE'}
          </p>

          <h2 id="profile-title">
            {isSetup
              ? 'Set up your profile'
              : 'My Profile'}
          </h2>

          <p className="profile-description">
            {isSetup
              ? 'Before we turn the cards, let ARCANA get to know you.'
              : 'Every journey is unique. Let ARCANA get to know you.'}
          </p>
        </header>

        {isLoading ? (
          <div
            className="profile-loading"
            role="status"
          >
            <span>✧</span>
            <p>Loading your profile...</p>
          </div>
        ) : error && !originalForm.fullName ? (
          <p className="profile-error" role="alert">
            {error}
          </p>
        ) : (
          <form
            className="profile-form"
            onSubmit={handleSubmit}
          >
            <section className="profile-section">
              <div className="profile-section-heading">
                <span>01</span>
                <h3>Personal Information</h3>
              </div>

              <p className="profile-section-description">
                Tell us a little about yourself.
              </p>

              <div className="profile-grid">
                <div className="profile-field">
                  <label htmlFor="profile-full-name">
                    Full name
                  </label>

                  <input
                    id="profile-full-name"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={event =>
                      updateField(
                        'fullName',
                        event.target.value
                      )
                    }
                    minLength={2}
                    maxLength={100}
                    required
                    disabled={isSaving}
                  />
                </div>

                <div className="profile-field">
                  <label htmlFor="profile-preferred-name">
                    Preferred name
                    <span>Optional</span>
                  </label>

                  <input
                    id="profile-preferred-name"
                    type="text"
                    autoComplete="nickname"
                    placeholder="What should we call you?"
                    value={form.preferredName}
                    onChange={event =>
                      updateField(
                        'preferredName',
                        event.target.value
                      )
                    }
                    maxLength={50}
                    disabled={isSaving}
                  />
                </div>

                <div className="profile-field profile-field-full">
                  <label htmlFor="profile-email">
                    Email address
                  </label>

                  <input
                    id="profile-email"
                    type="email"
                    value={email}
                    readOnly
                    className="profile-readonly"
                  />

                  <small>
                    Your registered account email.
                  </small>
                </div>

                <div className="profile-field profile-field-full">
                  <label htmlFor="profile-pronouns">
                    Pronouns
                    <span>Optional</span>
                  </label>

                  <input
                    id="profile-pronouns"
                    type="text"
                    placeholder="e.g. she/her, he/him, they/them"
                    value={form.pronouns}
                    onChange={event =>
                      updateField(
                        'pronouns',
                        event.target.value
                      )
                    }
                    maxLength={50}
                    disabled={isSaving}
                  />
                </div>
              </div>
            </section>

            <section className="profile-section">
              <div className="profile-section-heading">
                <span>02</span>
                <h3>Astrological Profile</h3>
              </div>

              <p className="profile-section-description">
                Explore the celestial details of
                your personal journey.
              </p>

              <div className="profile-grid">
                <div className="profile-field">
                  <label htmlFor="profile-birthday">
                    Date of birth
                    <span>
                      {isSetup ? 'Required' : 'Optional'}
                    </span>
                  </label>

                  <input
                    id="profile-birthday"
                    type="date"
                    autoComplete="bday"
                    min="1900-01-01"
                    max={getToday()}
                    value={form.dateOfBirth}
                    onChange={event =>
                      updateField(
                        'dateOfBirth',
                        event.target.value
                      )
                    }
                    required={isSetup}
                    disabled={isSaving}
                  />
                </div>

                <div className="profile-field">
                  <label>Zodiac sign</label>

                  <div
                    className="profile-zodiac"
                    aria-live="polite"
                  >
                    <span>
                      {zodiacSign
                        ? ZODIAC_SYMBOLS[zodiacSign]
                        : '✧'}
                    </span>

                    <strong>
                      {zodiacSign || 'Not calculated'}
                    </strong>
                  </div>

                  <small>
                    Automatically calculated.
                  </small>
                </div>

                <div className="profile-field">
                  <label htmlFor="profile-birth-time">
                    Birth time
                    <span>Optional</span>
                  </label>

                  <input
                    id="profile-birth-time"
                    type="time"
                    value={form.birthTime}
                    onChange={event =>
                      updateField(
                        'birthTime',
                        event.target.value
                      )
                    }
                    disabled={isSaving}
                  />
                </div>

                <div className="profile-field">
                  <label htmlFor="profile-birth-place">
                    Birthplace
                    <span>Optional</span>
                  </label>

                  <input
                    id="profile-birth-place"
                    type="text"
                    placeholder="City, Country"
                    value={form.birthPlace}
                    onChange={event =>
                      updateField(
                        'birthPlace',
                        event.target.value
                      )
                    }
                    maxLength={150}
                    disabled={isSaving}
                  />
                </div>
              </div>
            </section>

            <div className="profile-privacy">
              <span>✧</span>

              <p>
                Your date of birth and zodiac sign are
                required before beginning a reading.
                Other astrological details are optional.
                You can update or remove your information
                at any time.
              </p>
            </div>

            {error && (
              <p
                className="profile-error"
                role="alert"
              >
                {error}
              </p>
            )}

            {success && (
              <p
                className="profile-success"
                role="status"
              >
                {success}
              </p>
            )}

            <div className="profile-actions">
              <button
                type="button"
                className="profile-cancel"
                onClick={handleClose}
                disabled={isSaving}
              >
                {isSetup ? 'Set up later' : 'Close'}
              </button>

              <button
                type="submit"
                className="profile-save"
                disabled={
                  isSaving ||
                  (isSetup
                    ? !zodiacSign
                    : !hasChanges)
                }
              >
                {isSaving
                  ? 'Saving your profile...'
                  : isSetup
                    ? 'Complete profile ✧'
                    : 'Save profile ✧'}
              </button>
            </div>
          </form>
        )}

        <footer className="profile-footer">
          ✧ Your journey is uniquely yours. ✧
        </footer>
      </div>
    </div>
  )
}
