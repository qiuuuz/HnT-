import { redirect } from "next/navigation";
import { getDeviceEmail, getSessionPartner } from "@/lib/auth";
import { getAccountsStore, getStartDateForPair } from "@/lib/account-store";
import { getPartnerProfile } from "@/lib/env";
import { CoupleProvider } from "@/components/CoupleContext";
import { AppShell } from "@/components/AppShell";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const partnerKey = await getSessionPartner();
  if (!partnerKey) {
    redirect("/login");
  }

  const baseProfile = getPartnerProfile(partnerKey);
  const deviceEmail = await getDeviceEmail();
  const localAcc = deviceEmail ? getAccountsStore().get(deviceEmail) : null;
  const partnerAcc = localAcc?.partnerEmail
    ? getAccountsStore().get(localAcc.partnerEmail)
    : null;

  const profile = localAcc
    ? {
        ...baseProfile,
        name: localAcc.name || baseProfile.name,
        role: (localAcc.gender === "female" ? "her" : "him") as "him" | "her",
        partnerName: partnerAcc?.name || baseProfile.partnerName,
        partnerRole: (partnerAcc?.gender === "female"
          ? "her"
          : partnerAcc?.gender === "male"
            ? "him"
            : localAcc.gender === "female"
              ? "him"
              : "her") as "him" | "her",
        startDate: getStartDateForPair(localAcc.pairId),
        isPaired: Boolean(localAcc.pairId && localAcc.partnerEmail),
      }
    : { ...baseProfile, isPaired: true };

  return (
    <CoupleProvider profile={profile}>
      <AppShell>{children}</AppShell>
    </CoupleProvider>
  );
}
