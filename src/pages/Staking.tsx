import { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ParticleBackground } from "@/components/common/ParticleBackground";
import { GlassCard } from "@/components/common/GlassCard";
import { CountdownTimer } from "@/components/common/CountdownTimer";
import { Button } from "@/components/ui/button";
import { Coins, TrendingUp, Wallet, Clock, Lock, Gift, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useWallet } from "@/hooks/useWallet";
import { useStaking } from "@/hooks/useStaking";
import { useNFTMiner } from "@/hooks/useNFTMiner";
import { useRewardPool } from "@/hooks/useRewardPool";
import { CONTRACTS, NXP_PRICE_USD } from "@/lib/web3/config";
import { NFT_MINER_ABI } from "@/lib/web3/abis";

import treeNFT from "@/assets/TREE-NFT.png";
import diamondNFT from "@/assets/DIAMOND-NFT.png";
import carbonNFT from "@/assets/CARBON-NFT.png";
import stakingVisual from "@/assets/nexus-staking.jpeg";

const NFT_IMAGES: Record<string, string> = {
  Tree: treeNFT,
  Diamond: diamondNFT,
  Carbon: carbonNFT,
};

// Claim cooldown: 30 days
const CLAIM_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
// Unstake lock: 3 years
const UNSTAKE_LOCK_MS = 3 * 365 * 24 * 60 * 60 * 1000;

const Staking = () => {
  const { isConnected, address, connectWallet } = useWallet();
  const { stakedNFTs, unstakeNFT, claimStakingReward, stakeNFT, approveAndStakeNFT, isPending: isStakingPending, isStakedNFTsLoading, refetchAllStakingData } = useStaking();
  const { activeNFTs, inactiveNFTs, isLoading: isNFTsLoading, refetchUserNFTs } = useNFTMiner();

  // State to trigger refresh after stake/unstake transactions
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const {
    userReward,
    dailyEarning,
    monthlyEarning,
    totalEarning,
    claimReward: claimPoolReward,
    isPending: isRewardPending
  } = useRewardPool();

  const [selectedNFT, setSelectedNFT] = useState<string | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<Record<string, boolean>>({});

  // Calculate countdown dates based on first staked NFT (simplified)
  const countdownDates = useMemo(() => {
    const now = Date.now();
    // These would come from contract in production
    // For now, using placeholder countdown
    return {
      nextClaimDate: new Date(now + CLAIM_COOLDOWN_MS),
      unstakeDate: new Date(now + UNSTAKE_LOCK_MS),
    };
  }, []);

  // Get NFT type helper
  const { useNFTType } = useNFTMiner();

  // Check approval status for a specific NFT
  const checkApprovalStatus = async (tokenId: string) => {
    if (!isConnected) return false;

    try {
      const wagmiConfig = (await import("@/lib/web3/config")).wagmiConfig;
      const tokenBigInt = BigInt(tokenId);
      const approvedAddress = await wagmiConfig.readContract({
        address: CONTRACTS.NFT_MINER,
        abi: NFT_MINER_ABI,
        functionName: "getApproved",
        args: [tokenBigInt],
      });

      const isApproved = approvedAddress === CONTRACTS.STAKING;
      setApprovalStatus(prev => ({
        ...prev,
        [tokenId]: isApproved
      }));
      return isApproved;
    } catch (error) {
      console.error("Error checking approval status:", error);
      return false;
    }
  };

  const isClaimEnabled = useMemo(() => {
    // In production, check against actual lastClaimAt from contract
    return parseFloat(userReward) > 0;
  }, [userReward]);

  // Effect to refresh data after stake/unstake transactions
  useEffect(() => {
    if (refreshTrigger > 0) {
      refetchUserNFTs();
      refetchAllStakingData();
    }
  }, [refreshTrigger, refetchUserNFTs, refetchAllStakingData]);

  // Effect to check approval status after transactions
  useEffect(() => {
    if (selectedNFT && !isStakingPending) {
      // Refresh approval status after transaction completes
      checkApprovalStatus(selectedNFT);
    }
  }, [isStakingPending, selectedNFT]);

  // Smart Contract Functions
  const handleStakeNFT = async () => {
    if (!isConnected) {
      toast.error("Please connect your wallet first");
      connectWallet();
      return;
    }

    if (!selectedNFT) {
      toast.error("Please select an NFT to stake");
      return;
    }

    try {
      // Check if already approved
      const isApproved = approvalStatus[selectedNFT] ?? await checkApprovalStatus(selectedNFT);

      if (!isApproved) {
        // If not approved, first approve the staking contract to transfer the NFT
        const tokenId = BigInt(selectedNFT);
        await approveAndStakeNFT(tokenId);
        toast.info("Please approve the NFT first. After approval, you can stake the NFT.");
      } else {
        // If already approved, stake directly
        const tokenId = BigInt(selectedNFT);
        await stakeNFT(tokenId);
        setSelectedNFT(null); // Reset selection after successful stake
        // Trigger refresh of data
        setRefreshTrigger(prev => prev + 1);
      }
    } catch (error) {
      console.error("Stake NFT error:", error);
      toast.error("Failed to stake NFT. Please try again.");
    }
  };

  const handleUnstakeNFT = async (tokenId: string) => {
    if (!isConnected) {
      toast.error("Please connect your wallet first");
      connectWallet();
      return;
    }

    // unstake(tokenId) - Bind to smart contract
    try {
      const tokenBigInt = BigInt(tokenId.replace("NXP-", ""));
      await unstakeNFT(tokenBigInt);
      // Trigger refresh of data
      setRefreshTrigger(prev => prev + 1);
    } catch (error) {
      toast.info("Unstaking requires 3-year lock period to complete.");
    }
  };

  const handleClaimReward = async () => {
    if (!isConnected) {
      toast.error("Please connect your wallet first");
      connectWallet();
      return;
    }

    if (!isClaimEnabled) {
      toast.error("No rewards available to claim.");
      return;
    }

    await claimPoolReward();
  };

  const handleSellReward = () => {
    // Sell reward at fixed price: 1 NXP = $0.056
    toast.info(`Sell rate: 1 NXP = $${NXP_PRICE_USD}`);
  };

  // Use on-chain data from staking contract for staked NFTs
  const { useStakingInfo } = useStaking();

  // Convert staked NFT IDs to proper format with "NXP-" prefix
  const displayStakedNFTs = stakedNFTs.map(tokenId => {
    const tokenIdStr = tokenId.toString();
    // Get the NFT type from the NFT contract
    const nftTypeNum = useNFTType(tokenId);
    const nftType = ["Tree", "Diamond", "Carbon"][nftTypeNum] || "Unknown";
    return {
      id: `NXP-${tokenIdStr}`,
      tokenId: tokenId,
      type: nftType,
    };
  });

  // Combine staked NFTs with user's other NFTs to show all in the interface
  const allNFTs = [...displayStakedNFTs, ...inactiveNFTs.map(nft => ({
    ...nft,
    isStaked: false
  }))];

  const stakingStats = {
    activeNFTs: stakedNFTs.length || 0,
    dailyReward: dailyEarning ? `${dailyEarning} NXP` : "0 NXP",
    monthlyReward: monthlyEarning ? `${monthlyEarning} NXP` : "0 NXP",
    totalAccumulated: totalEarning ? `${totalEarning} NXP` : "0 NXP",
    claimableReward: userReward ? `${userReward} NXP` : "0 NXP",
  };

  return (
    <div className="min-h-screen bg-background relative">
      <ParticleBackground />
      <Navbar />

      <main className="pt-32 pb-20">
        <div className="container mx-auto px-4">
          {/* Header with Visual */}
          <div className="relative mb-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative rounded-2xl overflow-hidden"
            >
              <div className="relative w-full aspect-[16/9] md:aspect-[21/9]">
                <img
                  src={stakingVisual}
                  alt="Nexus Staking"
                  className="w-full h-full object-contain md:object-cover opacity-70"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/30" />
                <div className="absolute inset-0 bg-gradient-to-r from-background/50 via-transparent to-background/50" />
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center px-4">
                  <span className="inline-block px-4 py-1.5 glass-panel rounded-full text-xs font-display font-semibold tracking-widest uppercase text-primary mb-4">
                    Staking Dashboard
                  </span>
                  <h1 className="font-display font-bold text-3xl md:text-5xl tracking-tight">
                    <span className="gradient-text">Stake & Earn NXP</span>
                  </h1>
                  <p className="text-muted-foreground mt-3 max-w-lg mx-auto">
                    Stake your NFTs to earn continuous NXP token rewards from the mining pool.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Stats Overview */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: Wallet, label: "Active NFTs", value: stakingStats.activeNFTs, color: "primary" },
              { icon: TrendingUp, label: "Daily Reward", value: stakingStats.dailyReward, color: "primary" },
              { icon: Coins, label: "Monthly Reward", value: stakingStats.monthlyReward, color: "accent" },
              { icon: Gift, label: "Total Accumulated", value: stakingStats.totalAccumulated, color: "accent" },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <GlassCard className="p-5" animate={false}>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      stat.color === "primary" ? "bg-primary/20" : "bg-accent/20"
                    }`}>
                      <stat.icon className={`w-5 h-5 ${
                        stat.color === "primary" ? "text-primary" : "text-accent"
                      }`} />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">
                        {stat.label}
                      </p>
                      <p className={`font-display font-bold text-xl ${
                        stat.color === "primary" ? "text-primary" : "text-accent"
                      }`}>
                        {stat.value}
                      </p>
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            ))}
          </div>

          <div className="mt-12 grid lg:grid-cols-3 gap-8">
            {/* Left Column - Staked NFTs */}
            <div className="lg:col-span-2 space-y-6">
              <h3 className="font-display font-semibold text-xl">Your Staked NFTs</h3>

              {isStakedNFTsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {displayStakedNFTs.length > 0 ? (
                displayStakedNFTs.map((nft, index) => {
                  // Get staking info for this specific NFT
                  const stakingInfo = useStakingInfo(nft.tokenId);
                  const nftType = nft.type; // Get type from the NFT object
                  const nftImage = NFT_IMAGES[nftType] || treeNFT;

                  return (
                    <motion.div
                      key={nft.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + index * 0.1 }}
                    >
                      <GlassCard className="p-4" animate={false}>
                        <div className="flex gap-4">
                          <img
                            src={nftImage}
                            alt={nftType}
                            className="w-20 h-28 object-cover rounded-lg"
                          />
                          <div className="flex-1 flex flex-col justify-between">
                            <div>
                              <span className="text-xs text-primary font-display uppercase tracking-wider">
                                {nftType}
                              </span>
                              <h4 className="font-display font-semibold">{nft.id}</h4>
                              <p className="text-sm text-muted-foreground mt-1">
                                Earning: <span className="text-primary">
                                  {stakingInfo?.monthlyReward ? `${(parseFloat(stakingInfo.monthlyReward) / 30).toFixed(2)} NXP/day` : "0 NXP/day"}
                                </span>
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Pending: <span className="text-accent">{stakingInfo?.pendingReward || "0"} NXP</span>
                              </p>
                            </div>
                            <div className="flex gap-2 mt-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  claimStakingReward(nft.tokenId);
                                }}
                                disabled={isStakingPending || !stakingInfo?.canClaim}
                                title={stakingInfo?.canClaim ? "Claim reward" : "Claim not available yet"}
                              >
                                {isStakingPending ? (
                                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                ) : (
                                  <Gift className="w-3 h-3 mr-1" />
                                )}
                                Claim
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleUnstakeNFT(nft.id)}
                                disabled={isStakingPending || !stakingInfo?.canUnstake}
                                title={stakingInfo?.canUnstake ? "Unstake NFT" : "Unstake not available yet"}
                              >
                                {isStakingPending ? (
                                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                ) : (
                                  <Lock className="w-3 h-3 mr-1" />
                                )}
                                Unstake
                              </Button>
                            </div>
                          </div>
                        </div>
                      </GlassCard>
                    </motion.div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No staked NFTs yet. Stake your NFTs to start earning rewards.
                </div>
              )}
                </div>
              )}
            </div>

            {/* Right Column - Rewards & Countdowns - Now arranged in 2 columns with Stake NFT at top */}
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Stake NFT Card - spans 2 columns and positioned at top */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                  className="sm:col-span-2"
                >
                  <GlassCard className="p-4" animate={false}>
                    <h4 className="font-display font-semibold text-sm mb-2 text-center">
                      Stake NFT
                    </h4>
                    <div className="space-y-2">
                      <select
                        value={selectedNFT || ""}
                        onChange={(e) => setSelectedNFT(e.target.value)}
                        className="w-full glass-panel rounded-lg p-2 text-sm text-foreground border border-border focus:border-primary focus:outline-none"
                        disabled={!isConnected || inactiveNFTs.length === 0 || isStakingPending}
                      >
                        <option value="" disabled>
                          {inactiveNFTs.length === 0
                            ? (isNFTsLoading ? "Loading..." : "No unstaked NFTs")
                            : "Select NFT"}
                        </option>
                        {inactiveNFTs.map((nft) => (
                          <option key={nft.tokenId.toString()} value={nft.tokenId.toString()}>
                            {nft.id} ({nft.type})
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="default"
                        size="sm"
                        className="w-full text-xs"
                        onClick={handleStakeNFT}
                        disabled={
                          !isConnected ||
                          !selectedNFT ||
                          inactiveNFTs.length === 0 ||
                          isStakingPending
                        }
                      >
                        {isStakingPending ? (
                          <>
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                          </>
                        ) : (
                          selectedNFT && approvalStatus[selectedNFT] ? "Stake" : "Approve & Stake"
                        )}
                      </Button>
                    </div>
                  </GlassCard>
                </motion.div>

                {/* Claimable Reward */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                >
                  <GlassCard className="p-4" glow animate={false}>
                    <h4 className="font-display font-semibold text-sm mb-2">
                      Claimable Reward
                    </h4>
                    <div className="text-center py-2 glass-panel rounded-lg mb-2">
                      <p className="font-display font-bold text-lg text-primary text-glow">
                        {stakingStats.claimableReward}
                      </p>
                    </div>
                    <Button
                      variant="hero"
                      size="sm"
                      className="w-full text-xs"
                      onClick={handleClaimReward}
                      disabled={!isClaimEnabled || isRewardPending}
                    >
                      {isRewardPending ? (
                        <>
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        </>
                      ) : isClaimEnabled ? (
                        "Claim"
                      ) : (
                        "Claim Locked"
                      )}
                    </Button>
                  </GlassCard>
                </motion.div>

                {/* Sell Reward */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7 }}
                >
                  <GlassCard className="p-4" animate={false}>
                    <h4 className="font-display font-semibold text-sm mb-2">
                      Sell Reward
                    </h4>
                    <p className="text-xs text-muted-foreground mb-2 text-center">
                      {NXP_PRICE_USD}
                    </p>
                    <Button
                      variant="gold"
                      size="sm"
                      className="w-full text-xs"
                      onClick={handleSellReward}
                    >
                      Sell
                    </Button>
                  </GlassCard>
                </motion.div>

                {/* Countdown - Claim */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.8 }}
                >
                  <GlassCard className="p-4" animate={false}>
                    <div className="flex items-center justify-center gap-1 mb-2">
                      <Clock className="w-4 h-4 text-primary" />
                      <h4 className="font-display font-semibold text-sm">Next Claim</h4>
                    </div>
                    <CountdownTimer
                      targetDate={countdownDates.nextClaimDate}
                      label="Claim in"
                    />
                  </GlassCard>
                </motion.div>

                {/* Countdown - Unstake */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.9 }}
                >
                  <GlassCard className="p-4" animate={false}>
                    <div className="flex items-center justify-center gap-1 mb-2">
                      <Lock className="w-4 h-4 text-accent" />
                      <h4 className="font-display font-semibold text-sm">Unstake Lock</h4>
                    </div>
                    <CountdownTimer
                      targetDate={countdownDates.unstakeDate}
                      label="Unstake in"
                    />
                  </GlassCard>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Staking;
