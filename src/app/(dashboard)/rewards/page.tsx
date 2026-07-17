import { auth } from "@/lib/auth/config";
import { getWellnessExpansion } from "@/application/wellness-expansion";
import { RedeemRewardButton } from "@/components/wellness-expansion/command-buttons";
import { GlassCard } from "@/components/shared/glass-card";

export const metadata = { title: "Rewards" };

export default async function RewardsPage() {
  const session = await auth();
  const data = await getWellnessExpansion(session!.user!.id).catch(() => null);
  const game = data?.gamification;
  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header><h1 className="text-3xl font-bold">Personal rewards</h1><p className="text-muted-foreground">Your private XP, coins, badges, and season progress. No public leaderboard is exposed.</p></header>
      <section className="grid gap-4 sm:grid-cols-3">
        <GlassCard className="p-5"><p className="text-sm text-muted-foreground">Level</p><p className="text-3xl font-bold">{game?.level.level ?? 1}</p></GlassCard>
        <GlassCard className="p-5"><p className="text-sm text-muted-foreground">XP</p><p className="text-3xl font-bold">{game?.balances.XP ?? 0}</p></GlassCard>
        <GlassCard className="p-5"><p className="text-sm text-muted-foreground">Coins</p><p className="text-3xl font-bold">{game?.balances.COIN ?? 0}</p></GlassCard>
      </section>
      <section><h2 className="mb-3 text-xl font-semibold">Rewards</h2><div className="grid gap-4 md:grid-cols-2">
        {game?.rewards.map((reward) => <GlassCard key={reward.id} className="p-5"><h3 className="font-semibold">{reward.title}</h3><p className="mb-4 text-sm text-muted-foreground">{reward.description} · {reward.coinCost} coins</p><RedeemRewardButton rewardId={reward.id} disabled={(game.balances.COIN ?? 0) < reward.coinCost} /></GlassCard>)}
        {!game?.rewards.length && <p className="text-muted-foreground">No rewards are currently available.</p>}
      </div></section>
      <section><h2 className="mb-3 text-xl font-semibold">Badges</h2><div className="flex flex-wrap gap-2">{game?.badges.map((award) => <span key={award.id} className="rounded-full border px-3 py-2 text-sm">{award.badge.icon} {award.badge.title}</span>)}</div></section>
    </main>
  );
}
