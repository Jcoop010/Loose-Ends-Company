import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { handleIngestWebhookRequest, sourceSlugFromUrl } from "../../../src/lib/intake/ingestHttp.ts";
import { createSupabaseIngestAdmin } from "../../../src/lib/intake/supabaseIngestAdmin.ts";

Deno.serve((req: Request) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return handleIngestWebhookRequest(req, {
    supabaseUrl,
    serviceRoleKey,
    sourceSlug: sourceSlugFromUrl(req.url),
    admin: createSupabaseIngestAdmin(
      createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    ),
  });
});
