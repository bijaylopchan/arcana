
import { useState } from 'react'
import type { FormEvent } from 'react'

import { useAuth } from '../../context/AuthContext'

/* =========================================
   REGISTRATION COMPONENT PROPS
========================================= */

type RegisterProps = {
  onSuccess: () => void
  onSwitchToLogin: () => void
}

/* =========================================
   REGISTRATION COMPONENT
========================================= */

export default function Register({
  onSuccess,
  onSwitchToLogin,
}: RegisterProps) {
  const { register } = useAuth()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showPassword, setShowPassword] = useState(false)

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  /* =========================================
     HANDLE REGISTRATION
  ========================================= */

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (isSubmitting) return

    setError('')

    /* Validate full name */

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }

    /* Validate email */

    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }

    /* Validate password */

    if (password.length < 8) {
      setError(
        'Your password must contain at least 8 characters.',
      )
      return
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError('Your password must not exceed 72 bytes.')
      return
    }

    /* Confirm matching passwords */

    if (password !== confirmPassword) {
      setError('Your passwords do not match.')
      return
    }

    setIsSubmitting(true)

    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      })

      setFullName('')
      setEmail('')
      setPassword('')
      setConfirmPassword('')
      setShowPassword(false)
      setShowConfirmPassword(false)

      onSuccess()
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to create your account. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  /* =========================================
     REGISTRATION FORM
  ========================================= */

  return (
    <>
      <form
        className="auth-form"
        onSubmit={handleSubmit}
      >
        {/* FULL NAME */}

        <div className="auth-field">
          <label htmlFor="register-full-name">
            FULL NAME
          </label>

          <input
            id="register-full-name"
            name="fullName"
            type="text"
            placeholder="Enter your full name"
            autoComplete="name"
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value)
              setError('')
            }}
            disabled={isSubmitting}
            minLength={2}
            required
          />
        </div>

        {/* EMAIL ADDRESS */}

        <div className="auth-field">
          <label htmlFor="register-email">
            EMAIL ADDRESS
          </label>

          <input
            id="register-email"
            name="email"
            type="email"
            placeholder="Enter your email address"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setError('')
            }}
            disabled={isSubmitting}
            required
          />
        </div>

        {/* PASSWORD */}

        <div className="auth-field">
          <label htmlFor="register-password">
            PASSWORD
          </label>

          <div className="auth-password-wrapper">
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError('')
              }}
              disabled={isSubmitting}
              minLength={8}
              required
            />

            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => {
                setShowPassword((previous) => !previous)
              }}
              disabled={isSubmitting}
              aria-label={
                showPassword
                  ? 'Hide password'
                  : 'Show password'
              }
              aria-pressed={showPassword}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        {/* CONFIRM PASSWORD */}

        <div className="auth-field">
          <label htmlFor="register-confirm-password">
            CONFIRM PASSWORD
          </label>

          <div className="auth-password-wrapper">
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type={
                showConfirmPassword ? 'text' : 'password'
              }
              placeholder="Re-enter your password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                setError('')
              }}
              disabled={isSubmitting}
              required
            />

            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => {
                setShowConfirmPassword(
                  (previous) => !previous,
                )
              }}
              disabled={isSubmitting}
              aria-label={
                showConfirmPassword
                  ? 'Hide confirmation password'
                  : 'Show confirmation password'
              }
              aria-pressed={showConfirmPassword}
            >
              {showConfirmPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <p
            className="form-error"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* REGISTRATION BUTTON */}

        <button
          type="submit"
          className="primary-button auth-submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            'Creating your account...'
          ) : (
            <>
              Create account <span>✧</span>
            </>
          )}
        </button>
      </form>

      {/* SWITCH TO LOGIN */}

      <div className="auth-switch">
        <span>Already have an account?</span>

        <button
          type="button"
          onClick={onSwitchToLogin}
          disabled={isSubmitting}
        >
          Log in
        </button>
      </div>
    </>
  )
}
