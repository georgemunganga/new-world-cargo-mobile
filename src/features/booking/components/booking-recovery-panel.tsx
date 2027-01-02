import {useCallback,useRef,useState} from "react";
import { Text } from "@/src/shared/ui/typography";
import {useFocusEffect} from "@react-navigation/native";
import {router,type Href} from "expo-router";
import {useCustomerAuth} from "@/src/features/auth/state/customer-auth";
import {bookingRoute} from "@/src/features/booking/hooks/use-start-booking";
import {useBookingDraft} from "@/src/features/booking/state/booking-draft";
import {useNwcColors} from "@/src/shared/ui/use-nwc-colors";
import {Card,PrimaryButton,SecondaryButton} from "@/src/shared/ui/nwc-ui";
import {repositories} from "@/src/infrastructure/repositories";
import {customerSafeMessageFor} from "@/src/infrastructure/api/errors";
import type {BookingRecoveryStatus,BookingService} from "@/src/domain/booking";

const labels={local:"Local delivery",intercity:"City-to-City",import:"International import",custom:"Custom request"} as const;

/** A read-only recovery action; resubmission always goes through a reviewed form. */
export function BookingRecoveryPanel({serviceFilter}:{serviceFilter?:BookingService}={}){
  const {customer}=useCustomerAuth();
  const draft=useBookingDraft();
  const colors=useNwcColors();
  const accountId=customer?.id==null ? undefined:String(customer.id);
  const current=useRef(accountId);current.current=accountId;
  const focused=useRef(false),locked=useRef(false);
  const [pending,setPending]=useState<BookingService[]>([]);
  const [states,setStates]=useState<Partial<Record<BookingService,BookingRecoveryStatus>>>({});
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const active=()=>focused.current && !!accountId && current.current===accountId;
  const refresh=useCallback(async()=>{
    if(!accountId || !repositories.bookings.pendingSubmissions)return;
    const isActive=()=>focused.current && current.current===accountId;
    try{
      const next=await repositories.bookings.pendingSubmissions(accountId,isActive);
      if(isActive()){
        const relevant=next.filter(item=>!serviceFilter||serviceFilter===item);
        setPending(relevant);
        if(serviceFilter && !relevant.length && !locked.current)router.back();
      }
    }catch{if(isActive())setError("Booking recovery could not be checked. Reconnect and try again.");}
  },[accountId,serviceFilter]);
  useFocusEffect(useCallback(()=>{
    focused.current=true;setBusy(locked.current);setPending([]);setStates({});setError("");void refresh();
    return ()=>{focused.current=false;};
  },[refresh]));
  const work=async(task:()=>Promise<void>)=>{
    if(locked.current || !active())return;
    locked.current=true;setBusy(true);setError("");
    try{await task();}catch(e){if(active())setError(customerSafeMessageFor(e));}
    finally{locked.current=false;if(active())setBusy(false);}
  };
  const check=(service:BookingService)=>work(async()=>{
    const result=await repositories.bookings.checkSubmission!({customerId:accountId!,service,isActive:active});
    if(!active())return;
    setStates(row=>({...row,[service]:result}));
    if(result.state==="none")await refresh();
  });
  const reset=(svc:BookingService)=>{
    if(svc==="local")draft.resetLocalDraft();
    else if(svc==="intercity")draft.resetIntercityDraft();
    else if(svc==="import")draft.resetImportDraft();
    else draft.resetCustomDraft();
  };
  const acknowledge=(service:BookingService,id:string)=>work(async()=>{
    if(!await repositories.bookings.acknowledgeSubmission!({customerId:accountId!,service,isActive:active},id))
      throw Error("Check the request again before continuing.");
    if(!active())return;
    reset(service);setStates(row=>({...row,[service]:undefined}));await refresh();
    if(!active())return;
    if(id==="deleted"){if(serviceFilter)router.back();return;}
    const href=("/shipments/"+id) as Href;
    if(serviceFilter)router.replace(href);else router.push(href);
  });
  const textStyle={color:colors.foreground,fontSize:14,lineHeight:20};
  if(!pending.length && !error)return null;
  return <>
    {error ? <Card><Text accessibilityRole="alert" style={textStyle}>{error}</Text>
      <SecondaryButton label="Check recovery again" disabled={busy} onPress={()=>void work(refresh)}/></Card>:null}
    {pending.map(service=>{
      const state=states[service];
      return <Card key={service} style={{gap:10}}>
        <Text style={{...textStyle,fontWeight:"700"}}>{labels[service]} — previous request</Text>
        <Text style={textStyle}>
          {state?.state==="received" ? "Original booking received: "+state.result.reference
            :state?.state==="draft" ? "The original draft is still open. Review it before submitting."
            :state?.state==="deleted" ? "The original draft was deleted. No booking is linked."
            :state?.state==="unknown" ? "The server has not confirmed this request. Return to the same booking and retry, or check again; do not start another request."
            :state?.state==="legacy" ? "An older attempt could not be verified. Check booking history or contact your branch before resubmitting."
            :"Check whether your last submission was received before sending another request."}
        </Text>
        {state?.state==="received" ?
          <PrimaryButton label="Open booking" disabled={busy} onPress={()=>void acknowledge(service,state.result.id)}/>
          :state?.state==="deleted" ?
          <PrimaryButton label="Acknowledge deletion" disabled={busy} onPress={()=>void acknowledge(service,"deleted")}/>
          :state?.state==="draft" ?
          <PrimaryButton label="Review original draft" disabled={busy} onPress={()=>void work(async()=>{
            const result=await draft.resumeSavedDraft(state.draft.id,{...state.draft,service});
            if(!result)throw Error("Could not restore the current draft. Refresh and try again.");
            if(active())router.push(result.href as Href);
          })}/>
          :state?.state==="unknown" ?
          <PrimaryButton label="Continue same request" disabled={busy} onPress={()=>{
            if(active())router.push(bookingRoute(service));
          }}/>
          :null}
        <SecondaryButton label={busy?"Checking…":"Check request status"} disabled={busy} onPress={()=>void check(service)}/>
      </Card>;
    })}
  </>;
}
