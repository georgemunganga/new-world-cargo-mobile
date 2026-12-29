import { createReturnRequest, isReturnEligible, returnHandovers, returnReasons, type ReturnHandover, type ReturnReason, type ReturnRequest } from "@/src/domain/return-request";
import type { Shipment } from "@/src/domain/cargo";

export type MockReturnRequest = ReturnRequest;
export type { ReturnHandover, ReturnReason };
export { isReturnEligible, returnHandovers, returnReasons };

export function createMockReturnRequest(shipment: Shipment, reason: ReturnReason, handover: ReturnHandover): MockReturnRequest {
  return createReturnRequest({ shipment, reason, handover });
}
