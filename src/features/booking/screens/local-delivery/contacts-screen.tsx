import { Redirect } from "expo-router";

// Resume older saved drafts inside the same editable order.
export default function ResumeLocalOrder() {
  return (
    <Redirect
      href={{
        pathname: "/local-delivery/review",
        params: { edit: "receiver" },
      }}
    />
  );
}
