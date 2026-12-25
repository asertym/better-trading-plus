// Trade routes include a realm prefix and URL-encoded league names; ninja expects
// the decoded PC league name. Console economies are not interchangeable with PC.
export function economyLeague(tradeLeague: string | undefined): string | undefined {
  if (!tradeLeague) return undefined
  try {
    const league = decodeURIComponent(tradeLeague).replace(/^poe2\//, '')
    return league && !league.includes('/') ? league : undefined
  } catch {
    return undefined
  }
}

// Ninja page slugs strip whitespace and move leading modifiers to suffixes:
// "HC SSF R Covens" -> "covenshcssfr", "Hardcore Covens" -> "covenshc".
// "Hardcore" alone keeps its full name, since there is no base league.
export function economyLeagueSlug(league: string) {
  if (league.trim().toLowerCase() === 'solo self-found') return 'ssf'
  const tokens = league.trim().split(/\s+/)
  let hardcore = false
  let ssf = false
  let ruthless = false
  while (tokens.length) {
    const token = tokens[0].toLowerCase()
    if (token === 'hc' || token === 'hardcore') hardcore = true
    else if (token === 'ssf') ssf = true
    else if (token === 'ruthless' || token === 'r') ruthless = true
    else break
    tokens.shift()
  }
  if (!tokens.length) {
    if (hardcore) return 'hardcore'
    if (ssf) return 'ssf'
    if (ruthless) return 'r'
    return encodeURIComponent(league.toLowerCase())
  }
  const base = tokens.join('').toLowerCase().replace(/[^a-z0-9]/g, '')
  return base + (hardcore ? 'hc' : '') + (ssf ? 'ssf' : '') + (ruthless ? 'r' : '')
}
