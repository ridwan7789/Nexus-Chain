import { useReadContract } from "wagmi";
import { CONTRACTS, NXP_PRICE_USD } from "@/lib/web3/config";
import { NFT_MINER_ABI, STAKING_ABI } from "@/lib/web3/abis";
import { useWallet } from "./useWallet";
import { formatUnits } from "viem";
import { useEffect, useState } from "react";

export interface UserNFT {
  tokenId: bigint;
  nftType: number;
  miningPower: bigint;
  isStaked: boolean;
}

const NFT_TYPE_NAMES = ["Tree", "Diamond", "Carbon"] as const;

export const useNFTMiner = () => {
  const { address } = useWallet();
  const [userNFTs, setUserNFTs] = useState<UserNFT[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Get NFT balance
  const { data: nftBalance, refetch: refetchBalance } = useReadContract({
    address: CONTRACTS.NFT_MINER,
    abi: NFT_MINER_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  // Fetch user's NFTs by iterating through token indices
  useEffect(() => {
    const fetchUserNFTs = async () => {
      if (!address || nftBalance === undefined) {
        setUserNFTs([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const userNFTsList: UserNFT[] = [];

      try {
        // Fetch each token ID owned by the user
        for (let i = 0; i < Number(nftBalance); i++) {
          // Use wagmi client to read contract imperatively
          const wagmiConfig = (await import("@/lib/web3/config")).wagmiConfig;
          const tokenId = await wagmiConfig.readContract({
            address: CONTRACTS.NFT_MINER,
            abi: NFT_MINER_ABI,
            functionName: "tokenOfOwnerByIndex",
            args: [address, BigInt(i)],
          }).catch(() => null);

          if (tokenId !== null && tokenId !== undefined) {
            // Get the NFT tier/type
            const nftType = await wagmiConfig.readContract({
              address: CONTRACTS.NFT_MINER,
              abi: NFT_MINER_ABI,
              functionName: "tokenTier",
              args: [tokenId],
            }).catch(() => 0);

            // Check if the NFT is currently staked by checking its owner
            const tokenOwner = await wagmiConfig.readContract({
              address: CONTRACTS.NFT_MINER,
              abi: NFT_MINER_ABI,
              functionName: "ownerOf",
              args: [tokenId],
            }).catch(() => null);

            // If the owner is the staking contract, then it's staked
            const isStaked = tokenOwner === CONTRACTS.STAKING;

            // For now, we'll set miningPower to default value
            // In a real implementation, you would get the mining power from the contract
            userNFTsList.push({
              tokenId,
              nftType: Number(nftType),
              miningPower: 0n, // Default value - would come from contract
              isStaked: isStaked,
            });
          }
        }
        setUserNFTs(userNFTsList);
      } catch (error) {
        console.error("Error fetching user NFTs:", error);
        setUserNFTs([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserNFTs();
  }, [address, nftBalance]);

  // Helper to get pending reward for a token
  const usePendingReward = (tokenId: bigint | undefined) => {
    const { data } = useReadContract({
      address: CONTRACTS.NFT_MINER,
      abi: NFT_MINER_ABI,
      functionName: "getPendingReward",
      args: tokenId !== undefined ? [tokenId] : undefined,
      query: {
        enabled: tokenId !== undefined,
      },
    });

    return data ? formatUnits(data, 18) : "0";
  };

  // Helper to get mining rate for a token
  const useMiningRate = (tokenId: bigint | undefined) => {
    const { data } = useReadContract({
      address: CONTRACTS.NFT_MINER,
      abi: NFT_MINER_ABI,
      functionName: "getMiningRate",
      args: tokenId !== undefined ? [tokenId] : undefined,
      query: {
        enabled: tokenId !== undefined,
      },
    });

    return data ? formatUnits(data, 18) : "0";
  };

  // Helper to get mining power for a token
  const useMiningPower = (tokenId: bigint | undefined) => {
    const { data } = useReadContract({
      address: CONTRACTS.NFT_MINER,
      abi: NFT_MINER_ABI,
      functionName: "getMiningPower",
      args: tokenId !== undefined ? [tokenId] : undefined,
      query: {
        enabled: tokenId !== undefined,
      },
    });

    return data ? formatUnits(data, 18) : "0";
  };

  // Helper to get NFT type
  const useNFTType = (tokenId: bigint | undefined) => {
    const { data } = useReadContract({
      address: CONTRACTS.NFT_MINER,
      abi: NFT_MINER_ABI,
      functionName: "tokenTier",
      args: tokenId !== undefined ? [tokenId] : undefined,
      query: {
        enabled: tokenId !== undefined,
      },
    });

    return data !== undefined ? Number(data) : 0;
  };

  // Format NFT data for display
  const formattedNFTs = userNFTs.map((nft: UserNFT) => ({
    tokenId: nft.tokenId,
    id: `NXP-${nft.tokenId.toString()}`,
    type: NFT_TYPE_NAMES[nft.nftType] || "Unknown",
    nftType: nft.nftType,
    miningPower: formatUnits(nft.miningPower, 18),
    isStaked: nft.isStaked,
  }));

  const activeNFTs = formattedNFTs.filter((nft) => nft.isStaked);
  const inactiveNFTs = formattedNFTs.filter((nft) => !nft.isStaked);

  const refetchUserNFTs = () => {
    refetchBalance();
  };

  return {
    userNFTs: formattedNFTs,
    activeNFTs,
    inactiveNFTs,
    nftBalance: nftBalance ? Number(nftBalance) : 0,
    usePendingReward,
    useMiningRate,
    useMiningPower,
    useNFTType,
    refetchUserNFTs,
    isLoading,
  };
};
