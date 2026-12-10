
import { Router } from 'express'
import { prisma } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { calculateZodiacSign } from '../utils/zodiac.js'

const router = Router()


const userSelect = {
  id: true,
  fullName: true,
  email: true,
  createdAt: true,
  profile: true,
} as const

class ProfileValidationError extends Error {}

function optionalText(
  value: unknown,
  field: string,
  maxLength: number
): string | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  if (typeof value !== 'string') {
    throw new ProfileValidationError(`${field} must be text.`)
  }

  const cleaned = value.trim()

  if (cleaned.length > maxLength) {
    throw new ProfileValidationError(
      `${field} cannot exceed ${maxLength} characters.`
    )
  }

  return cleaned || null
}

function parseDateOfBirth(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw new ProfileValidationError('Invalid date of birth.')
  }

  const date = new Date(`${value}T00:00:00.000Z`)

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new ProfileValidationError('Invalid date of birth.')
  }

  if (date > new Date()) {
    throw new ProfileValidationError(
      'Date of birth cannot be in the future.'
    )
  }

  if (date.getUTCFullYear() < 1900) {
    throw new ProfileValidationError(
      'Please enter a valid birth year.'
    )
  }

  return date
}

// ==========================================
// GET CURRENT USER PROFILE
// ==========================================

router.get('/profile', requireAuth, async (req, res) => {
  try {
    const userId = req.userId

    if (!userId) {
      return res.status(401).json({
        error: 'Please log in to continue.',
      })
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: userSelect,
    })

    if (!user) {
      return res.status(404).json({
        error: 'User not found.',
      })
    }

    return res.json({ user })
  } catch (error) {
    console.error('Get profile error:', error)

    return res.status(500).json({
      error: 'Unable to retrieve your profile.',
    })
  }
})

// ==========================================
// UPDATE CURRENT USER PROFILE
// ==========================================

router.put('/profile', requireAuth, async (req, res) => {
  try {
    const userId = req.userId

    if (!userId) {
      return res.status(401).json({
        error: 'Please log in to continue.',
      })
    }

    const {
      fullName,
      preferredName,
      dateOfBirth,
      birthTime,
      birthPlace,
      pronouns,
    } = req.body ?? {}

    if (
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      fullName.trim().length > 100
    ) {
      return res.status(400).json({
        error: 'Full name must contain 2–100 characters.',
      })
    }

    const parsedDate = parseDateOfBirth(dateOfBirth)

    const cleanedBirthTime = optionalText(
      birthTime,
      'Birth time',
      5
    )

    if (
      cleanedBirthTime &&
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(cleanedBirthTime)
    ) {
      throw new ProfileValidationError(
        'Please enter a valid birth time.'
      )
    }

    const profileData = {
      preferredName: optionalText(
        preferredName,
        'Preferred name',
        50
      ),

      dateOfBirth: parsedDate,

      zodiacSign: parsedDate
        ? calculateZodiacSign(parsedDate)
        : null,

      birthTime: cleanedBirthTime,

      birthPlace: optionalText(
        birthPlace,
        'Birthplace',
        150
      ),

      pronouns: optionalText(
        pronouns,
        'Pronouns',
        50
      ),
    }

    const user = await prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        fullName: fullName.trim(),

        profile: {
          upsert: {
            create: profileData,
            update: profileData,
          },
        },
      },

      select: userSelect,
    })

    return res.json({
      message: 'Your profile has been updated.',
      user,
    })
  } catch (error) {
    if (error instanceof ProfileValidationError) {
      return res.status(400).json({
        error: error.message,
      })
    }

    console.error('Update profile error:', error)

    return res.status(500).json({
      error: 'Unable to update your profile.',
    })
  }
})

export default router
