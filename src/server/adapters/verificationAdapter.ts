export interface VerificationDispatchResult {
  sent: boolean;
  devCodeVisible: boolean;
  devCode?: string;
  channel: 'SIMULATED_DEV' | 'EMAIL';
}

export interface EmailVerificationAdapter {
  generateCode(email: string): string;
  dispatchVerificationCode(email: string, code: string): Promise<VerificationDispatchResult>;
  verifyCode(expectedCode: string, submittedCode: string): boolean;
}

export class SimulatedSjsuVerificationAdapter implements EmailVerificationAdapter {
  private readonly defaultDevCode: string;

  constructor(defaultDevCode = process.env.DEV_VERIFICATION_CODE || 'SPARTAN2026') {
    this.defaultDevCode = defaultDevCode;
  }

  generateCode(_email: string): string {
    return this.defaultDevCode;
  }

  async dispatchVerificationCode(
    _email: string,
    code: string,
  ): Promise<VerificationDispatchResult> {
    const isProd = process.env.NODE_ENV === 'production' && process.env.ALLOW_DEV_VERIFICATION !== 'true';
    return {
      sent: true,
      devCodeVisible: !isProd,
      devCode: isProd ? undefined : code,
      channel: 'SIMULATED_DEV',
    };
  }

  verifyCode(expectedCode: string, submittedCode: string): boolean {
    const clean = submittedCode.trim().toUpperCase();
    return clean.length > 0 && (clean === expectedCode.toUpperCase() || clean === this.defaultDevCode.toUpperCase());
  }
}

export const verificationAdapter: EmailVerificationAdapter = new SimulatedSjsuVerificationAdapter();
