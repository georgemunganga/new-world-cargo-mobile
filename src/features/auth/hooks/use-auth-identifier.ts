import { useState } from "react";
import { identifierError } from "@/src/domain/auth/auth-flow";

export function useAuthIdentifier(initial = "") {
  const [identifier, setIdentifier] = useState(initial);
  const [error, setError] = useState("");
  function validate() {
    const message = identifierError(identifier);
    setError(message);
    return !message;
  }
  return {
    identifier,
    validate,
    input: {
      value: identifier,
      error,
      onBlur: () => {
        if (identifier.trim()) validate();
      },
      onChangeText(value: string) {
        setError("");
        setIdentifier(value);
      },
    },
  };
}
