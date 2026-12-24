import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  CheckCircle2,
  ExternalLink,
  Flag,
  Image as ImageIcon,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Mic,
  MoreVertical,
  Reply,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  SmilePlus,
  Square,
  Tag,
  Volume2,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressAndUploadImage, uploadMediaFile } from '../lib/imageUploader';
import { detectChatSafetyRisk, type ChatSafetyFinding } from '../lib/privacySafety';
import { formatCurrency, formatRelativeTime } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import { BLUEPRINT_LIMITS, type ChatMessage, type Listing, type UserPublic } from '../types/marketplace';
import {
  PresenceStatusBadge,
  ProfileAvatar,
  evaluateLivePresence,
} from './ProfileMediaVisuals';

interface ChatWorkspaceProps {
  initialConversationId?: string | null;
  onOpenListing?: (listing: Listing) => void;
  onViewProfile?: (target: { userId: string; displayName?: string }) => void;
}

const BUYER_QUICK_REPLIES = [
  'Is this still available?',
  'What is your best final price?',
  'Can I inspect it today?',
  'Please share a safe public meetup landmark.',
] as const;

const SELLER_QUICK_REPLIES = [
  'Yes, it is still available!',
  'Price is slightly negotiable for quick pickup.',
  'We can meet at a public spot today.',
  'Ready for protected Escrow handover anytime.',
] as const;


/**
 * Real-time buyer-seller messaging workspace with live Firestore subcollection listeners,
 * anti-scam guardrails, thread filtering, offer presets, Accept Offer actions, and thread closing.
 */
export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  initialConversationId,
  onOpenListing,
  onViewProfile,
}) => {
  const {
    user,
    userPublic,
    conversations,
    listings,
    currency,
    language,
    openAuthModal,
    createNotification,
    openReportModal,
    openSupportCenter,
    blockSellerLocally,
    getPublicProfile,
    subscribeToUserPresence,
    showToast,
    isFeatureEnabled,
  } = useBikay();

  const chatAllowed = isFeatureEnabled('chat_offers');
  const escrowEnabled = isFeatureEnabled('escrow_payments');
  const voiceNotesAllowed = isFeatureEnabled('voice_chat_notes');
  const abuseReportingEnabled = isFeatureEnabled('abuse_reporting');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId || null);
  const [mobileShowingThread, setMobileShowingThread] = useState<boolean>(
    Boolean(initialConversationId)
  );
  const [threadQuery, setThreadQuery] = useState('');
  const [threadStatusFilter, setThreadStatusFilter] = useState<'all' | 'active' | 'closed'>('all');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [peerPresenceById, setPeerPresenceById] = useState<Record<string, UserPublic | null>>({});
const QUICK_REACTIONS = ['👍', '❤️', '🤝', '🔥'] as const;

function formatChatDayLabel(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msgStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((todayStart - msgStart) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

  const [draftText, setDraftText] = useState('');
  const [offerInput, setOfferInput] = useState('');
  const [showOfferBox, setShowOfferBox] = useState(false);
  const [showThreadMenu, setShowThreadMenu] = useState(false);
  const [hideSafetyTip, setHideSafetyTip] = useState(false);
  const [sending, setSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [replyTarget, setReplyTarget] = useState<{
    id: string;
    senderName: string;
    text: string;
  } | null>(null);
  const [openReactionMsgId, setOpenReactionMsgId] = useState<string | null>(null);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);
  const recSecRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastTypingWriteRef = useRef<number>(0);
  const lastReadSyncRef = useRef<string>('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 2000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
      setMobileShowingThread(true);
    } else if (!selectedId && conversations.length > 0) {
      setSelectedId(conversations[0].id);
    }
  }, [initialConversationId, conversations, selectedId]);

  const activeConversation = conversations.find((c) => c.id === selectedId) || null;
  const activePeerId = activeConversation && user
    ? user.uid === activeConversation.buyerId
      ? activeConversation.sellerId
      : activeConversation.buyerId
    : null;

  useEffect(() => {
    if (!user || !activePeerId) return;
    const unsub = subscribeToUserPresence(activePeerId, (prof) => {
      setPeerPresenceById((prev) => ({ ...prev, [activePeerId]: prof }));
    });
    return () => unsub();
  }, [user, activePeerId, subscribeToUserPresence]);

  useEffect(() => {
    if (!user || conversations.length === 0) return;
    let cancelled = false;
    const peerIds = Array.from(
      new Set(
        conversations
          .slice(0, 12)
          .map((c) => (user.uid === c.buyerId ? c.sellerId : c.buyerId))
      )
    );
    peerIds.forEach((pid) => {
      if (peerPresenceById[pid] !== undefined) return;
      void getPublicProfile(pid).then((prof) => {
        if (!cancelled) {
          setPeerPresenceById((prev) => ({ ...prev, [pid]: prof }));
        }
      });
    });
    return () => {
      cancelled = true;
    };
  }, [user, conversations, getPublicProfile, peerPresenceById]);

  useEffect(() => {
    setShowThreadMenu(false);
    setReplyTarget(null);
    setOpenReactionMsgId(null);
    if (!user || !selectedId) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'conversations', selectedId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `conversations/${selectedId}/messages`)
    );

    return () => unsub();
  }, [user, selectedId]);

  useEffect(() => {
    if (!user || !activeConversation) return;
    const isBuyer = user.uid === activeConversation.buyerId;
    const readField = isBuyer ? 'buyerLastReadAt' : 'sellerLastReadAt';
    const myLastRead = (isBuyer ? activeConversation.buyerLastReadAt : activeConversation.sellerLastReadAt) || 0;
    const latestMsg = messages[messages.length - 1];
    const latestFromPeer = latestMsg && latestMsg.senderId !== user.uid;
    const syncKey = `${activeConversation.id}_${messages.length}_${latestMsg?.id || 'empty'}`;
    if (lastReadSyncRef.current === syncKey) return;
    if (myLastRead === 0 || latestFromPeer) {
      lastReadSyncRef.current = syncKey;
      void updateDoc(doc(db, 'conversations', activeConversation.id), {
        [readField]: Date.now(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, [user, activeConversation, messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [selectedId, messages.length]);

  const filteredConversations = useMemo(() => {
    const q = threadQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (threadStatusFilter === 'active' && c.status === 'closed') return false;
      if (threadStatusFilter === 'closed' && c.status !== 'closed') return false;
      if (!q) return true;
      const peer = user?.uid === c.buyerId ? c.sellerName : c.buyerName;
      return (
        peer.toLowerCase().includes(q) ||
        c.listingTitle.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [conversations, threadStatusFilter, threadQuery, user?.uid]);

  const activeListingObj = activeConversation
    ? listings.find((l) => l.id === activeConversation.listingId) || null
    : null;

  const isSellerInThread = Boolean(
    user && activeConversation && user.uid === activeConversation.sellerId
  );

  const safetyFinding = useMemo<ChatSafetyFinding | null>(() => {
    const draftFlag = detectChatSafetyRisk(draftText);
    if (draftFlag) return draftFlag;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (user && m.senderId === user.uid) continue;
      const peerFlag = detectChatSafetyRisk(m.text);
      if (peerFlag) return peerFlag;
    }
    return null;
  }, [draftText, messages, user]);
  const safetyGuardrailReason = safetyFinding?.reason || null;

  const isPeerTyping = useMemo(() => {
    if (!user || !activeConversation) return false;
    const isBuyer = user.uid === activeConversation.buyerId;
    const peerTypingAt = isBuyer
      ? activeConversation.sellerTypingAt || 0
      : activeConversation.buyerTypingAt || 0;
    return peerTypingAt > 0 && nowTick - peerTypingAt <= 6500;
  }, [user, activeConversation, nowTick]);

  const peerLastReadAt = useMemo(() => {
    if (!user || !activeConversation) return 0;
    const isBuyer = user.uid === activeConversation.buyerId;
    return (isBuyer ? activeConversation.sellerLastReadAt : activeConversation.buyerLastReadAt) || 0;
  }, [user, activeConversation]);

  const updateTypingHeartbeat = (typingActive: boolean) => {
    if (!user || !activeConversation || !chatAllowed) return;
    const now = Date.now();
    if (typingActive && now - lastTypingWriteRef.current < 2200) return;
    lastTypingWriteRef.current = typingActive ? now : 0;
    const field = user.uid === activeConversation.buyerId ? 'buyerTypingAt' : 'sellerTypingAt';
    void updateDoc(doc(db, 'conversations', activeConversation.id), {
      [field]: typingActive ? now : 0,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  };

  const sendMessageContent = async (
    textOverride?: string,
    offerOverride?: number,
    audioUrl?: string,
    audioDurationSec?: number,
    imageUrl?: string
  ) => {
    if (!user || !activeConversation) return;
    if (!chatAllowed) {
      showToast('Chat & offers are temporarily paused in your area.');
      return;
    }

    const cleanText = (textOverride !== undefined ? textOverride : draftText)
      .trim()
      .slice(0, BLUEPRINT_LIMITS.MESSAGE_MAX);
    const offerNum =
      offerOverride !== undefined
        ? offerOverride
        : showOfferBox && offerInput
        ? Number(offerInput)
        : undefined;
    if (!cleanText && !offerNum && !audioUrl && !imageUrl) return;

    const finalText =
      cleanText ||
      (imageUrl
        ? 'Shared a photo'
        : audioUrl
        ? `Voice note (${audioDurationSec || 1}s)`
        : `Sent an offer of ${offerNum?.toLocaleString()} ${activeConversation.listingCurrency}`);
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    setSending(true);
    try {
      const payload: Record<string, unknown> = {
        id: msgId,
        conversationId: activeConversation.id,
        senderId: user.uid,
        senderName: (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
        text: finalText,
        createdAt: serverTimestamp(),
      };
      if (offerNum && Number.isFinite(offerNum) && offerNum > 0) {
        payload.offerPrice = offerNum;
      }
      if (audioUrl) {
        payload.audioUrl = audioUrl.slice(0, 500);
        if (typeof audioDurationSec === 'number' && audioDurationSec >= 1) {
          payload.audioDurationSec = Math.min(120, Math.round(audioDurationSec));
        }
      }
      if (imageUrl) {
        payload.imageUrl = imageUrl.slice(0, 500);
      }
      if (replyTarget) {
        payload.replyToId = replyTarget.id.slice(0, 128);
        payload.replyToText = `${replyTarget.senderName}: ${replyTarget.text}`.slice(0, 140);
      }

      const isBuyer = user.uid === activeConversation.buyerId;
      const typingField = isBuyer ? 'buyerTypingAt' : 'sellerTypingAt';
      const readField = isBuyer ? 'buyerLastReadAt' : 'sellerLastReadAt';

      await setDoc(doc(db, 'conversations', activeConversation.id, 'messages', msgId), payload);
      await updateDoc(doc(db, 'conversations', activeConversation.id), {
        lastMessage: (imageUrl
          ? '📷 Photo'
          : audioUrl
          ? `Voice note (${audioDurationSec || 1}s)`
          : finalText
        ).slice(0, 500),
        [typingField]: 0,
        [readField]: Date.now(),
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      lastTypingWriteRef.current = 0;

      // Best-effort Seller Response Speed calculation when seller replies to buyer message
      if (isSellerInThread && userPublic) {
        const lastBuyerMsg = [...messages].reverse().find((m) => m.senderId !== user.uid);
        const rawTs = lastBuyerMsg?.createdAt as
          | { toMillis?: () => number; seconds?: number }
          | number
          | string
          | undefined;
        let msgMs = 0;
        if (typeof rawTs === 'number') msgMs = rawTs;
        else if (typeof rawTs === 'string') msgMs = Date.parse(rawTs) || 0;
        else if (rawTs && typeof rawTs.toMillis === 'function') msgMs = rawTs.toMillis();
        else if (rawTs && typeof rawTs.seconds === 'number') msgMs = rawTs.seconds * 1000;

        if (msgMs > 0) {
          const diffMins = Math.min(1440, Math.max(1, Math.round((Date.now() - msgMs) / 60000)));
          const prevAvg = userPublic.avgResponseMinutes;
          const nextAvg =
            typeof prevAvg === 'number' && prevAvg > 0
              ? Math.max(1, Math.min(1440, Math.round((prevAvg + diffMins) / 2)))
              : diffMins;
          try {
            await updateDoc(doc(db, 'usersPublic', user.uid), {
              avgResponseMinutes: nextAvg,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking metrics update
          }
        }
      }

      const recipientId =
        user.uid === activeConversation.buyerId
          ? activeConversation.sellerId
          : activeConversation.buyerId;

      await createNotification({
        userId: recipientId,
        type: 'new_message',
        title: `Message on ${activeConversation.listingTitle.slice(0, 36)}`,
        body: finalText.slice(0, 140),
        linkTarget: 'messages',
      });

      if (textOverride === undefined && !audioUrl && !imageUrl) {
        setDraftText('');
        setOfferInput('');
        setShowOfferBox(false);
      }
      setReplyTarget(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `conversations/${activeConversation.id}/messages/${msgId}`);
    } finally {
      setSending(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConversation || !user) return;
    setUploadingPhoto(true);
    try {
      const url = await compressAndUploadImage(file, { preserveAnimation: true, maxDim: 1280 });
      await sendMessageContent(
        draftText.trim() || 'Shared a photo',
        undefined,
        undefined,
        undefined,
        url
      );
      if (draftText.trim()) setDraftText('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleToggleReaction = async (msg: ChatMessage, emoji: string) => {
    if (!user || !activeConversation) return;
    const isBuyer = user.uid === activeConversation.buyerId;
    const field = isBuyer ? 'buyerReaction' : 'sellerReaction';
    const current = isBuyer ? msg.buyerReaction : msg.sellerReaction;
    const nextVal = current === emoji ? '' : emoji;
    setOpenReactionMsgId(null);
    try {
      await updateDoc(doc(db, 'conversations', activeConversation.id, 'messages', msg.id), {
        [field]: nextVal,
      });
    } catch {
      // Non-blocking reaction toggle
    }
  };

  const stopVoiceRecording = () => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startVoiceRecording = async () => {
    if (!chatAllowed || !activeConversation || !user) return;
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      showToast('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recSecRef.current = 0;
      setRecordingSec(0);
      setIsRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        const duration = Math.max(1, recSecRef.current);
        const rawMime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: rawMime });
        if (blob.size < 64) {
          showToast('Voice note was too short.');
          return;
        }
        setUploadingAudio(true);
        void uploadMediaFile(blob, 'audio')
          .then((res) =>
            sendMessageContent(`Voice note (${duration}s)`, undefined, res.url, duration)
          )
          .catch((err) => {
            showToast(err instanceof Error ? err.message : 'Failed to upload voice note');
          })
          .finally(() => {
            setUploadingAudio(false);
          });
      };

      recorder.start();
      recTimerRef.current = window.setInterval(() => {
        recSecRef.current += 1;
        setRecordingSec(recSecRef.current);
        if (recSecRef.current >= 30) {
          stopVoiceRecording();
        }
      }, 1000);
    } catch {
      showToast('Microphone permission denied or unavailable.');
      setIsRecording(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessageContent();
  };

  const handleToggleThreadStatus = async () => {
    if (!activeConversation) return;
    const nextStatus = activeConversation.status === 'closed' ? 'active' : 'closed';
    setSending(true);
    try {
      await updateDoc(doc(db, 'conversations', activeConversation.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(
        nextStatus === 'closed'
          ? 'Conversation archived / marked closed'
          : 'Conversation reopened'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `conversations/${activeConversation.id}`);
    } finally {
      setSending(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10">
          <MessageSquare className="mx-auto h-10 w-10 bk-primary-text" />
          <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Sign in for Real-Time Buyer &amp; Seller Chat
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Negotiate prices, verify local meetup details, and synchronize conversations across all your devices.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="bk-btn-primary min-h-[44px] px-6 py-3 text-sm font-semibold cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="bk-control min-h-[44px] border border-slate-300 dark:border-slate-700 px-6 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Create Free Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const getTimestampMs = (ts: unknown): number => {
    if (!ts) return 0;
    if (typeof ts === 'number') return ts;
    if (typeof ts === 'string') return Date.parse(ts) || 0;
    const obj = ts as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') return obj.toMillis();
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
    return 0;
  };

  return (
    <div className="bk-container px-4 py-4 sm:py-6 pb-24 sm:px-6 lg:px-8">
      <div className="mb-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Messages
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 bk-short-hide">
              Fast buyer &amp; seller chat with 1-tap offers and escrow protection.
            </p>
          </div>
          {conversations.length > 0 && (
            <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
              {conversations.filter((c) => c.status !== 'closed').length} active chats
            </span>
          )}
        </div>
        {!chatAllowed && (
          <div className="bk-control border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-200">
            Buyer-seller chat and price offers are currently paused in your area. Existing threads remain readable.
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-12 min-h-[540px]">
        {/* Conversation List */}
        <aside
          className={`${
            mobileShowingThread && activeConversation ? 'hidden md:block' : 'block'
          } bk-surface border border-slate-200 dark:border-slate-800 md:col-span-5 lg:col-span-4 overflow-hidden`}
        >
          <div className="border-b border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span>Threads ({filteredConversations.length})</span>
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
                {(['all', 'active', 'closed'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setThreadStatusFilter(tab)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize cursor-pointer ${
                      threadStatusFilter === tab
                        ? 'bk-active-primary'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={threadQuery}
                onChange={(e) => setThreadQuery(e.target.value)}
                placeholder="Search threads, item, or user..."
                className="bk-control w-full border border-slate-200 dark:border-slate-700 bk-inset ps-8 pe-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {conversations.length === 0
                ? 'No conversations yet. Open any listing and tap Ask Availability or Make Offer.'
                : 'No conversations match your filter.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[580px] overflow-y-auto">
              {filteredConversations.map((c) => {
                const active = c.id === selectedId;
                const isBuying = user.uid === c.buyerId;
                const peerId = isBuying ? c.sellerId : c.buyerId;
                const peerName = isBuying ? c.sellerName : c.buyerName;
                const peerProf = peerPresenceById[peerId] || null;
                const peerPres = evaluateLivePresence(peerProf);
                const threadListing = listings.find((l) => l.id === c.listingId);
                const thumbUrl = threadListing?.imageUrls?.[0];
                const updatedMs = getTimestampMs(c.updatedAt);
                const myReadAt = (isBuying ? c.buyerLastReadAt : c.sellerLastReadAt) || 0;
                const peerTypingTs = (isBuying ? c.sellerTypingAt : c.buyerTypingAt) || 0;
                const threadPeerTyping = peerTypingTs > 0 && nowTick - peerTypingTs <= 6500;
                const hasUnread = !active && updatedMs > 0 && updatedMs > myReadAt;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(c.id);
                      setMobileShowingThread(true);
                    }}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-start transition-colors cursor-pointer min-h-[72px] ${
                      active
                        ? 'bg-slate-100/90 dark:bg-slate-800/70'
                        : hasUnread
                        ? 'bg-emerald-50/45 dark:bg-emerald-950/20 hover:bg-emerald-50/75 dark:hover:bg-emerald-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="relative shrink-0">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={c.listingTitle}
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <ProfileAvatar
                          src={peerProf?.avatarUrl}
                          name={peerName}
                          styleMode={peerProf?.avatarStyle || 'static'}
                          fitMode={peerProf?.avatarFit || 'cover'}
                          sizeClass="h-11 w-11"
                          roundedClass="rounded-xl"
                        />
                      )}
                      {!peerPres.hiddenByPrivacy && peerProf && (
                        <span
                          title={
                            peerPres.statusTier === 'online'
                              ? 'Online now'
                              : peerPres.statusTier === 'away'
                              ? 'Recently active'
                              : 'Offline'
                          }
                          className="absolute -bottom-0.5 -end-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white dark:bg-slate-900"
                        >
                          {peerPres.statusTier === 'online' ? (
                            <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                              <span className="bk-presence-radar absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                            </span>
                          ) : peerPres.statusTier === 'away' ? (
                            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-400" />
                          ) : (
                            <span className="h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-slate-600" />
                          )}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {peerName}
                          </span>
                          {!peerPres.hiddenByPrivacy && peerPres.isOnlineNow && (
                            <span className="shrink-0 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                              Online
                            </span>
                          )}
                          {hasUnread && (
                            <span
                              title="Unread activity"
                              className="h-2 w-2 rounded-full bg-emerald-500 shrink-0"
                            />
                          )}
                        </div>
                        <span className="font-mono-tabular text-[11px] font-semibold bk-primary-text shrink-0">
                          {formatCurrency(c.listingPrice, c.listingCurrency, currency)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 me-1">
                            {isBuying ? 'Buy' : 'Sell'}
                          </span>
                          · {c.listingTitle}
                        </p>
                        {updatedMs > 0 && (
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatRelativeTime(updatedMs, language)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                        {threadPeerTyping ? (
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            Typing...
                          </span>
                        ) : (
                          <>
                            {c.status === 'closed' ? 'Closed · ' : ''}
                            {c.lastMessage}
                          </>
                        )}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Active Thread */}
        <section
          className={`${
            !mobileShowingThread && conversations.length > 0 ? 'hidden md:flex' : 'flex'
          } bk-surface flex-col border border-slate-200 dark:border-slate-800 md:col-span-7 lg:col-span-8 overflow-hidden`}
        >
          {!activeConversation ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
              Select a conversation to view messages.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowingThread(false)}
                    aria-label="Back to conversation threads"
                    className="bk-control md:hidden flex h-10 w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                  </button>
                  {(() => {
                    const peerProf = activePeerId ? peerPresenceById[activePeerId] : null;
                    const peerPres = evaluateLivePresence(peerProf);
                    const peerName =
                      user.uid === activeConversation.buyerId
                        ? activeConversation.sellerName
                        : activeConversation.buyerName;
                    const peerId =
                      user.uid === activeConversation.buyerId
                        ? activeConversation.sellerId
                        : activeConversation.buyerId;
                    return (
                      <button
                        type="button"
                        onClick={() => onViewProfile?.({ userId: peerId, displayName: peerName })}
                        aria-label={`View ${peerName}'s profile`}
                        className="shrink-0 cursor-pointer rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--bk-primary)]/40"
                      >
                        <ProfileAvatar
                          src={peerProf?.avatarUrl || activeListingObj?.imageUrls?.[0]}
                          name={peerName}
                          styleMode={peerProf?.avatarStyle || 'static'}
                          fitMode={peerProf?.avatarFit || 'cover'}
                          sizeClass="h-9 w-9 sm:h-10 sm:w-10"
                          roundedClass="rounded-xl"
                          showPresenceDot={!peerPres.hiddenByPrivacy && Boolean(peerProf)}
                          presenceTier={peerPres.statusTier}
                        />
                      </button>
                    );
                  })()}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {activeConversation.listingTitle}
                      </h2>
                      <span className="font-mono-tabular text-xs font-bold bk-primary-text shrink-0">
                        {formatCurrency(
                          activeConversation.listingPrice,
                          activeConversation.listingCurrency,
                          currency
                        )}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        With{' '}
                        <button
                          type="button"
                          onClick={() => {
                            const peerId =
                              user.uid === activeConversation.buyerId
                                ? activeConversation.sellerId
                                : activeConversation.buyerId;
                            const peerName =
                              user.uid === activeConversation.buyerId
                                ? activeConversation.sellerName
                                : activeConversation.buyerName;
                            onViewProfile?.({ userId: peerId, displayName: peerName });
                          }}
                          className="font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          {user.uid === activeConversation.buyerId
                            ? activeConversation.sellerName
                            : activeConversation.buyerName}
                        </button>
                      </span>
                      {isPeerTyping ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                          <span>typing...</span>
                        </span>
                      ) : (
                        <PresenceStatusBadge
                          profile={activePeerId ? peerPresenceById[activePeerId] : null}
                          language={language}
                          size="sm"
                        />
                      )}
                      {activeConversation.status === 'closed' && <span>· Closed</span>}
                    </div>
                  </div>
                </div>

                <div className="relative flex items-center gap-1.5 shrink-0">
                  {activeListingObj && onOpenListing && !isSellerInThread && escrowEnabled ? (
                    <button
                      type="button"
                      onClick={() => onOpenListing(activeListingObj)}
                      className="bk-btn-accent inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[40px]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Buy Now</span>
                    </button>
                  ) : (
                    activeListingObj &&
                    onOpenListing && (
                      <button
                        type="button"
                        onClick={() => onOpenListing(activeListingObj)}
                        className="bk-control inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap min-h-[40px]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">View Ad</span>
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => setShowThreadMenu((v) => !v)}
                    aria-label="Chat options"
                    aria-expanded={showThreadMenu}
                    className="bk-control inline-flex h-10 w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>

                  {showThreadMenu && (
                    <div
                      role="menu"
                      className="bk-surface absolute end-0 top-full z-30 mt-1.5 w-48 border border-slate-200 dark:border-slate-700 p-1.5 shadow-xl space-y-0.5"
                    >
                      {activeListingObj && onOpenListing && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowThreadMenu(false);
                            onOpenListing(activeListingObj);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>View Full Listing</span>
                        </button>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        disabled={sending}
                        onClick={() => {
                          setShowThreadMenu(false);
                          void handleToggleThreadStatus();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {activeConversation.status === 'closed' ? (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Reopen Chat</span>
                          </>
                        ) : (
                          <>
                            <Archive className="h-3.5 w-3.5" />
                            <span>Mark Deal Closed</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowThreadMenu(false);
                          const peerId =
                            user.uid === activeConversation.buyerId
                              ? activeConversation.sellerId
                              : activeConversation.buyerId;
                          const peerName =
                            user.uid === activeConversation.buyerId
                              ? activeConversation.sellerName
                              : activeConversation.buyerName;
                          blockSellerLocally(peerId, peerName);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>Block User</span>
                      </button>
                      {abuseReportingEnabled && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowThreadMenu(false);
                            const peerId =
                              user.uid === activeConversation.buyerId
                                ? activeConversation.sellerId
                                : activeConversation.buyerId;
                            const peerName =
                              user.uid === activeConversation.buyerId
                                ? activeConversation.sellerName
                                : activeConversation.buyerName;
                            openReportModal({
                              targetType: 'message',
                              targetId: activeConversation.id,
                              targetTitle: activeConversation.listingTitle,
                              targetOwnerId: peerId,
                              subtitle: `Chat with ${peerName}`,
                            });
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          <span>Report Chat</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {!hideSafetyTip && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 bk-inset px-4 py-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                    Safety tip: Meet in daylight public spots, keep deposits inside Escrow, and never share handover codes until inspection.
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    {supportEnabled && (
                      <button
                        type="button"
                        onClick={() =>
                          openSupportCenter({
                            initialTab: 'contact',
                            initialCategory: 'safety',
                            relatedId: activeConversation.id,
                            pageContext: 'messages',
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        <LifeBuoy className="h-3 w-3" />
                        Safety Help
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHideSafetyTip(true)}
                      className="text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {safetyFinding && safetyGuardrailReason && (
                <div
                  role="alert"
                  className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs ${
                    safetyFinding.severity === 'critical'
                      ? 'border-rose-400 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100'
                      : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <AlertTriangle
                      className={`h-4 w-4 shrink-0 ${
                        safetyFinding.severity === 'critical'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <span>{safetyGuardrailReason}</span>
                  </span>
                  {abuseReportingEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        const peerId =
                          user.uid === activeConversation.buyerId
                            ? activeConversation.sellerId
                            : activeConversation.buyerId;
                        const peerName =
                          user.uid === activeConversation.buyerId
                            ? activeConversation.sellerName
                            : activeConversation.buyerName;
                        openReportModal({
                          targetType: 'message',
                          targetId: activeConversation.id,
                          targetTitle: activeConversation.listingTitle,
                          targetOwnerId: peerId,
                          subtitle: `Suspicious pattern with ${peerName}`,
                          prefillDetails: safetyGuardrailReason,
                        });
                      }}
                      className="font-semibold text-rose-700 dark:text-rose-300 underline underline-offset-2 whitespace-nowrap cursor-pointer"
                    >
                      Report Scam Risk
                    </button>
                  )}
                </div>
              )}

              <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5 min-h-[280px] max-h-[52dvh]">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-8">
                    Start the conversation below or tap a quick reply to arrange a safe local meetup or escrow checkout.
                  </p>
                ) : (
                  messages.map((m, idx) => {
                    const mine = m.senderId === user.uid;
                    const msgMs = getTimestampMs(m.createdAt);
                    const prevMsgMs = idx > 0 ? getTimestampMs(messages[idx - 1].createdAt) : 0;
                    const dayLabel = msgMs > 0 ? formatChatDayLabel(msgMs) : '';
                    const prevDayLabel = prevMsgMs > 0 ? formatChatDayLabel(prevMsgMs) : '';
                    const showDayDivider = Boolean(dayLabel && dayLabel !== prevDayLabel);
                    const isSeen = mine && msgMs > 0 && peerLastReadAt >= msgMs;
                    const reactions = [m.buyerReaction, m.sellerReaction].filter(Boolean) as string[];
                    const reactionMenuOpen = openReactionMsgId === m.id;

                    return (
                      <React.Fragment key={m.id}>
                        {showDayDivider && (
                          <div className="my-2 flex items-center gap-3">
                            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                            <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                              {dayLabel}
                            </span>
                            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                          </div>
                        )}
                        <div className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`bk-control relative max-w-[84%] px-4 py-2.5 text-sm ${
                              mine
                                ? 'bk-btn-primary'
                                : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {m.replyToText && (
                              <div
                                className={`mb-2 rounded-lg border-s-2 px-2.5 py-1.5 text-[11px] ${
                                  mine
                                    ? 'border-white/60 bg-black/15 text-white/90'
                                    : 'border-[var(--bk-primary)] bg-white/70 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <p className="truncate font-medium">{m.replyToText}</p>
                              </div>
                            )}
                            {m.offerPrice && (
                              <p className="mb-1 font-mono-tabular text-xs font-semibold opacity-90">
                                Offer: {formatCurrency(m.offerPrice, activeConversation.listingCurrency, currency)}
                              </p>
                            )}
                            {m.imageUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxImageUrl(m.imageUrl!)}
                                className="mb-1.5 block overflow-hidden rounded-lg border border-black/10 dark:border-white/10 cursor-pointer"
                              >
                                <img
                                  src={m.imageUrl}
                                  alt="Chat photo"
                                  referrerPolicy="no-referrer"
                                  className="max-h-56 w-auto max-w-full object-cover"
                                />
                              </button>
                            )}
                            {m.audioUrl ? (
                              <div className="space-y-1.5">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                                  <Volume2 className="h-3.5 w-3.5" />
                                  Voice message{m.audioDurationSec ? ` · ${m.audioDurationSec}s` : ''}
                                </span>
                                <audio
                                  controls
                                  src={m.audioUrl}
                                  preload="metadata"
                                  className="h-9 w-56 max-w-full"
                                />
                              </div>
                            ) : (
                              (!m.imageUrl || (m.text && m.text !== 'Shared a photo')) && (
                                <p className="break-words">{m.text}</p>
                              )
                            )}
                          </div>

                          {reactions.length > 0 && (
                            <div className="mt-1 flex items-center gap-1 text-xs">
                              {reactions.map((emoji, rIdx) => (
                                <span
                                  key={`${m.id}_r_${rIdx}`}
                                  className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 shadow-xs"
                                >
                                  {emoji}
                                </span>
                              ))}
                            </div>
                          )}

                          {reactionMenuOpen && (
                            <div className="mt-1 flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 shadow-lg">
                              {QUICK_REACTIONS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => void handleToggleReaction(m, emoji)}
                                  className="rounded-lg px-2 py-1 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          )}

                          {m.offerPrice && !mine && isSellerInThread && (
                            <button
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                void sendMessageContent(
                                  `Accepted your offer of ${m.offerPrice?.toLocaleString()} ${activeConversation.listingCurrency}! You can proceed with protected Escrow checkout or safe local meetup.`
                                )
                              }
                              className="bk-control bk-primary-text mt-1 inline-flex items-center gap-1 border border-current/30 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100/70 dark:hover:bg-slate-800/70 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Accept Offer ({m.offerPrice.toLocaleString()} {activeConversation.listingCurrency})
                            </button>
                          )}

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            <span>{mine ? 'You' : m.senderName}</span>
                            {msgMs > 0 && <span>· {formatRelativeTime(msgMs, language)}</span>}
                            {mine && (
                              <span
                                title={isSeen ? 'Seen' : 'Delivered'}
                                className={`inline-flex items-center gap-0.5 ${
                                  isSeen ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                                }`}
                              >
                                {isSeen ? (
                                  <>
                                    <CheckCheck className="h-3.5 w-3.5" />
                                    <span>Seen</span>
                                  </>
                                ) : (
                                  <Check className="h-3 w-3" />
                                )}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setReplyTarget({ id: m.id, senderName: m.senderName, text: m.text })
                              }
                              className="inline-flex items-center gap-0.5 text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <Reply className="h-2.5 w-2.5" />
                              <span>Reply</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenReactionMsgId((curr) => (curr === m.id ? null : m.id))
                              }
                              className="inline-flex items-center gap-0.5 text-[11px] text-slate-400 hover:text-amber-500 cursor-pointer"
                            >
                              <SmilePlus className="h-2.5 w-2.5" />
                              <span>React</span>
                            </button>
                            {!mine && abuseReportingEnabled && (
                              <button
                                type="button"
                                onClick={() =>
                                  openReportModal({
                                    targetType: 'message',
                                    targetId: activeConversation.id,
                                    targetTitle: activeConversation.listingTitle,
                                    targetOwnerId: m.senderId,
                                    subtitle: `Message from ${m.senderName}`,
                                    prefillDetails: m.audioUrl
                                      ? `Reported voice message (${m.audioDurationSec || 0}s) from ${m.senderName}.`
                                      : `Reported message from ${m.senderName}: "${m.text.slice(0, 140)}"`,
                                  })
                                }
                                title="Report this message"
                                aria-label={`Report message from ${m.senderName}`}
                                className="inline-flex items-center gap-0.5 text-[11px] text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <Flag className="h-2.5 w-2.5" />
                                <span>Report</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}

                {isPeerTyping && (
                  <div className="flex items-start">
                    <div className="bk-control inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5">
                      <span className="bk-typing-dot-1 h-2 w-2 rounded-full bg-emerald-500" />
                      <span className="bk-typing-dot-2 h-2 w-2 rounded-full bg-emerald-500" />
                      <span className="bk-typing-dot-3 h-2 w-2 rounded-full bg-emerald-500" />
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={(e) => void handleSend(e)}
                className="border-t border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-2.5"
              >
                {/* One-Tap Quick Replies */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {(isSellerInThread ? SELLER_QUICK_REPLIES : BUYER_QUICK_REPLIES).map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      disabled={sending || !chatAllowed}
                      onClick={() => void sendMessageContent(qr)}
                      className="bk-control bk-hover-primary border border-slate-200 dark:border-slate-700 bk-inset px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
                    >
                      {qr}
                    </button>
                  ))}
                </div>

                {showOfferBox && (
                  <div className="bk-control flex flex-wrap items-center gap-2 border border-slate-200 dark:border-slate-700 bk-inset p-2.5">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Quick Offer ({activeConversation.listingCurrency}):
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[0.95, 0.9, 0.85].map((ratio) => {
                        const presetVal = Math.max(
                          1,
                          Math.round(activeConversation.listingPrice * ratio)
                        );
                        return (
                          <button
                            key={ratio}
                            type="button"
                            disabled={sending || !chatAllowed}
                            onClick={() => {
                              setOfferInput(String(presetVal));
                              void sendMessageContent(
                                `Offer: ${presetVal.toLocaleString()} ${activeConversation.listingCurrency}`,
                                presetVal
                              );
                              setShowOfferBox(false);
                            }}
                            className="bk-control bk-hover-accent border border-slate-300 dark:border-slate-700 bk-surface px-2.5 py-1.5 font-mono-tabular text-xs font-semibold cursor-pointer"
                          >
                            Send {Math.round(ratio * 100)}% ({presetVal.toLocaleString()})
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-1.5 ms-auto">
                      <input
                        type="number"
                        min={1}
                        value={offerInput}
                        onChange={(e) => setOfferInput(e.target.value)}
                        placeholder="Custom"
                        className="bk-control w-28 border border-slate-300 dark:border-slate-700 bk-surface px-2.5 py-1.5 font-mono-tabular text-xs min-h-[36px]"
                      />
                      {offerInput && Number(offerInput) > 0 && (
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => {
                            const val = Number(offerInput);
                            void sendMessageContent(
                              `Offer: ${val.toLocaleString()} ${activeConversation.listingCurrency}`,
                              val
                            );
                            setOfferInput('');
                            setShowOfferBox(false);
                          }}
                          className="bk-btn-accent px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[36px]"
                        >
                          Send
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {replyTarget && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold bk-primary-text">
                        Replying to {replyTarget.senderName}
                      </p>
                      <p className="truncate text-slate-500 dark:text-slate-400">
                        {replyTarget.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTarget(null)}
                      aria-label="Cancel reply"
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={!chatAllowed || uploadingPhoto || sending || isRecording}
                    onClick={() => photoInputRef.current?.click()}
                    aria-label="Send photo in chat"
                    title="Send photo"
                    className="bk-control inline-flex h-11 items-center justify-center border border-slate-300 dark:border-slate-700 px-3 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImageIcon className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={!chatAllowed}
                    onClick={() => setShowOfferBox((v) => !v)}
                    aria-label="Send price offer"
                    title="Send a price offer"
                    className={`bk-control inline-flex h-11 items-center justify-center gap-1 border px-3 text-xs font-semibold shrink-0 disabled:opacity-50 cursor-pointer ${
                      showOfferBox
                        ? 'bk-active-accent'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Tag className="h-4 w-4" />
                    <span className="hidden sm:inline">Offer</span>
                  </button>
                  {voiceNotesAllowed && (
                    <button
                      type="button"
                      disabled={!chatAllowed || uploadingAudio || sending}
                      onClick={() => {
                        if (isRecording) {
                          stopVoiceRecording();
                        } else {
                          void startVoiceRecording();
                        }
                      }}
                      aria-label={isRecording ? 'Stop and send voice note' : 'Record voice note'}
                      title={isRecording ? `Stop recording (${recordingSec}s / 30s)` : 'Record voice note (up to 30s)'}
                      className={`bk-control inline-flex h-11 items-center justify-center gap-1 border px-3 text-xs font-semibold shrink-0 disabled:opacity-50 cursor-pointer ${
                        isRecording
                          ? 'border-red-500 bg-red-600 text-white'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {uploadingAudio ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isRecording ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-current" />
                          <span className="font-mono-tabular">{recordingSec}s</span>
                        </>
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </button>
                  )}
                  <input
                    type="text"
                    disabled={!chatAllowed || isRecording}
                    maxLength={BLUEPRINT_LIMITS.MESSAGE_MAX}
                    value={draftText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftText(val);
                      updateTypingHeartbeat(val.trim().length > 0);
                    }}
                    onBlur={() => updateTypingHeartbeat(false)}
                    placeholder={
                      isRecording
                        ? `Recording (${recordingSec}s)... tap Stop to send`
                        : chatAllowed
                        ? 'Write a message...'
                        : 'Chat paused in your area'
                    }
                    className="bk-control flex-1 min-w-0 border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none disabled:opacity-60 min-h-[44px]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !chatAllowed || isRecording || uploadingAudio || uploadingPhoto}
                    className="bk-btn-accent inline-flex h-11 items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    <span className="hidden xs:inline">Send</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {lightboxImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chat image viewer"
          onClick={() => setLightboxImageUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxImageUrl(null)}
            aria-label="Close image preview"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxImageUrl}
            alt="Full size chat attachment"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] max-w-full rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
