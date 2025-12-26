import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, zeroAddress } from "viem";
import { CONTRACTS, NFT_TYPES, NFT_PRICES_USDT, USDT_ADDRESS } from "@/lib/web3/config";
import { NFT_SALE_ABI, USDT_ABI } from "@/lib/web3/abis";
import { useWallet } from "./useWallet";
import { toast } from "sonner";
import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

type NFTType = keyof typeof NFT_TYPES;

export const useNFTSale = () => {
  const { address, isConnected, ensureCorrectChain } = useWallet();
  const [pendingTxType, setPendingTxType] = useState<NFTType | null>(null);

  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { writeContract: writeApproveContract } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  // Get USDT balance
  const { data: usdtBalance, error: balanceError } = useReadContract({
    address: USDT_ADDRESS,
    abi: USDT_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
      retry: 3,
      retryDelay: 1000,
    },
  });

  // Get USDT allowance to NFT sale contract
  const { data: usdtAllowance, error: allowanceError } = useReadContract({
    address: USDT_ADDRESS,
    abi: USDT_ABI,
    functionName: "allowance",
    args: address && CONTRACTS.NFT_SALE ? [address, CONTRACTS.NFT_SALE] : undefined,
    query: {
      enabled: !!address,
      retry: 3,
      retryDelay: 1000,
    },
  });

  // Get NFT prices from contract
  const { data: treePriceBN } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "priceTree",
  });

  const { data: diamondPriceBN } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "priceDiamond",
  });

  const { data: carbonPriceBN } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "priceCarbon",
  });

  // Handle success
  useEffect(() => {
    if (isSuccess && pendingTxType) {
      toast.success(`Successfully purchased ${pendingTxType} NFT!`);
      setPendingTxType(null);
      reset();
    }
  }, [isSuccess, pendingTxType, reset]);

  // Handle error
  useEffect(() => {
    if (error) {
      console.error("Transaction error:", error);
      toast.error(error.message?.split("\n")[0] || "Transaction failed");
      setPendingTxType(null);
      reset();
    }
  }, [error, reset]);

  // Check if contract is properly configured
  const { data: usdtContract, isLoading: usdtLoading, isError: usdtError, error: usdtReadError } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "usdt",
    query: {
      retry: 1, // Reduce retries to fail faster if function doesn't exist
      retryDelay: 1000,
      refetchInterval: 30000, // Refetch every 30 seconds
      enabled: !!CONTRACTS.NFT_SALE, // Only run if contract address is available
      staleTime: 10000, // Consider data stale after 10 seconds
    },
  });

  const { data: nftMiningContract, isLoading: nftMiningLoading, isError: nftMiningError, error: nftMiningReadError } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "nftMining",
    query: {
      retry: 1, // Reduce retries to fail faster if function doesn't exist
      retryDelay: 1000,
      refetchInterval: 30000, // Refetch every 30 seconds
      enabled: !!CONTRACTS.NFT_SALE, // Only run if contract address is available
      staleTime: 10000, // Consider data stale after 10 seconds
    },
  });

  // Check if the contract has the required functions by checking the owner
  // We'll try multiple possible owner function names in case of non-standard implementation
  const { data: contractOwner, isLoading: ownerLoading, isError: ownerError } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "owner",
    query: {
      retry: 1,
      retryDelay: 1000,
      enabled: !!CONTRACTS.NFT_SALE,
    },
  });

  // Alternative check: try to call one of the buy functions with a dummy call to see if contract is responsive
  const { data: isContractResponsive, isLoading: checkLoading } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "priceTree", // Try to read a price to check if contract is responsive
    query: {
      retry: 1,
      retryDelay: 1000,
      enabled: !!CONTRACTS.NFT_SALE,
    },
  });

  // Debug: Log any errors that occur when reading the contract
  useEffect(() => {
    if (usdtReadError) {
      console.error("Error when reading usdt function:", usdtReadError);
    }
  }, [usdtReadError]);

  useEffect(() => {
    if (nftMiningReadError) {
      console.error("Error when reading nftMining function:", nftMiningReadError);
    }
  }, [nftMiningReadError]);

  // Additional contract configuration checks
  const { data: devWallet } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "devWallet",
    query: {
      retry: 3,
      retryDelay: 1000,
    },
  });

  const { data: advisorWallet } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "advisorWallet",
    query: {
      retry: 3,
      retryDelay: 1000,
    },
  });

  const { data: internalLP } = useReadContract({
    address: CONTRACTS.NFT_SALE,
    abi: NFT_SALE_ABI,
    functionName: "internalLP",
    query: {
      retry: 3,
      retryDelay: 1000,
    },
  });

  const buyNFT = useCallback(
    async (nftType: NFTType, referralAddress?: string) => {
      if (!isConnected) {
        toast.error("Please connect your wallet first");
        return;
      }

      const isCorrect = await ensureCorrectChain();
      if (!isCorrect) return;

      // We'll proceed even if we can't read contract information
      // This is to allow for cases where the contract might be deployed differently
      if (ownerError) {
        console.warn("Warning: Could not read contract owner. This might indicate an issue with the contract or address.");
        console.warn("NFT Sale Contract Address:", CONTRACTS.NFT_SALE);
        console.warn("Proceeding with purchase attempt...");
      }

      if (ownerLoading) {
        toast.info("Verifying contract information...");
        console.log("Still loading contract owner information");
        // We could return here, but let's allow the purchase to proceed if possible
      }

      // Check if we can at least read the price (as an indicator that the contract is responsive)
      if (checkLoading) {
        toast.info("Checking contract responsiveness...");
        console.log("Still checking if contract is responsive");
        // Allow to continue but with caution
      }

      // If we can read the owner, but can't read usdt/nftMining, it might mean the contract isn't properly configured
      if (usdtError) {
        console.warn("USDT contract address not accessible, but continuing with purchase check...");
        console.warn("This may indicate the contract hasn't been fully configured yet.");
        console.warn("NFT Sale Contract Address:", CONTRACTS.NFT_SALE);
      }

      if (nftMiningError) {
        console.warn("NFT Mining contract address not accessible, but continuing with purchase check...");
        console.warn("This may indicate the contract hasn't been fully configured yet.");
        console.warn("NFT Sale Contract Address:", CONTRACTS.NFT_SALE);
      }

      if (usdtLoading || nftMiningLoading) {
        toast.info("Loading contract configuration...");
        console.log("Still loading contract configuration");
        return;
      }

      // Only check the contract addresses if they were successfully read
      if (!usdtError && (!usdtContract || usdtContract === "0x0000000000000000000000000000000000000000")) {
        toast.error("NFT Sale contract not configured properly (USDT address not set)");
        console.error("NFT Sale contract not configured properly - USDT address not set");
        console.error("Current USDT address value:", usdtContract);
        console.error("Expected USDT address:", USDT_ADDRESS);
        return;
      }

      if (!nftMiningError && (!nftMiningContract || nftMiningContract === "0x0000000000000000000000000000000000000000")) {
        toast.error("NFT Sale contract not configured properly (NFTMining address not set)");
        console.error("NFT Sale contract not configured properly - NFTMining address not set");
        console.error("Current NFTMining address value:", nftMiningContract);
        console.error("Expected NFTMining address:", CONTRACTS.NFT_MINER);
        return;
      }

      // Additional check: verify that the addresses match expected values (only if addresses were successfully read)
      if (!usdtError && usdtContract && usdtContract.toLowerCase() !== USDT_ADDRESS.toLowerCase()) {
        console.warn("USDT address in contract doesn't match expected address:", {
          contract: usdtContract,
          expected: USDT_ADDRESS
        });
      }

      if (!nftMiningError && nftMiningContract && nftMiningContract.toLowerCase() !== CONTRACTS.NFT_MINER.toLowerCase()) {
        console.warn("NFT Mining address in contract doesn't match expected address:", {
          contract: nftMiningContract,
          expected: CONTRACTS.NFT_MINER
        });
      }

      // Additional check: ensure other required addresses are set
      if (!devWallet || devWallet === "0x0000000000000000000000000000000000000000") {
        console.warn("Dev wallet not set in contract, but continuing with purchase...");
      }

      if (!advisorWallet || advisorWallet === "0x0000000000000000000000000000000000000000") {
        console.warn("Advisor wallet not set in contract, but continuing with purchase...");
      }

      // Check for balance reading errors
      if (balanceError) {
        console.error("Error reading USDT balance:", balanceError);
        toast.error("Error reading USDT balance. Please try again.");
        return;
      }

      // Check for allowance reading errors
      if (allowanceError) {
        console.error("Error reading USDT allowance:", allowanceError);
        toast.error("Error reading USDT allowance. Please try again.");
        return;
      }

      let price: bigint | undefined;

      switch (nftType) {
        case "TREE":
          price = treePriceBN || NFT_PRICES_USDT.TREE;
          break;
        case "DIAMOND":
          price = diamondPriceBN || NFT_PRICES_USDT.DIAMOND;
          break;
        case "CARBON":
          price = carbonPriceBN || NFT_PRICES_USDT.CARBON;
          break;
      }

      if (!price) {
        toast.error("Unable to fetch NFT price. Please try again.");
        return;
      }

      // Check USDT balance
      if (usdtBalance === undefined) {
        toast.error("Unable to fetch USDT balance. Please try again.");
        return;
      }

      if (usdtBalance < price) {
        toast.error("Insufficient USDT balance");
        return;
      }

      // Check USDT allowance
      console.log("Checking USDT allowance:", usdtAllowance, "Needed:", price);
      if (usdtAllowance === undefined || usdtAllowance < price) {
        console.log("Need to approve USDT spending...");
        // Need to approve USDT first
        try {
          toast.info("Approving USDT spending...");
          console.log("Calling approve function with args:", [CONTRACTS.NFT_SALE, price]);
          const approveHash = await writeApproveContract({
            address: USDT_ADDRESS,
            abi: USDT_ABI,
            functionName: "approve",
            args: [CONTRACTS.NFT_SALE, price],
          });

          console.log("Approval transaction hash:", approveHash);
          toast.info("Waiting for approval confirmation...");

          // Wait for the approval transaction to be confirmed before proceeding
          // We'll use a simple wait here, but in a production app you'd want to properly wait for confirmation
          await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds to allow for propagation
        } catch (approvalError) {
          console.error("USDT approval error:", approvalError);
          toast.error("USDT approval failed");
          return;
        }
      } else {
        console.log("USDT already approved. Allowance:", usdtAllowance);
      }

      setPendingTxType(nftType);

      try {
        const refAddress = referralAddress && referralAddress.startsWith("0x")
          ? (referralAddress as `0x${string}`)
          : zeroAddress;

        let functionName: string;
        switch (nftType) {
          case "TREE":
            functionName = "buyTree";
            break;
          case "DIAMOND":
            functionName = "buyDiamond";
            break;
          case "CARBON":
            functionName = "buyCarbon";
            break;
          default:
            throw new Error("Invalid NFT type");
        }

        console.log(`Calling ${functionName} function with ref:`, refAddress);

        // Call the purchase function
        writeContract({
          address: CONTRACTS.NFT_SALE,
          abi: NFT_SALE_ABI,
          functionName: functionName,
          args: [refAddress],
        });

        toast.info(`Initiating purchase for ${nftType} NFT...`);
      } catch (err) {
        console.error("Buy NFT error:", err);
        setPendingTxType(null);
      }
    },
    [isConnected, ensureCorrectChain, usdtBalance, usdtAllowance, writeContract, isConfirming, isSuccess, balanceError, allowanceError, treePriceBN, diamondPriceBN, carbonPriceBN, usdtContract, nftMiningContract, usdtLoading, nftMiningLoading, usdtError, nftMiningError, devWallet, advisorWallet, contractOwner, ownerLoading, ownerError, isContractResponsive, checkLoading]
  );

  const queryClient = useQueryClient();

  const refreshContractData = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'usdt',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'nftMining',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'priceTree',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'priceDiamond',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'priceCarbon',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: USDT_ADDRESS,
        abi: USDT_ABI,
        functionName: 'balanceOf',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: USDT_ADDRESS,
        abi: USDT_ABI,
        functionName: 'allowance',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'owner',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'devWallet',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'advisorWallet',
      }]
    });
    queryClient.invalidateQueries({
      queryKey: ['readContract', {
        address: CONTRACTS.NFT_SALE,
        abi: NFT_SALE_ABI,
        functionName: 'internalLP',
      }]
    });
  }, [queryClient]);

  return {
    buyNFT,
    isPending: isPending || isConfirming,
    isSuccess,
    prices: {
      TREE: treePriceBN || NFT_PRICES_USDT.TREE,
      DIAMOND: diamondPriceBN || NFT_PRICES_USDT.DIAMOND,
      CARBON: carbonPriceBN || NFT_PRICES_USDT.CARBON,
    },
    usdtBalance,
    usdtAllowance,
    isContractConfigured: (!usdtError && usdtContract && usdtContract !== "0x0000000000000000000000000000000000000000") &&
                          (!nftMiningError && nftMiningContract && nftMiningContract !== "0x0000000000000000000000000000000000000000"),
    usdtContractAddress: usdtContract,
    nftMiningContractAddress: nftMiningContract,
    usdtContractLoading: usdtLoading,
    nftMiningContractLoading: nftMiningLoading,
    usdtContractError: usdtError,
    nftMiningContractError: nftMiningError,
    devWallet,
    advisorWallet,
    internalLP,
    contractOwner,
    ownerLoading,
    ownerError,
    isContractResponsive,
    checkLoading,
    refreshContractData,
  };
};
