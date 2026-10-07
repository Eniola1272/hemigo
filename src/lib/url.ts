/**
 * Resilient URL resolver for emails, Paystack callbacks, and OAuth redirects.
 * Guarantees a fully qualified URL with domain (never returns relative or empty host).
 */
export function getAppUrl(request?: Request): string {
  // 1. If explicitly configured in environment, use it
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl && envUrl !== "http://" && envUrl !== "https://" && envUrl !== "") {
    const withProto =
      envUrl.startsWith("http://") || envUrl.startsWith("https://")
        ? envUrl
        : `https://${envUrl}`;
    return withProto.replace(/\/+$/, "");
  }

  // 2. If request headers are available, dynamically derive host
  if (request) {
    const host =
      request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto =
      request.headers.get("x-forwarded-proto") ||
      (request.url.startsWith("https") ? "https" : "http");
    if (host) {
      return `${proto}://${host}`.replace(/\/+$/, "");
    }
  }

  // 3. Standard Vercel environment variables
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`.replace(/\/+$/, "");
  }

  // 4. Production fallback: verified custom domain
  if (process.env.NODE_ENV === "production") {
    return "https://hemigo.com.ng";
  }

  // 5. Development fallback
  return "http://localhost:3000";
}
