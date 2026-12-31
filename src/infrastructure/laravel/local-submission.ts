import AsyncStorage from "@react-native-async-storage/async-storage";

// Previous builds stored unscoped local draft IDs. Preserve them until an
// authenticated customer explicitly resumes the exact saved draft; never replay
// their mutation or clear a possibly unresolved legacy attempt automatically.
export const legacyLocalSubmission={
  read:(account:string)=>AsyncStorage.getItem("nwc.local.pending."+encodeURIComponent(account)),
  clear:(account:string)=>AsyncStorage.removeItem("nwc.local.pending."+encodeURIComponent(account)),
};
