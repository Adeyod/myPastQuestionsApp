export enum SchoolPaymentPayerType {
  SCHOOL = 'SCHOOL',
  STUDENT = 'STUDENT',
}

export enum SchoolPaymentPurchaseType {
  SCHOOL_ACCESS = 'SCHOOL_ACCESS',
  STUDENT_PIN_BATCH = 'STUDENT_PIN_BATCH',
  STUDENT_PIN_SINGLE = 'STUDENT_PIN_SINGLE',
}

export enum SchoolPaymentBillingType {
  TERM = 'TERM',
  SESSION = 'SESSION',
}

export enum SchoolPaymentStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  PAYMENT_SUBMITTED = 'PAYMENT_SUBMITTED',
  CONFIRMED = 'CONFIRMED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

export enum SchoolPaymentFulfillmentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  FAILED = 'FAILED',
  PIN_ISSUED = 'PIN_ISSUED',
  COMPLETED = 'COMPLETED',
}

export enum SchoolAccessPinStatus {
  ISSUED = 'ISSUED',
  REDEEMED = 'REDEEMED',
  REVOKED = 'REVOKED',
  EXPIRED = 'EXPIRED',
}

export enum StudentAccessPinSource {
  SCHOOL_BATCH = 'SCHOOL_BATCH',
  DIRECT_PURCHASE = 'DIRECT_PURCHASE',
}

export enum StudentAccessPinStatus {
  AVAILABLE = 'AVAILABLE',
  REDEEMED = 'REDEEMED',
  REVOKED = 'REVOKED',
  EXPIRED = 'EXPIRED',
}

export enum SchoolEntitlementStatus {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  REVOKED = 'REVOKED',
}

export enum SchoolPaymentProofStatus {
  NOT_SUBMITTED = 'NOT_SUBMITTED',
  SUBMITTED = 'SUBMITTED',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
}
