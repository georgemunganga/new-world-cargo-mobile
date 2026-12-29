import type { CustomerProfile } from "@/src/domain/customer";
import type { CustomerRepository } from "@/src/infrastructure/repositories/types";
import { readSecureSession, writeSecureSession } from "@/src/infrastructure/storage/secure-session-storage";

const fallbackCustomer: CustomerProfile = {
  id: "mock-customer",
  name: "Newworld Cargo customer",
  phone: "+260971234567",
  city: "Lusaka",
  portalEnabled: true,
};

export const mockCustomerRepository: CustomerRepository = {
  async getProfile() {
    return (await readSecureSession())?.customer ?? fallbackCustomer;
  },
  async updateProfile(input) {
    const current = await this.getProfile();
    const customer = { ...current, ...input };
    const session = await readSecureSession();
    if (session) await writeSecureSession({ ...session, customer });
    return customer;
  },
};
