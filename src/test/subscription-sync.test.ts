import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { applySubscriptionStatus } from '@/lib/subscription-sync'

function mockSupabase() {
  const updates: Array<{ table: string; values: unknown }> = []
  const chain = (table: string) => ({
    update: (values: unknown) => { updates.push({ table, values }); return { eq: vi.fn().mockResolvedValue({}) } },
    select: () => ({ eq: () => ({ single: vi.fn().mockResolvedValue({ data: { referred_by: null, referral_rewarded_at: null } }) }) }),
    insert: vi.fn().mockResolvedValue({}),
  })
  return { client: { from: vi.fn(chain) } as unknown as SupabaseClient, updates }
}

const sub = { id: 's1', installer_id: 'i1', plan: 'PRO', status: 'pending' }

describe('applySubscriptionStatus', () => {
  it('does nothing when the status did not change', async () => {
    const { client, updates } = mockSupabase()
    expect(await applySubscriptionStatus(client, { ...sub, status: 'authorized' }, 'authorized')).toBe(false)
    expect(updates).toHaveLength(0)
  })
  it('activates the plan when authorized', async () => {
    const { client, updates } = mockSupabase()
    expect(await applySubscriptionStatus(client, sub, 'authorized')).toBe(true)
    expect(updates).toContainEqual({ table: 'installers', values: { plan: 'PRO' } })
  })
  it('goes back to FREE when cancelled', async () => {
    const { client, updates } = mockSupabase()
    expect(await applySubscriptionStatus(client, { ...sub, status: 'authorized' }, 'cancelled')).toBe(true)
    expect(updates).toContainEqual({ table: 'installers', values: { plan: 'FREE', subscription_id: null } })
  })
  it('ignores unknown statuses', async () => {
    const { client } = mockSupabase()
    expect(await applySubscriptionStatus(client, sub, 'pending_payment')).toBe(false)
  })
})
