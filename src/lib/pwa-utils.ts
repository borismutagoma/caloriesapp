import type { AppTheme } from "@/lib/types";

export const THEME_STATUS_BAR_COLORS: Record<AppTheme, string> = {
  light: "#111214",
  dark: "#1B1D23",
  midnight: "#20223A",
};

export function resolveStatusBarColor(theme: AppTheme): string {
  return THEME_STATUS_BAR_COLORS[theme] ?? "#111214";
}

export function shouldRegisterServiceWorker(params: {
  hasNavigatorSw: boolean;
  isSecureContext: boolean;
  protocol: string;
  nodeEnv?: string;
}): boolean {
  if (!params.hasNavigatorSw || !params.isSecureContext) return false;
  if (params.protocol === "https:") return true;
  return params.nodeEnv === "production";
}
