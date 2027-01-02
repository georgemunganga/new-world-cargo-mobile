import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  delete process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
});

describe("Google map services", () => {
  it("searches across Zambia for city-to-city without configured branches", async () => {
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY = "test-key";
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify({ suggestions: [] }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const service = await import("../src/infrastructure/maps/google-places-service");
    await service.autocompleteGooglePlaces("intercity", "Choma", []);
    const body = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string);
    expect(body).toMatchObject({ includedRegionCodes: ["zm"] });
    expect(body.locationRestriction).toBeUndefined();
    expect(body.origin).toBeUndefined();
  });
  it("restricts local autocomplete to the Lusaka service area and resolves coordinates", async () => {
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY = "test-key";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            suggestions: [
              {
                placePrediction: {
                  placeId: "place-1",
                  distanceMeters: 1890,
                  structuredFormat: {
                    mainText: { text: "Manda Hill" },
                    secondaryText: { text: "Great East Road, Lusaka" },
                  },
                  types: ["shopping_mall"],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "place-1",
            displayName: { text: "Manda Hill" },
            formattedAddress: "Great East Road, Lusaka, Zambia",
            location: { latitude: -15.3901, longitude: 28.3221 },
            addressComponents: [
              { longText: "Lusaka", shortText: "Lusaka", types: ["locality"] },
              { longText: "Zambia", shortText: "ZM", types: ["country"] },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const service = await import("../src/infrastructure/maps/google-places-service");

    const suggestions = await service.autocompleteGooglePlaces(
      "local",
      "Manda",
      [],
      { city: "Lusaka", latitude: -15.4, longitude: 28.3 },
    );
    expect(
      JSON.parse(fetchMock.mock.calls[0]![1]!.body as string),
    ).toMatchObject({
      includedRegionCodes: ["zm"],
      locationRestriction: { circle: { radius: 50000 } },
      origin: { latitude: -15.4, longitude: 28.3 },
    });
    expect(suggestions[0]?.distanceMeters).toBe(1890);
    const resolved = await service.resolveGooglePlace(suggestions[0]!);
    expect(resolved).toMatchObject({
      placeId: "place-1",
      city: "Lusaka",
      countryCode: "ZM",
      latitude: -15.3901,
      longitude: 28.3221,
    });
  });

  it("uses Google road geometry instead of a two-point placeholder", async () => {
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              routes: [
                {
                  duration:"181s",
                  polyline: {
                    geoJsonLinestring: {
                      coordinates: [
                        [28.3, -15.4],
                        [28.31, -15.39],
                        [28.32, -15.38],
                      ],
                    },
                  },
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );
    const { computeGoogleRoadRoute,googleRoadPreview } =
      await import("../src/infrastructure/maps/google-routes-service");

    await expect(googleRoadPreview({latitude:-15.4,longitude:28.3},{latitude:-15.38,longitude:28.32})).resolves.toMatchObject({minutes:4});
    await expect(
      computeGoogleRoadRoute(
        { latitude: -15.4, longitude: 28.3 },
        { latitude: -15.38, longitude: 28.32 },
      ),
    ).resolves.toEqual([
      { latitude: -15.4, longitude: 28.3 },
      { latitude: -15.39, longitude: 28.31 },
      { latitude: -15.38, longitude: 28.32 },
    ]);
  });
});

it("does not invent a road route when Google is unavailable", async () => {
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY = "test-key";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 403 })),
  );
  const { computeGoogleRoadRoute } =
    await import("../src/infrastructure/maps/google-routes-service");
  await expect(
    computeGoogleRoadRoute(
      { latitude: -15.4, longitude: 28.3 },
      { latitude: -15.3, longitude: 28.4 },
    ),
  ).rejects.toThrow("Road route unavailable");
});

it("keeps the named destination and coordinates for a plus-code-only street",async()=>{
 process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY="test-key";
 const location={latitude:-12.96,longitude:28.64};
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({formattedAddress:"3J2X+4GW, Ndola, Zambia",location,displayName:{text:"3J2X+4GW"}}))));
 const {resolveGooglePlace}=await import("../src/infrastructure/maps/google-places-service");
 expect(await resolveGooglePlace({id:"place",placeId:"1",label:"Example Lodge",city:"Ndola",area:"Ndola",detail:"Ndola",kind:"address"})).toMatchObject({...location,label:"Example Lodge",detail:"Example Lodge, Ndola, Zambia"});
});

it("does not limit supplier lookup to NWC countries or Zambia",async()=>{
 process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY="test-key";
 const request=vi.fn<typeof fetch>().mockResolvedValue(new Response('{"suggestions":[]}'));
 vi.stubGlobal("fetch",request);
 const service=await import("../src/infrastructure/maps/google-places-service");
 await service.autocompleteGooglePlaces("overseas","Tokyo",["CN"]);
 expect(JSON.parse(request.mock.calls[0]![1]!.body as string)).toEqual({input:"Tokyo",languageCode:"en"});
});
