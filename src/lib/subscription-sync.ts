import type { SupabaseClient } from '@supabase/supabase-js'

// Estado de una suscripción en nuestra base, tal como lo leen el cron y el webhook.
export interface LocalSubscription {
  id: string
  installer_id: string
  plan: string
  status: string
}

const REFERRALS_NEEDED = 5

/**
 * Aplica en la base el estado que informa Mercado Pago para una suscripción.
 * Idempotente: si el estado no cambió, no hace nada. Devuelve true si actualizó algo.
 * La usan el webhook (al instante) y el cron diario (respaldo si un aviso se pierde).
 */
export async function applySubscriptionStatus(
  supabase: SupabaseClient,
  sub: LocalSubscription,
  mpStatus: string,
): Promise<boolean> {
  if (mpStatus === sub.status) return false

  if (mpStatus === 'authorized') {
    await supabase
      .from('subscriptions')
      .update({ status: 'authorized', updated_at: new Date().toISOString() })
      .eq('id', sub.id)

    await supabase
      .from('installers')
      .update({ plan: sub.plan })
      .eq('id', sub.installer_id)

    await rewardReferrer(supabase, sub.installer_id)
    return true
  }

  if (mpStatus === 'cancelled' || mpStatus === 'paused') {
    await supabase
      .from('subscriptions')
      .update({ status: mpStatus, updated_at: new Date().toISOString() })
      .eq('id', sub.id)

    await supabase
      .from('installers')
      .update({ plan: 'FREE', subscription_id: null })
      .eq('id', sub.installer_id)
    return true
  }

  return false
}

// Marca el referido como pagado y, cada 5 referidos pagos, le da 30 días PRO a quien lo invitó.
async function rewardReferrer(supabase: SupabaseClient, installerId: string) {
  const { data: inst } = await supabase
    .from('installers')
    .select('referred_by, referral_rewarded_at')
    .eq('id', installerId)
    .single()

  if (!inst?.referred_by || inst.referral_rewarded_at) return

  await supabase
    .from('installers')
    .update({ referral_rewarded_at: new Date().toISOString() })
    .eq('id', installerId)

  const { count: paidReferrals } = await supabase
    .from('installers')
    .select('id', { count: 'exact', head: true })
    .eq('referred_by', inst.referred_by)
    .not('referral_rewarded_at', 'is', null)

  if (!paidReferrals || paidReferrals % REFERRALS_NEEDED !== 0) return

  const { data: referrer } = await supabase
    .from('installers')
    .select('id, plan, trial_ends_at, plan_expires_at')
    .eq('id', inst.referred_by)
    .single()

  if (!referrer) return

  const base = referrer.trial_ends_at
    ? new Date(referrer.trial_ends_at)
    : referrer.plan_expires_at
      ? new Date(referrer.plan_expires_at)
      : new Date()
  if (base < new Date()) base.setTime(new Date().getTime())
  base.setDate(base.getDate() + 30)

  await supabase
    .from('installers')
    .update({
      plan: referrer.plan === 'FREE' ? 'PRO' : referrer.plan,
      trial_ends_at: referrer.trial_ends_at ? base.toISOString() : null,
      plan_expires_at: !referrer.trial_ends_at ? base.toISOString() : referrer.plan_expires_at,
    })
    .eq('id', referrer.id)

  await supabase.from('notifications').insert({
    installer_id: referrer.id,
    type: 'system',
    title: '🎁 ¡Recompensa por referidos!',
    body: `Llegaste a ${paidReferrals} referidos activos. ¡Ganaste 30 días PRO!`,
    link: '/dashboard/referral',
  })
}
