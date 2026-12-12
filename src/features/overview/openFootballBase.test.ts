import { describe, expect, it } from 'vitest'
import { findOpenFootballBaseClub, findOpenFootballBasePlayer } from './openFootballBase'
import type { OpenFootballBaseDataset, OpenFootballBasePlayer } from './openFootballBase'

const member: OpenFootballBasePlayer = {
  name: 'Mika Beispiel', qid: 'Q123', shirt: 12, position: 'MF', nationality: null, attested: true,
  stint: 'unknown', stintDate: null, birthDate: null, birthPlace: null, heightCm: null, career: [], source: null,
}
const club = { name: 'Hamburger SV', qid: 'Q51974', names: [], stadium: null, founded: null, players: [member], source: null }
const dataset: OpenFootballBaseDataset = { season: '2026/27', generatedAt: '', release: '', license: '', clubs: [club] }
const player = { name: 'Mika Beispiel', jersey: '12' }

describe('OpenFootballBase identity', () => {
  it('recognises a verified club alias and refuses collisions or clubs without a Wikidata ID', () => {
    expect(findOpenFootballBaseClub(dataset, 'Hamburg SV')).toBe(club)
    expect(findOpenFootballBaseClub({ ...dataset, clubs: [club, { ...club, name: 'Hamburg SV', qid: 'Q321' }] }, 'Hamburg SV')).toBeNull()
    expect(findOpenFootballBaseClub({ ...dataset, clubs: [{ ...club, qid: null }] }, 'Hamburg SV')).toBeNull()
  })

  it('requires an attested, uniquely identified player with a consistent match shirt', () => {
    expect(findOpenFootballBasePlayer(club, player, '2026-12-11')).toBe(member)
    expect(findOpenFootballBasePlayer(club, { ...player, name: 'Beispiel' }, '2026-12-11')).toBeNull()
    expect(findOpenFootballBasePlayer(club, { ...player, jersey: '21' }, '2026-12-11')).toBeNull()
    expect(findOpenFootballBasePlayer({ ...club, players: [member, { ...member, qid: null, shirt: 38 }] }, player, '2026-12-11')).toBeNull()
    expect(findOpenFootballBasePlayer({ ...club, players: [{ ...member, qid: null }] }, player, '2026-12-11')).toBeNull()
    expect(findOpenFootballBasePlayer({ ...club, players: [{ ...member, attested: false }] }, player, '2026-12-11')).toBeNull()
  })

  it('checks the match date against the documented transfer date', () => {
    const former = { ...member, stint: 'left_mid', stintDate: '2027-01-21' }
    const seasons = { ...club, players: [former] }
    expect(findOpenFootballBasePlayer(seasons, player, '2027-01-20')).toBe(former)
    expect(findOpenFootballBasePlayer(seasons, player, '2027-01-21')).toBeNull()
    expect(findOpenFootballBasePlayer({ ...club, players: [{ ...member, stint: 'arrived_mid', stintDate: null }] }, player, '2027-01-20')).toBeNull()
  })
})
