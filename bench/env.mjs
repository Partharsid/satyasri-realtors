// Fake settings for build + server in the benchmark: local stub backend, no real keys.
export const benchEnv = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:4510",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "bench-anon",
  SUPABASE_SERVICE_ROLE_KEY: "bench-service",
  TELEGRAM_BOT_TOKEN: "", TELEGRAM_CHAT_ID: "", RESEND_API_KEY: "", GOOGLE_SERVICE_ACCOUNT_EMAIL: "", GOOGLE_PRIVATE_KEY: "", GOOGLE_SHEET_ID: "",
  NEXT_TELEMETRY_DISABLED: "1",
};
