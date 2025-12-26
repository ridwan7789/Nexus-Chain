import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { CONTRACTS, NXP_PRICE_USD } from "@/lib/web3/config";
import { STAKING_ABI, NFT_MINER_ABI } from "@/lib/web3/abis";
import { useWallet } from "./useWallet";
import { toast } from "sonner";
import { useCallback, useEffect, useState } from "react";
import { formatUnits } from "viem";

// Claim cooldown: 30 days in seconds
const CLAIM_COOLDOWN = 30 * 24 * 60 * 60;
// Unstake lock: 3 years in seconds
const UNSTAKE_LOCK = 3 * 365 * 24 * 60 * 60;

export const useStaking = () => {
  const { address, isConnected, ensureCorrectChain } = useWallet();
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [pendingFunction, setPendingFunction] = useState<string | null>(null);

  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  // Get staked NFTs for user
  const { data: stakedNFTs, refetch: refetchStakedNFTs, isLoading: isStakedNFTsLoading } = useReadContract({
    address: CONTRACTS.STAKING,
    abi: STAKING_ABI,
    functionName: "getStakedNFTs",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  // Handle success
  useEffect(() => {
    if (isSuccess && pendingAction) {
      toast.success(`${pendingAction} successful!`);
      setPendingAction(null);

      // Only refetch staked NFTs if the transaction was for staking/unstaking (not approval)
      if (pendingFunction !== 'approve') {
        refetchStakedNFTs();
      }

      reset();
    }
  }, [isSuccess, pendingAction, pendingFunction, refetchStakedNFTs, reset]);

  // Expose refetch function to allow parent components to refresh data after stake/unstake
  const refetchAllStakingData = useCallback(() => {
    refetchStakedNFTs();
  }, [refetchStakedNFTs]);

  // Handle error
  useEffect(() => {
    if (error) {
      console.error("Staking error:", error);
      toast.error(error.message?.split("\n")[0] || "Transaction failed");
      setPendingAction(null);
      setPendingFunction(null);
      reset();
    }
  }, [error, reset]);

  const approveAndStakeNFT = useCallback(
    async (tokenId: bigint) => {
      if (!isConnected) {
        toast.error("Please connect your wallet first");
        return;
      }

      const isCorrect = await ensureCorrectChain();
      if (!isCorrect) return;

      setPendingAction("Approve NFT");
      setPendingFunction("approve");

      try {
        // First approve the staking contract to transfer this specific NFT
        writeContract({
          address: CONTRACTS.NFT_MINER,
          abi: NFT_MINER_ABI,
          functionName: "approve",
          args: [CONTRACTS.STAKING, tokenId],
        });
        toast.info("Approving NFT for staking...");
      } catch (err) {
        console.error("Approve NFT error:", err);
        toast.error("Failed to approve NFT. Please try again.");
        setPendingAction(null);
        setPendingFunction(null);
      }
    },
    [isConnected, ensureCorrectChain, writeContract]
  );

  const stakeNFT = useCallback(
    async (tokenId: bigint) => {
      if (!isConnected) {
        toast.error("Please connect your wallet first");
        return;
      }

      const isCorrect = await ensureCorrectChain();
      if (!isCorrect) return;

      setPendingAction("Stake NFT");
      setPendingFunction("stake");

      try {
        writeContract({
          address: CONTRACTS.STAKING,
          abi: STAKING_ABI,
          functionName: "stake",
          args: [tokenId],
        });
        toast.info("Staking NFT...");
      } catch (err) {
        console.error("Stake NFT error:", err);
        toast.error("Failed to stake NFT. Please try again.");
        setPendingAction(null);
        setPendingFunction(null);
      }
    },
    [isConnected, ensureCorrectChain, writeContract]
  );

  const unstakeNFT = useCallback(
    async (tokenId: bigint) => {
      if (!isConnected) {
        toast.error("Please connect your wallet first");
        return;
      }

      const isCorrect = await ensureCorrectChain();
      if (!isCorrect) return;

      setPendingAction("Unstake NFT");
      setPendingFunction("unstake");

      try {
        writeContract({
          address: CONTRACTS.STAKING,
          abi: STAKING_ABI,
          functionName: "unstake",
          args: [tokenId],
        });
        toast.info("Unstaking NFT...");
      } catch (err) {
        console.error("Unstake NFT error:", err);
        setPendingAction(null);
        setPendingFunction(null);
      }
    },
    [isConnected, ensureCorrectChain, writeContract]
  );

  const claimStakingReward = useCallback(
    async (tokenId: bigint) => {
      if (!isConnected) {
        toast.error("Please connect your wallet first");
        return;
      }

      const isCorrect = await ensureCorrectChain();
      if (!isCorrect) return;

      setPendingAction("Claim Staking Reward");
      setPendingFunction("claim");

      try {
        writeContract({
          address: CONTRACTS.STAKING,
          abi: STAKING_ABI,
          functionName: "claim",
          args: [tokenId],
        });
        toast.info("Claiming staking reward...");
      } catch (err) {
        console.error("Claim staking reward error:", err);
        setPendingAction(null);
        setPendingFunction(null);
      }
    },
    [isConnected, ensureCorrectChain, writeContract]
  );

  // Helper to get staking info for a specific token
  const useStakingInfo = (tokenId: bigint | undefined) => {
    // Get staking info for a specific token
    const { data: stakeInfo } = useReadContract({
      address: CONTRACTS.STAKING,
      abi: STAKING_ABI,
      functionName: "stakes",
      args: tokenId !== undefined ? [tokenId] : undefined,
      query: {
        enabled: tokenId !== undefined,
      },
    });

    // Get pending reward for a specific token
    const { data: pendingRewardData } = useReadContract({
      address: CONTRACTS.STAKING,
      abi: STAKING_ABI,
      functionName: "pendingReward",
      args: tokenId !== undefined ? [tokenId] : undefined,
      query: {
        enabled: tokenId !== undefined,
      },
    });

    // Get monthly reward for a specific token
    const { data: monthlyRewardData } = useReadContract({
      address: CONTRACTS.STAKING,
      abi: STAKING_ABI,
      functionName: "monthlyReward",
      args: tokenId !== undefined ? [tokenId] : undefined,
      query: {
        enabled: tokenId !== undefined,
      },
    });

    // Check if token is actually staked (owner is not address(0))
    const { data: tokenOwner } = useReadContract({
      address: CONTRACTS.NFT_MINER,
      abi: NFT_MINER_ABI,
      functionName: "ownerOf",
      args: tokenId !== undefined ? [tokenId] : undefined,
      query: {
        enabled: tokenId !== undefined,
      },
    });

    if (!stakeInfo) {
      // If there's no stake info, check if the token is staked by checking its owner
      const isStaked = tokenOwner === CONTRACTS.STAKING;
      return {
        isStaked,
        stakedAt: null,
        lastClaimAt: null,
        pendingReward: "0",
        pendingRewardUSD: "0.00",
        monthlyReward: "0",
        monthlyRewardUSD: "0.00",
        totalClaimed: "0",
        nextClaimDate: null,
        unstakeDate: null,
        canClaim: false,
        canUnstake: false,
      };
    }

    const stakedAt = Number(stakeInfo.startTime);
    const lastClaimAt = Number(stakeInfo.lastClaim);
    const now = Math.floor(Date.now() / 1000);

    const nextClaimTime = lastClaimAt + CLAIM_COOLDOWN;
    const unstakeTime = stakedAt + UNSTAKE_LOCK;

    const canClaim = now >= nextClaimTime;
    const canUnstake = now >= unstakeTime;

    return {
      isStaked: true,
      stakedAt: new Date(stakedAt * 1000),
      lastClaimAt: new Date(lastClaimAt * 1000),
      pendingReward: pendingRewardData ? formatUnits(pendingRewardData, 18) : "0",
      pendingRewardUSD: pendingRewardData ? (Number(formatUnits(pendingRewardData, 18)) * NXP_PRICE_USD).toFixed(2) : "0.00",
      monthlyReward: monthlyRewardData ? formatUnits(monthlyRewardData, 18) : "0",
      monthlyRewardUSD: monthlyRewardData ? (Number(formatUnits(monthlyRewardData, 18)) * NXP_PRICE_USD).toFixed(2) : "0.00",
      totalClaimed: "0", // This field may not be available in this contract
      nextClaimDate: new Date(nextClaimTime * 1000),
      unstakeDate: new Date(unstakeTime * 1000),
      canClaim,
      canUnstake,
    };
  };

  return {
    stakedNFTs: stakedNFTs || [],
    stakeNFT,
    approveAndStakeNFT,
    unstakeNFT,
    claimStakingReward,
    useStakingInfo,
    isPending: isPending || isConfirming,
    isStakedNFTsLoading,
    refetchStakedNFTs,
    refetchAllStakingData,
  };
};
