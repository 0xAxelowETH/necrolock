import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";

/** Errors from Bankr's contracts, Uniswap's router and ERC-20s, in plain words. */
const FRIENDLY: Record<string, string> = {
  V4TooLittleReceived: "The price moved more than your slippage tolerance. Get a new quote or raise slippage.",
  TooLittleReceived: "The price moved more than your slippage tolerance. Get a new quote or raise slippage.",
  NotEnoughLiquidity: "The pool can't fill this amount right now. Try a smaller one.",
  TransactionDeadlinePassed: "The transaction deadline passed. Try again.",
  ERC20InsufficientAllowance: "The approval is lower than this amount. Approve again.",
  ERC20InsufficientBalance: "Your token balance is too low.",
  AllowanceExpired: "The Permit2 approval expired. Approve again.",
  InsufficientAllowance: "The Permit2 approval is lower than this amount. Approve again.",
};

export function humanizeError(error: unknown): string {
  if (error instanceof BaseError) {
    if (error.walk((e) => e instanceof UserRejectedRequestError)) return "Request rejected in your wallet.";
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName ?? "";
      if (FRIENDLY[name]) return FRIENDLY[name];
      if (name) return `The contract rejected this (${name}).`;
      if (reverted.reason) return reverted.reason;
    }
    const text = `${error.shortMessage} ${error.details ?? ""}`;
    if (/user (rejected|denied)|rejected the request/i.test(text)) return "Request rejected in your wallet.";
    if (/insufficient funds/i.test(text)) return "Not enough ETH for this amount plus gas.";
    if (/wallet cap|WalletCap/i.test(text)) return "This buy would put the wallet over the 2% cap that applies for the first 24 hours.";
    return error.shortMessage;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
