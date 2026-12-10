
export type AuthMode = 'login' | 'register'

export type UserProfile = {
  preferredName?: string | null
  zodiacSign?: string | null
  dateOfBirth?: string | null
  birthTime?: string | null
  birthPlace?: string | null
  pronouns?: string | null
}

export type User = {
  id: string
  fullName: string
  email: string
  createdAt?: string
  profile?: UserProfile | null
}

export type LoginCredentials = {
  email: string
  password: string
}

export type RegisterCredentials = {
  fullName: string
  email: string
  password: string
  confirmPassword: string
}

export type AuthResponse = {
  user: User
}
