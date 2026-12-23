import type { Config } from "tailwindcss";
import sharedConfig from "@platform/config/tailwind.config";

const config: Config = {
  ...sharedConfig,
  content: ["./app/**/*.{ts,tsx}", "../../packages/ui/src/**/*.{ts,tsx}"],
} as Config;

export default config;
