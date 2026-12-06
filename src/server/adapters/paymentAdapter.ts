import crypto from 'node:crypto';
import type { PaymentStatus } from '../../shared/types';

export type SimulatedPaymentMethod =
  | 'SIMULATED_CREDIT_CARD'
  | 'SIMULATED_DEBIT_CARD'
  | 'SIMULATED_CAMPUS_PAYMENT'
  | 'FREE_SERVICE';

export interface SimulatedPaymentInput {
  amount: number;
  method: SimulatedPaymentMethod;
  cardNumber?: string;
  expiration?: string;
  cvv?: string;
  campusId?: string;
}

export interface PaymentResult {
  status: PaymentStatus;
  providerReference: string;
  message: string;
}

export interface PaymentAdapter {
  processPayment(input: SimulatedPaymentInput): Promise<PaymentResult>;
  refundPayment(providerReference: string, amount: number): Promise<PaymentResult>;
}

export class SimulatedPaymentAdapter implements PaymentAdapter {
  async processPayment(input: SimulatedPaymentInput): Promise<PaymentResult> {
    if (input.amount < 0 || !Number.isFinite(input.amount)) {
      return {
        status: 'FAILED',
        providerReference: `SIM-ERR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        message: 'Invalid payment amount',
      };
    }

    if (input.amount === 0 || input.method === 'FREE_SERVICE') {
      return {
        status: 'PAID',
        providerReference: `SIM-FREE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        message: 'Free service confirmed ($0.00)',
      };
    }

    if (input.method === 'SIMULATED_CREDIT_CARD' || input.method === 'SIMULATED_DEBIT_CARD') {
      const digits = (input.cardNumber || '').replace(/\s+/g, '');
      if (!/^\d{16}$/.test(digits)) {
        return {
          status: 'FAILED',
          providerReference: `SIM-FAIL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          message: 'Simulated card number must be 16 digits (e.g., 4242 4242 4242 4242)',
        };
      }
      if (!/^\d{2}\/\d{2}$/.test((input.expiration || '').trim())) {
        return {
          status: 'FAILED',
          providerReference: `SIM-FAIL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          message: 'Simulated expiration must follow MM/YY (e.g., 12/30)',
        };
      }
      if (!/^\d{3,4}$/.test((input.cvv || '').trim())) {
        return {
          status: 'FAILED',
          providerReference: `SIM-FAIL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          message: 'Simulated CVV must be 3 or 4 digits (e.g., 123)',
        };
      }
      // Explicit failure simulation card for testing error paths
      if (digits.endsWith('0002')) {
        return {
          status: 'FAILED',
          providerReference: `SIM-DECLINE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          message: 'Simulated card declined for test card ending in 0002',
        };
      }
    }

    if (input.method === 'SIMULATED_CAMPUS_PAYMENT') {
      const id = (input.campusId || '').trim();
      if (!/^\d{6,10}$/.test(id)) {
        return {
          status: 'FAILED',
          providerReference: `SIM-FAIL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          message: 'Simulated Tower Card ID must be 6–10 digits',
        };
      }
    }

    return {
      status: 'PAID',
      providerReference: `SIM-PAY-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
      message: `Simulated payment of $${input.amount.toFixed(2)} authorized`,
    };
  }

  async refundPayment(providerReference: string, amount: number): Promise<PaymentResult> {
    return {
      status: 'REFUNDED',
      providerReference: `SIM-REF-${providerReference.slice(-8)}`,
      message: `Simulated refund of $${amount.toFixed(2)} issued`,
    };
  }
}

export const paymentAdapter: PaymentAdapter = new SimulatedPaymentAdapter();
