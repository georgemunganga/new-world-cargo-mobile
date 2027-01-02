import { LoadingRing } from "@/src/shared/ui/screen-loader";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { RoundCheck } from "@/src/shared/ui/round-check";
import { useState, useRef, useEffect } from "react";
import {
  View,
  Keyboard,
  Pressable,
  ScrollView,
} from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { PrimaryButton, IconButton } from "@/src/shared/ui/nwc-ui";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import {
  importOffices,
  loadRouteReferenceData,
  type RouteSuggestion as Item,
} from "@/src/infrastructure/maps/route-autocomplete";
import {
  autocompleteGooglePlaces,
  resolveGooglePlace,
} from "@/src/infrastructure/maps/google-places-service";
import {
  matchingOriginOffices,
  pin,
} from "@/src/domain/navigation/origin-offices";
import { DeliverySheet } from "./local-order-editor";
import { OriginOfficeMap } from "./origin-office-map";

export function OriginOfficePicker({
  current,
  close,
  confirm,
}: {
  current?: string;
  close: () => void;
  confirm: (office: Item) => void;
}) {
  const c = useNwcColors();
  const [offices, setOffices] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Item[]>([]);
  const [place, setPlace] = useState<Item>();
  const [choice, setChoice] = useState(current);
  const [focus, setFocus] = useState(0);
  const [expanded, expand] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const available = place ? matchingOriginOffices(offices, place) : offices;
  const office =
    available.find((o) => o.branchId === choice) ??
    (place ? available[0] : undefined);
  function refresh() {
    setLoading(true);
    void loadRouteReferenceData().then(() => {
      setOffices(importOffices("from", ""));
      setLoading(false);
    });
  }
  function stop() {
    clearTimeout(timer.current);
    return ++sequence.current;
  }
  useEffect(() => {
    refresh();
    return () => {
      stop();
    };
  }, []);
  function reset(value: string) {
    const id = stop();
    setQuery(value);
    setResults([]);
    setChoice(undefined);
    setPlace(undefined);
    setBusy(false);
    setError("");
    return id;
  }
  function fail(id: number) {
    if (id !== sequence.current) return;
    setBusy(false);
    setError(
      "Could not find that place. Try another search or choose an office below.",
    );
  }
  function search(value: string) {
    const id = reset(value);
    if (value.trim().length < 3) return;
    setBusy(true);
    timer.current = setTimeout(async () => {
      try {
        const found = await autocompleteGooglePlaces("overseas", value, []);
        if (id !== sequence.current) return;
        if (!found.length) return fail(id);
        setResults(found);
        setBusy(false);
      } catch {
        fail(id);
      }
    }, 300);
  }
  async function preview(input: Item | string) {
    Keyboard.dismiss();
    expand(false);
    const id = reset(typeof input === "string" ? input : input.label);
    setBusy(true);
    try {
      const prediction =
        typeof input === "string"
          ? (
              await autocompleteGooglePlaces("overseas", input + ", China", [])
            ).find((o) => o.label.toLowerCase() === input.toLowerCase())
          : input;
      if (id !== sequence.current) return;
      if (!prediction) return fail(id);
      const resolved = await resolveGooglePlace(prediction);
      if (id !== sequence.current) return;
      if (
        !pin(resolved) ||
        !resolved.country ||
        (typeof input === "string" && resolved.countryCode !== "CN")
      )
        return fail(id);
      setBusy(false);
      setPlace(
        typeof input === "string" ? { ...resolved, kind: "city" } : resolved,
      );
    } catch {
      fail(id);
    }
  }
  const rows = place
    ? available
    : query.trim() && !error
      ? importOffices("from", query)
      : offices;
  const muted = { color: c.muted, fontSize: 13 };
  const strong = {
    color: c.foreground,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
  };
  function row(item: Item, isOffice: boolean) {
    const chosen = isOffice && item.branchId === office?.branchId;
    return (
      <Pressable
        key={item.id}
        accessibilityRole={isOffice ? "radio" : "button"}
        accessibilityState={isOffice ? { checked: chosen } : undefined}
        onPress={() => {
          if (!isOffice) return void preview(item);
          Keyboard.dismiss();
          expand(false);
          if (!place) reset("");
          else stop();
          setChoice(item.branchId);
          setFocus((n) => n + 1);
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: chosen ? c.primary : c.border,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={strong}>{item.label}</Text>
          <Text style={muted}>
            {isOffice
              ? [item.city, item.country].filter(Boolean).join(", ")
              : item.detail}
          </Text>
        </View>
        {isOffice && <RoundCheck checked={chosen} />}
      </Pressable>
    );
  }
  return (
    <DeliverySheet
      title="Choose origin office"
      height={444}
      onClose={close}
      expanded={expanded}
      backdrop={(inset) => (
        <OriginOfficeMap
          inset={inset}
          office={office}
          place={place}
          focus={focus}
        />
      )}
      footer={
        office ? (
          <PrimaryButton
            label={"Use " + office.label}
            onPress={() => confirm(office)}
          />
        ) : null
      }
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          borderRadius: 28,
          borderWidth: 1,
          borderColor: c.border,
          paddingLeft: 16,
          paddingRight: 4,
        }}
      >
        <TextInput
          value={query}
          placeholder="City, country or supplier address"
          placeholderTextColor={c.muted}
          style={{ flex: 1, color: c.foreground, minHeight: 50, fontSize: 14 }}
          autoCorrect={false}
          selectTextOnFocus
          onFocus={() => {
            expand(true);
            if (place) search(query);
          }}
          onBlur={() => expand(false)}
          onChangeText={search}
          returnKeyType="search"
        />
        {!!query && (
          <IconButton
            icon="close"
            label="Clear search"
            onPress={() => {
              reset("");
              expand(false);
              Keyboard.dismiss();
            }}
          />
        )}
      </View>
      {!expanded && (!place || place.countryCode === "CN") && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 8 }}
        >
          {["Guangzhou", "Shenzhen", "Yiwu", "Shanghai"].map((city) => (
            <Pressable
              key={city}
              accessibilityState={{ selected: query === city }}
              accessibilityRole="button"
              onPress={() => void preview(city)}
              style={{
                backgroundColor: query === city ? c.primary : c.surfaceRaised,
                borderRadius: 24,
                paddingHorizontal: 11,
                paddingVertical: 12,
                borderWidth: 1,
                borderColor: c.border,
              }}
            >
              <Text
                style={{
                  ...strong,
                  color: query === city ? "#003958" : c.foreground,
                  fontSize: 13,
                }}
              >
                {city}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {busy && !loading && <LoadingRing size={24} label="Finding offices" />}
      {!!error && <Text style={muted}>{error}</Text>}
      {results.map((o) => row(o, false))}
      {loading ? (
        <ListSkeleton count={3} />
      ) : !offices.length ? (
        <PrimaryButton label="Retry loading offices" onPress={refresh} />
      ) : place && !office ? (
        <Text style={muted}>
          {place.countryCode === "ZM"
            ? "Choose an origin outside Zambia."
            : "No NWC origin office listed in " +
              place.country +
              ". Search another place or clear to see all offices."}
        </Text>
      ) : (
        rows.length > 0 && (
          <Text style={muted}>
            {place && pin(office) ? "Yellow pin  /  " : "NWC offices  /  "}
            {place ? "Approximate office area" : "Approximate office areas"}
          </Text>
        )
      )}
      {rows.map((o) => row(o, true))}
    </DeliverySheet>
  );
}
