import React, { useState, useEffect } from "react";
import { Loader2, Send } from "lucide-react";
import { base44 } from "@/api/base44Client";
import MemberAvatar from "@/components/trips/MemberAvatar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";

export default function ExpenseComments({ open, onClose, expense, user, readOnly }) {
  const [comments, setComments] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open || !expense) return;
    let cancelled = false;
    setLoading(true);
    const load = async () => {
      try {
        const list = await base44.entities.ExpenseComment.filter(
          { expense_id: expense.id },
          "created_date"
        );
        if (!cancelled) setComments(list);
      } catch (e) {
        console.error(e);
      }
      if (!cancelled) setLoading(false);
    };
    load();
    const unsub = base44.entities.ExpenseComment.subscribe((event) => {
      if (event.data?.expense_id !== expense.id) return;
      if (event.type === "create") {
        setComments((prev) =>
          prev.some((c) => c.id === event.data.id) ? prev : [...prev, event.data]
        );
      } else if (event.type === "delete") {
        setComments((prev) => prev.filter((c) => c.id !== event.data.id));
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [open, expense]);

  const send = async () => {
    const t = text.trim();
    if (!t || !user) return;
    setSending(true);
    try {
      const res = await base44.functions.invoke("createExpenseComment", {
        expense_id: expense.id,
        trip_id: expense.trip_id,
        text: t,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      setText("");
    } catch (e) {
      console.error(e);
    }
    setSending(false);
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="max-h-[80vh] flex flex-col">
        <SheetHeader>
          <SheetTitle>Comments</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 space-y-3 pb-2">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : comments.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">
              No comments yet. Start the conversation.
            </p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex gap-2.5">
                <MemberAvatar
                  name={c.user_name}
                  avatarUrl={c.avatar_url}
                  className="w-8 h-8 shrink-0"
                  textClassName="text-xs"
                />
                <div className="flex-1 min-w-0">
                  <div className="bg-secondary/60 rounded-2xl rounded-tl-sm px-3 py-2">
                    <p className="text-xs font-semibold text-foreground">
                      {c.user_name}
                    </p>
                    <p className="text-sm text-foreground break-words">{c.text}</p>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5 ml-1">
                    {new Date(c.created_date).toLocaleString("en", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
        {!readOnly && (
        <div className="p-4 border-t border-border flex items-center gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Write a comment…"
            className="flex-1"
          />
          <button
            onClick={send}
            disabled={sending || !text.trim()}
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
        )}
      </SheetContent>
    </Sheet>
  );
}