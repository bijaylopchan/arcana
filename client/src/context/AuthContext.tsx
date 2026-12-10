
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react'

import type { ReactNode } from 'react'

import type {
  User,
  LoginCredentials,
  RegisterCredentials,
} from '../types/auth'

import {
  loginUser,
  registerUser,
  logoutUser,
  getCurrentUser,
} from '../services/authService'

/* =========================================
   AUTHENTICATION CONTEXT TYPES
========================================= */

type AuthContextType = {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  sessionError: string | null

  login: (credentials: LoginCredentials) => Promise<User>

  register: (
    credentials: RegisterCredentials,
  ) => Promise<User>

  logout: () => Promise<void>

  refreshUser: () => Promise<void>

  clearSessionError: () => void

  clearSession: () => void
}

type AuthProviderProps = {
  children: ReactNode
}

/* =========================================
   CREATE AUTHENTICATION CONTEXT
========================================= */

const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
)

/* =========================================
   AUTHENTICATION PROVIDER
========================================= */

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null)

  const [isLoading, setIsLoading] = useState(true)

  const [sessionError, setSessionError] = useState<
    string | null
  >(null)

  /* =========================================
     CHECK EXISTING SESSION
  ========================================= */

  useEffect(() => {
    const controller = new AbortController()

    async function initialiseAuth() {
      try {
        setSessionError(null)

        const currentUser = await getCurrentUser(
          controller.signal,
        )

        if (!controller.signal.aborted) {
          setUser(currentUser)
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        setUser(null)

        setSessionError(
          error instanceof Error
            ? error.message
            : 'Unable to verify your session.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void initialiseAuth()

    return () => {
      controller.abort()
    }
  }, [])

  /* =========================================
     LOGIN
  ========================================= */

  const login = useCallback(
    async (
      credentials: LoginCredentials,
    ): Promise<User> => {
      setSessionError(null)

      const authenticatedUser = await loginUser(
        credentials,
      )

      setUser(authenticatedUser)

      return authenticatedUser
    },
    [],
  )

  /* =========================================
     REGISTER
  ========================================= */

  const register = useCallback(
    async (
      credentials: RegisterCredentials,
    ): Promise<User> => {
      setSessionError(null)

      const registeredUser = await registerUser(
        credentials,
      )

      setUser(registeredUser)

      return registeredUser
    },
    [],
  )

  /* =========================================
     LOGOUT
  ========================================= */

  const logout = useCallback(async (): Promise<void> => {
    setSessionError(null)

    try {
      await logoutUser()

      setUser(null)
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to log out. Please try again.'

      setSessionError(message)

      throw new Error(message)
    }
  }, [])

  /* =========================================
     REFRESH USER INFORMATION
  ========================================= */

  const refreshUser = useCallback(
    async (): Promise<void> => {
      try {
        setSessionError(null)

        const currentUser = await getCurrentUser()

        setUser(currentUser)
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to refresh your profile.'

        setSessionError(message)

        throw new Error(message)
      }
    },
    [],
  )

  /* =========================================
     CLEAR SESSION ERROR
  ========================================= */

  const clearSessionError = useCallback(() => {
    setSessionError(null)
  }, [])

  /* =========================================
     CLEAR LOCAL SESSION
  ========================================= */

  const clearSession = useCallback(() => {
    setUser(null)
    setSessionError(null)
  }, [])

  /* =========================================
     CONTEXT VALUE
  ========================================= */

  const value: AuthContextType = {
    user,
    isAuthenticated: user !== null,
    isLoading,
    sessionError,
    login,
    register,
    logout,
    refreshUser,
    clearSessionError,
    clearSession,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

/* =========================================
   CUSTOM AUTHENTICATION HOOK
========================================= */

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)

  if (context === undefined) {
    throw new Error(
      'useAuth must be used within an AuthProvider.',
    )
  }

  return context
}
