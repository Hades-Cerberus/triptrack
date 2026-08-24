import React, { useState, useEffect, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Sparkles, X, Send, Loader2, Check, Wand2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Input } from "@/components/ui/input";

const AGENT_NAME = "expense_helper";

function parseResults(toolCall) {
  try {
    return typeof toolCall.results === "string"
      ? JSON.parse(toolCall.results)
      : toolCall.results;
  } catch {
    return toolCall.results;
  }
}

function ToolCallChip({ toolCall }) {
  const status = toolCall.status;
  const isDone = status === "success" || status === "completed";
  const isFailed = status === "failed" || status === "error";
  const label = toolCall.name === "prepareExpenseDraft" ? "Preparing draft" : toolCall.name || "tool";
  return (
    <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground bg-secondary/70 rounded-full px-2 py-1">
      {isDone ? (
        <Check className="w-3 h-3 text-success" />
      ) : isFailed ? (
        <X className="w-3 h-3 text-destructive" />
      ) : (
        <Loader2 className="w-3 h-3 animate-spin" />
      )}
      <span>
        {isFailed ? `${label} failed` : isDone ? `${label} ready` : `${label}…`}
      </span>
    </div>
  );
}

function DraftCard({ draft, applied, onApply }) {
  return (
    <div className="mt-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
      <div className="flex items-center gap-1.5 text-sm font-semibold text-primary mb-1.5">
        <Wand2 className="w-4 h-4" /> Draft ready
      </div>
      <div className="text-xs text-foreground space-y-0.5 mb-2.5">
        {draft.description && (
          <div>
            <span className="text-muted-foreground">What:</span> {draft.description}
          </div>
        )}
        <div>
          <span className="text-muted-foreground">Amount:</span> {draft.currency || ""}{" "}
          {Number(draft.amount).toFixed(2)}
        </div>
        <div>
          <span className="text-muted-foreground">Category:</span>{" "}
          {draft.subgroup_name || draft.subgroup_id}
        </div>
        <div>
          <span className="text-muted-foreground">Split:</span> {draft.split_mode} ·{" "}
          {draft.split_between?.length || 0} people
        </div>
        {draft.multi_payer && (
          <div>
            <span className="text-muted-foreground">Payers:</span>{" "}
            {Object.keys(draft.payers || {}).length}
          </div>
        )}
      </div>
      <button
        onClick={onApply}
        disabled={applied}
        className="w-full h-9 rounded-lg bg-primary text-primary-foreground text-sm font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
      >
        {applied ? (
          <>
            <Check className="w-4 h-4" /> Applied
          </>
        ) : (
          "Apply to form"
        )}
      </button>
    </div>
  );
}

function MessageBubble({ message, messageIndex, onApplyDraft, appliedKeys }) {
  const isUser = message.role === "user";
  // Hide the context seed message from the UI.
  if (
    isUser &&
    typeof message.content === "string" &&
    message.content.startsWith("Context —")
  ) {
    return null;
  }
  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
          isUser ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
        }`}
      >
        {message.content &&
          (isUser ? (
            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
          ) : (
            <div className="text-sm space-y-1 [&_p]:m-0 [&_li]:ml-4 [&_ul]:m-0 [&_ol]:m-0 [&_ol]:list-decimal">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>
          ))}
        {message.tool_calls?.map((tc, idx) => {
          const results = parseResults(tc);
          const isDone = tc.status === "success" || tc.status === "completed";
          const draft =
            tc.name === "prepareExpenseDraft" && isDone && results?.draft
              ? results.draft
              : null;
          const key = `${messageIndex}-${idx}`;
          return (
            <div key={key}>
              <ToolCallChip toolCall={tc} />
              {draft && (
                <DraftCard
                  draft={draft}
                  applied={appliedKeys.has(key)}
                  onApply={() => onApplyDraft(draft, key)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ExpenseHelperChat({
  tripId,
  trip,
  members,
  subgroups,
  onApplyDraft,
}) {
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [appliedKeys, setAppliedKeys] = useState(new Set());
  const scrollRef = useRef(null);

  const buildContext = useCallback(() => {
    const memberList = members
      .map((m) => `${m.user_name} (id: ${m.user_id})`)
      .join(", ");
    const catList = subgroups.map((s) => `${s.name} (id: ${s.id})`).join(", ");
    return (
      `Context — trip_id: ${tripId}; trip name: ${trip?.name || ""}; currency: ${
        trip?.currency || "USD"
      }.\n` +
      `Members: ${memberList || "none"}.\n` +
      `Categories: ${catList || "none"}.\n` +
      `I'm on the Add Expense screen and want help adding an expense. Greet me briefly and ask what I need help with.`
    );
  }, [tripId, trip, members, subgroups]);

  const openPanel = useCallback(async () => {
    setOpen(true);
    if (conversationId) return;
    setBootstrapping(true);
    try {
      const conv = await base44.agents.createConversation({
        agent_name: AGENT_NAME,
        metadata: { name: "Expense Helper", trip_id: tripId },
      });
      setConversationId(conv.id);
      await base44.agents.addMessage(conv, { role: "user", content: buildContext() });
    } catch (e) {
      console.error("ExpenseHelperChat bootstrap failed", e);
    }
    setBootstrapping(false);
  }, [conversationId, tripId, buildContext]);

  useEffect(() => {
    if (!conversationId) return;
    const unsubscribe = base44.agents.subscribeToConversation(conversationId, (data) => {
      setMessages(data.messages || []);
    });
    return () => unsubscribe();
  }, [conversationId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || !conversationId) return;
    setInput("");
    setSending(true);
    try {
      await base44.agents.addMessage(
        { id: conversationId },
        { role: "user", content: text }
      );
    } catch (e) {
      console.error(e);
    }
    setSending(false);
  };

  const handleApply = (draft, key) => {
    onApplyDraft(draft);
    setAppliedKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  return (
    <>
      {!open && (
      <button
        onClick={openPanel}
        aria-label="Expense helper"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 1rem)", right: "1rem" }}
        className="fixed z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 flex items-center justify-center active:scale-95 transition-transform"
      >
        <span className="absolute inset-0 rounded-full animate-ping bg-primary/40 opacity-75" />
        <Sparkles className="w-6 h-6 relative" />
      </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div className="relative w-full sm:max-w-md bg-background rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col max-h-[80vh] animate-in slide-in-from-bottom">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary/15 text-primary flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold text-sm font-heading">Expense Helper</div>
                  <div className="text-xs text-muted-foreground">
                    Guided expense entry
                  </div>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-full hover:bg-secondary flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-3 py-4 space-y-3"
            >
              {bootstrapping && messages.length === 0 && (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> Starting conversation…
                </div>
              )}
              {messages.map((m, idx) => (
                <MessageBubble
                  key={m.id || idx}
                  message={m}
                  messageIndex={idx}
                  onApplyDraft={handleApply}
                  appliedKeys={appliedKeys}
                />
              ))}
            </div>

            <div className="border-t border-border p-3 flex items-center gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Ask how to split, add, etc."
                className="flex-1"
              />
              <button
                onClick={send}
                disabled={!input.trim() || sending || !conversationId}
                className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}