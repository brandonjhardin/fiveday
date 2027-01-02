// Five Day Reading Plan — daily push reminder sender.
// Invoked every 15 minutes by pg_cron (see supabase/push-reminders.sql).
// Sends a weekday reminder at each subscriber's chosen local time.
// Signed-in subscribers who already finished today's reading are skipped.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET")!;

webpush.setVapidDetails(
  "mailto:brandonjhardin@gmail.com",
  VAPID_PUBLIC,
  VAPID_PRIVATE,
);

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

function localParts(tz: string, now: Date) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(now)) parts[p.type] = p.value;
  return {
    weekday: parts.weekday, // Mon..Sun
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

async function alreadyReadToday(userId: string, localDate: string) {
  const { data } = await supabase
    .from("user_state")
    .select("state")
    .eq("user_id", userId)
    .maybeSingle();
  const state = data?.state;
  if (!state?.settings?.startDate) return false;
  const start = new Date(state.settings.startDate + "T00:00:00Z");
  const today = new Date(localDate + "T00:00:00Z");
  const diffDays = Math.floor((today.getTime() - start.getTime()) / 86400000);
  if (diffDays < 0) return false;
  const week = Math.floor(diffDays / 7) + 1;
  const day = Math.min(5, (diffDays % 7) + 1);
  if (week > 52) return true;
  const key = `${week}-${day}`;
  return Boolean(state.completedDates?.[key]);
}

Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== CRON_SECRET) {
    return new Response("unauthorized", { status: 401 });
  }
  const testMode = req.headers.get("x-test") === "1";
  const now = new Date();

  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("*");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let sent = 0, skipped = 0, removed = 0;
  for (const sub of subs ?? []) {
    try {
      const local = localParts(sub.timezone || "America/Chicago", now);
      if (!testMode) {
        if (local.weekday === "Sat" || local.weekday === "Sun") { skipped++; continue; }
        const [h, m] = String(sub.reminder_time || "06:30").split(":").map(Number);
        const target = h * 60 + m;
        // Cron runs every 15 minutes: send in the window containing the target.
        if (local.minutes < target || local.minutes >= target + 15) { skipped++; continue; }
        if (sub.last_sent_date === local.date) { skipped++; continue; }
        if (sub.user_id && await alreadyReadToday(sub.user_id, local.date)) { skipped++; continue; }
      }
      await webpush.sendNotification(
        sub.subscription,
        JSON.stringify({
          title: "Five Day Reading Plan",
          body: testMode
            ? "Test reminder — push notifications are working."
            : "Time for today's reading. Five days a week, all year.",
          url: "https://brandonjhardin.github.io/fiveday/",
        }),
      );
      sent++;
      await supabase
        .from("push_subscriptions")
        .update({ last_sent_date: local.date })
        .eq("id", sub.id);
    } catch (e) {
      const status = (e as { statusCode?: number })?.statusCode;
      if (status === 404 || status === 410) {
        await supabase.from("push_subscriptions").delete().eq("id", sub.id);
        removed++;
      } else {
        console.error("push failed", sub.id, e);
        skipped++;
      }
    }
  }
  return Response.json({ sent, skipped, removed, total: subs?.length ?? 0 });
});
