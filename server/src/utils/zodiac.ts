
// ==========================================
// ZODIAC SIGN CALCULATION
// ==========================================

export type ZodiacSign =
  | 'Aries'
  | 'Taurus'
  | 'Gemini'
  | 'Cancer'
  | 'Leo'
  | 'Virgo'
  | 'Libra'
  | 'Scorpio'
  | 'Sagittarius'
  | 'Capricorn'
  | 'Aquarius'
  | 'Pisces'

export function calculateZodiacSign(
  dateOfBirth: Date
): ZodiacSign {
  if (Number.isNaN(dateOfBirth.getTime())) {
    throw new Error('Invalid date of birth.')
  }

  const month = dateOfBirth.getUTCMonth() + 1
  const day = dateOfBirth.getUTCDate()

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
      throw new Error('Invalid birth month.')
  }
}
