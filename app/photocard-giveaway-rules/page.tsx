import type { Metadata } from "next";
import LegalDoc from "@/components/LegalDoc";
import { CONTENT } from "./content";

export const metadata: Metadata = {
  title: "Monthly Photocard Giveaway — Official Rules | Aegyo Arena",
  description:
    "Official Rules for the Aegyo Arena Monthly Photocard Giveaway, including eligibility, how to enter, prizes, and data-privacy and COPPA disclosures.",
  alternates: { canonical: "/photocard-giveaway-rules" },
};

export default function PhotocardGiveawayRulesPage() {
  return <LegalDoc content={CONTENT} />;
}
