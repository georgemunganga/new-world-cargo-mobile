import { LoadingRing } from "@/src/shared/ui/screen-loader";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  ListSkeleton,
  Skeleton,
  SkeletonGroup,
} from "@/src/shared/ui/skeleton";
import { useMobileInputStyles } from "@/src/features/forms/mobile-input";
import {
  cityForPoint,
  isInLocalCity,
  LOCAL_AREA_MESSAGE,
  type LocalCity,
} from "@/src/domain/navigation/local-city";
import { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import {
  loadRouteReferenceData,
  importOffices,
  resolveRouteSuggestion,
  routeGuardForSearch,
  searchLiveRouteSuggestions,
  searchRouteSuggestions,
  type RouteSearchScope,
  type RouteSuggestion,
} from "@/src/infrastructure/maps/route-autocomplete";

type RoutePoint = { value: string; detail: string };
type RouteTarget = "from" | "to";

export function RouteEntryCard({
  nearby,
  savedPlaces,
  from,
  to,
  scope,
  singleStop, onAddStop,
  localCity,
  onSuggestionSelect,
  onManualEntryPress,
  onActiveTargetChange,
  editingTarget,
  accessibilityHint,
  fromLabel = "From where?",
  toLabel = "To where?",
  requireBranch = false,
  manualEntryLabel = "Enter a location manually",
}: {
  nearby?:{latitude:number;longitude:number};
  from: RoutePoint;
  to: RoutePoint;
  scope: RouteSearchScope;
  singleStop?: boolean;
  onAddStop?: () => void;
  localCity?: LocalCity;
  onSuggestionSelect: (
    target: RouteTarget,
    suggestion: RouteSuggestion,
  ) => void;
  onManualEntryPress?: (target: RouteTarget,current?:boolean) => void;
  savedPlaces?: React.ReactNode;
  editingTarget?: RouteTarget | null;
  onActiveTargetChange?: (target: RouteTarget | null) => void;
  accessibilityHint?: string;
  fromLabel?: string;
  toLabel?: string;
  requireBranch?: boolean | "origin";
  manualEntryLabel?: string;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const [internalTarget, setActive] = useState<RouteTarget | null>(null);
  const active = editingTarget === undefined ? internalTarget : editingTarget;
  const version = useRef(0);
  const field = useRef<TextInput>(null);
  useEffect(() => {
    version.current++;
    if (!active) {
      setSearchError("");
      setQuery("");
      setSearching(false);
    }
    return () => {
      version.current++;
    };
  }, [active]);
  const [query, setQuery] = useState(() =>
    scope === "local" && active
      ? active === "from"
        ? from.value
        : to.value
      : "",
  );
  const [retryDirectory,reloadDirectory]=useState(0);
  const [referenceVersion, setReferenceVersion] = useState(0);
  const [results, setResults] = useState<RouteSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  useEffect(() => {
    let mounted = true;
    void loadRouteReferenceData().then(() => {
      if (mounted) setReferenceVersion((value) => value + 1);
    });
    return () => {
      mounted = false;
    };
  }, [retryDirectory]);
  useEffect(() => {
    let mounted = true;
    if (!active) {
      setResults([]);
      return () => {
        mounted = false;
      };
    }
    const priceable = (items: RouteSuggestion[]) =>
      items.filter((item) => {
        if (
          (requireBranch === true ||
            (requireBranch === "origin" && active === "from")) &&
          (item.kind !== "branch" || !item.branchId)
        )
          return false;
        if (scope === "import") return item.countryCode === "ZM" || item.country === "Zambia" || Boolean(item.placeId);
        return true;
      });
    const offices=scope==="import"?importOffices(active,query,nearby):[];
    setResults(scope==="import"?offices:priceable(searchRouteSuggestions(scope, query, localCity)));
    setSearchError("");
    if (scope==="import"&&active==="from"){
      setSearching(referenceVersion===0);
      return ()=>{mounted=false};
    }
    if (query.trim().length < 3) {
      setSearching(false);
      return () => {
        mounted = false;
      };
    }
    setSearching(true);
    const timer = setTimeout(() => {
      void searchLiveRouteSuggestions(scope==="import"?"intercity":scope, query, localCity)
        .then((next) => {
          if (mounted) setResults(scope==="import"?[...offices,...priceable(next).filter(x=>x.kind!=="branch")]:priceable(next));
        })
        .catch((error) => {
          if (mounted)
            setSearchError(
              error instanceof Error
                ? error.message
                : "Location search failed.",
            );
        })
        .finally(() => {
          if (mounted) setSearching(false);
        });
    }, 300);
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [active, query, scope, referenceVersion, requireBranch, localCity,nearby]);
  const open = (target: RouteTarget) => {
    version.current++;
    const next = active === target ? null : target;
    setActive(next);
    setQuery(
      scope === "local" ? (target === "from" ? from.value : to.value) : "",
    );
    setResults([]);
    setSearchError("");
    onActiveTargetChange?.(next);
    if (!next) Keyboard.dismiss();
  };
  const select = async (suggestion: RouteSuggestion) => {
    if (!active) return;
    const request = ++version.current;
    setSearching(true);
    setSearchError("");
    try {
      const resolved = await resolveRouteSuggestion(suggestion);
      if (request !== version.current) return;
      if (
        scope === "local" &&
        !isInLocalCity(resolved, localCity ?? cityForPoint(resolved))
      )
        throw new Error(LOCAL_AREA_MESSAGE);
      if (
        scope === "intercity" &&
        resolved.countryCode !== "ZM" &&
        resolved.country !== "Zambia"
      )
        throw new Error("Choose an address within Zambia.");
      if (
        scope === "import" &&
        active === "to" &&
        resolved.countryCode !== "ZM" &&
        resolved.country !== "Zambia"
      )
        throw new Error("Choose a receiving address within Zambia.");
      const next =
        active === "from" && !to.value ? "to" : null;
      onSuggestionSelect(active, resolved);
      setQuery("");
      setResults([]);
      setSearching(false);
      if(!next) Keyboard.dismiss();
      setActive(next);
      onActiveTargetChange?.(next);
    } catch (error) {
      if (request !== version.current) return;
      setSearchError(
        error instanceof Error
          ? error.message
          : "We could not confirm that location.",
      );
    } finally {
      if (request === version.current) setSearching(false);
    }
  };
  const openManualEntry = (target: RouteTarget) => {
    Keyboard.dismiss();
    setActive(null);
    setQuery("");
    onActiveTargetChange?.(null);
    onManualEntryPress?.(target);
  };
  if (editingTarget !== undefined) {
    const change = (value: string) => {
      version.current++;
      setQuery(value);
      setResults([]);
      setSearchError("");
    };
    return (
      <View style={styles.editor}>
        <View style={styles.card}>
          {(["from", "to"] as const).map((target) => {
            if (singleStop && target === "from") return null;
            const pickup = target === "from";
            const label = scope==="import"?(pickup?"Origin office":"Receive in Zambia"):pickup ? "Pickup" : "Destination";
            const point = pickup ? from : to;
            const selected = active === target;
            const placeholder = scope==="import"?(pickup?"Country or office":"Address or NWC branch"):pickup ? "Where from?" : "Where to?";
            return (
              <View key={target}>
                {!pickup && !singleStop && <View style={styles.localDivider} />}
                <View style={styles.localRow}>
                  <View
                    style={[
                      styles.localIcon,
                      selected && { backgroundColor: nwcColors.primary },
                    ]}
                  >
                    <AppIcon
                      name={pickup ? "circle-outline" : "map-marker"}
                      size={19}
                      color={
                        selected ? nwcColors.primaryInk : nwcColors.foreground
                      }
                    />
                  </View>
                  {selected ? (
                    <>
                      <View style={styles.copy}>
                        <View style={{flexDirection:"row",alignItems:"center",gap:6}}>
                          <Text style={styles.label}>{label}</Text>
                          {searching && results.length > 0 && <LoadingRing size={14} label="Checking places" />}
                        </View>
                        <TextInput
                          ref={field}
                          accessibilityLabel={label}
                          autoFocus
                          selectTextOnFocus={scope==="local"}
                          placeholder={placeholder}
                          placeholderTextColor={nwcColors.muted}
                          value={query}
                          onChangeText={change}
                          autoCorrect={false}
                          returnKeyType="search"
                          style={styles.searchInput}
                        />
                      </View>
                      {query.length > 0 && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`Clear ${label} search`}
                          style={[styles.clear, minimumTouchTarget]}
                          onPress={() => {
                            change("");
                            field.current?.focus();
                          }}
                        >
                          <AppIcon
                            name="close"
                            size={19}
                            color={nwcColors.foreground}
                          />
                        </TouchableOpacity>
                      )}
                      {onManualEntryPress && !(scope==="import"&&pickup) && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`Choose ${label} on map`}
                          style={[styles.mapAction, minimumTouchTarget]}
                          onPress={() => {
                            version.current++;
                            setSearching(false);
                            Keyboard.dismiss();
                            onManualEntryPress(target);
                          }}
                        >
                          <Text style={styles.mapText}>Map</Text>
                        </TouchableOpacity>
                      )}
                    </>
                  ) : (
                    <>
                    <TouchableOpacity
                      accessibilityRole="button"
                      hitSlop={{ left: 44, right: 8, top: 4, bottom: 4 }}
                      accessibilityLabel={`Edit ${label}, ${point.value || placeholder}`}
                      style={[
                        styles.copy,
                        styles.localField,
                        minimumTouchTarget,
                      ]}
                      onPress={() => open(target)}
                    >
                      <Text style={styles.label}>{label}</Text>
                      <Text
                        style={[
                          styles.value,
                          !point.value && styles.placeholder,
                        ]}
                        numberOfLines={1}
                      >
                        {point.value || placeholder}
                      </Text>
                    </TouchableOpacity>
                    {!pickup && !active && onAddStop && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add stop" onPress={onAddStop} style={[minimumTouchTarget,{justifyContent:"center"}]}>
                      <Text style={{borderRadius:20,overflow:"hidden",paddingHorizontal:13,paddingVertical:7,color:nwcColors.foreground,backgroundColor:nwcColors.border,fontFamily:"Poppins_600SemiBold",fontSize:12}}>Stops</Text>
                    </TouchableOpacity>}
                    </>
                  )}
                </View>
              </View>
            );
          })}
        </View>
        {active && onManualEntryPress && (!query.trim()||query===(active==="from"?from.value:to.value)) && !(scope==="import"&&active==="from") && (
          <TouchableOpacity accessibilityRole="button" onPress={()=>{version.current++; Keyboard.dismiss();onManualEntryPress(active,true)}} style={{flexDirection:"row",gap:12,alignItems:"center",minHeight:54,paddingHorizontal:6}}>
            <AppIcon name="crosshairs-gps" color={nwcColors.foreground} size={23}/>
            <View style={{flex:1}}><Text style={{fontFamily:"Poppins_600SemiBold",color:nwcColors.foreground}}>Use my location</Text><Text style={{fontSize:12,color:nwcColors.muted}}>{active==="from"?"Pick up at my current position":"Deliver to my current position"}</Text></View>
          </TouchableOpacity>
        )}
        {scope!=="local" && (active==="to"||scope==="intercity"||scope==="custom") && !query.trim() && savedPlaces}
        {active && (
          <View>
            {results.map((suggestion) => (
              <SuggestionRow
                key={suggestion.id}
                collection={active==="to"&&(scope==="import"||scope==="intercity")&&!!suggestion.branchId}
                query={query}
                suggestion={suggestion}
                onPress={() => select(suggestion)}
              />
            ))}
            {searching && !results.length && (
              <SkeletonGroup label="Searching places" style={{ gap: 0 }}>
                {[0, 1].map((i) => (
                  <View key={i} style={styles.suggestionRow}>
                    <Skeleton
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        marginHorizontal: 7,
                      }}
                    />
                    <View style={[styles.suggestionCopy, { gap: 6 }]}>
                      <Skeleton
                        style={{
                          height: 13,
                          width: i ? "62%" : "81%",
                          borderRadius: 8,
                        }}
                      />
                      <Skeleton
                        style={{
                          height: 10,
                          width: i ? "44%" : "54%",
                          borderRadius: 6,
                        }}
                      />
                    </View>
                  </View>
                ))}
              </SkeletonGroup>
            )}
            {!searching &&
            (searchError || (!results.length && (query.trim() || scope==="import"))) ? (
              <Text
                style={[
                  styles.hint,
                  !!searchError && styles.emptySuggestionWarning,
                ]}
                accessibilityLiveRegion="polite"
              >
                {searchError ||
                  (scope==="import" && active==="from"?importOffices("from","").length?"No matching office. Try another city or country.":"No origin offices available.":query.trim().length < 3
                    ? "Type at least 3 characters to search."
                    : (scope==="custom"?"No matches. Try another address or enter it manually.":routeGuardForSearch(scope, query).reason) ||
                      "No matching places. Try the map.")}
              </Text>
            ) : null}
            {scope==="import" && (active==="from"||!query.trim()) && !searching && !importOffices(active,"").length && (
              <TouchableOpacity accessibilityRole="button" style={{minHeight:48,justifyContent:"center"}} onPress={()=>{setReferenceVersion(0);reloadDirectory(v=>v+1);}}>
                <Text style={{color:nwcColors.foreground,fontFamily:"Poppins_600SemiBold"}}>Retry loading offices</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        {scope==="local" && (!query.trim() || (!searching && !results.length)) && savedPlaces}
      </View>
    );
  }
  return (
    <View accessibilityLabel={accessibilityHint} style={styles.card}>
      <RouteField
        manualEntryLabel={manualEntryLabel}
        target="from"
        label={fromLabel}
        point={from}
        active={active === "from"}
        query={query}
        scope={scope}
        results={results}
        searching={searching}
        searchError={searchError}
        onOpen={() => open("from")}
        onChangeText={setQuery}
        onSelect={select}
        onManualEntryPress={
          onManualEntryPress ? () => openManualEntry("from") : undefined
        }
      />
      <View style={styles.divider} />
      <RouteField
        manualEntryLabel={manualEntryLabel}
        target="to"
        label={toLabel}
        point={to}
        active={active === "to"}
        query={query}
        scope={scope}
        results={results}
        searching={searching}
        searchError={searchError}
        onOpen={() => open("to")}
        onChangeText={setQuery}
        onSelect={select}
        onManualEntryPress={
          onManualEntryPress ? () => openManualEntry("to") : undefined
        }
      />
    </View>
  );
}

function RouteField({
  manualEntryLabel,
  target,
  label,
  point,
  active,
  query,
  scope,
  results,
  searching,
  searchError,
  onOpen,
  onChangeText,
  onSelect,
  onManualEntryPress,
}: {
  manualEntryLabel: string;
  target: RouteTarget;
  label: string;
  point: RoutePoint;
  active: boolean;
  query: string;
  scope: RouteSearchScope;
  results: RouteSuggestion[];
  searching: boolean;
  searchError: string;
  onOpen: () => void;
  onChangeText: (value: string) => void;
  onSelect: (suggestion: RouteSuggestion) => void;
  onManualEntryPress?: () => void;
}) {
  const mobileInputStyles = useMobileInputStyles();

  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const isFrom = target === "from";
  const icon: AppIconName = isFrom ? "circle-outline" : "map-marker";
  const placeholder =
    label !== "From where?" && label !== "To where?"
      ? label
      : isFrom
        ? "Pickup location"
        : "Delivery location";
  const guard = routeGuardForSearch(scope, query);
  const emptyText = searching
    ? "Searching live Google Maps locations…"
    : searchError ||
      (!query.trim()
        ? "Search for a place or choose it on the map."
        : query.trim().length < 3
          ? "Type at least 3 characters to search."
          : query.trim() && guard.reason
            ? guard.reason
            : `No ${scope === "import" ? "supplier city, port, or airport" : "matching place"} found.`);
  return (
    <View style={[styles.fieldBlock, active && styles.fieldBlockActive]}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`${label} ${point.value || placeholder}`}
        accessibilityHint="Type to see location suggestions below this field"
        activeOpacity={0.78}
        onPress={onOpen}
        style={[styles.row, minimumTouchTarget]}
      >
        {onManualEntryPress ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Choose ${isFrom ? "pickup" : "destination"} on current location map`}
            onPress={(event) => {
              event.stopPropagation();
              onManualEntryPress();
            }}
            style={[
              isFrom ? styles.routeIconFrom : styles.routeIconTo,
              minimumTouchTarget,
            ]}
          >
            <AppIcon
              name="crosshairs-gps"
              size={20}
              color={nwcColors.foreground}
            />
          </TouchableOpacity>
        ) : (
          <View style={isFrom ? styles.routeIconFrom : styles.routeIconTo}>
            <AppIcon
              name={icon}
              size={20}
              color={isFrom ? nwcColors.brandNavy : nwcColors.primaryInk}
            />
          </View>
        )}
        <View style={styles.copy}>
          {active ? (
            <TextInput
              accessibilityLabel={label}
              autoFocus
              value={query}
              onChangeText={onChangeText}
              placeholder={
                scope === "import"
                  ? "Search country, city, port, or airport"
                  : scope === "intercity"
                    ? "Search city or cargo branch"
                    : "Search area, landmark, or branch"
              }
              placeholderTextColor={nwcColors.tint8A9AA7}
              style={[styles.searchInput, mobileInputStyles.text]}
              returnKeyType="search"
            />
          ) : (
            <>
              <Text
                numberOfLines={1}
                style={[styles.value, !point.value && styles.placeholder]}
              >
                {point.value || placeholder}
              </Text>
              {point.detail ? (
                <Text numberOfLines={1} style={styles.detail}>
                  {point.detail}
                </Text>
              ) : null}
            </>
          )}
        </View>
        <AppIcon
          name={active ? "close" : "magnify"}
          size={20}
          color={nwcColors.muted}
        />
      </TouchableOpacity>
      {active ? (
        <View style={styles.suggestions}>
          {results.map((suggestion) => (
            <SuggestionRow
              key={suggestion.id}
              suggestion={suggestion}
              onPress={() => onSelect(suggestion)}
            />
          ))}
          {searching ? <ListSkeleton count={2} /> : null}
          {!searching && (results.length === 0 || searchError) ? (
            <View style={styles.emptySuggestion}>
              <AppIcon
                name="map-search-outline"
                size={18}
                color={guard.supported ? nwcColors.info : nwcColors.error}
              />
              <Text
                style={[
                  styles.emptySuggestionText,
                  !guard.supported && styles.emptySuggestionWarning,
                ]}
              >
                {emptyText}
              </Text>
            </View>
          ) : null}
          {onManualEntryPress ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={manualEntryLabel}
              onPress={onManualEntryPress}
              style={[styles.manualRow, minimumTouchTarget]}
            >
              <AppIcon
                name={
                  manualEntryLabel === "Use map"
                    ? "map-marker-outline"
                    : "pencil-outline"
                }
                size={17}
                color={nwcColors.info}
              />
              <Text style={styles.manualText}>{manualEntryLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function SuggestionRow({
  collection,
  query = "",
  suggestion,
  onPress,
}: {
  query?: string;
  collection?:boolean;
  suggestion: RouteSuggestion;
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const match = query.trim();
  const start = match
    ? suggestion.label.toLowerCase().indexOf(match.toLowerCase())
    : -1;
  const meters = suggestion.distanceMeters;
  const distance =
    typeof meters === "number" && Number.isFinite(meters) && meters >= 0
      ? meters < 1000
        ? Math.round(meters) + " m"
        : (meters / 1000).toFixed(1) + " km"
      : undefined;
  const icon: AppIconName =
    suggestion.kind === "branch"
      ? "storefront-outline"
      : suggestion.kind === "warehouse"
        ? "warehouse"
        : suggestion.kind === "airport"
          ? "airplane"
          : suggestion.kind === "port"
            ? "ferry"
            : suggestion.kind === "city"
              ? "city-variant-outline"
              : "map-marker-outline";
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Select ${suggestion.label}`}
      accessibilityHint={collection?"Collect at this branch. "+suggestion.detail:suggestion.detail}
      onPress={onPress}
      activeOpacity={0.72}
      style={[minimumTouchTarget, styles.suggestionRow]}
    >
      <View style={styles.suggestionIcon}>
        <AppIcon name={icon} size={17} color={nwcColors.foreground} />
      </View>
      <View style={styles.suggestionCopy}>
        <Text numberOfLines={1} style={styles.suggestionTitle}>
          {start < 0 ? (
            suggestion.label
          ) : (
            <>
              {suggestion.label.slice(0, start)}
              <Text
                style={{ color: nwcColors.info, fontFamily: "Poppins_700Bold" }}
              >
                {suggestion.label.slice(start, start + match.length)}
              </Text>
              {suggestion.label.slice(start + match.length)}
            </>
          )}
        </Text>
        {(collection||!!suggestion.detail && suggestion.detail !== suggestion.label) && (
          <Text numberOfLines={2} style={styles.suggestionDetail}>
            {collection?"Collect here \u00b7 ":""}{suggestion.detail}
          </Text>
        )}
      </View>
      {distance && <Text style={styles.suggestionDetail}>{distance}</Text>}
    </TouchableOpacity>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    editor: { gap: 8 },
    localDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: nwcColors.border,
      marginLeft: 54,
      marginRight: 12,
    },
    localRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 62,
      paddingVertical: 5,
      paddingHorizontal: 10,
    },
    localIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    localField: { justifyContent: "center" },
    clear: { alignItems: "center", justifyContent: "center" },
    mapAction: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceRaised,
      borderRadius: 22,
      paddingHorizontal: 12,
    },
    mapText: {
      fontFamily: "Poppins_600SemiBold",
      fontSize: 13,
      color: nwcColors.foreground,
    },
    hint: {
      padding: 12,
      fontSize: 13,
      fontFamily: "Poppins_500Medium",
      color: nwcColors.muted,
    },
    card: {
      borderRadius: 20,
      overflow: "visible",
      backgroundColor: nwcColors.surfaceElevated,
      borderWidth: 1,
      borderColor: nwcColors.border,
      zIndex: 4,
    },
    fieldBlock: { position: "relative", zIndex: 1 },
    fieldBlockActive: { zIndex: 5 },
    row: {
      minHeight: 75,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 15,
      gap: 12,
    },
    routeIconFrom: {
      width: 43,
      height: 43,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceRaised,
    },
    routeIconTo: {
      width: 43,
      height: 43,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    copy: { flex: 1, gap: 1 },
    label: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_700Bold",
    },
    value: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
    },
    placeholder: { color: nwcColors.muted },
    detail: {
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    divider: {
      height: 1,
      backgroundColor: nwcColors.surfaceRaised,
      marginLeft: 70,
    },
    searchInput: {
      minHeight: 31,
      padding: 0,
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 21,
      fontFamily: "Poppins_700Bold",
    },
    suggestions: {
      marginHorizontal: 10,
      marginTop: -2,
      marginBottom: 8,
      backgroundColor: nwcColors.surface,
      borderWidth: 1,
      borderColor: nwcColors.border,
      borderRadius: 17,
      overflow: "hidden",
      shadowColor: nwcColors.brandNavy,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius: 14,
      elevation: 2,
    },
    suggestionRow: {
      minHeight: 66,
      paddingHorizontal: 5,
      paddingVertical: 11,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: nwcColors.border,
    },
    suggestionIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceRaised,
    },
    suggestionCopy: { flex: 1, gap: 3 },
    suggestionTitle: {
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
    },
    suggestionDetail: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_400Regular",
    },
    emptySuggestion: {
      minHeight: 56,
      paddingHorizontal: 13,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    emptySuggestionText: {
      flex: 1,
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    emptySuggestionWarning: { color: nwcColors.error },
    manualRow: {
      minHeight: 46,
      paddingHorizontal: 13,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: nwcColors.surfaceAccent,
    },
    manualText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
  });
