import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { USDT_ADDRESS } from "@/lib/web3/config";
import { USDT_ABI } from "@/lib/web3/abis";
import { useWallet } from "./useWallet";
import { toast } from "sonner";
import { useCallback, useEffect } from "react";

export const useUSDT = () => {
  const { address, isConnected, ensureCorrectChain } = useWallet();

  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  // Get USDT balance
  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: USDT_ADDRESS,
    abi: USDT_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  // Get USDT allowance to a spender
  const getAllowance = useCallback((spender: `0x${string}`) => {
    return useReadContract({
      address: USDT_ADDRESS,
      abi: USDT_ABI,
      functionName: "allowance",
      args: address && spender ? [address, spender] : undefined,
      query: {
        enabled: !!address && !!spender,
      },
    });
  }, [address]);

  // Approve USDT spending
  const approve = useCallback(
    async (spender: `0x${string}`, amount: bigint) => {
      if (!isConnected) {
        toast.error("Please connect your wallet first");
        return;
      }

      const isCorrect = await ensureCorrectChain();
      if (!isCorrect) return;

      try {
        writeContract({
          address: USDT_ADDRESS,
          abi: USDT_ABI,
          functionName: "approve",
          args: [spender, amount],
        });
        toast.info("Approving USDT spending...");
      } catch (err) {
        console.error("USDT approval error:", err);
        toast.error("USDT approval failed");
      }
    },
    [isConnected, ensureCorrectChain, writeContract]
  );

  // Handle success
  useEffect(() => {
    if (isSuccess) {
      toast.success("USDT transaction successful!");
      reset();
      refetchBalance();
    }
  }, [isSuccess, reset, refetchBalance]);

  // Handle error
  useEffect(() => {
    if (error) {
      console.error("USDT transaction error:", error);
      toast.error(error.message?.split("\n")[0] || "USDT transaction failed");
      reset();
    }
  }, [error, reset]);

  return {
    balance,
    getAllowance,
    approve,
    isPending: isPending || isConfirming,
    refetchBalance,
  };
};