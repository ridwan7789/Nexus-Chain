import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNFTSale } from "@/hooks/useNFTSale";

export const ContractStatus = () => {
  const {
    isContractConfigured,
    usdtContractAddress,
    nftMiningContractAddress,
    usdtContractLoading,
    nftMiningContractLoading,
    usdtContractError,
    nftMiningContractError,
    devWallet,
    advisorWallet,
    internalLP,
    refreshContractData,
    contractOwner,
    ownerLoading,
    ownerError,
    isContractResponsive,
    checkLoading
  } = useNFTSale();

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-lg flex justify-between items-center">
          <span>Contract Configuration Status</span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={refreshContractData}
              disabled={usdtContractLoading || nftMiningContractLoading || ownerLoading}
            >
              {usdtContractLoading || nftMiningContractLoading || ownerLoading ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-between items-center">
          <span>USDT Contract Set:</span>
          {usdtContractLoading ? (
            <Badge variant="secondary">Loading...</Badge>
          ) : usdtContractError ? (
            <Badge variant="destructive">Error</Badge>
          ) : (
            <Badge variant={usdtContractAddress && usdtContractAddress !== "0x0000000000000000000000000000000000000000" ? "default" : "destructive"}>
              {usdtContractAddress && usdtContractAddress !== "0x0000000000000000000000000000000000000000"
                ? "Configured"
                : "Not Set"}
            </Badge>
          )}
        </div>

        <div className="flex justify-between items-center">
          <span>NFT Mining Contract Set:</span>
          {nftMiningContractLoading ? (
            <Badge variant="secondary">Loading...</Badge>
          ) : nftMiningContractError ? (
            <Badge variant="destructive">Error</Badge>
          ) : (
            <Badge variant={nftMiningContractAddress && nftMiningContractAddress !== "0x0000000000000000000000000000000000000000" ? "default" : "destructive"}>
              {nftMiningContractAddress && nftMiningContractAddress !== "0x0000000000000000000000000000000000000000"
                ? "Configured"
                : "Not Set"}
            </Badge>
          )}
        </div>

        <div className="flex justify-between items-center">
          <span>Overall Status:</span>
          {usdtContractLoading || nftMiningContractLoading ? (
            <Badge variant="secondary">Loading...</Badge>
          ) : (
            <Badge variant={isContractConfigured ? "default" : "destructive"}>
              {isContractConfigured ? "Ready" : "Not Ready"}
            </Badge>
          )}
        </div>

        {usdtContractError && (
          <div className="text-sm text-red-600 mt-2">
            <p className="font-medium">USDT Contract Error:</p>
            <p>There was an error reading the USDT contract address.</p>
          </div>
        )}

        {nftMiningContractError && (
          <div className="text-sm text-red-600 mt-2">
            <p className="font-medium">NFT Mining Contract Error:</p>
            <p>There was an error reading the NFT Mining contract address.</p>
          </div>
        )}

        {!isContractConfigured && !usdtContractLoading && !nftMiningContractLoading && !usdtContractError && !nftMiningContractError && (
          <div className="text-sm text-yellow-600 mt-2">
            <p className="font-medium">Note:</p>
            <p>The NFT Sale contract needs to be configured with USDT and NFT Mining addresses before purchases can be made.</p>
            <p className="mt-1">This requires calling setUSDT() and setNFTMining() functions on the smart contract.</p>
          </div>
        )}

        {/* Debug Info - Remove in production */}
        <div className="mt-4 p-3 bg-gray-100 rounded text-xs">
          <p><strong>Debug Info:</strong></p>
          <p>Contract Owner: {contractOwner}</p>
          <p>Contract Responsive (priceTree): {isContractResponsive?.toString()}</p>
          <p>USDT Address: {usdtContractAddress}</p>
          <p>NFT Mining Address: {nftMiningContractAddress}</p>
          <p>Dev Wallet: {devWallet}</p>
          <p>Advisor Wallet: {advisorWallet}</p>
          <p>Internal LP: {internalLP}</p>
        </div>
      </CardContent>
    </Card>
  );
};