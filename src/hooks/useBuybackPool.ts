import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { CONTRACTS, NXP_PRICE_USD } from "@/lib/web3/config";
import { BUYBACK_POOL_ABI, NXP_ABI } from "@/lib/web3/abis";
import { useWallet } from "./useWallet";
import { toast } from "sonner";
import { useCallback, useEffect, useState } from "react";
import { formatUnits } from "viem";

export const useBuybackPool = () => {
  const { address, isConnected, ensureCorrectChain } = useWallet();
  const [isSelling, setIsSelling] = useState(false);

  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  // Get NXP balance
  const { data: nxpBalance } = useReadContract({
    address: CONTRACTS.NXP_TOKEN,
    abi: NXP_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  // Get price per NXP
  const { data: pricePerNXP } = useReadContract({
    address: CONTRACTS.INTERNAL_BUYBACK_POOL,
    abi: BUYBACK_POOL_ABI,
    functionName: "pricePerNXP",
  });

  // Get if sell is enabled
  const { data: sellEnabled } = useReadContract({
    address: CONTRACTS.INTERNAL_BUYBACK_POOL,
    abi: BUYBACK_POOL_ABI,
    functionName: "sellEnabled",
  });

  // Handle success
  useEffect(() => {
    if (isSuccess && isSelling) {
      toast.success("NXP sold successfully!");
      setIsSelling(false);
      reset();
    }
  }, [isSuccess, isSelling, reset]);

  // Handle error
  useEffect(() => {
    if (error) {
      console.error("Sell NXP error:", error);
      toast.error(error.message?.split("\n")[0] || "Sell NXP failed");
      setIsSelling(false);
      reset();
    }
  }, [error, reset]);

  // Sell NXP for USDT
  const sellNXP = useCallback(
    async (amount: bigint) => {
      if (!isConnected) {
        toast.error("Please connect your wallet first");
        return;
      }

      const isCorrect = await ensureCorrectChain();
      if (!isCorrect) return;

      if (!sellEnabled) {
        toast.error("Selling NXP is currently disabled");
        return;
      }

      if (!nxpBalance || nxpBalance < amount) {
        toast.error("Insufficient NXP balance");
        return;
      }

      setIsSelling(true);

      try {
        writeContract({
          address: CONTRACTS.INTERNAL_BUYBACK_POOL,
          abi: BUYBACK_POOL_ABI,
          functionName: "sellNXP",
          args: [amount],
        });
        toast.info("Selling NXP for USDT...");
      } catch (err) {
        console.error("Sell NXP error:", err);
        setIsSelling(false);
      }
    },
    [isConnected, ensureCorrectChain, sellEnabled, nxpBalance, writeContract]
  );

  // Format NXP value to USDT
  const formatNXPToUSD = useCallback((nxpAmount: bigint) => {
    if (!pricePerNXP) return "0.00";
    const usdValue = (Number(nxpAmount) * Number(pricePerNXP)) / 1e36; // Adjust for decimals
    return usdValue.toFixed(2);
  }, [pricePerNXP]);

  return {
    nxpBalance,
    pricePerNXP,
    sellEnabled,
    sellNXP,
    formatNXPToUSD,
    isPending: isPending || isConfirming,
    isSelling,
  };
};