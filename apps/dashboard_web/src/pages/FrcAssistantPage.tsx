import {useSeasonControl} from "../components/Kickoff";
import {scopeQuestion} from "../lib/kickoff";
import SoftwareFindings from '../components/SoftwareFindings';
import SavedSoftwareEvidence, {type SavedReviewEvidence} from "../components/SavedSoftwareEvidence";
import SoftwareEvidencePreview,{reviewSignature,type EvidencePreview} from '../components/SoftwareEvidencePreview';
import {softwareReviewDraftKey,loadSoftwareReviewDraft,saveSoftwareReviewDraft,type SoftwareReviewDraft} from '../lib/softwareReviewDraft';
import '../styles/softwareWorkspace.css';
import ReviewedSoftwareTask from '../components/ReviewedSoftwareTask';
import {privateRobotContext} from '../lib/robotRepositories';
import AssistAnswer from '../components/AssistAnswer';
import {assistDraftKey} from '../lib/assistDecision';
import {logAssistKey,readLogAssistDraft} from '../lib/robotLogAssist';
import '../styles/logAssistDraft.css';
import SoftwareReviewHandoff from '../components/SoftwareReviewHandoff';
import SoftwareMentorContext,{type SoftwareSelection} from '../components/SoftwareMentorContext';
import { useG3AssistAccess } from "../lib/useG3AssistAccess";
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLocalization } from "../lib/localization";
import { useMemberAuth } from "../lib/memberAuth";
import { supabase } from "../supabase";

type Citation={url:string;title:string};
type ChatMessage = { id: string; role: "user" | "assistant"; content: string; attachment_name?: string | null; created_at?: string; citations?:Citation[];software_evidence?:SavedReviewEvidence|null };
type IssueContext={id:string;issue_number:number;title:string;subsystem:string;severity:string;status:string};
type ConversationSummary = { id: string; title: string; updated_at: string; created_at: string; message_count: number };
type PendingImage = { name: string; mimeType: string; data: string; preview: string };

const ACTIVE_CONVERSATION_KEY = "g3-assistant-active-conversation";
const MESSAGE_PAGE_SIZE = 30;
const BUDGET_PILOT = import.meta.env.VITE_G3_ASSIST_EXECUTION_MODE === 'budgeted-text-v1';
const suggestions = [
  ["Help diagnose a robot problem", "עזרו לי לאבחן תקלה ברובוט"],
  ["Compare mechanism options for our robot", "השוו אפשרויות למנגנון הרובוט שלנו"],
  ["Evaluate a strategy for the current season", "העריכו אסטרטגיה לעונה הנוכחית"],
  ["Review a WPILib error", "בדקו שגיאת WPILib"],
  ["Plan a safe mechanism test", "תכננו בדיקה בטוחה למנגנון"],
  ["Analyze a robot or wiring photo", "נתחו תמונת רובוט או חיווט"],
  ["Read a code or Driver Station screenshot", "קראו צילום מסך של קוד או Driver Station"],
] as const;

export default function FrcAssistantPage({embedded=false,initialReview,onNewReview}:{embedded?:boolean;initialReview?:SoftwareReviewDraft;onNewReview?:()=>void}={}) {
  const navigate = useNavigate();
  const { allowed: canUseAssist, loading: accessLoading } = useG3AssistAccess();
  const [params,setParams]=useSearchParams();
  const selectedEvidence=params.get('evidence')?.split(',').filter(Boolean)??[];
  function clearEvidence(){setParams(current=>{const next=new URLSearchParams(current);next.delete('evidence');next.delete('generation');return next;},{replace:true});}
  const { language, pick } = useLocalization();const {control:seasonControl}=useSeasonControl();
  const { profile } = useMemberAuth();
  const [preview,setPreview]=useState<EvidencePreview|null>(null);
  const [draftRevision,setDraftRevision]=useState(initialReview?.draftRevision??0);
  async function saveReviewDraft(){if(!software||!question.trim())return;try{const revision=await saveSoftwareReviewDraft({selection:software,question,changes:changePaths,draftRevision});setDraftRevision(revision);setStatus(pick('Private review draft saved. Resume it on another device.','טיוטת ביקורת פרטית נשמרה. ניתן להמשיך במכשיר אחר.'));}catch(e){setStatus((e as Error).message);}}
  const [changePaths,setChangePaths]=useState<{path:string;status:string}[]>([]);
  const [software,setSoftware]=useState<SoftwareSelection|null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [historyMode, setHistoryMode] = useState<"active" | "archived">("active");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const [conversationTitle, setConversationTitle] = useState("");
  const [hasEarlier, setHasEarlier] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [question, setQuestion] = useState(()=>(params.get('question')??'').slice(0,6000));
  const [image, setImage] = useState<PendingImage | null>(null);
  const [attachmentKind, setAttachmentKind] = useState<"screenshot" | "robot_photo">("screenshot");
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [logDraft,setLogDraft]=useState<string|null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [issueContext,setIssueContext]=useState<IssueContext|null>(null);
  useEffect(()=>{if(params.get('reviewDraft')!=='1'||!profile||!software||!question.trim())return;try{sessionStorage.setItem(softwareReviewDraftKey(profile.id),JSON.stringify({selection:software,question,changes:changePaths}));}catch{/* The visible draft remains usable without storage. */}},[software,question,changePaths,profile?.id,params.get('reviewDraft')]);
  const endRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLTextAreaElement>(null);
  const [pendingRequest,setPendingRequest]=useState<string|null>(null);
  const requestRef=useRef<string|null>(null);
  const pendingKey=`g3-assist-pending-${profile?.id??'signed-out'}`;
  useEffect(()=>{const id=BUDGET_PILOT?sessionStorage.getItem(pendingKey):null;setPendingRequest(id);requestRef.current=id;return()=>{requestRef.current=null;};},[pendingKey]);
  function clearPending(){sessionStorage.removeItem(pendingKey);setPendingRequest(null);requestRef.current=null;}
  async function recoverRequest(){
    if(!pendingRequest||!profile)return;
    const recovering=pendingRequest;
    const {data,error}=await supabase.from('g3_assist_executions').select('state,result,deadline').eq('member_id',profile.id).eq('request_id',pendingRequest).maybeSingle();
    if(requestRef.current!==recovering)return;
    if(error||!data){setStatus(pick('Request status is unavailable. No new generation was started. Please check again.','מצב הבקשה אינו זמין. לא הופעלה יצירה חדשה. נסו לבדוק שוב.'));return;}
    if(data.state==='running'){setStatus(new Date(data.deadline).getTime()<Date.now()?pick('The request exceeded its time limit. Cancel it before starting another.','הבקשה חרגה מהזמן המותר. בטלו אותה לפני התחלת בקשה חדשה.'):pick('Your request is still running. Check again shortly.','הבקשה עדיין פעילה. בדקו שוב בקרוב.'));return;}
    const result=data.result?.body;
    if(result?.answer){
      if(result.conversationId){setConversationId(result.conversationId);sessionStorage.setItem(ACTIVE_CONVERSATION_KEY,result.conversationId);}
      const saved=result.conversationId?await supabase.from('ai_messages').select('id,role,content,attachment_name,created_at,citations,software_evidence').eq('conversation_id',result.conversationId).order('created_at',{ascending:false}).limit(MESSAGE_PAGE_SIZE):null;
      if(requestRef.current!==recovering)return;
      if(saved?.data?.length&&saved.data.some(m=>m.role==='assistant'&&(m.id===result.answerMessageId||m.content===result.answer)))setMessages([...saved.data].reverse() as ChatMessage[]);
      else setMessages(current=>{
        const next=current.filter(item=>item.id!==`recovered-${pendingRequest}`);
        if(result.originalQuestion && !(next[next.length-1]?.role==='user'&&next[next.length-1]?.content===result.originalQuestion))next.push({id:`question-${pendingRequest}`,role:'user',content:result.originalQuestion});
        return [...next,{id:`recovered-${pendingRequest}`,role:'assistant',content:result.answer,citations:result.citations??[],software_evidence:result.softwareEvidence??null}];
      });
      setSoftware(result.softwareContext??null);setQuestion('');setRemaining(result.usage?.remainingToday??null);
      setStatus(pick('Recovered the saved answer without generating again.','התשובה השמורה שוחזרה ללא יצירה נוספת.'));
    }
    else setStatus(result?.error??pick('This request has stopped. A call already sent to the provider may still be charged.','הבקשה נעצרה. קריאה שכבר נשלחה לספק עשויה עדיין להיות מחויבת.'));
    clearPending();setBusy(false);
  }
  async function cancelRequest(){if(!pendingRequest)return;const {data,error}=await supabase.rpc('cancel_g3_assist_execution',{p_request:pendingRequest});if(error||!data){setStatus(pick('Cancellation could not be confirmed. Check request status before trying again.','לא ניתן לאשר ביטול. בדקו את מצב הבקשה לפני ניסיון נוסף.'));return;}if(data==='completed'||data==='failed'){await recoverRequest();return;}clearPending();setBusy(false);setStatus(pick('Request cancelled. No further paid steps will start; a call already in progress may still be charged.','הבקשה בוטלה. לא יתחילו שלבים נוספים בתשלום; קריאה שכבר פעילה עשויה עדיין להיות מחויבת.'));}

  const filteredConversations = useMemo(() => {
    const term = historySearch.trim().toLocaleLowerCase();
    return term ? conversations.filter((item) => item.title.toLocaleLowerCase().includes(term)) : conversations;
  }, [conversations, historySearch]);
  const activeConversation = useMemo(() => conversations.find((item) => item.id === conversationId) ?? null, [conversations, conversationId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages.length, busy]);
  useEffect(() => { if (!historyOpen) questionRef.current?.focus(); }, [historyOpen]);

  async function refreshHistory(mode: "active" | "archived" = historyMode) {
    if (!profile) return;
    setHistoryLoading(true);
    const { data, error } = await supabase.from("ai_conversations").select("id,title,updated_at,created_at,ai_messages(count)").eq("member_id", profile.id).eq("archived", mode === "archived").order("updated_at", { ascending: false }).limit(60);
    if (error) setStatus(error.message);
    else setConversations((data??[]).map((item:any)=>({id:item.id,title:item.title,updated_at:item.updated_at,created_at:item.created_at,message_count:Number(item.ai_messages?.[0]?.count??0)})).filter(item=>item.message_count>0));
    setHistoryLoading(false);
  }

  async function loadConversation(id: string, shouldCloseHistory = true) {
    setConversationLoading(true);
    setStatus("");
    const { data, error, count } = await supabase.from("ai_messages").select("id,role,content,attachment_name,created_at,citations,software_evidence", { count: "exact" }).eq("conversation_id", id).order("created_at", { ascending: false }).limit(MESSAGE_PAGE_SIZE);
    if (error) { setStatus(error.message); setConversationLoading(false); return; }
    if (!data?.length) {
      setStatus(pick("This conversation has no saved messages and cannot be reopened.", "לשיחה זו אין הודעות שמורות ולא ניתן לפתוח אותה מחדש."));
      setConversationLoading(false);
      await refreshHistory();
      return;
    }
    const context=await supabase.from('ai_conversations').select('software_context').eq('id',id).maybeSingle();
    if(context.error){setStatus(pick('Could not load conversation code context. Try again.','לא ניתן לטעון את הקשר הקוד של השיחה. נסו שוב.'));setConversationLoading(false);return;}
    setPreview(null);setChangePaths([]);setSoftware(context.data?.software_context??null);
    setConversationId(id);
    setMessages(((data ?? []) as ChatMessage[]).reverse());
    setHasEarlier((count ?? 0) > (data?.length ?? 0));
    sessionStorage.setItem(ACTIVE_CONVERSATION_KEY, id);
    setStatus("");
    if (shouldCloseHistory) closeHistory();
    setConversationLoading(false);
  }

  async function loadEarlier() {
    if (!conversationId || !messages[0]?.created_at || loadingEarlier) return;
    setLoadingEarlier(true);
    const { data, error } = await supabase.from("ai_messages").select("id,role,content,attachment_name,created_at,citations,software_evidence").eq("conversation_id", conversationId).lt("created_at", messages[0].created_at).order("created_at", { ascending: false }).limit(MESSAGE_PAGE_SIZE);
    if (error) setStatus(error.message);
    else {
      const earlier = ((data ?? []) as ChatMessage[]).reverse();
      setMessages((current) => [...earlier, ...current]);
      setHasEarlier(earlier.length === MESSAGE_PAGE_SIZE);
    }
    setLoadingEarlier(false);
  }

  function startNewConversation() {
    if(embedded&&onNewReview){onNewReview();return;}
    clearEvidence();setPreview(null);setChangePaths([]);setSoftware(null);setParams(current=>{const next=new URLSearchParams(current);next.delete('reviewDraft');next.delete('conversation');next.delete('history');return next;},{replace:true});
    sessionStorage.removeItem(ACTIVE_CONVERSATION_KEY);
    setConversationId(null); setMessages([]); setQuestion(""); setImage(null); setPrivacyConfirmed(false); setRemaining(null); setStatus(""); setHistoryOpen(false); setHistoryMode("active"); void refreshHistory("active");
    window.setTimeout(() => questionRef.current?.focus(), 0);
  }

  function closeHistory() {
    setHistoryOpen(false);
    if (historyMode === "archived") {
      setHistoryMode("active");
      void refreshHistory("active");
    }
  }

  async function archiveConversation(id: string) {
    const { error } = await supabase.from("ai_conversations").update({ archived: true }).eq("id", id);
    if (error) { setStatus(error.message); return; }
    if (conversationId === id) startNewConversation();
    await refreshHistory();
  }

  async function restoreConversation(id: string) {
    const { error } = await supabase.from("ai_conversations").update({ archived: false, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) { setStatus(error.message); return; }
    await refreshHistory();
  }

  function beginRenameConversation(conversation: ConversationSummary) {
    setEditingConversationId(conversation.id);
    setConversationTitle(conversation.title);
  }

  async function renameConversation(event: FormEvent, id: string) {
    event.preventDefault();
    const title = conversationTitle.trim();
    if (!title) return;
    const { error } = await supabase.from("ai_conversations").update({ title, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) { setStatus(error.message); return; }
    setEditingConversationId(null);
    setConversationTitle("");
    await refreshHistory();
  }

  async function deleteConversation(id: string, title: string) {
    if (!window.confirm(pick(`Permanently delete “${title}” and all its messages? This cannot be undone.`, `למחוק לצמיתות את „${title}” ואת כל ההודעות? לא ניתן לבטל פעולה זו.`))) return;
    const { error } = await supabase.from("ai_conversations").delete().eq("id", id);
    if (error) { setStatus(error.message); return; }
    if (conversationId === id) startNewConversation();
    await refreshHistory();
  }

  useEffect(() => {
    if (!profile) return;
    void refreshHistory();
    if(initialReview){setSoftware(initialReview.selection);setQuestion(initialReview.question);setChangePaths(initialReview.changes??[]);setPreview(initialReview.preview??null);return;}
    if(params.get('history')==='1'){setHistoryOpen(true);return;}
    if(params.get('reviewDraft')==='1'){void loadSoftwareReviewDraft(profile.id).then(draft=>{if(!draft)throw Error(pick('No saved review draft. Start a new review.','אין טיוטת ביקורת שמורה. התחילו ביקורת חדשה.'));setSoftware(draft.selection);setQuestion(draft.question);setChangePaths(draft.changes??[]);setDraftRevision(draft.draftRevision??0);}).catch(e=>setStatus((e as Error).message));return;}
    if(params.get('logDraft')){try{setLogDraft(readLogAssistDraft(sessionStorage.getItem(logAssistKey(profile.id))));}catch{setStatus(pick('Local log draft unavailable. Return to log inspection.','טיוטת הלוג אינה זמינה. חזרו לבדיקת הלוג.'));}return;}
    const requested=params.get('conversation');if(requested&&/^[0-9a-f-]{36}$/i.test(requested)){void loadConversation(requested,false);return;}
    const activeId = sessionStorage.getItem(ACTIVE_CONVERSATION_KEY);
    if (activeId&&!params.get('robotRepository')) void loadConversation(activeId, false);
  }, [profile?.id]);
  useEffect(() => { if (historyOpen) void refreshHistory(historyMode); }, [historyMode]);
  useEffect(()=>{const issueId=params.get("issue");if(!issueId){setIssueContext(null);return;}void supabase.from("robot_issues").select("id,issue_number,title,subsystem,severity,status").eq("id",issueId).maybeSingle().then(({data})=>setIssueContext(data as IssueContext|null));},[params]);

  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 4 * 1024 * 1024) { setStatus(pick("Use a JPG, PNG, or WebP image smaller than 4 MB.", "יש להשתמש בתמונת JPG, PNG או WebP שקטנה מ־4MB.")); return; }
    const reader = new FileReader();
    reader.onload = () => { const preview = String(reader.result); setImage({ name: file.name, mimeType: file.type, data: preview.split(",")[1] ?? "", preview }); setPrivacyConfirmed(false); setStatus(""); };
    reader.readAsDataURL(file);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const raw=question.trim();
    const kickoff=params.get("season")==="2027"&&!software&&!params.get("robotRepository");
    const clean=software||params.get("robotRepository")?raw:kickoff&&raw&&!/\b20\d\d\b/.test(raw)?"FRC 2027 · "+raw:scopeQuestion(raw,seasonControl?.planning_year??2027);
    if(!software&&!params.get("robotRepository")&&/\b2027\b|biocore/i.test(clean)&&!seasonControl?.released){
      setStatus(pick("The 2027 game is not activated. Check FIRST before relying on any rule.","המשחק לשנת 2027 טרם הופעל. בדקו באתר FIRST לפני שמסתמכים על חוק."));return
    }
    if ((!clean && !image) || busy || !canUseAssist || (BUDGET_PILOT&&pendingRequest)) return;
    if (image && !privacyConfirmed) { setStatus(pick("Confirm the image contains no people or personal student information.", "יש לאשר שאין בתמונה אנשים או מידע אישי על תלמידים.")); return; }
    setBusy(true); setStatus("");
    let requestSoftware=software;
    const repository=params.get('robotRepository');
    const requiredRevision=params.get('robotRevision');
    const signature=reviewSignature(clean,requestSoftware);
    if((repository||requestSoftware)&&preview?.signature!==signature){
      setPreview(null);setStatus(pick('Preparing actual code evidence…','מכין ראיות קוד מקוריות…'));
      try{
        if(!requestSoftware||requestSoftware.automatic&&!requestSoftware.base){
          if(conversationId&&!requestSoftware)throw Error(pick('Start a new conversation to attach code.','פתחו שיחה חדשה לצירוף קוד.'));
          const selected=await supabase.functions.invoke('frc-assistant',{body:{action:'select-software',repository:requestSoftware?.repository??repository,ref:requestSoftware?.revision??requiredRevision??undefined,question:clean}});
          if(selected.error||selected.data?.error)throw Error(selected.data?.error??pick('Could not retrieve code. Check access and retry; no AI answer was started.','לא ניתן לקרוא קוד. בדקו הרשאות ונסו שוב; לא הופעלה תשובת AI.'));
          requestSoftware={...selected.data,mode:requestSoftware?.mode??'explain'} as SoftwareSelection;
        }
        const result=await supabase.functions.invoke('frc-assistant',{body:{action:'preview-software',software:requestSoftware,question:clean}});
        if(result.error||result.data?.error){let reason=result.data?.error;if(result.error&&'context'in result.error){try{reason=(await (result.error.context as Response).clone().json()).error;}catch{}}throw Error(reason??pick('Could not prepare code evidence. No generic answer was generated.','לא ניתן להכין ראיות קוד. לא נוצרה תשובה כללית.'));}
        setSoftware(requestSoftware);setPreview({signature:reviewSignature(clean,requestSoftware),selection:result.data.selection,rows:result.data.rows});setStatus(pick('Inspect the evidence below, then choose Run review.','בדקו את הראיות להלן ולחצו הפעלת ביקורת.'));
      }catch(error){setStatus((error as Error).message);}
      setBusy(false);return;
    }
    if(params.get('reviewDraft')==='1'&&!requestSoftware){setStatus(pick('Return to Robot Software to prepare the missing code draft.','חזרו לתוכנת הרובוט להכנת טיוטת הקוד החסרה.'));setBusy(false);return;}
    setPreview(null);
    const optimistic: ChatMessage = { id: `pending-${Date.now()}`, role: "user", content: clean || pick("Analyze this image in an FRC context.", "נתחו את התמונה בהקשר של FRC."), attachment_name: image?.name, created_at: new Date().toISOString() };
    setMessages((current) => [...current, optimistic]); setQuestion("");
    const pendingImage = image; setImage(null); setPrivacyConfirmed(false);
    const requestId=crypto.randomUUID();
    if(BUDGET_PILOT){requestRef.current=requestId;sessionStorage.setItem(pendingKey,requestId);setPendingRequest(requestId);}
    let outcome;
    try{outcome=await supabase.functions.invoke("frc-assistant", { body: { requestId, conversationId, software:requestSoftware, repository:requestSoftware?.repository??repository, message: clean, language, evidence:params.get("evidence")&&params.get("generation")?{generation:params.get("generation"),ids:params.get("evidence")!.split(",").map(Number)}:null, contextIssueId:issueContext?.id??null, attachmentKind: pendingImage ? attachmentKind : null, privacyConfirmed: Boolean(pendingImage), image: pendingImage ? { name: pendingImage.name, mimeType: pendingImage.mimeType, data: pendingImage.data } : null } });}
    catch{if(!BUDGET_PILOT||requestRef.current===requestId){setBusy(false);setStatus(BUDGET_PILOT?pick('Connection interrupted. Check request status before submitting another question.','החיבור נותק. בדקו את מצב הבקשה לפני שליחת שאלה נוספת.'):pick('Connection interrupted. Check conversation history for a saved answer before trying again.','החיבור נותק. בדקו בהיסטוריית השיחות אם נשמרה תשובה לפני ניסיון נוסף.'));}return;}
    if(BUDGET_PILOT&&requestRef.current!==requestId)return;
    const {data,error}=outcome;
    let functionError = data?.error || "",functionCode=data?.code;
    if (error && "context" in error) { try { const details = await (error as { context: Response }).context.clone().json(); functionError = details?.error || functionError; functionCode=details?.code; } catch { /* Use SDK message. */ } }
    if (error || data?.error) { if(BUDGET_PILOT&&["UNSUPPORTED_CODE_CITATION","UNSUPPORTED_CITATION"].includes(functionCode))clearPending(); setMessages((current) => current.filter((item) => item.id !== optimistic.id)); setQuestion(clean); setImage(pendingImage); setPrivacyConfirmed(Boolean(pendingImage)); setStatus(functionError || error?.message || pick("G3 Assist is unavailable.", "G3 Assist אינו זמין כרגע.")); setBusy(false); return; }
    if(BUDGET_PILOT)clearPending();
    if(profile&&params.get('reviewDraft')==='1'&&data.historySaved!==false){
      try{sessionStorage.removeItem(softwareReviewDraftKey(profile.id));}catch{/* Cloud history remains authoritative. */}
      // Draft housekeeping must never hide an answer that has already been saved.
      try{const cleanup=await supabase.rpc('clear_software_review_draft',{p_revision:draftRevision});if(cleanup.error)throw cleanup.error;}
      catch{setStatus(pick('Your review was saved. The draft could not be cleared; you can discard it later.','הביקורת נשמרה. לא ניתן לנקות את הטיוטה; אפשר לבטל אותה מאוחר יותר.'));}
      setParams({...(embedded?{view:'code'}:{}),from:'software',conversation:data.conversationId},{replace:true});
    }
    setSoftware(data.softwareContext??requestSoftware);
    setConversationId(data.conversationId); sessionStorage.setItem(ACTIVE_CONVERSATION_KEY, data.conversationId); setRemaining(data.usage?.remainingToday ?? null);
    setMessages((current) => [...current, { id: data.answerMessageId??`answer-${Date.now()}`, role: "assistant", content: data.answer, citations:data.citations??[], software_evidence:data.softwareEvidence??null, created_at: new Date().toISOString() }]); setBusy(false);
    if(data.historySaved===false)setStatus(pick('The answer was generated but conversation history could not be saved. Keep this result open; do not pay for another review.','התשובה נוצרה אך היסטוריית השיחה לא נשמרה. השאירו את התוצאה פתוחה; אין צורך לשלם על ביקורת נוספת.'));
    await refreshHistory();
  }

  async function saveKnowledge(message:ChatMessage){if(!profile||privateRobotContext(software?.repository))return;const answerIndex=messages.findIndex(item=>item.id===message.id);const questionMessage=answerIndex>0?[...messages.slice(0,answerIndex)].reverse().find(item=>item.role==="user"):null;const originalQuestion=questionMessage?.content?.trim()||pick("FRC troubleshooting question","שאלת פתרון תקלות FRC");const title=originalQuestion.split("\n").find(line=>line.trim())?.replace(/^#+\s*/,"").slice(0,160)||pick("G3 Assist solution","פתרון G3 Assist");const sources=message.citations?.length?`\n\n## ${pick("Sources","מקורות")}\n${message.citations.map(source=>`- [${source.title}](${source.url})`).join("\n")}`:"";const content=`## ${pick("Original question","השאלה המקורית")}\n${originalQuestion}\n\n## ${pick("G3 Assist answer","תשובת G3 Assist")}\n${message.content}${sources}`;const summary=`${pick("Question","שאלה")}: ${originalQuestion}\n\n${message.content.slice(0,280)}`.slice(0,650);const {error}=await supabase.from("frc_knowledge_articles").insert({title,content,summary,subsystem:issueContext?.subsystem??"general",source_type:"assistant",related_issue_id:issueContext?.id??null,created_by:profile.id});setStatus(error?.message??pick("Saved as a complete question-and-answer article in the G3 knowledge library.","נשמר כמאמר מלא של שאלה ותשובה בספריית הידע של G3."));}
  async function createIssue(message:ChatMessage){if(!profile||privateRobotContext(software?.repository))return;const title=message.content.split("\n").find(line=>line.trim())?.replace(/^#+\s*/,"").slice(0,150)||pick("Issue from G3 Assist","תקלה מ-G3 Assist");const {data,error}=await supabase.from("robot_issues").insert({title,description:message.content.slice(0,4800),subsystem:issueContext?.subsystem??"other",severity:"medium",discovered_context:"workshop",reporter_id:profile.id}).select("id").single();if(error||!data){setStatus(error?.message??pick("Issue could not be created.","לא ניתן ליצור תקלה."));return;}navigate(`/robot-issues?issue=${data.id}`);}
  function createTaskDraft(message:ChatMessage){if(!profile||privateRobotContext(software?.repository))return;if(!/^[0-9a-f-]{36}$/i.test(message.id)){setStatus(pick('Reopen this saved conversation before creating a task. The answer must be saved first.','פתחו מחדש את השיחה השמורה לפני יצירת משימה. יש לשמור את התשובה תחילה.'));return;}try{const key=assistDraftKey(profile.id);if(sessionStorage.getItem(key)){setStatus(pick('A task draft already exists. Open Projects to finish or discard it first.','כבר קיימת טיוטת משימה. פתחו פרויקטים כדי להשלים או לבטל אותה תחילה.'));return;}const i=messages.findIndex(m=>m.id===message.id),question=[...messages.slice(0,i)].reverse().find(m=>m.role==='user')?.content??'G3 Assist decision';sessionStorage.setItem(key,JSON.stringify({version:1,member:profile.id,message:message.id,request:crypto.randomUUID(),title:question.slice(0,150)}));navigate('/projects?assistantDraft=1');}catch{setStatus(pick('Could not save the task draft on this device.','לא ניתן לשמור טיוטת משימה במכשיר זה.'));}}

  return <section className={`assistant-page${embedded?' is-embedded-review':''}`}>{!embedded&&(params.get('from')==='software'||params.get('robotRepository'))&&<button className="hub-button" onClick={()=>navigate('/engineering?view=code')}>{pick('← Robot Software','תוכנת הרובוט ←')}</button>}
    {params.get('logDraft')&&<button className="hub-button" onClick={()=>navigate('/engineering?view=logs')}>{pick('← Back to this run','חזרה לריצה זו ←')}</button>}{logDraft&&<section className="log-assist-draft"><div><strong>{pick('Review selected robot-log evidence','בדיקת ראיות נבחרות מלוג הרובוט')}</strong><p>{pick('Nothing has been sent. Loading places this excerpt in a new question. Sending then shares it with Gemini and saves it in your conversation history. The raw file is not uploaded.','דבר לא נשלח. טעינה מציבה את הקטע בשאלה חדשה. שליחה תשתף אותו עם Gemini ותשמור אותו בהיסטוריית השיחה. הקובץ הגולמי אינו מועלה.')}</p><details><summary>{pick('Inspect the exact excerpt','בדיקת הקטע המדויק')}</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{logDraft}</pre></details><button disabled={busy||!!pendingRequest||!!question||!!conversationId} onClick={()=>{setQuestion(logDraft);try{if(profile)sessionStorage.removeItem(logAssistKey(profile.id));}catch{}setLogDraft(null);}}>{pick('Load into new question','טעינה לשאלה חדשה')}</button><button disabled={busy} onClick={()=>{try{if(profile)sessionStorage.removeItem(logAssistKey(profile.id));}catch{}setLogDraft(null);}}>{pick('Discard local draft','ביטול טיוטה מקומית')}</button></div></section>}
    <header className="assistant-header">
      <button className="assistant-back" type="button" onClick={() => navigate(-1)} aria-label={pick("Back", "חזרה")}>‹</button>
      <div className="assistant-identity"><div className="assistant-avatar assistant-avatar-large" aria-hidden="true"><img src="/g3-assistant.png" alt="" /><span>✦</span></div><div><div className="hub-eyebrow">G3 6740 · FRC</div>{embedded?<h3>{pick("Code review","ביקורת קוד")}</h3>:<h1>G3 Assist</h1>}<p>{pick("Workshop-ready help for robot, code, electrical and strategy questions.", "עזרה מוכנה לסדנה בשאלות רובוט, תוכנה, אלקטרוניקה ואסטרטגיה.")}</p></div></div>
      <div className="assistant-header-actions"><button type="button" onClick={() => { setHistoryOpen(true); void refreshHistory(); }}><span aria-hidden="true">◷</span>{pick("History", "היסטוריה")}</button><button type="button" onClick={startNewConversation}><span aria-hidden="true">＋</span>{pick("New", "חדש")}</button></div>
    </header>
    <section className="assistant-safety" aria-label={pick("AI safety notice", "הודעת בטיחות לבינה מלאכותית")}><b>{pick("Verify before you build.", "בדקו לפני שבונים.")}</b><span>{pick("AI can be wrong. Confirm rules in the current FIRST manual and perform physical work with appropriate mentor supervision.", "בינה מלאכותית עלולה לטעות. יש לאמת חוקים במדריך FIRST העדכני ולבצע עבודה פיזית בהשגחת מנטור מתאימה.")}</span></section>
    {issueContext?<section className="assistant-context-card"><span>G3-{issueContext.issue_number}</span><div><strong>{pick("Working from robot issue context","עבודה מתוך הקשר של תקלה ברובוט")}</strong><small>{issueContext.title} · {issueContext.subsystem} · {issueContext.severity}</small></div><button onClick={()=>navigate(`/robot-issues?issue=${issueContext.id}`)}>{pick("Open issue","פתיחת תקלה")}</button></section>:null}
    {conversationId && activeConversation ? <section className="assistant-active-conversation" aria-label={pick("Active conversation", "שיחה פעילה")}><span>{pick("Continuing conversation", "ממשיכים שיחה")}</span><strong>{activeConversation.title}</strong><small>{pick(`${activeConversation.message_count} saved messages · Your next message continues this conversation`, `${activeConversation.message_count} הודעות שמורות · ההודעה הבאה תמשיך את השיחה`)}</small></section> : null}
    <section className={`assistant-chat${messages.length===0?" is-empty":""}`} aria-live="polite">
      {conversationLoading ? <div className="assistant-conversation-loading" role="status"><span aria-hidden="true">✦</span><b>{pick("Opening conversation…", "פותח את השיחה…")}</b><small>{pick("Loading its saved messages", "טוען את ההודעות השמורות")}</small></div> : messages.length === 0 ? (software||params.get('robotRepository')?<section className="software-context"><h2>{pick('Review repository code','ביקורת קוד מהמאגר')}</h2><p>{pick('Prepare the evidence below, inspect the scope, then run the review.','הכינו את הראיות להלן, בדקו את התחום והפעילו ביקורת.')}</p></section>:<div className="assistant-welcome"><span className="assistant-spark">✦</span><h2>{pick("How can G3 Assist help?", "על מה אתם עובדים?")}</h2><p>{params.get("robotRepository") ? pick("Ask about this repository below. G3 Assist reads source files before answering.", "שאלו למטה על המאגר הזה. G3 Assist קורא קבצי מקור לפני מתן תשובה.") : pick("Ask below. For software help, choose robot code before sending your question.", "שאלו למטה. לעזרה בתוכנה, בחרו קוד רובוט לפני שליחת השאלה.")}</p><div>{(BUDGET_PILOT?suggestions.slice(0,5):suggestions).map(([en, he]) => <button key={en} disabled={!canUseAssist} type="button" onClick={() => setQuestion(pick(en, he))}>{pick(en, he)} <span>→</span></button>)}</div>{conversations.length > 0 ? <button className="assistant-recent" type="button" onClick={() => setHistoryOpen(true)}><span aria-hidden="true">◷</span><span><b>{pick("Recent conversations", "שיחות אחרונות")}</b><small>{pick(`${conversations.length} saved conversations`, `${conversations.length} שיחות שמורות`)}</small></span><strong aria-hidden="true">›</strong></button> : null}</div>) : <>{hasEarlier ? <button className="assistant-load-earlier" type="button" onClick={() => void loadEarlier()} disabled={loadingEarlier}>{loadingEarlier ? pick("Loading…", "טוען…") : pick("Load earlier messages", "טעינת הודעות קודמות")}</button> : null}{messages.map((message) => <article key={message.id} className={`assistant-message is-${message.role}`}><div className="assistant-message-label">{message.role === "assistant" ? "G3 Assist" : pick("You", "אתם")}</div>{message.attachment_name ? <small>▧ {message.attachment_name}</small> : null}{message.role==="assistant"?<AssistAnswer text={message.content}/>:<div>{message.content}</div>}{message.role==="assistant"?<>{message.software_evidence&&<><SavedSoftwareEvidence evidence={message.software_evidence}/><SoftwareFindings message={message.id} evidence={message.software_evidence}/></>} {message.citations?.length?<details className="assistant-citations"><summary>{pick("Evidence & sources","ראיות ומקורות")} · {message.citations.length}</summary>{message.citations.map(source=><a href={source.url} target="_blank" rel="noreferrer" key={source.url}>{source.title} ↗</a>)}</details>:null}{privateRobotContext(software?.repository)&&<ReviewedSoftwareTask message={message.id}/>} {!privateRobotContext(software?.repository)&&<footer className="assistant-answer-actions"><button onClick={()=>void saveKnowledge(message)}>{pick("Save knowledge","שמירת ידע")}</button><button onClick={()=>void createIssue(message)}>{pick("Create issue","יצירת תקלה")}</button><button onClick={()=>createTaskDraft(message)}>{pick("Create task","יצירת משימה")}</button></footer>}{software&&!privateRobotContext(software.repository)&&<SoftwareReviewHandoff answer={message.content} context={software} citations={message.citations??[]}/>}</>:null}</article>)}</>}
      {busy ? <div className="assistant-thinking"><span></span><span></span><span></span>{pick("Working through it…", "בודק את הנושא…")}</div> : null}<div ref={endRef} />
    </section>
    {!canUseAssist ? <section className="assistant-safety" role="status"><b>{accessLoading ? pick("Checking G3 Assist access…", "בודק הרשאת גישה ל-G3 Assist…") : pick("Paid AI access is not enabled for your role.", "גישה לבינה מלאכותית בתשלום אינה מופעלת לתפקיד שלכם.")}</b><span>{pick("An administrator can enable access in Roles & permissions. Your saved conversations remain available.", "מנהל יכול להפעיל גישה במסך תפקידים והרשאות. השיחות השמורות שלכם נשארות זמינות.")}</span></section> : null}
    {BUDGET_PILOT&&pendingRequest?<section className="assistant-active-conversation" aria-label={pick("Request recovery","שחזור בקשה")}><p>{pick("A request is recorded. Check its status or cancel before sending another.","קיימת בקשה מתועדת. בדקו את מצבה או בטלו לפני שליחת בקשה נוספת.")}</p><button type="button" onClick={()=>void recoverRequest()}>{pick("Check request","בדיקת בקשה")}</button><button type="button" onClick={()=>void cancelRequest()}>{pick("Cancel request","ביטול בקשה")}</button></section>:null}
    {params.get("season")==="2027"&&<p role="status">BIOCORE 2027 · {seasonControl?.released?pick("Verify the source, revision and rule before acting. AI advice is interpretation.","בדקו מקור, גרסה ומספר חוק. המלצת העוזר היא פרשנות."):pick("Waiting for official materials and activation.","בהמתנה לחומרים רשמיים ולהפעלה.")}</p>}
    <fieldset disabled={!canUseAssist} style={{border:0,padding:0,margin:0,minWidth:0}} aria-label={pick("Ask G3 Assist", "שאלו את G3 Assist")}><form className="assistant-composer" onSubmit={send}>
    {BUDGET_PILOT&&<SoftwareMentorContext value={software} onChange={value=>{setPreview(null);setSoftware(value);if(value)questionRef.current?.focus();}} locked={!canUseAssist||busy||conversationLoading||!!conversationId||!!pendingRequest}/>}
    {!!changePaths.length&&software&&!conversationId&&<details className="software-change-files"><summary>{pick('Changed source files · choose up to 12 for this review','קבצי מקור שהשתנו · בחרו עד 12 לביקורת זו')} ({changePaths.length})</summary><p>{pick('Supported source files only. Renames appear as removed/added; excluded files are outside this comparison.','קבצי מקור נתמכים בלבד. שינויי שם מוצגים כהסרה והוספה; קבצים מסוננים מחוץ להשוואה.')}</p>{changePaths.map(c=><label key={c.path}><input type="checkbox" checked={software.paths.includes(c.path)} disabled={busy||(!software.paths.includes(c.path)&&software.paths.length>=12)} onChange={e=>{setPreview(null);setSoftware({...software,paths:e.target.checked?[...software.paths,c.path]:software.paths.filter(p=>p!==c.path)});}}/><span dir="ltr">{c.path}</span> · {c.status}</label>)}</details>}
    {preview&&preview.signature===reviewSignature(question,software)&&<SoftwareEvidencePreview preview={preview}/>}
    {software&&!conversationId&&<button type="button" disabled={busy||!question.trim()} onClick={()=>void saveReviewDraft()}>{pick('Save private draft','שמירת טיוטה פרטית')}</button>}

      <label className="assistant-question-label" htmlFor="assist-question">{software?pick("Review question","שאלת הביקורת"):pick("Your question","השאלה שלכם")}</label>
      {image ? <div className="assistant-attachment"><img src={image.preview} alt={pick("Selected attachment preview", "תצוגה מקדימה של הקובץ")} /><div><b>{image.name}</b><select value={attachmentKind} onChange={(e) => setAttachmentKind(e.target.value as "screenshot" | "robot_photo")}><option value="screenshot">{pick("Code/log screenshot", "צילום מסך של קוד או לוג")}</option><option value="robot_photo">{pick("Robot/component photo", "תמונת רובוט או רכיב")}</option></select><label><input type="checkbox" checked={privacyConfirmed} onChange={(e) => setPrivacyConfirmed(e.target.checked)} />{pick("I confirm there are no people, faces, names or personal student data in this image.", "אני מאשר/ת שאין בתמונה אנשים, פנים, שמות או מידע אישי על תלמידים.")}</label></div><button type="button" onClick={() => { setImage(null); setPrivacyConfirmed(false); }} aria-label={pick("Remove image", "הסרת תמונה")}>×</button></div> : null}
        {selectedEvidence.length>0&&<div className="assistant-evidence-context" role="status"><span>{pick(`${selectedEvidence.length} source passage(s) selected from FRC knowledge. The server checks your access and the source revision before using them.`,`${selectedEvidence.length} קטעי מקור נבחרו מתוך ידע FRC. השרת בודק הרשאה וגרסת מקור לפני השימוש.`)}</span><button type="button" disabled={busy} onClick={clearEvidence}>{pick('Remove selected evidence','הסרת המקורות הנבחרים')}</button></div>}
        {status ? <div className="assistant-error" role="alert">{status}</div> : null}
      <div className="assistant-compose-row"><textarea disabled={busy} id="assist-question" ref={questionRef} rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={pick("Ask G3 Assist about the robot, code, electrical or strategy…", "שאלו את G3 Assist על הרובוט, תוכנה, אלקטרוניקה או אסטרטגיה…")} aria-label={pick("Message G3 Assist", "שליחת הודעה ל-G3 Assist")} /><div className="assistant-compose-actions">{!BUDGET_PILOT?<label className="assistant-upload" title={pick("Attach image", "צירוף תמונה")}><input type="file" accept="image/jpeg,image/png,image/webp" disabled={BUDGET_PILOT} onChange={chooseImage} /><span aria-hidden="true">＋</span></label>:null}<button className="assistant-send" type="submit" disabled={busy || (BUDGET_PILOT&&Boolean(pendingRequest)) || (!question.trim() && !image)}>{software||params.get('robotRepository')?(preview?.signature===reviewSignature(question,software)?pick('Run review','הפעלת ביקורת'):pick('Prepare evidence','הכנת ראיות')):pick('Send','שליחה')} <span aria-hidden="true">↑</span></button></div></div>
      <footer>{BUDGET_PILOT?<span>{pick("Questions and source code are supported; image analysis is not enabled.", "ניתן לשאול שאלות ולנתח קוד מקור; ניתוח תמונות אינו זמין.")}</span>:null}<span>{pick("Do not upload faces, attendance or personal student data.", "אין להעלות פנים, נוכחות או מידע אישי על תלמידים.")}</span>{remaining !== null ? <b>{pick(`${remaining} questions remain under the daily count limit. Spending limits also apply.`, `${remaining} שאלות נותרו במכסה היומית. חלות גם מגבלות תקציב.`)}</b> : null}</footer>
    </form></fieldset>
    {historyOpen ? <div className="assistant-history-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeHistory(); }}>
      <section className="assistant-history" role="dialog" aria-modal="true" aria-labelledby="assistant-history-title">
        <header><div><div className="hub-eyebrow">G3 Assist</div><h2 id="assistant-history-title">{pick("Conversation history", "היסטוריית שיחות")}</h2></div><button type="button" onClick={closeHistory} aria-label={pick("Close history", "סגירת היסטוריה")}>×</button></header>
        <button className="assistant-new-chat" type="button" onClick={startNewConversation}><span>＋</span>{pick("Start a new conversation", "התחלת שיחה חדשה")}</button>
        <div className="assistant-history-mode" role="group" aria-label={pick("Conversation status", "מצב השיחות")}><button className={historyMode === "active" ? "is-active" : ""} type="button" onClick={() => setHistoryMode("active")}>{pick("Active", "פעילות")}</button><button className={historyMode === "archived" ? "is-active" : ""} type="button" onClick={() => setHistoryMode("archived")}>{pick("Archived", "בארכיון")}</button></div>
        <label className="assistant-history-search"><span aria-hidden="true">⌕</span><input value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} placeholder={pick("Search conversations", "חיפוש בשיחות")} aria-label={pick("Search conversations", "חיפוש בשיחות")} /></label>
        <div className="assistant-history-list">{historyLoading ? <p>{pick("Loading conversations…", "טוען שיחות…")}</p> : filteredConversations.length === 0 ? <p>{pick("No saved conversations yet.", "אין עדיין שיחות שמורות.")}</p> : filteredConversations.map((conversation) => <article className={conversation.id === conversationId ? "is-active" : ""} key={conversation.id}>
          {editingConversationId === conversation.id ? <form className="assistant-conversation-rename" onSubmit={(event) => void renameConversation(event, conversation.id)}><label>{pick("Conversation name", "שם השיחה")}<input autoFocus required maxLength={120} value={conversationTitle} onChange={(event) => setConversationTitle(event.target.value)} /></label><div><button type="button" onClick={() => setEditingConversationId(null)}>{pick("Cancel", "ביטול")}</button><button className="primary" type="submit">{pick("Save", "שמירה")}</button></div></form> : <>
            <button type="button" disabled={conversationLoading} onClick={() => void loadConversation(conversation.id)}><span aria-hidden="true">✦</span><span><b>{conversation.title}</b><small>{new Intl.DateTimeFormat(language === "he" ? "he-IL" : "en-IL", { dateStyle: "medium" }).format(new Date(conversation.updated_at))} · {pick(`${conversation.message_count} messages`, `${conversation.message_count} הודעות`)}</small></span><strong aria-hidden="true">›</strong></button>
            <div className="assistant-conversation-actions"><button type="button" onClick={() => beginRenameConversation(conversation)} aria-label={pick(`Rename ${conversation.title}`, `שינוי שם ${conversation.title}`)}>✎</button>{historyMode === "active" ? <button type="button" onClick={() => void archiveConversation(conversation.id)} aria-label={pick(`Archive ${conversation.title}`, `העברת ${conversation.title} לארכיון`)}>⌄</button> : <button type="button" onClick={() => void restoreConversation(conversation.id)} aria-label={pick(`Restore ${conversation.title}`, `שחזור ${conversation.title}`)}>↥</button>}<button className="danger" type="button" onClick={() => void deleteConversation(conversation.id, conversation.title)} aria-label={pick(`Delete ${conversation.title}`, `מחיקת ${conversation.title}`)}>×</button></div>
          </>}
        </article>)}</div>
      </section>
    </div> : null}
  </section>;
}
