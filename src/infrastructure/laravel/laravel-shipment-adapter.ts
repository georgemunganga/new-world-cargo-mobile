import { apiClient } from "@/src/infrastructure/api/client";
import type { ShipmentRepository } from "@/src/infrastructure/repositories/types";
import { mapPortalShipment } from "./portal-shipment-contract";
import type { PortalShipment } from "./portal-shipment-contract";

export const laravelShipmentRepository: ShipmentRepository = {
  async listShipments() {
    const response = await apiClient.get<{ data: PortalShipment[] }>("/api/v1/shipments");
    return response.data.map(mapPortalShipment);
  },
  async performAction(id, action) {
    const response = await apiClient.post<{ data: PortalShipment }>(
      `/api/v1/shipments/${encodeURIComponent(id)}/actions`,
      { action },
    );
    return mapPortalShipment(response.data);
  },
  async getShipment(id) {
    const booking = /^booking-([1-9][0-9]*)$/.exec(id);
    if(booking){
      const {data}=await apiClient.get<{data:PortalShipment & {shipmentId?:string|null}}>(
        "/api/v1/bookings/"+booking[1]);
      if(!data.shipmentId)return mapPortalShipment(data);
      id=String(data.shipmentId);
    }
    const response = await apiClient.get<{ data: PortalShipment }>(`/api/v1/shipments/${encodeURIComponent(id)}`);
    return mapPortalShipment(response.data);
  },
};
