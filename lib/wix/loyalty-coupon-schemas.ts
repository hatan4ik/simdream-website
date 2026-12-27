import 'server-only';

import { z } from 'zod';
import { cursorMetaSchema, moneyLike, numericLike } from './schemas';

const rewardItemSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), active: z.boolean().optional(), type: z.string().optional(),
  couponReward: z.object({
    scope: z.object({ namespace: z.string().optional() }).loose().optional(),
    minimumSubtotal: moneyLike.optional(),
    fixedAmount: z.object({
      amount: numericLike.optional(),
      configsByTier: z.array(z.object({
        tierId: z.string().optional(),
        amount: numericLike.optional(),
        costInPoints: numericLike.optional(),
      }).loose()).optional(),
    }).loose().optional(),
    pointsCost: numericLike.optional(),
  }).loose().optional(),
}).loose();

export type RewardItem = z.infer<typeof rewardItemSchema>;

export const listRewardsResponseSchema = z.object({ rewards: z.array(rewardItemSchema).default([]) }).loose();

export const loyaltyCouponSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), status: z.string().optional(),
  rewardId: z.string().optional(), rewardName: z.string().optional(),
  createdDate: z.string().optional(), _createdDate: z.string().optional(),
  refundable: z.boolean().optional(),
  couponReference: z.object({
    code: z.string().optional(), name: z.string().optional(), deleted: z.boolean().optional(),
    specification: z.object({
      name: z.string().optional(),
      moneyOffAmount: numericLike.optional(),
      minimumSubtotal: moneyLike.optional(),
      scope: z.object({ namespace: z.string().optional() }).loose().optional(),
    }).loose().optional(),
  }).loose().optional(),
}).loose();

export const redeemCouponResponseSchema = z.object({ coupon: loyaltyCouponSchema.optional() }).loose();

export const listCouponsResponseSchema = z.object({
  loyaltyCoupons: z.array(loyaltyCouponSchema).optional(),
  coupons: z.array(loyaltyCouponSchema).optional(),
  pagingMetadata: cursorMetaSchema.optional(),
  metadata: cursorMetaSchema.optional(),
}).loose();
