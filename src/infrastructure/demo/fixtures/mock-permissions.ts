import { customerPermissions, permissionStatusLabel, type CustomerPermission, type CustomerPermissionStatus } from "@/src/domain/permission";

export type MockPermission = CustomerPermission;
export type MockPermissionStatus = CustomerPermissionStatus;

export const mockPermissions = customerPermissions;

export { permissionStatusLabel };
