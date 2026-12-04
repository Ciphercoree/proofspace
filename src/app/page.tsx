import { Audiences } from "@/components/sections/Audiences";
import { ClaimToProof } from "@/components/sections/ClaimToProof";
import { Employers } from "@/components/sections/Employers";
import { EvidenceLadder } from "@/components/sections/EvidenceLadder";
import { FinalCta } from "@/components/sections/FinalCta";
import { GraphSection } from "@/components/sections/GraphSection";
import { Hero } from "@/components/sections/Hero";
import { HowItWorksSection } from "@/components/sections/HowItWorksSection";
import { Opportunities } from "@/components/sections/Opportunities";

export default function Home() {
  return (
    <>
      <Hero />
      <Audiences />
      <ClaimToProof />
      <EvidenceLadder />
      <GraphSection />
      <HowItWorksSection />
      <Opportunities />
      <Employers />
      <FinalCta />
    </>
  );
}
