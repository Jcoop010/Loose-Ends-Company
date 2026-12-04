import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { handleUniversalIntakeRequest } from "../../../src/lib/intake/intakeRequest.ts";
import { createSupabaseIntakeAdmin } from "../../../src/lib/intake/supabaseIntakeAdmin.ts";

Deno.serve((req: Request) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return handleUniversalIntakeRequest(req, {
    supabaseUrl,
    serviceRoleKey,
    createAdmin: () =>
      createSupabaseIntakeAdmin(
        createClient(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        }),
      ),
  });
});
