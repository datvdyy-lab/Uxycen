declare module "virtual:vinext-worker-entry" {
  const worker: unknown;
  export default worker;
}

declare module "cloudflare:workers" {
  export const env: {
    AI?: {
      run: (
        model: string,
        input: Record<string, unknown>,
      ) => Promise<unknown>;
    };
    GEMINI_API_KEY?: string;
  };
}
