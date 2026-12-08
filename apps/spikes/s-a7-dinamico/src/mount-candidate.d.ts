declare module "virtual:candidate" {
  export function mount(target: HTMLElement): () => void | Promise<void>;
}
