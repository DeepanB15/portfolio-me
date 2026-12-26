/// <reference types="vite/client" />

declare module '@barba/core' {
  interface BarbaUrl {
    path?: string;
    href?: string;
    hash?: string;
  }
  interface BarbaContainerData {
    container: HTMLElement;
    url: BarbaUrl;
    namespace?: string;
  }
  interface BarbaTransitionData {
    current: BarbaContainerData;
    next: BarbaContainerData;
    trigger?: HTMLElement | 'back' | 'forward' | 'barba';
  }
  interface BarbaTransition {
    name?: string;
    sync?: boolean;
    leave?: (data: BarbaTransitionData) => void | Promise<void>;
    enter?: (data: BarbaTransitionData) => void | Promise<void>;
    after?: (data: BarbaTransitionData) => void | Promise<void>;
  }
  interface BarbaInitOptions {
    preventRunning?: boolean;
    prevent?: (info: { el: HTMLElement; event: Event; href: string }) => boolean;
    transitions?: BarbaTransition[];
  }
  interface BarbaApi {
    init: (options?: BarbaInitOptions) => void;
    go: (href: string) => void;
  }
  const barba: BarbaApi;
  export default barba;
}
