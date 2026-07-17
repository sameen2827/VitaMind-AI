"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface Post {
  id: string;
  body: string;
  shareType: string;
  createdAt: string;
  user: { socialProfile: { handle: string; displayName: string } | null };
}

export function SocialFeed({ enabled }: { enabled: boolean }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [body, setBody] = useState("");
  const [message, setMessage] = useState(enabled ? "Loading moderated feed…" : "Social features are disabled.");
  async function load() {
    if (!enabled) return;
    const response = await fetch("/api/v1/social");
    const payload = await response.json();
    if (response.ok) setPosts(payload.posts);
    setMessage(response.ok ? "" : payload.error);
  }
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void fetch("/api/v1/social")
      .then((response) => response.json().then((payload) => ({ response, payload })))
      .then(({ response, payload }) => {
        if (!active) return;
        if (response.ok) setPosts(payload.posts);
        setMessage(response.ok ? "" : payload.error);
      });
    return () => { active = false; };
  }, [enabled]);

  async function publish() {
    const response = await fetch("/api/v1/social", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "post",
        post: { body, visibility: "FOLLOWERS", shareType: "TEXT" },
      }),
    });
    const payload = await response.json();
    setMessage(response.ok ? `Post moderation status: ${payload.moderationStatus}` : payload.error);
    if (response.ok) { setBody(""); await load(); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Community</h1>
        <p className="text-sm text-muted-foreground">Follower-private by default, moderated, block-aware, and rate limited.</p>
      </div>
      {message && <p role="status" className="rounded-xl border p-3 text-sm">{message}</p>}
      <section className="rounded-2xl border bg-card p-4">
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={2000}
          placeholder="Share a recipe, workout, achievement, or update"
          className="min-h-24 w-full rounded-xl border bg-background p-3 text-sm"
        />
        <Button onClick={publish} disabled={!enabled || !body.trim()}>Submit for moderation</Button>
      </section>
      {posts.map((post) => (
        <article key={post.id} className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">{post.user.socialProfile?.displayName ?? "Community member"} · {post.shareType}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{post.body}</p>
        </article>
      ))}
    </div>
  );
}
