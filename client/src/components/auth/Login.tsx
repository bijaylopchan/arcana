
import { useState } from 'react'
import type { FormEvent } from 'react'

import { useAuth } from '../../context/AuthContext'

/* =========================================
   LOGIN COMPONENT PROPS
========================================= */

type LoginProps = {
  onSuccess: () => void
  onSwitchToRegister: () => void
}

/* =========================================
   LOGIN COMPONENT
========================================= */

export default function Login({
  onSuccess,
  onSwitchToRegister,
}: LoginProps) {
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  /* =========================================
     HANDLE LOGIN
  ========================================= */

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (isSubmitting) return

    setError('')

    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }

    setIsSubmitting(true)

    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      })

      setEmail('')
      setPassword('')
      setShowPassword(false)

      onSuccess()
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to log in. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  /* =========================================
     LOGIN FORM
  ========================================= */

  return (
    <>
      <form
        className="auth-form"
        onSubmit={handleSubmit}
      >
        {/* EMAIL ADDRESS */}

        <div className="auth-field">
          <label htmlFor="login-email">
            EMAIL ADDRESS
          </label>

          <input
            id="login-email"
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
          <label htmlFor="login-password">
            PASSWORD
          </label>

          <div className="auth-password-wrapper">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError('')
              }}
              disabled={isSubmitting}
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

        {/* ERROR MESSAGE */}

        {error && (
          <p
            className="form-error"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* LOGIN BUTTON */}

        <button
          type="submit"
          className="primary-button auth-submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            'Logging in...'
          ) : (
            <>
              Log in <span>✧</span>
            </>
          )}
        </button>
      </form>

      {/* SWITCH TO REGISTRATION */}

      <div className="auth-switch">
        <span>New to ARCANA?</span>

        <button
          type="button"
          onClick={onSwitchToRegister}
          disabled={isSubmitting}
        >
          Create an account
        </button>
      </div>
    </>
  )
}
