// RipGo simulated gift backend + the one documented creator-earnings formula.
//
// This is a PROTOTYPE simulation: there is no production server, no real payment
// processing and no real money. It exists so gift eligibility is enforced in one
// transaction layer (the "backend"), not only by hiding/disabling buttons in the
// frontend. In production this same contract must run server-side: the server
// looks up the recipient's account state itself and rejects the transaction
// before any charge or credit if the recipient has no active Red Star.
//
// ONE documented creator-earnings formula for every source (all simulated):
//   gross -> minus the applicable external fee -> remaining -> 80% creator / 20% RipGo.
// The external fee differs ONLY by how the money enters:
//   * In-app digital purchases (gifts, fan clubs, paid exclusives): simulated 30%
//     app-store fee, because those are bought inside the iOS/Android app.
//   * Direct brand partnerships: simulated 10% payment-processing fee, because the
//     brand pays directly outside the app stores.
// It is NOT a different creator split: after the external fee it is always 80/20.

export const STORE_FEE_RATE = 0.30; // simulated app-store fee on in-app digital purchases
export const DIRECT_PAYMENT_FEE_RATE = 0.10; // simulated payment-processing fee on direct brand deals
export const CREATOR_SHARE = 0.80;
export const PLATFORM_SHARE = 0.20;
export type FeeChannel = 'store' | 'direct';

export type SplitMath = {
  gross: number;
  channel: FeeChannel;
  feeRate: number;
  feeLabel: string;
  fee: number;
  remaining: number;
  platform: number;
  creator: number;
};

export const splitMath = (gross: number, channel: FeeChannel = 'store'): SplitMath => {
  const feeRate = channel === 'store' ? STORE_FEE_RATE : DIRECT_PAYMENT_FEE_RATE;
  const feeLabel = channel === 'store'
    ? 'simulated app-store fee (30%)'
    : 'simulated payment-processing fee (10%, direct brand deal — no app-store fee)';
  const fee = gross * feeRate;
  const remaining = gross - fee;
  const platform = remaining * PLATFORM_SHARE;
  const creator = remaining * CREATOR_SHARE;
  return { gross, channel, feeRate, feeLabel, fee, remaining, platform, creator };
};

// Exact gift math can land on fractions of a cent (a $0.10 Little Heart nets the
// creator $0.056), so gift breakdowns show up to 3 decimals.
export const moneyExact = (n: number): string => '$' + n.toFixed(3).replace(/0$/, '');

export const splitDetail = (gross: number, channel: FeeChannel = 'store'): string => {
  const m = splitMath(gross, channel);
  return `Gross ${moneyExact(m.gross)} · ${m.feeLabel} −${moneyExact(m.fee)} · remaining ${moneyExact(m.remaining)} · RipGo 20% −${moneyExact(m.platform)} · creator 80% net ${moneyExact(m.creator)}`;
};

// Backwards-compatible gift aliases (gifts are in-app purchases, so the store channel applies).
export const giftMath = (gross: number) => {
  const m = splitMath(gross, 'store');
  return { ...m, storeFee: m.fee, afterStore: m.remaining };
};
export const giftDetail = (gross: number): string => splitDetail(gross, 'store');

// ---------------------------------------------------------------------------
// Simulated backend account registry + gift transaction processing.
// The backend owns account state: callers pass only handles and amounts, never
// an eligibility flag, so a tampered/old frontend cannot gift a free creator.
// ---------------------------------------------------------------------------

export type GiftAccount = {
  handle: string;
  redStarActive: boolean;
  // Creator gift earnings credited by approved gift transactions (simulated USD).
  giftEarningsBalance: number;
};

export type GiftTransactionRequest = {
  senderHandle: string;
  recipientHandle: string;
  giftName: string;
  quantity: number;
  grossUsd: number; // total customer price for the group, e.g. 0.10 for one Little Heart
  coinCost: number; // prepaid coins the sender would be charged
  senderCoinBalance: number;
};

export type GiftTransactionResult =
  | {
      ok: true;
      status: 'approved';
      recipientHandle: string;
      giftName: string;
      quantity: number;
      gross: number;
      storeFee: number;
      remaining: number;
      platformShare: number;
      creatorCredit: number;
      recipientGiftEarningsBalance: number;
      coinsCharged: number;
      senderCoinBalanceAfter: number;
    }
  | {
      ok: false;
      status: 'rejected';
      code: 'RED_STAR_REQUIRED' | 'RECIPIENT_NOT_FOUND' | 'INSUFFICIENT_COINS' | 'INVALID_AMOUNT';
      recipientHandle: string;
      reason: string;
      creatorCredit: 0;
      coinsCharged: 0;
      recipientGiftEarningsBalance: number;
      senderCoinBalanceAfter: number;
    };

export class SimulatedGiftBackend {
  private accounts = new Map<string, GiftAccount>();

  constructor(seedAccounts: GiftAccount[]) {
    for (const a of seedAccounts) this.accounts.set(a.handle, { ...a });
  }

  // Account-state changes the real backend would own (subscription webhooks etc.).
  setRedStarActive(handle: string, active: boolean): void {
    const account = this.accounts.get(handle);
    if (account) account.redStarActive = active;
    // Cancelling only flips eligibility. giftEarningsBalance is never touched.
  }

  getAccount(handle: string): GiftAccount | undefined {
    const account = this.accounts.get(handle);
    return account ? { ...account } : undefined;
  }

  canReceiveGifts(handle: string): boolean {
    return this.accounts.get(handle)?.redStarActive === true;
  }

  // The one path every gift must take. Eligibility is checked here, server-side
  // style, before any coin charge or creator credit — hiding the button in the
  // frontend is only a convenience, never the enforcement.
  processGiftTransaction(req: GiftTransactionRequest): GiftTransactionResult {
    const recipient = this.accounts.get(req.recipientHandle);
    const reject = (
      code: 'RED_STAR_REQUIRED' | 'RECIPIENT_NOT_FOUND' | 'INSUFFICIENT_COINS' | 'INVALID_AMOUNT',
      reason: string,
    ): GiftTransactionResult => ({
      ok: false,
      status: 'rejected',
      code,
      recipientHandle: req.recipientHandle,
      reason,
      creatorCredit: 0,
      coinsCharged: 0,
      recipientGiftEarningsBalance: recipient?.giftEarningsBalance ?? 0,
      senderCoinBalanceAfter: req.senderCoinBalance,
    });

    if (!recipient) return reject('RECIPIENT_NOT_FOUND', `No RipGo account found for ${req.recipientHandle}. No coins were charged.`);
    if (!(req.grossUsd > 0) || !(req.quantity > 0)) return reject('INVALID_AMOUNT', 'Gift amount must be greater than zero. No coins were charged.');
    if (!recipient.redStarActive) {
      return reject(
        'RED_STAR_REQUIRED',
        `${req.recipientHandle} is a free creator without an active Red Star and cannot receive paid gifts. The transaction was rejected before any charge or credit.`,
      );
    }
    if (req.senderCoinBalance < req.coinCost) {
      return reject('INSUFFICIENT_COINS', `That gift costs ${req.coinCost} coins. The simulated balance is ${req.senderCoinBalance}. No coins were charged.`);
    }

    const m = giftMath(req.grossUsd);
    recipient.giftEarningsBalance += m.creator;
    return {
      ok: true,
      status: 'approved',
      recipientHandle: req.recipientHandle,
      giftName: req.giftName,
      quantity: req.quantity,
      gross: m.gross,
      storeFee: m.fee,
      remaining: m.remaining,
      platformShare: m.platform,
      creatorCredit: m.creator,
      recipientGiftEarningsBalance: recipient.giftEarningsBalance,
      coinsCharged: req.coinCost,
      senderCoinBalanceAfter: req.senderCoinBalance - req.coinCost,
    };
  }
}
