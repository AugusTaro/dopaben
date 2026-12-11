import { describe, expect, it } from 'vitest'
import {
  buildGenericPrompt,
  buildScPrompt,
  SC_EXAM_DIVISIONS,
  SC_EXAM_SESSIONS,
  SCHEMA_V1_SAMPLE_JSON,
} from './prompts'
import { parseImportPacks } from './importer'

describe('SC prompt generator', () => {
  it('covers R3 Spring through R7 Autumn (10 published IPA sessions) and AM2 / AM1', () => {
    expect(SC_EXAM_SESSIONS).toHaveLength(10)
    expect(SC_EXAM_SESSIONS[0].label).toBe('令和7年秋')
    expect(SC_EXAM_SESSIONS[SC_EXAM_SESSIONS.length - 1].label).toBe('令和3年春')
    expect(SC_EXAM_DIVISIONS.map((d) => d.id)).toEqual(['am2', 'am1'])
  })

  it('builds a tailored SC prompt with matching account metadata', () => {
    const prompt = buildScPrompt('2024_autumn', 'am2')
    expect(prompt).toContain('sc_2024_autumn_am2')
    expect(prompt).toContain('SC 令和6年秋 午前Ⅱ')
    expect(prompt).toContain('@sc_r06_autumn_am2')
    expect(prompt).toContain('sc-siken.com/sckakomon.php')
  })

  it('provides a valid generic prompt and schema v1.0 sample JSON', () => {
    expect(buildGenericPrompt()).toContain('"schemaVersion": "1.0"')
    const parsed = parseImportPacks(SCHEMA_V1_SAMPLE_JSON)
    expect(parsed.ok).toBe(true)
  })
})
