import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { FinalCta, Footer, HowItWorks, Playground, Privacy } from "@/components/landing/Sections";

export default function Home() {
  return (
    <div className="bg-surface">
      <Nav />
      <Hero />
      <HowItWorks />
      <Playground />
      <Privacy />
      <FinalCta />
      <Footer />
    </div>
  );
}
