import { localRouteCamera, pickupStartZoom, pickupScanRadius } from "@/src/domain/navigation/local-route-camera";
import Constants from "expo-constants";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { MapSkeleton } from "@/src/shared/ui/skeleton";
import { BrandedMapPin } from "@/src/features/navigation/maps/branded-map-pin";
import { brandMapStyle } from "@/src/domain/navigation/brand-map-style";
import { locationService } from "@/src/infrastructure/device/location-service";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  AccessibilityInfo,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import MapView, {
  Circle,
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
  type Region,
} from "react-native-maps";

import { AppIcon } from "@/src/shared/ui/app-icon";
import { InternationalWorldOverview } from "@/src/features/navigation/maps/international-world-overview";

import {
  computeGoogleRoadRoute,
  type MapCoordinate,
} from "@/src/infrastructure/maps/google-routes-service";
import type { NativeMapSurfaceProps } from "@/src/features/navigation/maps/native-map-surface";
import { internationalRoutePoints } from "@/src/domain/navigation/international-route";

const fallbackRegion: Region = {
  latitude: -13.25,
  longitude: 27.8,
  latitudeDelta: 11,
  longitudeDelta: 13,
};
const internationalOverviewRegion: Region = {
  latitude: 0,
  longitude: 0,
  latitudeDelta: 170,
  longitudeDelta: 350,
};
const internationalWorldCamera = {
  center: { latitude: 0, longitude: 0 },
  heading: 0,
  pitch: 0,
  zoom: 1.35,
  altitude: 24_000_000,
};
const googleFadeStartZoom = 6.25;
const googleFadeEndZoom = 7.75;
export function NativeMapSurface(props: NativeMapSurfaceProps) {
  const colors = useNwcColors();
  if (Constants.executionEnvironment !== "storeClient" && Constants.expoConfig?.extra?.previewWithoutMaps) {
    return (<View style={{ height: props.fill ? "100%" : props.height ?? 328, justifyContent: "center", padding: 20 }}>
      <Text style={{ color: colors.foreground }}>Map unavailable in this preview. The customer Maps key is missing.</Text>
    </View>);
  }
  return <ConfiguredNativeMapSurface {...props} />;
}

function ConfiguredNativeMapSurface({
  searching,
  pickupPulse,
  operatorPosition,
  showControls = true,
  requestCurrentLocation = false,
  origin,
  destination,
  overviewPoints = [],
  routeStops,
  restrictToZambia = false,
  routeMode = "road",
  height = 328,
  fill = false,
  bottomInset,
  style,
  onZoomChange,
}: NativeMapSurfaceProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const map = useRef<MapView>(null);
  const [currentLocation, setCurrentLocation] = useState<MapCoordinate>();
  const [mapReady, setMapReady] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [tilesReady, setTilesReady] = useState(false);
  const [mapSlow, setMapSlow] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const loadingOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (tilesReady) {
      Animated.timing(loadingOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setShowSkeleton(false);
      });
      return;
    }
    const timeout = setTimeout(() => setMapSlow(true), 15000);
    return () => clearTimeout(timeout);
  }, [tilesReady, mapAttempt, loadingOpacity]);
  const international = routeMode === "direct";
  useEffect(() => {
    if (international || !requestCurrentLocation) return;
    let active = true;
    void locationService
      .getCurrentLocation()
      .then((result) => {
        if (active && result.ok) setCurrentLocation(result.value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [international, requestCurrentLocation]);
  const coordinates = useMemo(
    () =>
      [origin, ...(routeStops ?? []), destination].filter(
        (point): point is NonNullable<typeof point> => Boolean(point),
      ),
    [destination, origin, routeStops],
  );
  const region = useMemo(
    () => regionFor(coordinates, international),
    [coordinates, international],
  );
  const selectedRoute = useMemo(
    () =>
      origin && destination
        ? internationalRoutePoints(origin, destination)
        : [],
    [origin, destination],
  );
  const selectionKey = coordinates
    .map((point) => `${point.latitude}:${point.longitude}`)
    .join("|");
  const lastFramedSelection = useRef("");
  const visibleOffices = origin || destination ? [] : overviewPoints;
  const [routeCoordinates, setRouteCoordinates] =
    useState<MapCoordinate[]>(coordinates);
  const [routeRetry, setRouteRetry] = useState(0);
  const samePin = coordinates.length > 1 && coordinates.every(point =>
    point.latitude === coordinates[0].latitude && point.longitude === coordinates[0].longitude);
  const [roadRouteUnavailable, setRoadRouteUnavailable] = useState(false);
  const [showDetailedMap, setShowDetailedMap] = useState(!international);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const frameKey=selectionKey+"@"+Math.round(viewport.height);
  const [worldRegion, setWorldRegion] = useState<Region>(
    internationalOverviewRegion,
  );
  const overviewOpacity = useRef(
    new Animated.Value(international ? 1 : 0),
  ).current;
  const worldZoom = 0;
  const initialCameraZoom = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    setRoadRouteUnavailable(false);
    if (samePin) {
      setRouteCoordinates([]);
      return;
    }
    if (!origin || !destination || routeMode === "direct") {
      setRouteCoordinates(coordinates);
      return () => {
        mounted = false;
      };
    }
    setRouteCoordinates([]);
    if (routeStops?.some(point => !point)) return;
    void computeGoogleRoadRoute(origin, destination, routeStops ? coordinates.slice(1,-1) : undefined)
      .then((route) => {
        if (mounted) setRouteCoordinates(route);
      })
      .catch(() => {
        if (mounted) {
          setRouteCoordinates([]);
          setRoadRouteUnavailable(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, [coordinates, origin, destination, routeMode, routeStops, samePin, routeRetry]);

  const localCamera = useMemo(() => {
    if (bottomInset == null || international || !coordinates.length) return;
    const points=coordinates.length>1 ? [...coordinates,...routeCoordinates] : coordinates;
    return localRouteCamera(points, viewport.width, viewport.height-bottomInset);
  },[coordinates,routeCoordinates,viewport.width,viewport.height,bottomInset,international]);
  const scan = !!(searching && origin && !operatorPosition && !international && localCamera);
  const pulse=scan || !!(pickupPulse && origin && !operatorPosition && !international && localCamera);
  const [reduceMotion, setReduceMotion] = useState<boolean>();
  const radius = useRef(180);
  const interrupted = useRef(false);
  const scanStarted = useRef(false);
  const userControl = () => { interrupted.current = true; };
  const latestRoute = useRef(localCamera);
  latestRoute.current = localCamera;
  useEffect(() => {
    if (!pulse) return;
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active) setReduceMotion(value);
    });
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {active=false; listener.remove();};
  }, [pulse]);
  useEffect(() => {
    interrupted.current = false;
    scanStarted.current = false;
  }, [scan, selectionKey, mapAttempt]);

  // Use scalar coordinates so background refreshes never restart the camera.
  const zoom = localCamera?.zoom;
  const latitude = localCamera?.center.latitude;
  const longitude = localCamera?.center.longitude;
  const pickupLat = origin?.latitude;
  const pickupLng = origin?.longitude;
  useEffect(() => {
    if (!mapReady || zoom == null || latitude == null || longitude == null || operatorPosition) return;
    if (scan && (!tilesReady || reduceMotion == null)) return;
    if (interrupted.current) return;
    if (!scan || reduceMotion || pickupLat == null || pickupLng == null) {
      // Android can drop camera commands while the picker or keyboard closes.
      // Check once after layout settles, without overriding a manual pan.
      let active = true;
      const timer = setTimeout(() => {
        if (!latestRoute.current || interrupted.current) return;
        if (reduceMotion || !destination) map.current?.setCamera(latestRoute.current);
        else map.current?.animateCamera(latestRoute.current, {duration: 300});
      }, 120);
      const verify = setTimeout(() => {
        if (interrupted.current || !map.current) return;
        void map.current.getCamera().then(camera => {
          const desired = latestRoute.current;
          if (!active || !desired || interrupted.current) return;
          if (camera.zoom == null || Math.abs(camera.zoom - desired.zoom) > 0.6 ||
              Math.abs(camera.center.latitude - desired.center.latitude) > 0.01 ||
              Math.abs(camera.center.longitude - desired.center.longitude) > 0.01) {
            map.current?.setCamera(desired);
          }
        }).catch(() => {});
      }, 850);
      return () => { active = false; clearTimeout(timer); clearTimeout(verify); };
    }
    if (scanStarted.current) return;
    // Road geometry can arrive after the map. Let the native camera interpolate
    // once, using the most recent bounds after the initial pickup hold.
    const start = setTimeout(() => {
      if (interrupted.current || !map.current) return;
      map.current.setCamera({center:{latitude:pickupLat, longitude:pickupLng},zoom:pickupStartZoom(zoom)});
    },80);
    const reveal = setTimeout(() => {
      if (interrupted.current || !latestRoute.current || !map.current) return;
      scanStarted.current = true;
      map.current.animateCamera(latestRoute.current, {duration:11000});
    },850);
    return () => {clearTimeout(start); clearTimeout(reveal);};
  },[mapReady,tilesReady,scan,reduceMotion,latitude,longitude,zoom,pickupLat,pickupLng,selectionKey,mapAttempt,!!operatorPosition]);
  const updateRadius = (r:Region) => {
    if (scan && pickupLat != null && r.longitudeDelta > 0)
      radius.current = pickupScanRadius(pickupLat,r.longitudeDelta,viewport.width);
  };

  useEffect(() => {
    if (
      !mapReady ||
      bottomInset != null ||
      international ||
      selectionKey === lastFramedSelection.current
    )
      return;
    lastFramedSelection.current = selectionKey;
    if (coordinates.length > 1)
      map.current?.fitToCoordinates(coordinates, {
        edgePadding: { top: 80, right: 54, bottom: 45, left: 54 },
        animated: true,
      });
    else if (coordinates[0] && !international)
      map.current?.animateToRegion(
        { ...coordinates[0], latitudeDelta: 0.22, longitudeDelta: 0.22 },
        350,
      );
  }, [coordinates, international, mapReady, selectionKey,bottomInset]);

  useEffect(() => {
    if (
      !international ||
      !mapReady ||
      !selectionKey ||
      lastFramedSelection.current === frameKey
    )
      return;
    lastFramedSelection.current = frameKey;
    if (coordinates.length === 2) {
      map.current?.fitToCoordinates(selectedRoute, {
        edgePadding: international && bottomInset != null ? {top:28,right:70,bottom:28,left:30} : { top: 100, right: 55, bottom: 45, left: 35 },
        animated: true,
      });
    } else {
      map.current?.animateCamera(
        { center: coordinates[0], zoom: 5 },
        { duration: 650 },
      );
    }
  }, [coordinates, international, mapReady, selectedRoute, selectionKey,frameKey,bottomInset]);

  const framedOperator = useRef(false);
  useEffect(() => {
    if (!operatorPosition) { framedOperator.current = false; return; }
    if (!mapReady || framedOperator.current) return;
    framedOperator.current = true;
    const point = {latitude:operatorPosition.latitude,longitude:operatorPosition.longitude};
    if (coordinates.length) {
      map.current?.fitToCoordinates([...coordinates,point], {
        edgePadding: { top:100,right:45,bottom:60,left:45 }, animated:true
      });
    } else map.current?.animateCamera({center:point,zoom:15});
  },[mapReady,operatorPosition,coordinates]);
  const handleZoomChange = () => {
    void map.current?.getCamera().then((camera) => {
      const zoom = camera.zoom ?? 0;
      if (international) updateMapDetail(zoom);
      onZoomChange?.(zoom);
    });
  };

  const updateMapDetail = (zoom: number) => {
    const fadeProgress = Math.max(
      0,
      Math.min(
        1,
        (zoom - googleFadeStartZoom) /
          (googleFadeEndZoom - googleFadeStartZoom),
      ),
    );
    Animated.timing(overviewOpacity, {
      toValue: 1 - fadeProgress,
      duration: 220,
      useNativeDriver: true,
    }).start();
    const detailed = zoom >= googleFadeStartZoom;
    setShowDetailedMap((current) =>
      current === detailed ? current : detailed,
    );
  };

  const handleOverviewRegionChange = (nextRegion: Region) => {
    if (!international || !viewport.width) return;
    void map.current?.getCamera().then((camera) => {
      const zoom = camera.zoom ?? 0;
      initialCameraZoom.current ??= zoom;
      const baseSpan =
        (viewport.width * 360) / (256 * Math.pow(2, initialCameraZoom.current));
      const correction = Math.max(1, 360 / baseSpan);
      const correctionWeight = Math.max(
        0,
        1 -
          (zoom - initialCameraZoom.current) /
            Math.max(1, googleFadeStartZoom - initialCameraZoom.current),
      );
      const longitudeDelta = Math.min(
        360,
        ((viewport.width * 360) / (256 * Math.pow(2, zoom))) *
          Math.pow(correction, correctionWeight),
      );
      setWorldRegion({ ...nextRegion, ...camera.center, longitudeDelta });
      const blend = Math.max(
        0,
        Math.min(
          1,
          (zoom - googleFadeStartZoom) /
            (googleFadeEndZoom - googleFadeStartZoom),
        ),
      );
      overviewOpacity.setValue(1 - blend);
      setShowDetailedMap(zoom >= googleFadeStartZoom);
    });
  };

  const zoomBy = (factor: number) => {
    userControl();
    map.current?.getCamera().then((camera) => {
      const nextZoom = Math.max(
        international ? worldZoom : 2,
        Math.min(20, (camera.zoom ?? 12) + factor),
      );
      map.current?.animateCamera({ zoom: nextZoom }, { duration: 250 });

      onZoomChange?.(nextZoom);
    });
  };

  const resetInternationalOverview = () => {
    map.current?.animateCamera(
      { ...internationalWorldCamera, zoom: worldZoom },
      { duration: 280 },
    );
  };

  const fitMap = () => {
    userControl();
    if(localCamera){map.current?.animateCamera(localCamera,{duration:300}); return;}
    if (international && coordinates.length < 2) {
      resetInternationalOverview();
      return;
    }
    if (coordinates.length > 1) {
      map.current?.fitToCoordinates(
        international ? selectedRoute : coordinates,
        {
          edgePadding: international && bottomInset != null ? {top:28,right:70,bottom:28,left:30} : { top: 100, right: 55, bottom: 45, left: 35 },
          animated: true,
        },
      );
      return;
    }
    map.current?.animateToRegion(region, 300);
  };

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Interactive shipment route map. Drag or pinch to inspect locations."
      onLayout={(event) => setViewport(event.nativeEvent.layout)}
      style={[
        styles.wrap,
        fill ? [styles.fill, { bottom: bottomInset == null ? "57%" : international ? bottomInset : 0 }] : { height },
        style,
      ]}
    >
      {viewport.width > 0 ? (
        <MapView
          key={mapAttempt}
          onMapLoaded={() => {
            setTilesReady(true);
            setMapSlow(false);
          }}
          ref={map}
          provider={PROVIDER_GOOGLE}
          mapPadding={bottomInset == null || international ? undefined : { top: 0, right: 0, bottom: Math.min(Math.round(bottomInset), Math.max(0, Math.floor(viewport.height)-160)), left: 0 }}
          customMapStyle={brandMapStyle}
          style={StyleSheet.absoluteFill}
          initialRegion={international ? undefined : region}
          initialCamera={
            international
              ? { ...internationalWorldCamera, zoom: worldZoom }
              : undefined
          }
          minZoomLevel={
            international ? worldZoom : restrictToZambia ? 5 : undefined
          }
          rotateEnabled={!international}
          pitchEnabled={!international}
          showsUserLocation={false}
          showsMyLocationButton={false}
          toolbarEnabled={false}
          onMapReady={() => {
            setMapReady(true);
            if (restrictToZambia)
              map.current?.setMapBoundaries(
                { latitude: -8.2, longitude: 33.7 },
                { latitude: -18.1, longitude: 21.9 },
              );
            if (international && !coordinates.length)
              resetInternationalOverview();
            else handleZoomChange();
          }}
          onPanDrag={userControl}
          onRegionChange={(region, details) => {
            if (details?.isGesture) userControl();
            updateRadius(region);
            handleOverviewRegionChange(region);
          }}
          onRegionChangeComplete={(nextRegion) => {
            updateRadius(nextRegion);
            handleOverviewRegionChange(nextRegion);
            handleZoomChange();
          }}
        >
          {international
            ? visibleOffices
                .filter(
                  (point) =>
                    !sameCoordinate(point, origin) &&
                    !sameCoordinate(point, destination),
                )
                .map((point) => (
                  <Marker
                    key={`${point.latitude}:${point.longitude}:${point.label}`}
                    coordinate={point}
                    title={point.label}
                    anchor={{ x: 0.5, y: 0.92 }}
                  >
                    <BrandedMapPin kind="office" />
                  </Marker>
                ))
            : null}
          {currentLocation &&
          !international &&
          !coordinates.some(
            (p) =>
              Math.abs(p.latitude - currentLocation.latitude) < 0.0003 &&
              Math.abs(p.longitude - currentLocation.longitude) < 0.0003,
          ) ? (
            <Marker
              coordinate={currentLocation}
              title="Your location"
              anchor={{ x: 0.5, y: 0.92 }}
              zIndex={1}
            >
              <BrandedMapPin kind="current" />
            </Marker>
          ) : null}
          {pulse && origin && reduceMotion === false ? <PickupPulse center={origin} radius={radius}/> : null}
          {operatorPosition ? <Marker coordinate={{latitude:operatorPosition.latitude,longitude:operatorPosition.longitude}} title="Approximate service position" anchor={{x:0.5,y:0.92}} zIndex={5}><BrandedMapPin kind="vehicle"/></Marker> : null}
          {routeStops?.map((point,index)=>point && <Marker key={"stop-"+index} coordinate={point} title={(index+1)+". "+point.label}>
            <View style={{backgroundColor:nwcColors.foreground,borderWidth:2,borderColor:nwcColors.surface,borderRadius:16,width:32,height:32,alignItems:"center",justifyContent:"center"}}><Text style={{color:nwcColors.surface,fontFamily:"Poppins_700Bold"}}>{index+1}</Text></View>
          </Marker>)}
          {origin ? (
            <Marker
              coordinate={origin}
              title={origin.label}
              anchor={{ x: 0.5, y: 0.92 }}
            >
              <BrandedMapPin kind="pickup" />
            </Marker>
          ) : null}
          {destination ? (
            <Marker
              coordinate={destination}
              title={destination.label}
              anchor={{ x: 0.5, y: 0.92 }}
            >
              <BrandedMapPin kind="destination" />
            </Marker>
          ) : null}
          {origin &&
          destination &&
          (international || routeCoordinates.length > 1) ? (
            <Polyline
              coordinates={international ? selectedRoute : routeCoordinates}
              strokeColor={nwcColors.primary}
              strokeWidth={6}
            />
          ) : null}
        </MapView>
      ) : null}
      {international && coordinates.length !== 1 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.worldOverview, { opacity: overviewOpacity }]}
        >
          {viewport.width > 0 ? (
            <InternationalWorldOverview
              origin={origin}
              destination={destination}
              offices={visibleOffices}
              region={worldRegion}
              width={viewport.width}
              height={viewport.height}
            />
          ) : null}
        </Animated.View>
      ) : null}
      {showControls ? (
        <View style={styles.controls}>
          <MapButton label="Zoom in" icon="plus" onPress={() => zoomBy(1)} />
          <MapButton label="Zoom out" icon="minus" onPress={() => zoomBy(-1)} />
          <MapButton label="Fit route" icon="crosshairs-gps" onPress={fitMap} />
        </View>
      ) : null}
      {showControls && roadRouteUnavailable ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Retry road preview"
          onPress={() => setRouteRetry(value => value + 1)}
          style={[styles.hint, minimumTouchTarget, {paddingHorizontal: 16, borderRadius: 24}, bottomInset != null && {bottom:bottomInset+8}]}>
          <AppIcon name="refresh" size={17} color={nwcColors.info} />
          <Text style={styles.hintText}>Retry road preview</Text>
        </TouchableOpacity>
      ) : showControls && (bottomInset == null || samePin) ? (
        <View pointerEvents="none" style={[styles.hint, bottomInset != null && {bottom:bottomInset+8}]}>
          <AppIcon name="gesture-pinch" size={15} color={nwcColors.info} />
          <Text style={styles.hintText}>
            {samePin
              ? "Pickup and delivery share a map pin."
              : international && coordinates.length !== 1 && !showDetailedMap
                ? "Zoom in for street map"
                : "Pinch, drag or use controls"}
          </Text>
        </View>
      ) : null}
      {showSkeleton && !mapSlow ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: loadingOpacity }]}
        >
          <MapSkeleton fill />
        </Animated.View>
      ) : null}
      {mapSlow ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Retry loading map"
          onPress={() => {
            setMapSlow(false);
            setShowSkeleton(true);
            setMapReady(false);
            setTilesReady(false);
            loadingOpacity.setValue(1);
            setMapAttempt((n) => n + 1);
          }}
          style={[
            [
              StyleSheet.absoluteFill,
              {
                backgroundColor: nwcColors.tintEEF2F2,
                alignItems: "center",
                justifyContent: "center",
                padding: 20,
              },
            ],
            minimumTouchTarget,
          ]}
        >
          <Text style={{ color: nwcColors.brandNavy }}>
            Map could not load. Tap to retry.
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function sameCoordinate(
  first: { latitude: number; longitude: number },
  second: { latitude: number; longitude: number } | null,
) {
  return Boolean(
    second &&
    first.latitude === second.latitude &&
    first.longitude === second.longitude,
  );
}

function regionFor(
  points: { latitude: number; longitude: number }[],
  international = false,
): Region {
  if (!points.length)
    return international ? internationalOverviewRegion : fallbackRegion;
  if (points.length === 1)
    return international
      ? internationalOverviewRegion
      : { ...points[0], latitudeDelta: 0.22, longitudeDelta: 0.22 };
  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.08, (maxLat - minLat) * 1.45),
    longitudeDelta: Math.max(0.08, (maxLng - minLng) * 1.45),
  };
}

function MapButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: "plus" | "minus" | "crosshairs-gps";
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.button, minimumTouchTarget]}
    >
      <AppIcon name={icon} size={20} color={nwcColors.foreground} />
    </TouchableOpacity>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    wrap: {
      position: "relative",
      overflow: "hidden",
      borderRadius: 24,
      backgroundColor: nwcColors.tintEAF0F2,
    },
    fill: { ...StyleSheet.absoluteFillObject, borderRadius: 0 },
    worldOverview: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: nwcColors.tintFAFAF7,
    },
    controls: { position: "absolute", right: 14, top: 14, gap: 7 },
    button: {
      width: 44,
      minHeight: 44,
      borderRadius: buttonRadius,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceAccent,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    hint: {
      position: "absolute",
      left: 14,
      bottom: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderRadius: 11,
      paddingHorizontal: 9,
      paddingVertical: 6,
      backgroundColor: nwcColors.surfaceAccent,
    },
    hintText: {
      color: nwcColors.foreground,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_700Bold",
    },
  });

function PickupPulse({center,radius}:{center:{latitude:number;longitude:number};radius:{current:number}}) {
  const [frame, setFrame] = useState({phase:0, metres:180});
  useEffect(()=>{
    const start=Date.now();
    const timer=setInterval(()=>setFrame({
      phase: ((Date.now()-start)%3800)/3800,
      metres:radius.current,
    }),65);
    return ()=>clearInterval(timer);
  },[radius]);
  return <>
    {[0,0.5].map(offset=>{
      const t=(frame.phase+offset)%1;
      const fade = Math.min(1,t*8)*(1-t);
      return <Circle key={offset} center={center} radius={Math.max(1,frame.metres*(0.06+0.94*t))}
        strokeWidth={2}
        strokeColor={"rgba(222,150,0,"+(0.9*fade)+")"}
        fillColor={"rgba(255,193,7,"+(0.28*fade)+")"}/>;
    })}
  </>;
}
