import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

const plans = [
  {
    name: "Free",
    price: "$0",
    description: "Essential wellness tools to get started.",
    features: ["Trackers", "BMI & Water calculators", "Limited AI coach messages"],
  },
  {
    name: "Pro",
    price: "$12/mo",
    description: "Full AI coaching and weekly reports.",
    features: [
      "Unlimited AI coach",
      "Weekly AI reports",
      "Diet & exercise planners",
      "Advanced analytics",
    ],
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Pricing</h1>
      <p className="mt-2 text-muted-foreground">
        Start free. Upgrade when you want deeper AI insights.
      </p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {plans.map((plan) => (
          <Card key={plan.name}>
            <CardHeader>
              <CardTitle>{plan.name}</CardTitle>
              <p className="text-3xl font-bold">{plan.price}</p>
              <p className="text-sm text-muted-foreground">{plan.description}</p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {plan.features.map((f) => (
                  <li key={f}>• {f}</li>
                ))}
              </ul>
              <Button className="mt-6 w-full" asChild>
                <Link href="/register">Get started</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
