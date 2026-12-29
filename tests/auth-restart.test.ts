import { expect, it } from "vitest";
import { canRestoreOffline } from "../lib/storage/session-validation";
const saved = {
  customer: { id:"1",name:"Test",phone:"123",city:"Lusaka",portalEnabled:true,verified:true },
  token:"synthetic",expiresAt:"2030-01-01T00:00:00Z"
};
it("limits offline startup to unexpired verified sessions on transient failures",()=>{
  for (const err of ["NETWORK_UNAVAILABLE","TIMEOUT"]) {
    expect(canRestoreOffline(saved,err,0)).toBe(true);
    expect(canRestoreOffline(saved,err,Date.parse(saved.expiresAt))).toBe(false);
    expect(canRestoreOffline({...saved,expiresAt:"invalid"},err,0)).toBe(false);
    expect(canRestoreOffline({...saved,customer:{...saved.customer,verified:false}},err,0)).toBe(false);
  }
  for (const err of ["UNAUTHENTICATED","FORBIDDEN","SERVER_ERROR","UNKNOWN"])
    expect(canRestoreOffline(saved,err,0)).toBe(false);
});
