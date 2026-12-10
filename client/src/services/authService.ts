
import type {
  User,
  AuthResponse,
  LoginCredentials,
  RegisterCredentials,
} from '../types/auth'

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

// Shared API request function
export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  return fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
  })
}

// Shared API response handler
export async function readResponse(response: Response) {
  const text = await response.text()

  let data

  try {
    data = text ? JSON.parse(text) : null
  } catch {
    throw new Error('Invalid response from the server.')
  }

  if (!response.ok) {
    throw new Error(
      data?.error || 'Something went wrong. Please try again.',
    )
  }

  return data
}

// Register a new account
export async function registerUser(
  credentials: RegisterCredentials,
): Promise<User> {
  const response = await apiFetch('/auth/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fullName: credentials.fullName.trim(),
      email: credentials.email.trim().toLowerCase(),
      password: credentials.password,
      confirmPassword: credentials.confirmPassword,
    }),
  })

  const data: AuthResponse = await readResponse(response)

  return data.user
}

// Log into an existing account
export async function loginUser(
  credentials: LoginCredentials,
): Promise<User> {
  const response = await apiFetch('/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: credentials.email.trim().toLowerCase(),
      password: credentials.password,
    }),
  })

  const data: AuthResponse = await readResponse(response)

  return data.user
}

// Retrieve the current authenticated user
export async function getCurrentUser(
  signal?: AbortSignal,
): Promise<User | null> {
  const response = await apiFetch('/auth/me', {
    signal,
  })

  if (response.status === 401) {
    return null
  }

  const data: AuthResponse = await readResponse(response)

  return data.user
}

// Log out and destroy the current session
export async function logoutUser(): Promise<void> {
  const response = await apiFetch('/auth/logout', {
    method: 'POST',
  })

  await readResponse(response)
}
