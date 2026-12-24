/**
 * @fileoverview Pure Order, Escrow Lifecycle, Action Matrix & Summary Stats Engine.
 */

import type { EscrowOrder } from '../../types/marketplace';

export type OrderPerspective = 'buyer' | 'seller';

export type OrderActionId =
  | 'confirm_handover'
  | 'add_tracking'
  | 'open_dispute'
  | 'release_payout'
  | 'download_receipt'
  | 'leave_review';

export interface OrderTimelineStep {
  id: 'placed' | 'protected' | 'handover' | 'completed';
  label: string;
  description: string;
  state: 'done' | 'active' | 'pending' | 'warning';
}

export interface OrderSummaryStats {
  totalOrders: number;
  activeCount: number;
  completedCount: number;
  disputedCount: number;
  refundedCount: number;
  totalVolume: number;
  heldAmount: number;
}

export function getOrderTimelineSteps(order: EscrowOrder): OrderTimelineStep[] {
  const hasDispute = order.disputeStatus === 'open' || order.disputeStatus === 'under_review';
  const status = order.escrowStatus;
  const isCod = order.paymentMethod === 'cod_verified';

  const step1: OrderTimelineStep = {
    id: 'placed',
    label: 'Order Placed',
    description: isCod ? 'Cash on Delivery reserved' : 'Payment initiated',
    state: 'done',
  };

  const step2: OrderTimelineStep = {
    id: 'protected',
    label: isCod ? 'Awaiting Handover' : 'Held in Escrow',
    description: order.trackingNumber
      ? `${order.courierName || 'Courier'} · ${order.trackingNumber}`
      : isCod
      ? 'Verify item before paying'
      : 'Funds safely protected',
    state:
      status === 'held_in_escrow'
        ? hasDispute
          ? 'warning'
          : 'active'
        : 'done',
  };

  const step3: OrderTimelineStep = {
    id: 'handover',
    label: 'Handover Confirmed',
    description: order.verificationCode
      ? `Code ${order.verificationCode}`
      : 'Code verification step',
    state:
      status === 'meetup_confirmed'
        ? hasDispute
          ? 'warning'
          : 'active'
        : status === 'released'
        ? 'done'
        : 'pending',
  };

  const step4: OrderTimelineStep = {
    id: 'completed',
    label: status === 'refunded' ? 'Refunded' : 'Completed & Released',
    description:
      status === 'refunded'
        ? 'Order refunded to buyer'
        : status === 'released'
        ? 'Payout settled'
        : hasDispute
        ? 'Under dispute review'
        : 'Final settlement',
    state:
      status === 'released'
        ? 'done'
        : status === 'refunded' || hasDispute
        ? 'warning'
        : 'pending',
  };

  return [step1, step2, step3, step4];
}

export function getOrderAllowedActions(
  order: EscrowOrder,
  perspective: OrderPerspective
): OrderActionId[] {
  const actions: OrderActionId[] = ['download_receipt'];
  const hasDispute = order.disputeStatus === 'open' || order.disputeStatus === 'under_review';

  if (perspective === 'buyer') {
    if (order.escrowStatus === 'held_in_escrow' || order.escrowStatus === 'meetup_confirmed') {
      actions.push('confirm_handover');
      if (!hasDispute) actions.push('open_dispute');
    }
    if (order.escrowStatus === 'meetup_confirmed' && !hasDispute) {
      actions.push('release_payout');
    }
    if (order.escrowStatus === 'released') {
      actions.push('leave_review');
    }
  } else {
    if (order.escrowStatus === 'held_in_escrow') {
      actions.push('add_tracking');
    }
    if ((order.escrowStatus === 'held_in_escrow' || order.escrowStatus === 'meetup_confirmed') && !hasDispute) {
      actions.push('open_dispute');
    }
  }

  return actions;
}

export function computeOrderSummaryStats(
  orders: EscrowOrder[],
  userId?: string,
  perspective?: OrderPerspective
): OrderSummaryStats {
  const filtered = userId
    ? orders.filter((o) =>
        perspective === 'buyer'
          ? o.buyerId === userId
          : perspective === 'seller'
          ? o.sellerId === userId
          : o.buyerId === userId || o.sellerId === userId
      )
    : orders;

  let activeCount = 0;
  let completedCount = 0;
  let disputedCount = 0;
  let refundedCount = 0;
  let totalVolume = 0;
  let heldAmount = 0;

  for (const o of filtered) {
    const amt = Number.isFinite(o.totalAmount) ? o.totalAmount : 0;
    totalVolume += amt;
    if (o.disputeStatus === 'open' || o.disputeStatus === 'under_review') disputedCount += 1;
    if (o.escrowStatus === 'released') completedCount += 1;
    else if (o.escrowStatus === 'refunded') refundedCount += 1;
    else {
      activeCount += 1;
      heldAmount += amt;
    }
  }

  return {
    totalOrders: filtered.length,
    activeCount,
    completedCount,
    disputedCount,
    refundedCount,
    totalVolume: Math.round(totalVolume * 100) / 100,
    heldAmount: Math.round(heldAmount * 100) / 100,
  };
}

export function sanitizeHandoverCode(raw: string): string {
  return (raw || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
}

export function validateTrackingInfo(courierName: string, trackingNumber: string): {
  valid: boolean;
  error?: string;
} {
  const courier = courierName.trim();
  const track = trackingNumber.trim();
  if (courier.length < 2) return { valid: false, error: 'Enter a valid courier name.' };
  if (track.length < 4 || track.length > 64) {
    return { valid: false, error: 'Tracking number must be between 4 and 64 characters.' };
  }
  if (!/^[A-Za-z0-9\-_]+$/.test(track)) {
    return { valid: false, error: 'Tracking number contains invalid characters.' };
  }
  return { valid: true };
}
