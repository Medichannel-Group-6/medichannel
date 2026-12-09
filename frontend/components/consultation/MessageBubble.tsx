"use client";

export type MessageBubbleProps = {
  content: string;
  senderLabel: string;
  sentAt: string;
  isOwn: boolean;
};

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-LK", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  }).format(date);
}

/**
 * Single consultation chat bubble. Renders content strictly as plain escaped text with
 * preserved whitespace (no HTML, no auto-linked URLs).
 */
export function MessageBubble({ content, senderLabel, sentAt, isOwn }: MessageBubbleProps) {
  const timeText = formatMessageTime(sentAt);

  return (
    <div className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
          isOwn
            ? "rounded-br-sm bg-[var(--color-brand,#0369a1)] text-white"
            : "rounded-bl-sm bg-[var(--color-surface-sunken,#f1f5f9)] text-[var(--color-ink,#1e293b)]"
        }`}
      >
        {content}
      </div>
      <p className="mt-1 text-xs text-[var(--color-ink-subtle,#64748b)]">
        {isOwn ? "You" : senderLabel}
        {timeText ? ` · ${timeText}` : ""}
      </p>
    </div>
  );
}
