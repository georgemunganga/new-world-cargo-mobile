import { laravelAccountSettingsRepository } from "@/src/infrastructure/laravel/laravel-account-settings-adapter";
import { laravelAddressBookRepository } from "@/src/infrastructure/laravel/laravel-address-book-adapter";
import { laravelAuthRepository } from "@/src/infrastructure/laravel/laravel-auth-adapter";
import { laravelBillingActionsRepository } from "@/src/infrastructure/laravel/laravel-billing-actions-adapter";
import { laravelBillingRepository } from "@/src/infrastructure/laravel/laravel-billing-adapter";
import { laravelBookingRepository } from "@/src/infrastructure/laravel/laravel-booking-adapter";
import { laravelCustomerRepository } from "@/src/infrastructure/laravel/laravel-customer-adapter";
import { laravelPickupRepository } from "@/src/infrastructure/laravel/laravel-pickup-adapter";
import { laravelNotificationPreferencesRepository } from "@/src/infrastructure/laravel/laravel-notification-preferences-adapter";
import { laravelNotificationsRepository } from "@/src/infrastructure/laravel/laravel-notifications-adapter";
import { laravelReturnRequestRepository } from "@/src/infrastructure/laravel/laravel-return-request-adapter";
import { laravelShipmentRepository } from "@/src/infrastructure/laravel/laravel-shipment-adapter";
import { laravelSupportRepository } from "@/src/infrastructure/laravel/laravel-support-adapter";
import { laravelTrackingRepository } from "@/src/infrastructure/laravel/laravel-tracking-adapter";
import { laravelUploadRepository } from "@/src/infrastructure/laravel/laravel-upload-adapter";
import { localExceptions } from "@/src/infrastructure/laravel/local-exceptions";

export const repositories = {
  localExceptions,
  auth: laravelAuthRepository,
  customer: laravelCustomerRepository,
  shipments: laravelShipmentRepository,
  tracking: laravelTrackingRepository,
  billing: laravelBillingRepository,
  billingActions: laravelBillingActionsRepository,
  bookings: laravelBookingRepository,
  addressBook: laravelAddressBookRepository,
  support: laravelSupportRepository,
  returns: laravelReturnRequestRepository,
  pickups: laravelPickupRepository,
  accountSettings: laravelAccountSettingsRepository,
  notificationPreferences: laravelNotificationPreferencesRepository,
  notifications: laravelNotificationsRepository,
  uploads: laravelUploadRepository,
};
