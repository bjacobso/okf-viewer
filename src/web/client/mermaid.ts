export interface MermaidRenderer {
  readonly initialize: (config: Record<string, unknown>) => void;
  readonly render: (id: string, source: string) => Promise<{ readonly svg: string }>;
}

export type MermaidImporter = () => Promise<{ readonly default: MermaidRenderer }>;

let rendererPromise: Promise<MermaidRenderer> | undefined;

export function loadMermaidRenderer(
  importer: MermaidImporter = () => import("mermaid") as Promise<{ readonly default: MermaidRenderer }>
): Promise<MermaidRenderer> {
  rendererPromise ??= importer().then(({ default: mermaid }) => {
    mermaid.initialize({ startOnLoad: false, theme: "neutral", securityLevel: "strict" });
    return mermaid;
  });
  return rendererPromise;
}

export function resetMermaidRendererForTests(): void {
  rendererPromise = undefined;
}
