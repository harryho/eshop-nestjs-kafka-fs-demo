import { Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';

export interface ChargeRequest {
  amount: number;
  currency: string;
  orderId: string;
  customerId: string;
  idempotencyKey: string;
}

export interface ChargeResponse {
  success: boolean;
  transactionId: string;
  status: string;
  errorMessage?: string;
}

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly stripe: Stripe;

  constructor() {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    
    if (!apiKey) {
      this.logger.warn('STRIPE_SECRET_KEY not configured. Using test mode.');
      // For development/testing without Stripe
      this.stripe = null as any;
    } else {
      this.stripe = new Stripe(apiKey, {
        apiVersion: '2024-11-20.acacia',
      });
    }
  }

  async charge(request: ChargeRequest): Promise<ChargeResponse> {
    const { amount, currency, orderId, customerId, idempotencyKey } = request;

    // If Stripe not configured, simulate successful payment
    if (!this.stripe) {
      this.logger.log(`[MOCK] Processing payment for order ${orderId}: ${amount} ${currency}`);
      
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 100));
      
      return {
        success: true,
        transactionId: `mock_txn_${Date.now()}`,
        status: 'SUCCEEDED',
      };
    }

    try {
      this.logger.log(`Processing payment for order ${orderId}: ${amount} ${currency}`);

      // Create payment intent with Stripe
      const paymentIntent = await this.stripe.paymentIntents.create(
        {
          amount: Math.round(amount * 100), // Convert to cents
          currency: currency.toLowerCase(),
          metadata: {
            orderId,
            customerId,
          },
          confirm: true,
          payment_method: 'pm_card_visa', // Test payment method
          return_url: 'https://example.com/return',
        },
        {
          idempotencyKey,
        }
      );

      this.logger.log(`Payment intent created: ${paymentIntent.id}, status: ${paymentIntent.status}`);

      return {
        success: paymentIntent.status === 'succeeded',
        transactionId: paymentIntent.id,
        status: paymentIntent.status === 'succeeded' ? 'SUCCEEDED' : 'FAILED',
      };
    } catch (error) {
      this.logger.error(`Stripe payment failed for order ${orderId}:`, error);
      
      return {
        success: false,
        transactionId: '',
        status: 'FAILED',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async refund(transactionId: string): Promise<boolean> {
    if (!this.stripe) {
      this.logger.log(`[MOCK] Refunding payment ${transactionId}`);
      return true;
    }

    try {
      const refund = await this.stripe.refunds.create({
        payment_intent: transactionId,
      });

      this.logger.log(`Refund created: ${refund.id}, status: ${refund.status}`);
      return refund.status === 'succeeded';
    } catch (error) {
      this.logger.error(`Refund failed for transaction ${transactionId}:`, error);
      return false;
    }
  }
}
