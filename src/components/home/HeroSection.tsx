import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import logoNexus from "@/assets/logo-nexus.jpeg";
import heroBackground from "@/assets/background-hero.jpeg";

export const HeroSection = () => {
  return (
    <section
      className="relative min-h-screen flex items-center justify-center overflow-hidden pt-20"
      aria-label="Hero Section - Welcome to Nexus Protocol"
    >
      {/* Background Image */}
      <div className="absolute inset-0">
        <img
          src={heroBackground}
          alt="Nexus Protocol sustainable blockchain technology background"
          className="w-full h-full object-cover opacity-60"
          loading="eager"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/40 to-background" />
      </div>
      
      {/* Grid Overlay */}
      <div className="absolute inset-0 grid-bg opacity-20" />
      
      {/* Subtle Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px]" />


      <div className="container mx-auto px-4 relative z-10">
        <div className="flex flex-col items-center text-center max-w-4xl mx-auto">
          {/* Logo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="relative mb-8 sr-only"
            aria-hidden="true"
          >
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="font-display font-black text-4xl md:text-6xl lg:text-7xl tracking-tight leading-[1.1] mb-6"
            itemProp="headline"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="overflow-hidden"
            >
              <span className="text-foreground inline-block font-bold" itemProp="name">WELCOME TO NEXUS PROTOCOL</span>
            </motion.div>
            <br />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="overflow-hidden"
            >
              <span className="gradient-text text-glow inline-block" itemProp="description">A Green Blockchain</span>
            </motion.div>
            <br />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className="overflow-hidden"
            >
              <span className="text-foreground inline-block">for a Sustainable Future</span>
            </motion.div>
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="text-lg md:text-xl text-muted-foreground max-w-2xl mb-10 leading-relaxed"
            itemProp="description"
          >
            Tokenizing Green RWA & Carbon Credit into a{" "}
            <span className="text-primary">Transparent</span> Global Economy
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="flex flex-col sm:flex-row gap-4"
            itemScope
            itemType="https://schema.org/Action"
          >
            <Button variant="hero" size="xl" asChild>
              <Link to="/buy-nft" className="gap-2" itemProp="target">
                <Sparkles className="w-5 h-5" />
                Buy NFT
                <ArrowRight className="w-5 h-5" />
              </Link>
            </Button>
            <Button variant="heroOutline" size="xl" asChild>
              <Link to="/staking" itemProp="target">Stake & Earn</Link>
            </Button>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.7 }}
            className="mt-12 grid grid-cols-3 gap-8 md:gap-16"
            itemScope
            itemType="https://schema.org/Dataset"
          >
            {[
              { value: "210M", label: "Total Supply", property: "totalSupply" },
              { value: "2.1M", label: "NFT Collection", property: "nftCollection" },
              { value: "100%", label: "Green Impact", property: "environmentalImpact" },
            ].map((stat, index) => (
              <div key={stat.label} className="text-center" itemProp={stat.property}>
                <div className="font-display font-bold text-2xl md:text-4xl text-primary" itemProp="value">
                  {stat.value}
                </div>
                <div className="text-xs md:text-sm text-muted-foreground mt-1 font-display uppercase tracking-wider" itemProp="name">
                  {stat.label}
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>

    </section>
  );
};
