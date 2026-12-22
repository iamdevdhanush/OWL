export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001").replace(/\/+$/, "");

export const HAS_CONFIGURED_SITE_URL = Boolean(process.env.NEXT_PUBLIC_SITE_URL);

export const CONSOLE_URL = (process.env.NEXT_PUBLIC_CONSOLE_URL || "").replace(/\/+$/, "");

export const GITHUB_REPO_URL = "https://github.com/iamdevdhanush/OWL";

