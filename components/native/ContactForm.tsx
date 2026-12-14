"use client";

import { useState, type FormEvent } from "react";

import { formatMessage, uiStringsFor } from "@/lib/ui-strings";

type Status = "idle" | "sending" | "sent" | "error";

/** The contact form. It posts to the site's own Worker (POST
 * /api/_site/contact), which stores the message in its D1 table and
 * answers what happened; the status line reports it either way, next to
 * the button that caused it. Email and message are required — they are
 * what a reply needs; name and topic stay optional so a short message
 * still goes through. */
export default function ContactForm({
  language,
  topicOptions,
}: {
  language: string;
  topicOptions: string[];
}) {
  const t = uiStringsFor(language);
  const [status, setStatus] = useState<Status>("idle");
  const [note, setNote] = useState("");
  const [replyTo, setReplyTo] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    setStatus("sending");
    setNote("");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email,
          topic: String(data.get("topic") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const body = (await res.json().catch(() => null)) as { stored?: boolean; error?: string } | null;
      if (!res.ok || !body?.stored) {
        setStatus("error");
        setNote(body?.error === "rate_limited" ? t.contactRateLimited : t.contactError);
        return;
      }
      setReplyTo(email);
      setStatus("sent");
      form.reset();
    } catch {
      setStatus("error");
      setNote(t.contactError);
    }
  }

  return (
    <form className="ss-form" data-shipsite-contact="" onSubmit={submit}>
      <div className="ss-fields ss-form-grid">
        <div className="ss-field">
          <label className="ss-field-label" htmlFor="contact-name">
            {t.contactNameLabel}
          </label>
          <input className="ss-field-control" id="contact-name" name="name" type="text" autoComplete="name" />
        </div>
        <div className="ss-field">
          <label className="ss-field-label" htmlFor="contact-email">
            {t.contactEmailLabel}
          </label>
          <input
            className="ss-field-control"
            id="contact-email"
            name="email"
            type="email"
            required
            autoComplete="email"
          />
        </div>
        <div className="ss-field ss-field-wide">
          <label className="ss-field-label" htmlFor="contact-topic">
            {t.contactTopicLabel}
          </label>
          <select className="ss-field-control" id="contact-topic" name="topic" defaultValue="">
            <option value="">{t.contactTopicPlaceholder}</option>
            {topicOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
        <div className="ss-field ss-field-wide">
          <label className="ss-field-label" htmlFor="contact-message">
            {t.contactMessageLabel}
          </label>
          <textarea className="ss-field-control" id="contact-message" name="message" required rows={7} />
        </div>
      </div>
      <p className="ss-hint">{t.contactEmailHint}</p>
      <button className="ss-primary" type="submit" aria-busy={status === "sending"} disabled={status === "sending"}>
        {status === "sending" ? t.contactSending : t.contactSubmit}
      </button>
      <p
        className="ss-form-status"
        data-shipsite-status=""
        role="status"
        aria-live="polite"
        data-ok={status === "sent" ? "true" : status === "error" ? "false" : undefined}
      >
        {status === "sending"
          ? t.contactSending
          : status === "sent"
            ? formatMessage(t.contactSent, { email: replyTo })
            : note}
      </p>
    </form>
  );
}
