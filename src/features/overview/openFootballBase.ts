import { useEffect, useState } from 'react'
import { plain } from './sportsPlayers'
import type { SportsPlayer } from './sportsApi'

export interface OpenFootballBaseMatch {
  competition: string
  start: string
}

export interface OpenFootballBaseSource {
  title: string
  url: string
}

export interface OpenFootballBasePlayer {
  name: string
  qid: string | null
  shirt: number | null
  position: 'GK' | 'DF' | 'MF' | 'FW' | null
  nationality: string | null
  attested: boolean
  stint: string | null
  stintDate: string | null
  birthDate: string | null
  birthPlace: string | null
  heightCm: number | null
  career: { years: string | null; club: string; loan: boolean; source: OpenFootballBaseSource | null }[]
  source: OpenFootballBaseSource | null
}

interface OpenFootballBaseClub {
  name: string
  qid: string | null
  names: string[]
  stadium: string | null
  founded: number | null
  players: OpenFootballBasePlayer[]
  source: OpenFootballBaseSource | null
}

export interface OpenFootballBaseDataset {
  season: string
  generatedAt: string
  release: string
  license: string
  clubs: OpenFootballBaseClub[]
}

const leagues = new Map([
  ['soccer/ger.1', 'ger.1'],
  ['soccer/ger.2', 'ger.2'],
])

// Name differences observed between the score and squad feeds in these leagues.
const aliases = new Map([
  ['Bayern Munich', 'FC Bayern Munich'],
  ['Bayern München', 'FC Bayern Munich'],
  ['Bayer Leverkusen', 'Bayer 04 Leverkusen'],
  ['FC Cologne', '1. FC Köln'],
  ['1. FC Cologne', '1. FC Köln'],
  ['Mainz', 'FSV Mainz 05'],
  ['Hamburg SV', 'Hamburger SV'],
  ['Schalke 04', 'FC Schalke 04'],
  ['TSG Hoffenheim', 'TSG 1899 Hoffenheim'],
  ['Hertha Berlin', 'Hertha BSC'],
  ['Kaiserslautern', '1. FC Kaiserslautern'],
  ['1. FC Heidenheim 1846', '1. FC Heidenheim'],
  ['St. Pauli', 'FC St. Pauli'],
  ['TSV Eintracht Braunschweig', 'Eintracht Braunschweig'],
].map(([alias, club]) => [nameKey(alias), nameKey(club)] as const))

function nameKey(name: string) {
  return plain(name).replace(/[^\p{L}\p{N}]/gu, '')
}

function hasQid(id: string | null) {
  return id !== null && /^Q[1-9]\d*$/.test(id)
}

export function findOpenFootballBaseClub(dataset: OpenFootballBaseDataset, name: string) {
  const key = nameKey(name)
  if (!key) return null
  const alias = aliases.get(key)
  const clubs = dataset.clubs.filter((club) => [club.name, ...club.names].some((candidate) => {
    const candidateKey = nameKey(candidate)
    return candidateKey === key || candidateKey === alias
  }))
  return clubs.length === 1 && hasQid(clubs[0].qid) ? clubs[0] : null
}

export function findOpenFootballBasePlayer(club: OpenFootballBaseClub, player: Pick<SportsPlayer, 'name' | 'jersey'>, date: string) {
  const key = nameKey(player.name)
  if (!key) return null
  const matches = club.players.filter((member) => nameKey(member.name) === key)
  if (matches.length !== 1) return null
  const [member] = matches
  if (!hasQid(member.qid) || !member.attested) return null
  if (member.shirt !== null && player.jersey && /^\d+$/.test(player.jersey) && Number(player.jersey) !== member.shirt) return null
  if (member.stint === 'left_mid' && (!member.stintDate || date >= member.stintDate)) return null
  if (member.stint === 'arrived_mid' && (!member.stintDate || date < member.stintDate)) return null
  if (member.stint === 'loan_in' && member.stintDate && date < member.stintDate) return null
  return member
}

const datasets = new Map<string, Promise<OpenFootballBaseDataset | null>>()

function loadDataset(file: string, season: string) {
  const existing = datasets.get(file)
  if (existing) return existing
  const url = new URL(`${import.meta.env.BASE_URL}data/open-football-base/v1/${file}.json`, document.baseURI)
  const request = fetch(url, { signal: AbortSignal.timeout(7000) })
    .then(async (response) => {
      if (!response.ok) throw new Error('OpenFootballBase snapshot unavailable')
      const dataset: OpenFootballBaseDataset = await response.json()
      if (dataset.season !== season || !Array.isArray(dataset.clubs)) throw new Error('Invalid OpenFootballBase snapshot')
      return dataset
    })
    .catch(() => {
      datasets.delete(file)
      return null
    })
  datasets.set(file, request)
  return request
}

export function useOpenFootballBaseClub(match: OpenFootballBaseMatch, name: string) {
  const date = new Date(match.start)
  const startYear = date.getUTCFullYear() - (date.getUTCMonth() < 6 ? 1 : 0)
  const season = `${startYear}/${String(startYear + 1).slice(-2)}`
  const league = leagues.get(match.competition)
  const file = league && name && Number.isFinite(startYear) ? `${league}-${startYear}` : null
  const [result, setResult] = useState<{ file: string; dataset: OpenFootballBaseDataset | null } | null>(null)

  useEffect(() => {
    if (!file) return
    let active = true
    void loadDataset(file, season).then((dataset) => {
      if (active) setResult({ file, dataset })
    })
    return () => { active = false }
  }, [file, season])

  const loaded = file !== null && result?.file === file
  const dataset = loaded ? result.dataset : null
  const club = dataset ? findOpenFootballBaseClub(dataset, name) : null
  return { dataset, club, loading: file !== null && !loaded }
}
