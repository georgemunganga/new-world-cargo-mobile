import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";

import {
  AuthPasswordInput,
  AuthScreen,
  AuthTextInput,
} from "@/src/features/auth/components/auth-shell";
import { useAppToast } from "@/src/shared/ui/app-toast";
import {
  accountMobile,
  isValidEmailInput,
  isValidInternationalMobile,
} from "@/src/domain/auth/auth-flow";

import {
  clearRegistrationDraft,
  readRegistrationDraft,
  writeRegistrationDraft,
} from "@/src/infrastructure/storage/registration-draft-storage";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

export default function RegisterScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const [givenName, setGivenName] = useState("");
  const [lastName, setLastName] = useState("");
  const name = `${givenName.trim()} ${lastName.trim()}`.trim();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Lusaka");
  const [password, setPassword] = useState("");
  const [draftRestored, setDraftRestored] = useState(false);
  const {
    authError,
    beginRegistration,
    clearRegistrationError,
    registrationErrors,
  } = useCustomerAuth();
  const toast = useAppToast();
  const valid =
    givenName.trim().length >= 2 &&
    lastName.trim().length >= 2 &&
    isValidEmailInput(email) &&
    isValidInternationalMobile(accountMobile(phone)) &&
    city.trim().length >= 2 &&
    password.length >= 8;

  useEffect(() => {
    if (authError) toast.error(authError);
  }, [authError, toast]);

  useEffect(() => {
    let active = true;
    void readRegistrationDraft()
      .then((draft) => {
        if (!active || !draft) return;
        const [first, ...rest] = draft.name.trim().split(/\s+/);
        setGivenName(draft.firstName ?? first ?? "");
        setLastName(draft.lastName ?? rest.join(" "));
        setEmail(draft.email);
        setPhone(draft.phone);
        setCity(draft.city || "Lusaka");
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setDraftRestored(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!draftRestored) return;
    const timer = setTimeout(() => {
      void writeRegistrationDraft({
        name,
        firstName: givenName,
        lastName,
        email,
        phone,
        city,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [city, draftRestored, email, name, givenName, lastName, phone]);

  const [busy, setBusy] = useState(false);
  const register = async () => {
    if (busy || !valid) return;
    setBusy(true);
    try {
      const started = await beginRegistration({
        name,
        firstName: givenName,
        lastName,
        email,
        phone: accountMobile(phone),
        city,
        password,
      });
      if (started) {
        setDraftRestored(false);
        await clearRegistrationDraft().catch(() => undefined);
        setPassword("");
        router.push("/auth/verify" as Href);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      showBack
      title="Create your account"
      detail="Enter your details to book deliveries, track cargo, and receive secure shipment updates."
      primaryLabel="Create account"
      onPrimary={register}
      primaryDisabled={busy || !draftRestored || !valid}
      secondaryLabel="I already have an account"
      onSecondary={() => router.replace("/auth/phone" as Href)}
    >
      <AuthTextInput
        label="First name"
        placeholder="Chanda"
        value={givenName}
        error={registrationErrors.name}
        autoComplete="given-name"
        autoCapitalize="words"
        autoFocus
        onChangeText={(value) => {
          setGivenName(value);
          clearRegistrationError("name");
        }}
      />
      <AuthTextInput
        label="Last name"
        placeholder="Mwila"
        value={lastName}
        autoComplete="family-name"
        autoCapitalize="words"
        onChangeText={setLastName}
      />
      <AuthTextInput
        label="Mobile number"
        placeholder="0971234567 or +260971234567"
        value={phone}
        error={registrationErrors.phone}
        blurError={
          !isValidInternationalMobile(accountMobile(phone))
            ? "Enter a valid phone number with its country code."
            : undefined
        }
        autoComplete="tel"
        keyboardType="phone-pad"
        onChangeText={(value) => {
          setPhone(value);
          clearRegistrationError("phone");
        }}
      />
      <AuthTextInput
        label="Email address"
        placeholder="name@email.com"
        value={email}
        error={registrationErrors.email}
        blurError={
          !isValidEmailInput(email) ? "Enter a valid email address." : undefined
        }
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(value) => {
          setEmail(value);
          clearRegistrationError("email");
        }}
      />
      <AuthTextInput
        label="City"
        placeholder="e.g. Lusaka"
        value={city}
        error={registrationErrors.city}
        autoCapitalize="words"
        onChangeText={(value) => {
          setCity(value);
          clearRegistrationError("city");
        }}
      />
      <View style={styles.passwordGroup}>
        <AuthPasswordInput
          label="Create password"
          accessibilityHint="Use at least 8 characters."
          value={password}
          error={registrationErrors.password}
          autoComplete="new-password"
          textContentType="newPassword"
          onChangeText={(value) => {
            setPassword(value);
            clearRegistrationError("password");
          }}
        />
        {!registrationErrors.password && (
          <Text style={styles.passwordHint}>Use at least 8 characters.</Text>
        )}
      </View>
      <View style={styles.terms}>
        <Text style={styles.termsText}>
          By creating an account, you agree to the Terms of Service and Privacy
          Policy.
        </Text>
      </View>
    </AuthScreen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    terms: { paddingHorizontal: 4 },
    passwordGroup: { gap: 6 },
    passwordHint: {
      color: nwcColors.muted,
      fontFamily: "Poppins_500Medium",
      fontSize: 13,
      lineHeight: 19,
    },
    termsText: {
      color: nwcColors.muted,
      textAlign: "center",
      fontSize: 11,
      lineHeight: 17,
      fontFamily: "Poppins_500Medium",
    },
  });
