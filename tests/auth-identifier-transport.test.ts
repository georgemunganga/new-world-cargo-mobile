import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../src/infrastructure/api/client";
import { laravelAuthRepository } from "../src/infrastructure/laravel/laravel-auth-adapter";
vi.mock("../src/infrastructure/api/client", () => ({apiClient:{post:vi.fn()}}));
beforeEach(()=>vi.resetAllMocks());
describe("canonical credential transport", () => {
  it("normalizes sign-in and recovery to the same server identifier", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({data:{id:"1",verified:true},meta:{mobileSession:{token:"test-token"}}});
    await laravelAuthRepository.signIn({identifier:"0971 234 567",password:"fixture-password"});
    expect(apiClient.post).toHaveBeenLastCalledWith("/api/v1/auth/login",{identifier:"+260971234567",password:"fixture-password"},{auth:false});
    vi.mocked(apiClient.post).mockResolvedValueOnce({data:null});
    const result = await laravelAuthRepository.requestPasswordReset({identifier:"00260971234567"});
    expect(result.id).toBe("+260971234567");
    expect(apiClient.post).toHaveBeenLastCalledWith("/api/v1/auth/password/forgot",{identifier:"+260971234567"},{auth:false});
  });
  it("rejects malformed phone and email identifiers without network access",async()=>{
    await expect(laravelAuthRepository.signIn({identifier:"0000000000",password:"fixture"})).rejects.toThrow();
    await expect(laravelAuthRepository.requestPasswordReset({identifier:"a@@example.com"})).rejects.toThrow();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
