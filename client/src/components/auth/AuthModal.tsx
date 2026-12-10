
import { useEffect } from 'react'

import Login from './Login'
import Register from './Register'

import type { AuthMode } from '../../types/auth'

import './Auth.css'

/* =========================================
   AUTHENTICATION MODAL PROPS
========================================= */

type AuthModalProps = {
  isOpen: boolean
  mode: AuthMode
  onClose: () => void
  onModeChange: (mode: AuthMode) => void
  onSuccess: () => void
}

/* =========================================
   AUTHENTICATION MODAL
========================================= */

export default function AuthModal({
  isOpen,
  mode,
  onClose,
  onModeChange,
  onSuccess,
}: AuthModalProps) {
  /* =========================================
     KEYBOARD AND SCROLL HANDLING
  ========================================= */

  useEffect(() => {
    if (!isOpen) return

    const previousOverflow =
      document.body.style.overflow

    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener(
      'keydown',
      handleKeyDown,
    )

    return () => {
      document.body.style.overflow =
        previousOverflow

      document.removeEventListener(
        'keydown',
        handleKeyDown,
      )
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const isLogin = mode === 'login'

  /* =========================================
     SUCCESSFUL AUTHENTICATION
  ========================================= */

  function handleSuccess() {
    onSuccess()
    onClose()
  }

  /* =========================================
     MODAL INTERFACE
  ========================================= */

  return (
    <div
      className="modal-backdrop auth-backdrop"
      onClick={onClose}
    >
      <div
        className="reading-modal auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(event) => {
          event.stopPropagation()
        }}
      >
        {/* CLOSE BUTTON */}

        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close authentication modal"
        >
          ×
        </button>

        {/* AUTHENTICATION HEADER */}

        <div className="auth-header">
          <div
            className="auth-symbol"
            aria-hidden="true"
          >
            ✧
          </div>

          <p className="eyebrow">
            ARCANA
          </p>

          <h2 id="auth-modal-title">
            {isLogin
              ? 'Welcome back'
              : 'Create your account'}
          </h2>

          <p className="auth-description">
            {isLogin
              ? 'Reconnect with your inner wisdom and continue your journey.'
              : 'Begin your journey of self-discovery and uncover what lies within.'}
          </p>
        </div>

        {/* AUTHENTICATION TABS */}

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${
              isLogin ? 'active' : ''
            }`}
            aria-pressed={isLogin}
            onClick={() => {
              onModeChange('login')
            }}
          >
            Log in
          </button>

          <button
            type="button"
            className={`auth-tab ${
              !isLogin ? 'active' : ''
            }`}
            aria-pressed={!isLogin}
            onClick={() => {
              onModeChange('register')
            }}
          >
            Sign up
          </button>
        </div>

        {/* LOGIN OR REGISTRATION COMPONENT */}

        {isLogin ? (
          <Login
            onSuccess={handleSuccess}
            onSwitchToRegister={() => {
              onModeChange('register')
            }}
          />
        ) : (
          <Register
            onSuccess={handleSuccess}
            onSwitchToLogin={() => {
              onModeChange('login')
            }}
          />
        )}

        {/* FOOTER */}

        <p className="auth-footer-note">
          ✧ Your journey is uniquely yours. ✧
        </p>
      </div>
    </div>
  )
}
