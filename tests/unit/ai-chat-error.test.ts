import { describe, expect, it } from 'vitest'
import { safeChatErrorMessage } from '@/components/ai/ai-provider'

describe('safeChatErrorMessage', () => {
  it('extracts a friendly server error without rendering raw JSON', () => {
    expect(
      safeChatErrorMessage('{"error":"Something went wrong. Please try again."}', 'Unknown error')
    ).toBe('Something went wrong. Please try again.')
  })

  it('hides provider and configuration details', () => {
    expect(
      safeChatErrorMessage(
        '{"error":"Set OPENAI_API_KEY in environment variables"}',
        'Unknown error'
      )
    ).toBe('Unknown error')
    expect(safeChatErrorMessage('{"success":false}', 'Unknown error')).toBe('Unknown error')
  })
})
