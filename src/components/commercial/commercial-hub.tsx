"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { FeatureFlags } from "@/application/commercial/entitlements";

async function postJson(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? "Request failed.");
  return payload;
}

export function CommercialHub({ flags }: { flags: FeatureFlags }) {
  const [status, setStatus] = useState("External providers are disabled until configured.");
  const [barcode, setBarcode] = useState("");
  const [transcript, setTranscript] = useState("");
  const [foodConsent, setFoodConsent] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function toggleRecording() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") {
      setStatus("Audio recording is unsupported in this browser. Use the text fallback.");
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const next = new MediaRecorder(stream);
    audioChunks.current = [];
    next.ondataavailable = (event) => {
      if (event.data.size > 0) audioChunks.current.push(event.data);
    };
    next.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      if (timer.current) clearTimeout(timer.current);
      setRecording(false);
      const blob = new Blob(audioChunks.current, { type: next.mimeType || "audio/webm" });
      if (blob.size > 5 * 1024 * 1024) {
        setStatus("Recording exceeded the 5 MB limit. Use a shorter recording or text fallback.");
        return;
      }
      const form = new FormData();
      form.append("audio", blob, "recording.webm");
      try {
        const response = await fetch("/api/v1/voice/transcribe", { method: "POST", body: form });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Transcription failed.");
        setTranscript(payload.transcript);
        setStatus("Transcription ready. Review and edit it before sending.");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Use the text fallback.");
      }
    };
    next.start();
    recorder.current = next;
    setRecording(true);
    timer.current = setTimeout(() => next.stop(), 60_000);
  }

  async function sendTranscript() {
    try {
      const result = await postJson("/api/v1/voice", {
        transcript,
        reviewed: true,
        emotionOptIn: false,
      });
      setStatus(result.text);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Voice coach failed.");
    }
  }

  async function lookupBarcode() {
    try {
      const result = await postJson("/api/v1/barcode", {
        action: "lookup",
        input: { barcode },
      });
      setStatus(result.product ? `${result.product.name}: verify the physical label.` : result.message);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Lookup failed.");
    }
  }

  async function analyzeFood(file: File) {
    if (!foodConsent) {
      setStatus("Accept the current food image consent before uploading.");
      return;
    }
    try {
      const signed = await postJson("/api/v1/food-recognition", {
        action: "request-upload",
        consent: { version: "food-image-v1", accepted: true },
        contentType: file.type,
        sizeBytes: file.size,
      });
      const uploaded = await fetch(signed.upload.uploadUrl, {
        method: "PUT",
        headers: signed.upload.requiredHeaders,
        body: file,
      });
      if (!uploaded.ok) throw new Error("Private upload failed.");
      const result = await postJson("/api/v1/food-recognition", {
        action: "analyze-upload",
        consent: { version: "food-image-v1", accepted: true },
        key: signed.upload.key,
        contentType: file.type,
      });
      const estimate = result.recognition.estimate;
      setStatus(`${estimate.name}: about ${Math.round(estimate.calories)} kcal (${Math.round(estimate.confidence * 100)}% confidence). Review and correct the estimate in your meal plan before saving.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Food recognition failed.");
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Multimodal wellness</h1>
        <p className="text-sm text-muted-foreground">Consent-first tools with review before anything is saved.</p>
      </div>
      <p role="status" className="rounded-xl border bg-muted/30 p-3 text-sm">{status}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">Food recognition</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {flags.foodRecognition
              ? "Uploads require food-image-v1 consent, magic-byte validation, metadata removal, moderation, and review."
              : "Unavailable: private upload and vision providers are not configured."}
          </p>
          <label className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={foodConsent} onChange={(event) => setFoodConsent(event.target.checked)} />
            I consent to food image processing under food-image-v1 and understand private images are retained for up to 7 days.
          </label>
          <label className="mt-3 inline-flex h-10 cursor-pointer items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
            Choose private image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={!flags.foodRecognition || !foodConsent}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void analyzeFood(file);
              }}
            />
          </label>
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">Barcode lookup</h2>
          <p className="mt-2 text-sm text-muted-foreground">EAN/UPC check digits are validated. Allergen matches are warnings, not guarantees.</p>
          <input
            value={barcode}
            onChange={(event) => setBarcode(event.target.value)}
            placeholder="EAN / UPC / GTIN"
            className="mt-4 h-10 w-full rounded-xl border bg-background px-3 text-sm"
          />
          <Button className="mt-3" onClick={lookupBarcode} disabled={!flags.barcodeLookup}>Look up</Button>
        </section>
        <section className="rounded-2xl border bg-card p-5 md:col-span-2">
          <h2 className="font-semibold">Voice coach</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Recordings stop after 60 seconds. You must review the transcript before sending. Emotion estimation is separate, optional, uncertain, and never creates mood records.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={toggleRecording} disabled={!flags.voiceCoach}>
              {recording ? "Stop recording" : "Record up to 60 seconds"}
            </Button>
          </div>
          <textarea
            value={transcript}
            onChange={(event) => setTranscript(event.target.value)}
            maxLength={8000}
            placeholder="Review or type the transcript here"
            className="mt-3 min-h-28 w-full rounded-xl border bg-background p-3 text-sm"
          />
          <Button onClick={sendTranscript} disabled={!flags.voiceCoach || !transcript.trim()}>
            Send reviewed transcript
          </Button>
        </section>
      </div>
    </div>
  );
}
