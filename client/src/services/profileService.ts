
import { apiFetch, readResponse } from './authService'

import type {
  ProfileFormData,
  ProfileResponse,
} from '../types/profile'

import type { User } from '../types/auth'

// ==========================================
// GET USER PROFILE
// ==========================================

export async function getProfile(
  signal?: AbortSignal
): Promise<User> {
  const response = await apiFetch('/profile', {
    method: 'GET',
    signal,
  })

  const data: ProfileResponse =
    await readResponse(response)

  return data.user
}

// ==========================================
// UPDATE USER PROFILE
// ==========================================

export async function updateProfile(
  profile: ProfileFormData
): Promise<User> {
  const response = await apiFetch('/profile', {
    method: 'PUT',

    headers: {
      'Content-Type': 'application/json',
    },

    body: JSON.stringify({
      fullName: profile.fullName.trim(),
      preferredName: profile.preferredName.trim(),
      dateOfBirth: profile.dateOfBirth || null,
      birthTime: profile.birthTime || null,
      birthPlace: profile.birthPlace.trim(),
      pronouns: profile.pronouns.trim(),
    }),
  })

  const data: ProfileResponse =
    await readResponse(response)

  return data.user
}
